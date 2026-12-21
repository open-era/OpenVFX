import { defineEffect, ease, fall, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import {
  gantryAway,
  gantrySolid,
  LENS_PROUD,
  RACE_FLOOR_LIFT,
  snowGlowPool,
  startGantry,
  startLampRow,
} from '../../shapes/light-race-start-lights-out.ts';

type Param =
  | 'lampCount'
  | 'barWidth'
  | 'barHeight'
  | 'lampRadius'
  | 'countDown'
  | 'hold'
  | 'glow'
  | 'burstSpread'
  | 'burstCount'
  | 'driftCount';

/** Total play length: count-up, short hold, shared cut-out with snow burst and settle. */
const DURATION = 2.1;
/** Time the first lamp snaps on. */
const FIRST = 0.06;
/** Height of the gantry bar centre above the effect origin, at intensity 1. */
const BAR_Y = 0.32;
/** Height of the snow light wash centre below the effect origin, at intensity 1. */
const SNOW_Y = -0.62;
/** Smoothstep between two values, clamped to 0..1. */
function smooth(a: number, b: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/** Shared builder for full and reduced motion (`calm`: gentler snow speeds, no camera shake or zoom). */
function make(fx: Fx<Param>, calm: boolean): void {
  const { lampCount, barWidth, barHeight, lampRadius, countDown, hold, glow, burstSpread, burstCount, driftCount } =
    fx.p as Record<Param, number>;
  const n = fx.intensity;
  const k = Math.sqrt(n);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;

  const count = Math.max(3, Math.min(7, Math.round(lampCount)));
  const barHalfW = barWidth * 0.5 * k;
  const barHalfH = barHeight * 0.5 * k;
  const barY = BAR_Y * k;
  const snowY = SNOW_Y * k;
  // The play is grounded: its origin sits on the packed snow. Every layer is lifted by this constant and the effect
  // centre is lifted with it, so the flat 2D projection keeps its exact place and size while the 3D scene stands on
  // the floor with the steel gantry above the snow pool.
  const lift = RACE_FLOOR_LIFT;
  // On a light backdrop the theme draws the lamps as ink on paper, without a dark backing behind their additive glow,
  // so the solid backing is left out there to keep that flat light view identical.
  const lightBackdrop = fx.look.backdrop === 'light';
  const spanX = 0.78 * barHalfW;
  const spacing = count > 1 ? (2 * spanX) / (count - 1) : barWidth * k;
  // Lamps never outgrow their spacing or the bar height.
  const r = Math.min(lampRadius * k, spacing * 0.42, barHalfH * 0.68);
  const stepTime = count > 1 ? countDown / (count - 1) : 0;
  const lastLit = FIRST + countDown;
  const cutT = lastLit + hold;
  // The snow burst always lands inside DURATION even at the latest cut.
  const burstDur = Math.min(0.62, DURATION - cutT - 0.04);
  const barDur = Math.min(DURATION - 0.04, cutT + 0.48);
  const barClearAt = (cutT + 0.12) / barDur;
  const phase = fx.rand.range(-1, 1);
  // Solid gantry in space: one custom mesh carrying the extruded steel slab (tucked just inside the drawn gantry
  // silhouette) and a row of solid round lens cylinders standing proud of its front face. The mesh `away` keeps the
  // flat host's cos-30-squashed cutout on the drawn card and the depth sits behind the drawn front face. The mesh is
  // declared before the drawn shapes so it draws first in flat hosts, and the layer order after it matches the
  // original effect's layer indices so every seeded snow particle keeps its exact place.
  const barCenterY = barY + lift;
  const awayBar = gantryAway(barCenterY);
  const slab = gantrySolid({ hsx: barHalfW * 1.12, hsy: barHalfH * 1.16, k, count, span: spanX, radius: r });
  const barDepth = slab.depth;
  const frontZ = -awayBar + barDepth * 0.5;
  const lensFrontZ = frontZ + LENS_PROUD * k;
  const envAt = (u: number): number => smooth(0, 0.08, u * barDur) * (1 - smooth(barClearAt, 1, u));
  const solidSize = (u: number): number => (flat ? 0.14 + 0.86 * envAt(u) : 1);
  const solidAlpha = (u: number): number => lightBackdrop ? 0
    : flat ? (envAt(u) >= 0.14 ? 1 : 0) : smooth(0.08, 0.16, u * barDur) * Math.pow(1 - smooth(barClearAt, 1, u), 4);

  fx.mesh({
    name: 'gantry',
    fallback: 'none',
    dur: barDur,
    pos: [0, awayBar, barCenterY],
    geometry: slab.geometry,
    size: solidSize,
    alpha: solidAlpha,
    color: 'ink',
    color2: 'ink',
    color3: 'accent',
    rim: 0.22,
    emissive: 0.02,
  });

  // ---- 1. Horizontal steel start-gantry bar with recessed sockets and end brackets (`gantry`, an object).
  fx.shape(startGantry, {
    name: 'gantry',
    dur: barDur,
    pos: [0, barY + lift, frontZ + 0.004 * k],
    facing: [0, 0, 1],
    size: [barHalfW * 1.12, barHalfH * 1.16],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    alpha: 1,
    glow: soft ? 0.2 : 0,
    p: {
      count,
      first: FIRST,
      step: stepTime,
      cut: cutT,
      span: spanX,
      radius: r,
      solid: flat ? 1 : 0,
      clearAt: barClearAt,
    },
  });

  // ---- 2. Row of round start lamps (`lamps`): snap on one by one with an ignition pop, then cut out together.
  const haloOut = r * (1.35 + 0.75 * glow) * 1.35;
  const lampHalfW = (spanX + haloOut) / 0.86;
  const lampHalfH = haloOut / 0.86;
  fx.shape(startLampRow, {
    name: 'lamps',
    dur: Math.min(DURATION, cutT + 0.24),
    pos: [0, barY + lift, lensFrontZ + 0.008 * k],
    facing: [0, 0, 1],
    size: [lampHalfW, lampHalfH],
    color: 'primary',
    color2: 'core',
    color3: 'accent',
    alpha: 1,
    glow: soft ? 0.9 : 0,
    p: {
      count,
      first: FIRST,
      step: stepTime,
      cut: cutT,
      span: spanX,
      radius: r,
      glow,
      solid: flat ? 1 : 0,
    },
  });

  // Count-up ticks, one per lamp, rising in pitch as the bar fills.
  for (let i = 0; i < count; i += 1) {
    const frac = count === 1 ? 0.5 : i / (count - 1);
    fx.sound('tick', { at: FIRST + i * stepTime, pitch: 0.86 + frac * 0.32, volume: 0.34 });
  }
  // Signal the shared cut-out moment (the go signal) that releases the snow burst.
  fx.signal('go', cutT);
  fx.sound('click', { at: cutT, pitch: 0.9, volume: 0.55 });
  fx.sound('whoosh', { at: cutT, pitch: 0.92, volume: 0.62 });

  // ---- 4. Snow burst (`snowBurst`): puffs of powder and ice shards blasting off the bar as the lamps cut out.
  const spd = 0.55 + 0.45 * burstSpread;
  const burstN = Math.max(1, Math.round(burstCount));
  // Soft themes draw marks at the exact size given; flat themes already enlarge small marks by their chunk.
  const softMark = soft ? 1.35 : 1;
  const barBox = { shape: 'box' as const, w: barHalfW * 1.72, h: barHalfH * 1.35, at: [0, barY + lift] as const };
  fx.sprites({
    name: 'snowBurst',
    sprite: 'puff',
    at: cutT,
    count: Math.max(5, Math.round(burstN * 0.9 * n)),
    life: [0.34, Math.min(0.58, burstDur)],
    from: barBox,
    depthOffset: (p) => -awayBar + (p.r[3] - 0.5) * (0.8 + 0.4 * burstSpread) * k * (0.25 + 0.75 * Math.sqrt(p.u)),
    speed: [1.2 * spd * k, 3.2 * spd * k],
    drag: 2.7,
    gravity: calm ? 2.6 : 3.2,
    wobble: calm ? undefined : { amp: 0.05, freq: 2.1 },
    size: [0.105 * burstSpread * k * softMark, 0.195 * burstSpread * k * softMark],
    sizeOver: keys([0, 0.55], [0.18, 1], [0.6, 0.88], [1, 0.55]),
    alphaOver: keys([0, 0], [0.1, 1], [0.55, 0.85], [0.84, 0], [1, 0]),
    color: ['core', 'primary', 'secondary'],
    glow: soft ? 0.72 : 0,
  });
  fx.sprites({
    name: 'snowBurst',
    sprite: 'shard',
    at: cutT,
    count: Math.max(4, Math.round(burstN * 0.75 * n)),
    life: [0.32, 0.58],
    from: barBox,
    depthOffset: (p) => -awayBar + (p.r[3] - 0.5) * 0.9 * k * (0.3 + 0.7 * Math.sqrt(p.u)),
    speed: [1.4 * spd * k, 3.0 * spd * k],
    drag: 2.2,
    gravity: calm ? 5.5 : 7.5,
    spin: calm || pixel ? 0 : [-6, 6],
    size: pixel ? [0.055, 0.09] : flat ? [0.05, 0.085] : [0.052, 0.09],
    sizeOver: fall(0.25, ease.out),
    alphaOver: keys([0, 0.9], [0.55, 0.85], [0.84, 0], [1, 0]),
    color: ['core', 'accent', 'primary'],
    glow: soft ? 0.55 : 0,
  });

  // ---- 5. Snow shock ring (`snowRing`): a wide flat elliptical wave spreading across the snow under the bar.
  fx.shape(ring, {
    name: 'snowRing',
    at: cutT,
    dur: 0.46,
    space: 'ground',
    pos: [0, snowY + 0.04 * k + lift, 0.015 * k],
    size: [barHalfW * (0.68 + 0.38 * burstSpread), (0.30 + 0.16 * burstSpread) * k],
    color: 'primary',
    color2: 'core',
    alpha: keys([0, 1], [0.55, 1], [1, 0]),
    glow: soft ? 0.55 : 0,
    p: {
      radius: ramp(0.24, 0.86, ease.outCubic),
      width: ramp(0.34, 0.015, ease.out),
      bloom: soft ? 1.15 : 0.25,
    },
  });

  // ---- 6. Drifting snow (`snowDrift`): ambient flakes falling across the gantry through the whole play.
  if (driftCount >= 1) {
    fx.sprites({
      name: 'snowDrift',
      sprite: 'mote',
      at: 0,
      count: Math.round(driftCount) * n,
      emit: 0.95,
      life: [0.46, 0.82],
      from: { shape: 'box', w: barHalfW * 1.85, h: 1.3 * k, at: [0, barY + 0.12 * k + lift] },
      depthOffset: (p) => -awayBar + (p.r[3] - 0.5) * 1.5 * k,
      dir: Math.PI * 1.5,
      spread: 0.6,
      speed: calm ? [0.06, 0.22] : [0.12, 0.42],
      drag: 1.2,
      gravity: calm ? 1.8 : 2.8,
      wobble: calm ? undefined : { amp: 0.045, freq: 2.2 },
      size: pixel ? [0.046, 0.07] : flat ? [0.048, 0.075] : [0.062, 0.1],
      sizeOver: flat
        ? keys([0, 0.5], [0.2, 1], [0.72, 0.8], [0.78, 0])
        : keys([0, 0.2], [0.2, 1], [0.7, 0.8], [0.86, 0], [1, 0]),
      alphaOver: flat
        ? keys([0, 1], [0.7, 0.9], [0.86, 0], [1, 0])
        : keys([0, 0], [0.14, 0.9], [0.72, 0.8], [0.88, 0], [1, 0]),
      color: ['core', 'primary'],
      glow: soft ? 0.75 : 0,
    });
  }

  // ---- 3. Light wash on the packed snow under the gantry (`snowGlow`): builds with each lit lamp, cuts out with
  // them. It lies flat on the snow in 3D (ground space) and is declared after the snow particles so each seeded
  // particle layer keeps its original layer index.
  const poolHalfW = barHalfW * 1.06;
  const poolHalfH = (0.21 + 0.10 * glow) * k;
  fx.shape(snowGlowPool, {
    name: 'snowGlow',
    dur: cutT,
    space: 'ground',
    pos: [0, snowY + lift, 0],
    size: [poolHalfW, poolHalfH],
    color: 'primary',
    color2: 'core',
    color3: 'secondary',
    alpha: 1,
    glow: soft ? 0.45 : 0,
    p: {
      first: FIRST,
      span: countDown,
      cut: cutT,
      glow,
      phase,
      solid: flat ? 1 : 0,
    },
  });

  // ---- 7. Gantry point light (`lamps`): builds with the count-up and snaps off at the shared cut.
  const peakI = (0.75 + 0.45 * glow) * (calm ? 0.8 : 1.0);
  fx.light({
    name: 'lamps',
    dur: cutT,
    pos: [0, barY + lift],
    color: 'primary',
    intensity: keys([0, 0], [FIRST / cutT, 0.14], [lastLit / cutT, peakI], [0.985, peakI], [1, 0]),
    radius: (barHalfW * 1.15 + 0.55) * k,
  });

  if (!calm) fx.feel({ at: cutT, shake: 0.08, zoom: 0.015 });
}

export default defineEffect({
  id: 'light.race-start-lights-out',
  title: 'Race start lights cut out',
  category: 'light',
  kind: 'lamprow',
  objects: ['gantry'],
  use: 'Play over a horizontal race start gantry on a snow track: the lamps count up left to right, then snap out together with a burst of snow on the go signal.',
  find: {
    en: [
      'race start lights flicker out',
      'race start lights',
      'start lights cut out',
      'countdown lamps go out',
      'grid lights out',
      'start gantry lamps',
      'racing countdown lights',
      'lights out snow burst',
    ],
    zh: ['起跑灯熄灭', '赛车起跑灯', '起跑信号灯', '倒计时灯熄灭', '起跑门灯', '发车灯', '灯光熄灭雪花', '赛道起跑灯'],
  },
  events: ['level.start', 'ui.confirm', 'ui.ready'],
  timing: 'once',
  duration: DURATION,
  extent: 2.15,
  extentMax: 3.0,
  center: [0, RACE_FLOOR_LIFT],
  elemental: true,
  params: {
    lampCount: {
      default: 5,
      min: 3,
      max: 7,
      about: 'Number of round lamps across the start gantry; rounded to a whole number.',
    },
    barWidth: {
      default: 2.9,
      min: 2.0,
      max: 4.0,
      about: 'Full width of the horizontal steel gantry bar in units.',
    },
    barHeight: {
      default: 0.56,
      min: 0.4,
      max: 0.72,
      about: 'Full height of the gantry housing in units; also limits how large the lamps can be.',
    },
    lampRadius: {
      default: 0.16,
      min: 0.11,
      max: 0.19,
      about: 'Radius of each round lamp lens in units.',
    },
    countDown: {
      default: 0.78,
      min: 0.34,
      max: 0.92,
      about: 'Seconds it takes the lamps to count up from the first lit lamp to the last.',
    },
    hold: {
      default: 0.34,
      min: 0.12,
      max: 0.44,
      about: 'Seconds all lamps stay fully lit before cutting out together.',
    },
    glow: {
      default: 1,
      min: 0.45,
      max: 1.8,
      about: 'Brightness and halo size of the lit lamps and the light wash on the snow.',
    },
    burstSpread: {
      default: 1,
      min: 0.55,
      max: 1.8,
      about: 'Size and reach of the snow burst that fires when the lights cut out.',
    },
    burstCount: {
      default: 20,
      min: 8,
      max: 36,
      about: 'Number of snow puffs in the burst; ice shards scale with it.',
    },
    driftCount: {
      default: 14,
      min: 0,
      max: 30,
      about: 'Ambient snowflakes drifting across the gantry during the play; 0 for none.',
    },
  },
  variants: {
    blizzardGo: {
      about: 'A wide, cold blue gantry with a heavy snow burst and thick drifting snow.',
      colors: ['#59c8ff', '#2b4a78', '#eaffff'],
      params: { burstCount: 34, driftCount: 30, burstSpread: 1.45, countDown: 0.62 },
    },
    sprintStart: {
      about: 'A quick green three-lamp sprint start with a tight burst and almost no drifting snow.',
      colors: ['#66ff6a', '#1e6b40', '#f0ffcc'],
      params: { lampCount: 3, countDown: 0.42, hold: 0.18, burstSpread: 0.75, driftCount: 4, burstCount: 14 },
    },
    amberNight: {
      about: 'Seven amber lamps on a wide night gantry with a long tense count-up and a huge snow burst.',
      colors: ['#ff7a1a', '#5a2d1e', '#ffe0a3'],
      params: { lampCount: 7, barWidth: 3.6, countDown: 0.9, hold: 0.4, burstSpread: 1.55, burstCount: 30, driftCount: 22, glow: 1.35 },
    },
    slimCheck: {
      about: 'A small slim pale-blue gantry with a gentle glow and a quiet little snow puff for a calm pre-race check.',
      colors: ['#9fe8ff', '#3c5f7d', '#ffffff'],
      scale: 0.85,
      params: { barWidth: 2.15, barHeight: 0.42, lampRadius: 0.12, countDown: 0.55, hold: 0.42, glow: 0.55, burstSpread: 0.62, burstCount: 9, driftCount: 6 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
