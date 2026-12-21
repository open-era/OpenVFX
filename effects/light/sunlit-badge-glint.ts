import { clamp01, defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/index.ts';
import { embroideredBadge, sunSheen } from '../../shapes/sunlit-badge.ts';
import { glintCore, glintHalo, glintStar } from '../../shapes/glint.ts';

type Params = 'badgeSize' | 'stitches' | 'points' | 'sweepWidth' | 'sweepTilt' | 'glintSize' | 'spikeCount' | 'sparkles' | 'motes';

const DURATION = 1.3;
const DEG = Math.PI / 180;
/** Seconds the sun band takes to cross the badge. */
const SWEEP_AT = 0.08;
const SWEEP_DUR = 0.62;
const SWEEP_FROM = -1.15;
const SWEEP_TO = 1.15;

/** Smooth ramp from 0 to 1 over x. */
function smooth(x: number): number {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
}

/** Fast flash out, tight hold, slow settle to zero; 0 at both ends. */
function strike(u: number, rise = 0.13, hold = 0.07): number {
  if (u <= 0 || u >= 1) return 0;
  if (u < rise) return ease.outCubic(u / rise);
  if (u < rise + hold) return 1;
  const d = clamp01((u - rise - hold) / (1 - rise - hold));
  return (1 - d) ** 2.4;
}

/** Panel builds the whole effect; calm draws the reduced-motion version with a still, breathing band. */
function panel(fx: Fx<Params>, calm: boolean): void {
  const { badgeSize, stitches, points, sweepWidth, sweepTilt, glintSize, spikeCount, sparkles, motes } =
    fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const scale = badgeSize * k;

  // Seeded variation: the crest turns a little and each star turns its own way.
  const crestTurn = fx.rand.range(-0.32, 0.32);
  const seedAngle = fx.rand.range(-0.16, 0.16);
  const tiltJitter = [0, 1, 2].map(() => fx.rand.range(-0.10, 0.10));
  const turnDir = fx.rand.sign();

  const ang = sweepTilt * DEG;
  const dir: Vec2 = [Math.cos(ang), Math.sin(ang)];
  const bandAngle = ang + Math.PI / 2;
  const cross = (p: Vec2): number => p[0] * dir[0] + p[1] * dir[1];
  const timeOf = (q: number): number => SWEEP_AT + SWEEP_DUR * clamp01((q - SWEEP_FROM) / (SWEEP_TO - SWEEP_FROM));

  // Three stitch high points along the light's path: a small pre-glint, the main flash and a post-glint.
  const spots: { uv: Vec2; size: number; dur: number; streak: boolean }[] = [
    { uv: [-0.42, 0.38], size: 0.72, dur: 0.34, streak: false },
    { uv: [0.10, 0.16], size: 1.0, dur: 0.5, streak: true },
    { uv: [0.40, -0.36], size: 0.62, dur: 0.4, streak: false },
  ];

  // ---- 1. The embroidered badge object: opens quickly, holds, then closes cleanly.
  const badgeSizeCurve = (u: number): number => {
    const t = u * DURATION;
    const grow = calm ? 1 : 0.90 + 0.10 * ease.outCubic(clamp01(t / 0.14));
    return scale * grow;
  };
  fx.shape(embroideredBadge, {
    name: 'badge',
    dur: DURATION,
    size: badgeSizeCurve,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: 0.08,
    alpha: keys([0, 0], [0.05, 1], [calm ? 0.9 : 0.84, 1], [calm ? 0.98 : 0.965, 0], [1, 0]),
    p: { stitches: Math.round(stitches), points: Math.round(points), turn: crestTurn },
  });

  // ---- 2. The band of sunlight crossing the badge face.
  const sweepCurve = (u: number): number => {
    if (calm) return 0;
    const t = u * DURATION;
    const p = clamp01((t - SWEEP_AT) / SWEEP_DUR);
    return SWEEP_FROM + (SWEEP_TO - SWEEP_FROM) * p;
  };
  const bandEnv = (u: number): number => {
    const t = u * DURATION;
    if (calm) return smooth(t / 0.16) * smooth((DURATION * 0.76 - t) / 0.26);
    return smooth((t - SWEEP_AT) / 0.09) * smooth((SWEEP_AT + SWEEP_DUR + 0.15 - t) / 0.16);
  };
  fx.shape(sunSheen, {
    name: 'sheen',
    dur: calm ? DURATION * 0.78 : 0.9,
    size: scale,
    rot: ang,
    color: 'core',
    color2: 'accent',
    color3: 'primary',
    glow: soft ? (calm ? 0.4 : 0.55) : 0.1,
    p: {
      sweep: sweepCurve,
      band: (u: number) => 0.5 * sweepWidth * (calm ? 0.72 : 1) * bandEnv(u),
    },
  });

  // ---- 3. The sun glints: stars, hot cores, halos and a lens streak at each caught stitch.
  spots.forEach((spot, i) => {
    const pos: Vec2 = [spot.uv[0] * scale, spot.uv[1] * scale];
    const q = cross(spot.uv);
    const at = calm ? (i === 1 ? 0.22 : 0.5) : Math.max(0.02, timeOf(q) - spot.dur * 0.13);
    if (calm && i !== 1) return;
    const starQuad = 1.15 * glintSize * k * (calm ? 0.9 : spot.size);
    const g = (u: number): number => Math.sqrt(calm ? Math.sin(Math.PI * clamp01(u)) ** 0.6 : strike(u));
    const live = (u: number): number => (calm ? 1 : strike(u) > 0 ? 1 : 0);
    const baseRot = bandAngle + seedAngle + (tiltJitter[i] as number);
    const rays = Math.round(spikeCount);
    const glow = soft ? 0.8 : 0;

    fx.shape(glintStar, {
      name: 'glint',
      at,
      dur: calm ? DURATION * 0.72 : spot.dur,
      pos,
      size: (u: number) => starQuad * g(u),
      rot: (u: number) => (calm ? baseRot : baseRot + 0.22 * turnDir * ease.inOut(u)),
      color: 'primary',
      color2: 'core',
      color3: 'accent',
      glow,
      p: {
        rays,
        reach: (u: number) => 0.88 * g(u),
        width: (u: number) => 0.1 * live(u),
        hub: (u: number) => 0.14 * g(u),
        pinch: 2.4,
        bloom: soft ? 0.85 : 0,
      },
    });

    fx.shape(glintCore, {
      name: 'glint',
      at,
      dur: calm ? DURATION * 0.72 : spot.dur,
      pos,
      size: (u: number) => starQuad * 0.36 * g(u),
      rot: baseRot,
      color: 'accent',
      color2: 'core',
      color3: 'primary',
      glow,
      p: { radius: (u: number) => 0.45 * live(u), bloom: soft ? 0.8 : 0 },
    });

    fx.shape(glintHalo, {
      name: 'glint',
      at: at + (calm ? 0 : spot.dur * 0.02),
      dur: calm ? DURATION * 0.72 : spot.dur * 0.8,
      pos,
      size: starQuad * 0.78,
      rot: baseRot * 0.4,
      color: 'accent',
      color2: 'secondary',
      color3: 'core',
      glow: soft ? 0.55 : 0,
      p: {
        radius: (u: number) => 0.18 + 0.46 * ease.outCubic(u),
        width: (u: number) => 0.09 * (calm ? Math.sin(Math.PI * clamp01(u)) : strike(u, 0.12, 0.08)),
        bloom: soft ? 0.9 : 0,
      },
    });

    if (spot.streak) {
      const streakQuad = 1.65 * glintSize * k * (calm ? 0.82 : 1);
      fx.shape(glintStar, {
        name: 'glint',
        at,
        dur: calm ? DURATION * 0.72 : spot.dur,
        pos,
        size: [(u: number) => streakQuad * g(u), (u: number) => streakQuad * 0.28 * g(u)],
        rot: baseRot,
        color: 'primary',
        color2: 'core',
        color3: 'accent',
        glow: soft ? 0.75 : 0,
        p: {
          rays: 2,
          reach: (u: number) => 0.96 * g(u),
          width: (u: number) => 0.15 * live(u),
          hub: (u: number) => 0.065 * g(u),
          pinch: 3.4,
          bloom: soft ? 0.7 : 0,
        },
      });
    }

    // A short point light at the bright flash.
    if (i === 1) {
      fx.light({
        name: 'glint',
        at,
        dur: calm ? DURATION * 0.6 : 0.4,
        color: 'core',
        intensity: (u: number) => (calm ? 0.22 * Math.sin(Math.PI * clamp01(u)) : 0.45 * strike(u, 0.12, 0.08)),
        radius: 2.4 * k * (badgeSize / 1.05),
        pos,
      });
    }
  });

  // ---- 4. Thread sparkles catching the light: a shallow 3D volume over the badge face.
  const sparkleCount = Math.round(sparkles * k);
  if (sparkleCount > 0) {
    fx.field({
      name: 'sparkles',
      sprite: 'flare',
      at: calm ? 0.16 : 0.10,
      emit: calm ? DURATION * 0.5 : 0.44,
      count: sparkleCount,
      life: calm ? [0.34, 0.52] : [0.16, 0.34],
      from3d: { shape: 'sphere', at: [0, 0, 0.06], r: 0.78 * scale },
      speed: [0, calm ? 0.08 : 0.2],
      drag: 3,
      size: [0.06 * k, 0.13 * k],
      aspect: [1.5, 3.0],
      rot: [0, Math.PI * 2],
      spin: [-1.2, 1.2],
      sizeOver: keys([0, 0], [0.18, 1], [0.68, 0.85], [1, 0]),
      alphaOver: fade(0.04, 0.3),
      color: ['core', 'accent', 'primary'],
      glow: soft ? 0.95 : 0.45,
      flow: { strength: 0.10, z: 0.09, scale: 0.45 },
    });
  }

  // ---- 5. Sunlit dust motes lifting off the threads in depth.
  const moteCount = Math.round(motes * k);
  if (moteCount > 0) {
    const origin: Vec3 = [0, 0, 0.10];
    fx.field({
      name: 'motes',
      sprite: 'mote',
      at: calm ? 0.14 : 0.10,
      emit: calm ? DURATION * 0.4 : 0.3,
      count: moteCount,
      life: calm ? [0.36, 0.5] : [0.38, 0.62],
      from3d: { shape: 'box', at: origin, w: 1.35 * scale, h: 1.35 * scale, d: 0.28 },
      dir: Math.PI / 2,
      spread: 0.9,
      tilt: 0.38,
      speed: [0.34 * k, calm ? 0.5 * k : 1.1 * k],
      gravity: -0.55 * k,
      gravityZ: 0.08,
      drag: 1.2,
      dragZ: 1.4,
      size: [0.04 * k, 0.085 * k],
      sizeOver: keys([0, 0.4], [0.2, 1], [0.8, 0.85], [1, 0]),
      alphaOver: fade(0.12, 0.5),
      color: ['core', 'primary', 'accent'],
      glow: soft ? 0.95 : 0.45,
      flow: { strength: 0.2, z: 0.15, scale: 0.5 },
    });
  }

  // ---- 6. A little camera lift and the sparkle of sunlight on thread.
  if (!calm) fx.feel({ at: SWEEP_AT + SWEEP_DUR * 0.5, zoom: 0.012, shake: 0.035 });
  fx.sound('sparkle', { at: calm ? 0.26 : Math.max(0.06, timeOf(cross(spots[0]!.uv)) + 0.02), volume: 0.34, pitch: 1.35 });
  fx.sound('chime', { at: calm ? 0.46 : Math.max(0.12, timeOf(cross(spots[1]!.uv))), volume: 0.5, pitch: 1.05 });
  fx.sound('sparkle', { at: calm ? 0.66 : Math.max(0.18, timeOf(cross(spots[2]!.uv)) + 0.02), volume: 0.36, pitch: 1.55 });
}

export default defineEffect({
  id: 'light.sunlit-badge-glint',
  title: 'Sunlit embroidered badge',
  category: 'light',
  use: 'Center on an embroidered badge, patch or emblem as a brief directional sun glint sweeps across its stitches and flashes off the raised threads.',
  find: {
    en: ['sunlight flashes on embroidered badge', 'sun glint on embroidered badge', 'sunlit embroidered badge', 'sunlight catching badge threads', 'embroidered badge sparkle', 'gold thread sun flash'],
    zh: ['阳光照在刺绣徽章上闪烁', '刺绣徽章闪耀阳光', '阳光闪烁徽章', '刺绣徽章反光', '刺绣徽章阳光高光'],
  },
  events: ['ui.confirm', 'ui.select', 'pickup.item', 'reward.big', 'achievement'],
  timing: 'once',
  duration: DURATION,
  extent: 1.8,
  extentMax: 2.2,
  kind: 'glints',
  objects: ['badge'],
  params: {
    badgeSize: { default: 1.12, min: 0.82, max: 1.35, about: 'Half-size of the round embroidered badge in units.' },
    stitches: { default: 40, min: 24, max: 64, about: 'Satin stitches around the badge border, rounded to a whole number.' },
    points: { default: 8, min: 5, max: 12, about: 'Points on the stitched star crest, rounded to a whole number.' },
    sweepWidth: { default: 0.42, min: 0.14, max: 0.72, about: 'Width of the diagonal sunlight band across the badge in badge radii.' },
    sweepTilt: { default: -30, min: -70, max: 70, about: 'Angle the sunlight sweeps across the badge in degrees; negative runs down to the right.' },
    glintSize: { default: 1, min: 0.55, max: 1.45, about: 'Reach of the star glint flash and its lens streak.' },
    spikeCount: { default: 8, min: 4, max: 12, about: 'Rays in each sun glint star, rounded to a whole number.' },
    sparkles: { default: 32, min: 8, max: 48, about: 'Small thread sparkles catching the light as it passes.' },
    motes: { default: 46, min: 0, max: 64, about: 'Sunlit dust motes lifting off the threads in depth; 0 for none.' },
  },
  variants: {
    bareGlint: {
      about: 'Only the sunlight band, star glints, sparkles and motes, for use over a game\'s own embroidered badge.',
      parts: { badge: { off: true } },
      params: { glintSize: 1.1, sparkles: 20, motes: 18 },
    },
    goldCeremony: {
      about: 'A rich gold-and-brown ceremonial badge with dense stitches, a twelve-point crest and a broad warm sweep.',
      colors: ['#ffd35a', '#7a3b12', '#fff1b8', '#fffbe8'],
      params: { stitches: 54, points: 12, glintSize: 1.25, motes: 52, sweepWidth: 0.54, sweepTilt: -38 },
    },
    quickFlicker: {
      about: 'A fast, sharp flicker with small needle rays, many thread sparkles and a narrow sweep.',
      speed: 1.45,
      params: { glintSize: 0.82, sparkles: 44, sweepWidth: 0.28, spikeCount: 6, stitches: 34, sweepTilt: -24 },
    },
    slowRoyal: {
      about: 'A slow, wide royal sweep across a big deep-crimson and gold badge with many motes.',
      colors: ['#ffc94a', '#5c1226', '#ff6a8a', '#fff3d6'],
      speed: 0.72,
      params: { badgeSize: 1.29, sweepWidth: 0.64, glintSize: 1.32, spikeCount: 10, points: 10, stitches: 56, motes: 56, sweepTilt: -22 },
    },
    paleSilver: {
      about: 'A quiet four-point icy silver flash over a cool blue-grey badge with few sparkles and light dust.',
      colors: ['#e8f2ff', '#4a5a78', '#9ad0ff', '#ffffff'],
      params: { spikeCount: 4, glintSize: 1.12, sweepWidth: 0.24, stitches: 28, points: 6, sparkles: 16, motes: 12 },
    },
  },
  build(fx) {
    panel(fx, false);
  },
  reduced(fx) {
    panel(fx, true);
  },
});
