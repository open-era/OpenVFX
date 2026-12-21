import { clamp01, defineEffect, ease, fade, hash01, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { lightBud } from '../../shapes/light-bud.ts';

type Params = 'tendrils' | 'reach' | 'spread' | 'coil' | 'thickness' | 'lightSize' | 'grow' | 'motes';

const DURATION = 3;
const APPEAR = 0.34;
const START = 0.1;
const STAGGER = 0.06;
const RETRACT = 0.5;
const LIGHT_FADE = 0.48;

const unit = (x: number): number => clamp01(x);
const smooth = (x: number): number => {
  const v = clamp01(x);
  return v * v * (3 - 2 * v);
};

interface Strand {
  base: number;
  dir: number;
  turns: number;
  r0: number;
  wrap: number;
  t0: number;
  growDur: number;
  sTop: number;
  phase: number;
}

/** Shared builder for the full and reduced-motion builds so the two stay in sync. */
function make(fx: Fx<Params>, calm: boolean): void {
  const count = Math.max(3, Math.min(8, Math.round(fx.p.tendrils)));
  const H = fx.p.reach;
  const coil = fx.p.coil;
  const grow = fx.p.grow;
  const motes = Math.max(0, fx.p.motes);
  const soft = fx.look.edge > 0.2;
  const k = Math.sqrt(fx.intensity);
  const R0 = fx.p.spread * (1 + 0.12 * (k - 1));
  const W = fx.p.thickness * (1 + 0.1 * (k - 1));
  const L = fx.p.lightSize * (1 + 0.12 * (k - 1));
  const seed = Math.floor(fx.rand.next() * 0x7fffffff) + 1;
  const rot0 = fx.rand.range(0, TAU);
  const flip = fx.rand.next() < 0.5 ? 1 : -1;

  const strands: Strand[] = [];
  let meanArrive = 0;
  for (let i = 0; i < count; i += 1) {
    const h = (c: number): number => hash01(seed, i + 1, c);
    const st: Strand = {
      base: rot0 + (i / count) * TAU + (h(1) - 0.5) * (TAU / count) * 0.5,
      dir: (i % 2 === 0 ? 1 : -1) * flip,
      turns: coil * (0.78 + 0.44 * h(2)),
      r0: R0 * (0.86 + 0.28 * h(3)),
      wrap: 1.3 + 0.35 * h(4),
      t0: START + i * STAGGER + h(5) * 0.02,
      growDur: grow * (0.86 + 0.28 * h(6)),
      sTop: 0.7 + 0.08 * h(7),
      phase: h(8) * TAU,
    };
    strands.push(st);
    meanArrive += st.t0 + st.growDur;
  }
  meanArrive /= count;
  const T_RET = Math.min(2.32, Math.max(1.95, meanArrive + 0.7));

  const appear = (u: number): number => ease.outCubic(unit((u * DURATION) / APPEAR));
  const fadeOut = (u: number): number => 1 - ease.inCubic(unit((u * DURATION - (DURATION - LIGHT_FADE)) / LIGHT_FADE));
  const flare = (u: number): number => {
    const t = u * DURATION;
    return smooth(unit((t - (meanArrive - 0.14)) / 0.3)) * (1 - 0.35 * smooth(unit((t - T_RET) / 0.5)));
  };
  const breath = (u: number): number => {
    const t = u * DURATION;
    const after = smooth(unit((t - meanArrive) / 0.24));
    return calm ? 0 : after * (0.55 + 0.45 * Math.sin((t - meanArrive) * 6.4));
  };
  const lightPulse = (u: number): number => 1 + 0.17 * flare(u) * (0.68 + 0.32 * breath(u));
  const growOf = (st: Strand, t: number): number => ease.outCubic(unit((t - st.t0) / st.growDur));
  const retOf = (t: number): number => ease.inCubic(unit((t - T_RET) / RETRACT));
  const headOf = (st: Strand, t: number): number => growOf(st, t) * (1 - retOf(t));

  // A tendril is a conical helix about the vertical axis through the light: it rises from the ground
  // ring of radius r0, circling and narrowing to wrap the light at its height, then curls over the top.
  const pathOf = (st: Strand) => (s: number, u: number): Vec2 => {
    const t = u * DURATION;
    const arrived = st.t0 + st.growDur;
    const tight = smooth(unit((t - arrived) / 0.34)) * (1 - smooth(unit((t - T_RET) / 0.45)));
    const rw = L * st.wrap * (1 - 0.14 * tight);
    const tuck = 1 - 0.3 * smooth(unit((s - 0.9) / 0.1));
    const r = (rw + (st.r0 - rw) * Math.pow(1 - s, 1.5) * (1 - 0.05 * tight)) * tuck;
    // Slow turn near the root, sweeping round the light at the top: straight rise then a tight curl.
    const ang = st.base + st.dir * TAU * st.turns * Math.pow(s, 1.55);
    const climb = Math.pow(Math.min(1, s / st.sTop), 0.92);
    const over = s > st.sTop ? ((s - st.sTop) / Math.max(1e-4, 1 - st.sTop)) * (L * 0.34) : 0;
    const sway = calm ? 0 : 0.045 * R0 * Math.sin(t * 2.7 + st.phase + s * 4.6) * s * s;
    return [r * Math.cos(ang) + sway, 0.012 + H * climb + over];
  };

  const stemTaper = (s: number): number => {
    const base = 1.1 - 0.52 * Math.pow(s, 1.15);
    const tip = s > 0.88 ? 1 - 0.72 * Math.pow((s - 0.88) / 0.12, 1.4) : 1;
    return Math.max(0.12, base * tip);
  };

  // ---- 1. Tendrils: each one unfurls from the floor, coils up around the light, then slips back down.
  for (let i = 0; i < count; i += 1) {
    const st = strands[i]!;
    const p = pathOf(st);
    fx.ribbon({
      name: 'tendrils', segments: 24, path: p,
      head: (u) => headOf(st, u * DURATION),
      tail: 0,
      width: (u) => {
        const t = u * DURATION;
        return W * (0.4 + 0.72 * growOf(st, t)) * (1 - 0.8 * retOf(t));
      },
      taper: stemTaper,
      color: ['secondary', 'secondary', 'primary', 'accent', 'core'],
      alpha: 1, glow: soft ? 0.55 : 0.16,
    });
  }

  // ---- 2. The light they seek: a bright bud at the top of the reach, blooming when they arrive.
  const lPos: Vec2 = [0, H];
  if (soft) {
    fx.shape(glow, {
      name: 'light', pos: lPos,
      size: (u) => L * 2.1 * appear(u) * fadeOut(u) * lightPulse(u),
      color: 'accent', color2: 'core',
      alpha: (u) => appear(u) * fadeOut(u) * (0.6 + 0.3 * flare(u)),
      p: { power: 1.9, radius: 1 },
      glow: 0.9,
    });
  } else {
    fx.shape(ring, {
      name: 'light', pos: lPos,
      size: (u) => L * 1.65 * appear(u) * fadeOut(u) * (1 + 0.45 * flare(u)),
      color: 'accent', color2: 'core',
      alpha: (u) => appear(u) * fadeOut(u) * (0.32 + 0.68 * flare(u)),
      p: { radius: 0.64, width: (u) => 0.06 + 0.09 * flare(u), bloom: 0.6 },
      glow: 0.2,
    });
  }
  fx.shape(lightBud, {
    name: 'light', pos: lPos,
    size: (u) => L * 1.15 * appear(u) * fadeOut(u) * lightPulse(u),
    rot: (u) => rot0 + (calm ? 0.12 : 0.42) * u * DURATION,
    color: 'core', color2: 'primary', color3: 'accent',
    glow: soft ? 0.95 : 0.35,
    p: {
      petals: 8,
      core: (u) => 0.3 + 0.05 * flare(u) + 0.02 * breath(u),
      reach: (u) => 0.6 + 0.28 * flare(u),
      sharp: 1.75,
      bloom: 1,
    },
  });
  fx.light({
    name: 'light', pos: lPos, color: 'core',
    intensity: (u) => appear(u) * fadeOut(u) * (0.55 + 0.9 * flare(u)),
    radius: H * 1.5 + L * 2.6,
  });

  // ---- 3. Ground: a glowing root patch on the floor, opening rings, and 3D root ridges spreading out.
  const groundGrow = (u: number): number => ease.outCubic(unit((u * DURATION - 0.04) / 0.5));
  const groundFade = (u: number): number => 1 - ease.inCubic(unit((u * DURATION - 2.32) / 0.55));
  if (soft) {
    fx.shape(glow, {
      name: 'roots', space: 'ground', pos: [0, 0],
      size: (u) => R0 * 1.8 * groundGrow(u) * groundFade(u),
      color: 'secondary', color2: 'accent',
      alpha: (u) => 0.5 * groundGrow(u) * groundFade(u),
      p: { power: 2.1, radius: 1 },
      glow: 0.7,
    });
  }
  const rootRingSize = (u: number): number => {
    const t = u * DURATION;
    const growIn = 1.9 * ease.outCubic(unit(t / 0.45));
    const settle = t <= 0.45 ? 0 : ease.smooth(unit((t - 0.45) / 0.35));
    const held = growIn * (1 - settle) + 1.42 * settle;
    const shrink = 1 - ease.inCubic(unit((t - 2.72) / 0.22));
    return R0 * held * (1 + 0.05 * flare(u) * settle) * shrink;
  };
  const rootRingRadius = (u: number): number => 0.74 * (1 - ease.inCubic(unit((u * DURATION - 2.32) / 0.4)));
  fx.shape(ring, {
    name: 'roots', space: 'ground', pos: [0, 0],
    size: rootRingSize,
    color: 'primary', color2: 'accent',
    alpha: soft ? 0.9 : 1,
    glow: soft ? 0.7 : 0.2,
    p: { radius: rootRingRadius, width: (u) => 0.16 + 0.02 * flare(u), bloom: soft ? 0.45 : 0.2 },
  });
  const rootGrow = (u: number): number => ease.outCubic(unit((u * DURATION - 0.06) / 0.6));
  const rootErode = (u: number): number => smooth(unit((u * DURATION - 2.32) / 0.55));
  fx.mesh({
    name: 'roots', geometry: 'cracks', count: Math.max(2, Math.round(count * 0.85)),
    pos: [0, 0, 0.002],
    radius: (u) => R0 * 0.4 * rootGrow(u),
    size: (u) => R0 * 1.15 * rootGrow(u),
    rot: rot0 + 0.35,
    variation: 0.42,
    color: 'secondary', color2: 'primary', color3: 'accent',
    alpha: 1,
    erode: rootErode,
    rim: 0.65, emissive: 0.7,
    fallback: {
      shape: ring, spec: {
        space: 'ground', at: 0, dur: DURATION,
        size: (u) => R0 * 1.7 * rootGrow(u) * (1 - rootErode(u)),
        color: 'secondary', color2: 'accent',
        alpha: 1, glow: 0.4,
        p: { radius: 0.85, width: 0.1, bloom: 0.2 },
      },
    },
  });

  // ---- 4. Pollen motes: 3D motes lifted from the floor volume, spiralling in and gathering at the light.
  const sizeRange: readonly [number, number] = soft ? [0.085, 0.14] : [0.05, 0.085];
  const sparkRange: readonly [number, number] = soft ? [0.055, 0.1] : [0.04, 0.065];
  fx.field({
    name: 'motes', sprite: 'mote',
    count: Math.round(motes * 1.25 * fx.intensity),
    emit: 1.5,
    life: [0.85, 1.2],
    from3d: { shape: 'box', at: [0, 0.32, 0], w: R0 * 2.1, h: 0.55, d: R0 * 1.7 },
    speed: [0.28, 0.86],
    gravity: -0.35,
    drag: 1.1,
    size: sizeRange,
    sizeOver: keys([0, 0.14], [0.14, 1], [0.82, 0.9], [1, 0]),
    alphaOver: keys([0, 0], [0.12, 1], [0.84, 0.95], [1, 0]),
    pull: { to: [0, H], over: keys([0, 0], [0.24, 0.06], [0.72, 0.64], [1, 1]) },
    flow: { strength: 0.55, scale: 0.5, scroll: 1.2, z: 0.3 },
    color: ['accent', 'core', 'primary'],
    glow: soft ? 1 : 0.25,
  });
  fx.field({
    name: 'motes', sprite: 'spark',
    at: Math.max(0, meanArrive - 0.05),
    count: Math.round(motes * 0.8 * fx.intensity),
    emit: 0.1,
    life: [0.32, 0.58],
    from3d: { shape: 'sphere', at: [0, H, 0], r: L * 0.45 },
    speed: [0.55, 1.9],
    gravity: 0.8,
    drag: 2.4,
    size: sparkRange,
    sizeOver: keys([0, 1], [0.55, 0.8], [1, 0]),
    alphaOver: fade(0.05, 0.45),
    color: ['core', 'accent', 'primary'],
    glow: soft ? 0.95 : 0.3,
  });

  // ---- 5. Sound and feel.
  const hitAt = Math.max(0, meanArrive - 0.1);
  fx.feel({ at: hitAt, shake: calm ? 0 : 0.14, zoom: calm ? 0 : 0.018 });
  fx.sound('shimmer', { at: 0, pitch: 1.06, volume: 0.5 });
  fx.sound('whoosh', { at: 0.12, pitch: 1.22, volume: 0.36 });
  fx.sound('chime', { at: hitAt, pitch: 1.12, volume: 0.55 });
  fx.sound('sparkle', { at: hitAt + 0.04, pitch: 1.18, volume: 0.38 });
  fx.sound('sweep', { at: Math.min(2.5, T_RET - 0.05), pitch: 0.86, volume: 0.32 });
}

export default defineEffect({
  id: 'nature.light-seeking-tendrils',
  title: 'Light-seeking tendrils',
  category: 'nature',
  use: 'Play when a magical sprout or shrine wakes: curling tendrils shoot from the ground and coil up around a floating light. Place it at the root on the floor.',
  find: {
    en: ['tendrils curling toward light', 'light-seeking tendrils', 'vines toward light', 'phototropism', 'curling tendrils', 'coiling vine light', 'plant reaches for sun', 'nature light coil', 'sprout seeks light'],
    zh: ['藤蔓向光', '向光藤蔓', '卷曲藤蔓', '追光的藤蔓', '植物缠绕光源', '发光嫩芽'],
  },
  events: ['spell.cast'],
  timing: 'once',
  duration: DURATION,
  // Origin is the root on the floor; the light floats reach units above it.
  center: [0, 0.6],
  extent: 1.8,
  extentMax: 3,
  kind: 'growth',
  objects: [],
  params: {
    tendrils: { default: 5, min: 3, max: 8, about: 'How many tendrils sprout from the root ring and coil up toward the light; rounded to a whole number.' },
    reach: { default: 1.45, min: 0.95, max: 2.2, about: 'How high above the root the light floats, in units; the tendrils stretch further to reach it.' },
    spread: { default: 0.55, min: 0.25, max: 0.95, about: 'Radius of the root ring on the ground where the tendrils rise, in units.' },
    coil: { default: 1.4, min: 0.6, max: 2.6, about: 'How many full turns each tendril makes around the light as it climbs: 0.6 a loose arc, 2.6 a tight spiral.' },
    thickness: { default: 0.14, min: 0.07, max: 0.24, about: 'Width of each tendril stem at its base, in units.' },
    lightSize: { default: 0.3, min: 0.16, max: 0.52, about: 'Size of the glowing light bud the tendrils curl toward, in units.' },
    grow: { default: 1.1, min: 0.5, max: 1.5, about: 'Seconds each tendril takes to unfurl from the root ring up to the light.' },
    motes: { default: 24, min: 0, max: 44, about: 'Glowing pollen motes drifting in and spiralling toward the light; 0 for none.' },
  },
  variants: {
    moonlit: {
      about: 'Cool moonlit blue: four slender tendrils drift slowly to a pale orb as pale pollen gathers.',
      colors: ['#a9d8ff', '#3d6fd6', '#f2fbff'],
      glow: 1.3,
      params: { tendrils: 4, coil: 1.25, thickness: 0.11, motes: 28, grow: 1.25 },
    },
    sunburst: {
      about: 'A quick blaze of eight tight golden tendrils whirling around a big bright sun.',
      colors: ['#ffb347', '#e8560a', '#fff3b8'],
      params: { tendrils: 8, coil: 2.3, thickness: 0.17, lightSize: 0.44, spread: 0.72, grow: 0.72, motes: 8 },
    },
    briar: {
      about: 'Thick blood-red briars strangling a small dim ember, with no pollen motes.',
      colors: ['#d8455e', '#521426', '#ffdbe2'],
      params: { tendrils: 7, coil: 2.5, thickness: 0.22, spread: 0.82, lightSize: 0.19, reach: 1.25, motes: 0, grow: 1.35 },
      parts: { motes: { off: true } },
    },
    sapling: {
      about: 'A tiny sapling: three slender shoots reaching carefully toward a small spark.',
      params: { tendrils: 3, reach: 1.05, spread: 0.32, coil: 0.85, thickness: 0.09, lightSize: 0.21, grow: 0.85, motes: 18 },
    },
    fireflies: {
      about: 'A green-gold firefly glow with a dense cloud of pollen swirling up to the light.',
      colors: ['#d6ff7a', '#2f9a4e', '#fffbc7'],
      glow: 1.5,
      params: { tendrils: 5, motes: 40, coil: 1.45, lightSize: 0.33, grow: 1.3 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
