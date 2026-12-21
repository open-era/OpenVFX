import { clamp01, defineEffect, ease, keys, materialShape } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { burst, disc } from '../../shapes/basic.ts';
import { billow } from '../../shapes/matter.ts';
import { clayDustRing, clayPipeHalf, cutStreak } from '../../shapes/clay-pipe-cut.ts';

type Params = 'length' | 'radius' | 'spread' | 'thickness' | 'cutTime' | 'tilt' | 'sag' | 'twang' | 'crumbs' | 'grit';

const DURATION = 1.8;

/**
 * Shared builder for the normal and reduced-motion plays. A soft clay pipe lies on the ground along the x axis; a
 * taut vertical wire drops through its hollow centre, cutting it in two, and the two cut halves slide apart and tip
 * open about their outer ends while clay chunks, grains and a dust cloud fly from the cut in depth.
 */
function paint(fx: Fx<Params>, calm: boolean): void {
  const { length, radius, spread, thickness, cutTime, tilt, sag, twang, crumbs, grit } = fx.p;
  const D = fx.duration;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const R = radius * k;
  const h = (length * k) / 4;
  const gap = spread * k;
  const tc = cutTime;
  const sepDur = 0.62;
  const yTop = 2 * R + 0.95 * k;
  const tExit = (tc * yTop) / Math.max(0.001, yTop - R);
  const fadeA = D - 0.62;
  const fadeB = D - 0.10;
  const phase = fx.rand.range(0, 1);
  const swing = fx.rand.range(0.85, 1.15);
  const tiltK = calm ? 0.6 : 1;
  const gapK = calm ? 0.85 : 1;
  const twangK = calm ? 0.3 : 1;

  const sepAt = (t: number): number => ease.outCubic(clamp01((t - tc) / sepDur));
  const openAt = (t: number): number => clamp01((t - tc) / 0.10);
  const tipAt = (t: number): number => Math.max(0, yTop * (1 - clamp01(t / tExit)));
  const twangAt = (t: number): number => {
    if (t <= tc) return 0;
    const dt = t - tc;
    return twangK * twang * 0.13 * Math.exp(-3.2 * dt) * Math.sin(dt * 26 * swing);
  };
  const wireX = (s: number, t: number): number => Math.sin(Math.PI * s) * twangAt(t);
  const pipeAlpha = keys([0, 1], [fadeA / D, 1], [fadeB / D, 0], [1, 0]);

  // 1. Dust laid on the ground under the cut, spreading outward as the pipe opens.
  fx.shape(clayDustRing, {
    name: 'groundDust',
    space: 'ground',
    at: tc,
    dur: 0.95,
    pos: [0, 0],
    size: [
      (u) => R * 1.85 * (0.5 + 0.6 * ease.outCubic(u)),
      (u) => R * 1.05 * (0.5 + 0.6 * ease.outCubic(u)),
    ],
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    glow: soft ? 0.22 : 0,
    alpha: keys([0, 0], [0.08, 1], [0.55, 0.9], [1, 0]),
    p: { radius: (u) => 0.36 + 0.48 * ease.outCubic(u), width: 0.085, rag: 0.55, phase, grain: 1 },
  });

  // 2. The cloud of pale clay dust rising from the cut, a volume with an ordinary billow fallback.
  const dustStart = Math.max(0, tc - 0.04);
  const dustDur = Math.min(1.05, D - dustStart - 0.03);
  fx.volume({
    name: 'dust',
    fallback: billow,
    at: dustStart,
    dur: dustDur,
    pos: (u) => [0, R + 0.06 * k + 0.40 * k * ease.outCubic(u)],
    size: [
      (u) => R * (0.42 + 0.52 * ease.outCubic(u)),
      (u) => R * (0.34 + 0.46 * ease.outCubic(u)),
    ],
    thickness: 0.85,
    density: (u) => 1.05 * keys([0, 0.25], [0.16, 1], [0.6, 0.72], [1, 0])(u),
    turbulence: 0.9,
    flow: 0.5,
    ...materialShape('earth'),
    alpha: keys([0, 0], [0.1, 1], [0.66, 0.85], [1, 0]),
    glow: soft ? 0.12 : 0,
    p: { age: (u) => u, light: (u) => 2.3 * (1 - 0.35 * u), relief: 1 },
  });

  // 3. The clay pipe, two halves lying on the ground: their outer bottom corners stay on the floor as the cut
  //    ends slide apart and tip open.
  const S = h * 1.14 + R * 0.16;
  const H = R * 1.7;
  const half = (side: -1 | 1): void => {
    fx.shape(clayPipeHalf, {
      name: 'pipe',
      size: [S, H],
      pos: (u): Vec2 => {
        const th = tilt * tiltK * sepAt(u * D);
        const g = gap * gapK * sepAt(u * D);
        return [side * (g + h * Math.cos(th)), R * Math.cos(th) + h * Math.sin(th)];
      },
      rot: (u) => -side * tilt * tiltK * sepAt(u * D),
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      glow: soft ? 0.12 : 0,
      alpha: pipeAlpha,
      p: {
        radius: R,
        half: h,
        dir: -side,
        open: (u) => openAt(u * D),
        sag,
        lip: 0.42,
        hollow: 0.58,
        grain: 1,
        phase,
      },
    });
  };
  half(-1);
  half(1);

  // 4. Clay chunks tumbling off the cut in three dimensions, falling under gravity.
  const crumbCount = Math.round(crumbs * fx.intensity);
  if (crumbCount > 0) {
    const flight = 0.62;
    const crumbSize = keys([0, 1], [0.14, 1], [0.72, 0.8], [0.94, 0]);
    fx.mesh({
      name: 'crumbs',
      geometry: 'chunks',
      count: crumbCount,
      at: tc,
      dur: flight,
      size: (u) => 0.088 * k * crumbSize(u),
      pos: [0, 0, R],
      radius: R * 0.36,
      speed: 1.5 * k,
      lift: 1.9 * k,
      gravity: 5.0,
      drag: 0.9,
      spin: 7,
      variation: 0.55,
      color: 'accent',
      color2: 'primary',
      color3: 'secondary',
      rim: 0.35,
      emissive: 0.1,
      alpha: 1,
      fallback: {
        shape: disc,
        spec: {
          at: tc,
          dur: flight,
          pos: [0, R],
          size: (u) => 0.15 * k * crumbSize(u),
          color: 'accent',
          color2: 'primary',
          glow: soft ? 0.2 : 0,
          p: { radius: 0.62, hole: -0.1, bloom: 0 },
        },
      },
    });
  }

  // 5. Fine clay grit sprayed from the cut in a sphere of depth, falling and cooling.
  const gritCount = Math.round(grit * fx.intensity);
  if (gritCount > 0) {
    fx.field({
      name: 'grit',
      sprite: 'shard',
      count: gritCount,
      at: tc,
      life: [0.3, 0.62],
      from3d: { shape: 'sphere', at: [0, R, 0], r: R * 0.42 },
      speed: [0.65 * k, 2.6 * k],
      gravity: 2.4,
      drag: 2.2,
      size: [0.028 * k, 0.058 * k],
      aspect: [1.1, 1.7],
      sizeOver: keys([0, 0.7], [0.16, 1], [0.68, 0.85], [1, 0]),
      color: ['accent', 'primary', 'secondary'],
      alphaOver: keys([0, 0], [0.1, 1], [0.62, 0.85], [1, 0]),
      glow: soft ? 0.25 : 0,
    });
  }

  // 6. The taut wire pulled down through the pipe, then left humming across the gap.
  fx.ribbon({
    name: 'wire',
    dur: D,
    width: (u) => thickness * k * keys([0, 0], [0.03, 1], [Math.min(0.6, tExit / D + 0.05), 1], [fadeA / D, 1], [fadeB / D, 0], [1, 0])(u),
    color: ['core', 'accent', 'core'],
    glow: soft ? 0.95 : 0.3,
    alpha: keys([0, 1], [fadeA / D, 1], [fadeB / D, 0], [1, 0]),
    segments: 28,
    path: (s, u): Vec2 => {
      const t = u * D;
      const low = tipAt(t);
      return [wireX(s, t) * 0.85, low + (yTop - low) * s];
    },
  });

  // 7. The flash and hot seam where the wire slices the clay, a spark at the leading tip, and a brief light.
  fx.shape(cutStreak, {
    name: 'glint',
    at: Math.max(0, tc - 0.02),
    dur: 0.34,
    pos: [0, R],
    size: (u) => R * (0.62 + 0.55 * ease.outCubic(u)),
    color: 'core',
    color2: 'accent',
    glow: soft ? 0.9 : 0.2,
    alpha: keys([0, 0.15], [0.12, 1], [0.55, 0.85], [1, 0]),
    p: { width: 0.13, glow: 1 },
  });
  fx.shape(burst, {
    name: 'glint',
    at: tc,
    dur: 0.24,
    pos: [0, R],
    size: (u) => R * (0.55 + 1.05 * ease.outCubic(u)),
    color: 'core',
    color2: 'accent',
    glow: soft ? 0.9 : 0.2,
    alpha: keys([0, 1], [0.45, 0.85], [1, 0]),
    p: { radius: 0.85, spikes: 7, sharp: 1.6, inner: 0.16, jitter: 0.5 },
  });
  fx.shape(disc, {
    name: 'glint',
    size: R * 0.36,
    pos: (u) => [0, tipAt(u * D)],
    color: 'accent',
    color2: 'core',
    glow: soft ? 0.95 : 0.25,
    alpha: keys([0, 1], [tExit / D, 1], [(tExit + 0.08) / D, 0], [1, 0]),
    p: { radius: 0.55, hole: -0.1, bloom: 0.5 },
  });
  fx.light({
    name: 'glint',
    at: tc,
    dur: 0.42,
    color: 'core',
    radius: R * 3.1,
    intensity: keys([0, 0], [0.12, 1.1], [1, 0]),
    pos: [0, R],
  });

  fx.feel({ at: tc, shake: 0.13 });
  fx.sound('slash', { at: 0, pitch: 1.25, volume: 0.35 });
  fx.sound('hit', { at: tc, pitch: 1.35, volume: 0.6 });
  fx.sound('pop', { at: tc + 0.05, pitch: 0.9, volume: 0.28 });
}

export default defineEffect({
  id: 'earth.clay-pipe-wire-cut',
  title: 'Wire cutting clay pipe',
  category: 'earth',
  use: 'Place at the middle of a horizontal soft clay pipe when a taut wire drops through it, splits it in two and separates the cut ends.',
  find: {
    en: [
      'wire cuts through clay pipe',
      'taut wire slicing clay tube',
      'clay pipe cut in two',
      'wire slicing pottery pipe',
      'soft clay tube split apart',
    ],
    zh: ['钢丝切穿陶土管', '细线割开泥管', '陶管被钢丝切开', '黏土管切成两段'],
  },
  events: ['break.stone', 'hit.heavy'],
  timing: 'once',
  duration: DURATION,
  center: [0, 0.62],
  extent: 2.4,
  extentMax: 3.1,
  kind: 'cord',
  objects: ['pipe'],
  params: {
    length: { default: 3.0, min: 2.2, max: 3.4, about: 'Full length of the clay pipe in units.' },
    radius: { default: 0.5, min: 0.4, max: 0.68, about: 'Outer radius of the clay pipe.' },
    spread: { default: 0.62, min: 0.3, max: 1.05, about: 'How far each cut half slides apart after the wire passes.' },
    thickness: { default: 0.072, min: 0.04, max: 0.12, about: 'Thickness of the taut wire.' },
    cutTime: { default: 0.42, min: 0.24, max: 0.62, about: 'Seconds for the wire to drop to the pipe axis and cut it.' },
    tilt: { default: 0.15, min: 0, max: 0.32, about: 'Outward tilt of each half about its outer end, in radians; 0 keeps both level.' },
    sag: { default: 0.8, min: 0.1, max: 1.5, about: 'How far the soft cut lip droops.' },
    twang: { default: 1, min: 0.2, max: 1.9, about: 'Vibration of the taut wire after it cuts.' },
    crumbs: { default: 14, min: 0, max: 32, about: 'Clay chunks flung from the cut; 0 for none.' },
    grit: { default: 34, min: 0, max: 76, about: 'Fine clay grains sprayed from the cut; 0 for none.' },
  },
  variants: {
    terracotta: {
      about: 'A heavy burnt-orange pottery pipe that splits slowly into thick, soft halves and heavy crumbs.',
      colors: ['#c76035', '#68291f', '#ffce88'],
      params: { radius: 0.66, length: 2.9, spread: 0.72, sag: 1.1, crumbs: 22, grit: 26, tilt: 0.1 },
      speed: 0.85,
    },
    wetClay: {
      about: 'Pale wet clay pipe whose soft cut ends sag and peel far apart under a slim wire.',
      colors: ['#9aa6b2', '#33404e', '#e7f0f7'],
      params: { radius: 0.52, length: 2.55, spread: 0.88, tilt: 0.27, sag: 1.45, thickness: 0.05, crumbs: 8, grit: 22, twang: 1.5 },
      speed: 0.9,
    },
    snapCut: {
      about: 'A fast wire snap that cracks the pipe open at once in a wide burst of chunks and grit.',
      params: { cutTime: 0.25, spread: 0.96, tilt: 0.22, thickness: 0.1, crumbs: 30, grit: 70, twang: 1.8, sag: 0.55 },
      speed: 1.15,
    },
    bare: {
      about: 'Only the taut wire, cut glint, clay dust and debris, for a game that draws its own pipe.',
      parts: { pipe: { off: true } },
      params: { spread: 0.8, crumbs: 20, grit: 46 },
    },
  },
  build(fx) {
    paint(fx, false);
  },
  reduced(fx) {
    paint(fx, true);
  },
});
