import { clamp01, defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { meltPuddle } from '../../shapes/melt-puddle.ts';

const D = 2.6;
const smooth = (x: number): number => ease.smooth(clamp01(x));

type Params = 'branches' | 'spread' | 'reach' | 'girth' | 'twist' | 'streakWidth' | 'drips' | 'dripSize' | 'mist' | 'pool' | 'glints';

interface Bough {
  point: (s: number) => Vec3;
  width: number;
  phase: number;
  meltStart: number;
  meltEnd: number;
}

function freezeAndThaw(fx: Fx<Params>, calm: boolean): void {
  const { branches, spread, reach, girth, twist, streakWidth, drips, dripSize, mist, pool, glints } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const n = Math.max(2, Math.min(4, Math.round(branches)));

  const t = (u: number): number => u * D;
  // Ice branches frost outward quickly, then thaw from the tips toward the base.
  const grow = (u: number): number => (calm ? 1 : ease.outCubic(clamp01(t(u) / 0.3)));
  const meltCurve = (u: number, start: number, end: number): number => smooth((t(u) - start) / (end - start));
  const headOf = (start: number, end: number) => (u: number): number => Math.min(grow(u), 1 - meltCurve(u, start, end));

  // Main ice trunk, rooted at the origin.
  const trunkLen = reach * 0.78;
  const leanX = fx.rand.range(-0.15, 0.15);
  const leanZ = fx.rand.range(-0.17, 0.17);
  const phaseT = fx.rand.angle();
  const trunkPoint = (s: number): Vec3 => [
    leanX * trunkLen * s + twist * 0.2 * Math.sin(s * 6.2 + phaseT) * s,
    trunkLen * Math.pow(s, 0.94),
    leanZ * trunkLen * s + twist * 0.17 * Math.sin(s * 5.1 + phaseT * 1.6) * s,
  ];

  const boughs: Bough[] = [];
  const limbPoints: ((s: number) => Vec3)[] = [];
  const lanes: number[] = [];
  for (let i = 0; i < n; i += 1) {
    const lane = n === 1 ? 0 : (i / (n - 1)) * 2 - 1;
    const xLane = Math.abs(lane) < 0.05 ? 0.2 : lane;
    lanes.push(xLane);
    const zSign = i % 2 === 0 ? 1 : -1;
    const phase = fx.rand.angle();
    const joint = clamp01(0.26 + 0.36 * (i / Math.max(1, n - 1)) + fx.rand.range(-0.03, 0.03));
    const attach = trunkPoint(joint);
    const outX = spread * (xLane * fx.rand.range(0.74, 0.92) + fx.rand.range(-0.06, 0.06));
    const outZ = spread * zSign * fx.rand.range(0.42, 0.7) * (0.72 + 0.28 * Math.abs(lane));
    const tipY = reach * fx.rand.range(0.88, 1);
    const point = (s: number): Vec3 => {
      const bent = 1 - Math.pow(1 - s, 2.1);
      const knee = Math.sin(s * 6.4 + phase * 1.3) * Math.sin(Math.PI * s);
      return [
        attach[0] + outX * bent + twist * 0.34 * Math.sin(s * 8.5 + phase) * s,
        attach[1] + (tipY - attach[1]) * Math.pow(s, 0.84) + twist * 0.2 * knee,
        attach[2] + outZ * (1 - Math.pow(1 - s, 1.9)) + twist * 0.3 * Math.sin(s * 7.6 + phase * 0.7) * s,
      ];
    };
    limbPoints.push(point);
    boughs.push({
      point,
      width: girth * (0.86 - 0.14 * Math.abs(lane)),
      phase,
      meltStart: 0.56 + 0.06 * i + fx.rand.range(-0.03, 0.03),
      meltEnd: 2.0 + 0.08 * fx.rand.range(-0.5, 0.5),
    });
  }
  // A forked twig on every limb adds the crystalline twig silhouette.
  for (let i = 0; i < n; i += 1) {
    const parent = limbPoints[i] as (s: number) => Vec3;
    const lane = lanes[i] as number;
    const side = lane < -0.05 ? -1 : lane > 0.05 ? 1 : i % 2 === 0 ? -1 : 1;
    const zSign = i % 2 === 0 ? 1 : -1;
    const phase = fx.rand.angle();
    const base = parent(0.44 + 0.1 * fx.rand.range(0, 1));
    const tLen = spread * fx.rand.range(0.26, 0.38);
    const point = (s: number): Vec3 => [
      base[0] + side * tLen * (0.78 * s + 0.22 * s * s) + twist * 0.14 * Math.sin(s * 8 + phase) * s,
      base[1] + tLen * (0.5 * s + 0.36 * Math.sqrt(s)) + twist * 0.1 * Math.sin(s * 6 + phase) * Math.sin(Math.PI * s),
      base[2] + zSign * tLen * 0.5 * s + twist * 0.14 * Math.sin(s * 7 + phase * 1.2) * s,
    ];
    boughs.push({
      point,
      width: girth * 0.44,
      phase,
      meltStart: 0.48 + 0.05 * i + fx.rand.range(-0.03, 0.03),
      meltEnd: 1.88 + 0.07 * i,
    });
  }

  // The frozen bough itself: crusted ice bands that taper into crystal tips.
  fx.ribbon({
    name: 'ice', dur: D, segments: 16,
    path: trunkPoint, head: headOf(0.7, 2.16),
    width: girth * k * 1.12,
    taper: s => Math.pow(1 - s, 0.58) * (0.84 + 0.3 * Math.exp(-s * 10)),
    color: ['secondary', 'primary', 'accent'], glow: 0.35,
  });
  for (const b of boughs) {
    fx.ribbon({
      name: 'ice', dur: D, segments: 14,
      path: b.point, head: headOf(b.meltStart, b.meltEnd),
      width: b.width * k,
      taper: s => Math.pow(1 - s, 0.6) * (0.86 + 0.26 * Math.exp(-s * 10)),
      color: ['secondary', 'primary', 'accent'], glow: 0.35,
    });
  }

  // Meltwater streaks running down the thawing ice, from each tip back to the root.
  const runStreak = (src: (s: number) => Vec3, phase: number, start: number, baseRun: number, gapT: number, widthMul: number): void => {
    const run = baseRun * (calm ? 1.12 : 1);
    const total = run + gapT;
    const head = (u: number): number => smooth((t(u) - start) / run);
    const tail = (u: number): number => clamp01((t(u) - start - gapT) / run);
    const point = (s: number): Vec3 => {
      const p = src(1 - s);
      return [p[0] + girth * 0.26 * Math.sin(s * 9 + phase), p[1] + girth * 0.05, p[2] + girth * 0.45 + girth * 0.12 * Math.cos(s * 7 + phase)];
    };
    fx.ribbon({
      name: 'streaks', dur: D, segments: 14,
      path: point, head, tail,
      width: (u) => streakWidth * k * widthMul * (0.78 + 0.22 * Math.sin(Math.PI * clamp01((t(u) - start) / total))),
      taper: s => 0.55 + 0.45 * Math.sin(Math.PI * s),
      color: ['core', 'accent', 'primary'], glow: 0.8,
    });
  };
  runStreak(trunkPoint, fx.rand.angle(), 0.72, 1.15, 0.26, 1);
  for (let i = 0; i < Math.min(2, n); i += 1) {
    runStreak(limbPoints[i] as (s: number) => Vec3, fx.rand.angle(), 0.54 + 0.06 * i, 1.05 - 0.04 * i, 0.26, 0.9);
  }

  // Meltwater droplets shed through the branch volume and falling under gravity.
  const dripCount = Math.round(drips * fx.intensity);
  if (dripCount > 0) {
    const boxH = reach * 0.5;
    fx.field({
      name: 'drips', sprite: 'drop', at: 0.32, count: dripCount, emit: 1.42,
      life: [0.27, 0.43],
      from3d: { shape: 'box', w: spread * 1.7, h: boxH, d: spread * 1.15, at: [0, reach * 0.42 + boxH * 0.5, 0] },
      dir: -Math.PI / 2, spread: 0.34,
      speed: [0.05, 0.45],
      gravity: 7.5, drag: 0.05, gravityZ: 0,
      size: [dripSize * 0.72 * k, dripSize * 1.15 * k],
      aspect: [2.2, 3.4], rot: Math.PI / 2,
      color: ['core', 'accent', 'primary'],
      alphaOver: fade(0.12, 0.28), glow: 0.55,
    });
  }

  // Frost glints twinkling in the ice while it lasts.
  const glintCount = Math.round(glints * fx.intensity);
  if (glintCount > 0) {
    fx.field({
      name: 'glints', sprite: 'flare', at: 0.03, count: glintCount, emit: 1.35,
      life: [0.3, 0.52],
      from3d: { shape: 'sphere', r: reach * 0.3, at: [0, reach * 0.7, 0] },
      speed: 0, gravity: 0, drag: 0,
      size: [0.055 * k, 0.095 * k],
      color: ['core', 'accent', 'primary'],
      alphaOver: keys([0, 0], [0.25, 1], [0.62, 0.85], [1, 0]), glow: 1,
    });
  }

  // Cold vapour rising off the thawing ice.
  const wispCount = Math.round(mist * fx.intensity);
  if (wispCount > 0) {
    fx.field({
      name: 'mist', sprite: 'puff', at: 0.3, count: wispCount, emit: 1.25,
      life: [0.6, 0.8],
      from3d: { shape: 'box', w: spread * 1.5, h: reach * 0.55, d: spread * 1.0, at: [0, reach * 0.58, 0] },
      dir: Math.PI / 2, spread: 1.15,
      speed: [0.06, 0.28],
      gravity: -0.5, drag: 0.85, gravityZ: 0,
      size: [0.1 * k, 0.19 * k],
      color: ['secondary', 'primary', 'accent'],
      alpha: 0.55,
      alphaOver: keys([0, 0], [0.2, 1], [0.58, 0.8], [1, 0]), glow: 0.25,
    });
  }

  // The wet pool that spreads on the ground under the dripping bough.
  fx.shape(meltPuddle, {
    name: 'puddle', space: 'ground', pos: [0, 0], dur: D,
    size: [pool * k * 1.18, pool * k * 0.8],
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.06,
    alpha: keys([0, 0], [0.28, 0.9], [0.72, 0.85], [0.88, 0], [1, 0]),
    p: {
      grow: (u) => ease.out(clamp01((t(u) - 0.42) / 1.2)) * (1 - smooth((t(u) - 2.02) / 0.4)),
      ripple: calm ? 0.45 : 1,
      gloss: 1,
    },
  });

  fx.sound('sparkle', { at: 0.05, volume: 0.28, pitch: 1.3 });
  fx.sound('hiss', { at: 0.42, volume: 0.26, pitch: 1.1 });
  fx.sound('drip', { at: 0.95, volume: 0.42, pitch: 1.08 });
  fx.sound('drip', { at: 1.55, volume: 0.32, pitch: 0.94 });
}

export default defineEffect({
  id: 'ice.melting-branches',
  title: 'Ice branches melting in streaks',
  category: 'ice',
  use: 'Place at a frozen bough or ice-coated branch cluster as it thaws: meltwater streaks run down the ice limbs and drip into a wet pool on the ground.',
  find: {
    en: ['ice branches melting streaks', 'melting ice branches', 'thawing frozen bough', 'frost branches dripping', 'ice limbs meltwater streaks'],
    zh: ['冰枝融化', '冰树枝融水条纹', '冻枝融化滴水', '冰枝水流', '融化的冰枝'],
  },
  events: ['debuff.clear', 'spell.cast'],
  timing: 'once',
  duration: D,
  extent: 1.75,
  extentMax: 2.55,
  center: [0, 0.85],
  elemental: true,
  kind: 'branch',
  objects: [],
  params: {
    branches: { default: 3, min: 2, max: 4, about: 'Main ice limbs forking from the trunk.' },
    spread: { default: 1.15, min: 0.75, max: 1.55, about: 'Half-width the limbs fan out to.' },
    reach: { default: 1.85, min: 1.3, max: 2.35, about: 'Height of the highest ice limb tip.' },
    girth: { default: 0.26, min: 0.17, max: 0.34, about: 'Thickness of the ice trunk at its base.' },
    twist: { default: 0.24, min: 0.08, max: 0.42, about: 'How crooked and jagged the ice limbs bend.' },
    streakWidth: { default: 0.11, min: 0.06, max: 0.17, about: 'Width of a meltwater streak running down the ice.' },
    drips: { default: 46, min: 16, max: 80, about: 'Meltwater droplets shed from the thawing branches.' },
    dripSize: { default: 0.065, min: 0.035, max: 0.095, about: 'Half-size of a falling droplet.' },
    mist: { default: 12, min: 0, max: 24, about: 'Cold mist puffs rising off the thawing ice; 0 for none.' },
    pool: { default: 0.62, min: 0.4, max: 0.95, about: 'Radius of the wet meltwater pool on the ground.' },
    glints: { default: 20, min: 6, max: 34, about: 'Frost glints twinkling across the frozen ice.' },
  },
  variants: {
    quickThaw: {
      about: 'A fast warm-up with fat drops, broad streaks and little haze; pick it for a quick thaw.',
      speed: 1.28,
      params: { branches: 3, spread: 1.15, reach: 1.85, girth: 0.24, twist: 0.14, streakWidth: 0.16, drips: 78, dripSize: 0.09, mist: 3, pool: 0.68, glints: 8 },
      colors: ['#9ff0ff', '#3c78c8', '#ffffff', '#e8fbff'],
    },
    deepFrost: {
      about: 'A dense, thick-frozen bough glittering with frost that thaws slowly; pick it for heavy winter ice.',
      speed: 0.82,
      params: { branches: 4, spread: 1.45, reach: 2.2, girth: 0.33, twist: 0.38, streakWidth: 0.08, drips: 34, dripSize: 0.05, mist: 16, pool: 0.84, glints: 34 },
      colors: ['#d8f4ff', '#3d6fb8', '#9fe9ff', '#ffffff'],
    },
    thinBoughs: {
      about: 'A narrow bare pair of limbs with thin threads of meltwater and a wide pool; pick it for a sparse thaw.',
      params: { branches: 2, spread: 0.85, reach: 1.55, girth: 0.18, twist: 0.28, streakWidth: 0.065, drips: 60, dripSize: 0.045, mist: 10, pool: 0.95, glints: 12 },
      colors: ['#7fd8ff', '#245a9c', '#c8f8ff', '#f4fdff'],
    },
    steamingThaw: {
      about: 'A wide forking bough veiled in cold steam with slow heavy drops; pick it for a misty melt.',
      speed: 0.9,
      params: { branches: 4, spread: 1.5, reach: 1.75, girth: 0.28, twist: 0.18, streakWidth: 0.12, drips: 28, dripSize: 0.075, mist: 24, pool: 0.75, glints: 16 },
      parts: { glints: { off: true } },
    },
  },
  build(fx) { freezeAndThaw(fx, false); },
  reduced(fx) { freezeAndThaw(fx, true); },
});
