import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/index.ts';
import { metallicPaint } from '../../shapes/metallic-paint.ts';

const duration = 2.9;
const RIM = 0.92;

type Param = 'radius' | 'lobes' | 'bulge' | 'swirl' | 'spin' | 'gloss' | 'flakes' | 'drops' | 'pour';

// Low glossy heap of thick paint standing at the centre of the pool: radius against height in local units.
const HEAP: readonly Vec2[] = [[0.98, 0], [1.0, 0.02], [0.9, 0.07], [0.68, 0.115], [0.36, 0.145], [0, 0.155]];

function buildPaint(fx: Fx<Param>, calm: boolean): void {
  const { radius, lobes, bulge, swirl, spin, gloss, flakes, drops, pour } = fx.p as Record<Param, number>;
  const k = Math.sqrt(fx.intensity);
  const R = radius * k;
  const phase = fx.rand.angle();
  const turn = fx.rand.sign();
  const calmSpin = calm ? 0.35 : 1;
  const spinTurns = calmSpin * spin * 1.15;
  const pourEnd = clamp01(pour);
  const streamDur = duration * pourEnd;
  const streamTop = (1.42 + 0.28 * radius) * k;

  // The surface swirls fast while the paint spreads and slows to a standstill as it settles.
  const spinAt = (u: number) => phase + turn * spinTurns * TAU * ease.outCubic(clamp01(u));
  const settleAt = (u: number) => clamp01((u - pourEnd * 0.72) / 0.52);
  const sweepAt = keys([0, 0.02], [0.36, 0.14], [0.74, 0.88], [1, 1]);
  const poolGrow = keys([0, 0.06], [0.1, 0.62], [0.24, 0.92], [0.4, 1], [0.86, 1], [0.985, 0], [1, 0]);
  const poolSize = (u: number) => (R / RIM) * poolGrow(u);

  // ---- The pool lying on the floor: swirling brushed bands, then the glossy sheen that sweeps over it.
  const surface = { dur: duration, space: 'ground' as const, size: poolSize };
  const p = (layer: number) => ({
    rim: RIM, lobes, bulge, swirl, gloss, phase, layer,
    spin: spinAt, settle: settleAt, sweep: sweepAt,
  });
  fx.shape(metallicPaint, {
    ...surface, name: 'pool', pos: [0, 0, 0.006], color: 'primary', color2: 'secondary', color3: 'accent',
    glow: 0, p: p(0),
  });
  fx.shape(metallicPaint, {
    ...surface, name: 'sheen', pos: [0, 0, 0.012], color: 'core', color2: 'accent', color3: 'primary',
    glow: 0.24, p: p(1),
  });

  // ---- A raised glossy heap of thick paint settling in the middle of the pool.
  const heapGrow = keys([0, 0], [0.08, 0.35], [0.2, 0.78], [0.36, 0.98], [0.6, 1], [0.82, 0.94], [0.985, 0], [1, 0]);
  fx.mesh({
    name: 'pool', geometry: { kind: 'lathe', profile: HEAP, segments: 24 },
    pos: [0, 0, 0.012], rot: phase, size: (u: number) => R * 0.66 * heapGrow(u),
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.62, emissive: 0.2, fallback: 'none',
  });

  // ---- Swirl arms swept around the pool on the ground, slowing and sinking in as it levels.
  const arms = 3;
  for (let i = 0; i < arms; i++) {
    const start = phase + (i * TAU) / arms;
    const dirn = (i % 2 === 0 ? 1 : -1) * turn;
    const armTurns = (0.62 + 0.18 * i) * swirl;
    const inner = 0.16 + 0.07 * i;
    const outer = 0.94 - 0.09 * i;
    fx.ribbon({
      name: 'swirls', space: 'ground', dur: duration * 0.96, segments: 30,
      head: keys([0, 0], [0.2, 1], [1, 1]),
      tail: keys([0, 0], [0.48, 0], [0.95, 1], [1, 1]),
      width: (u: number) => 0.085 * k * keys([0, 0.7], [0.12, 1], [0.74, 1], [0.97, 0])(u),
      taper: (s: number) => Math.pow(Math.max(0, Math.sin(Math.PI * s)), 0.6),
      color: ['secondary', 'primary', 'accent'], glow: 0.22,
      path: (s: number, u: number): Vec3 => {
        const spread = ease.outCubic(clamp01(u / Math.max(0.3, pourEnd + 0.08)));
        const rad = R * (inner + (outer - inner) * Math.pow(s, 0.85)) * (0.18 + 0.82 * spread);
        const ang = start + dirn * (spinTurns * TAU * ease.outCubic(clamp01(u)) + s * armTurns * TAU);
        const z = 0.018 + 0.028 * (0.5 + 0.5 * Math.sin(s * 5.0 - u * 6.0 + phase));
        return [rad * Math.cos(ang), rad * Math.sin(ang), z];
      },
    });
  }

  // ---- The pour: a spiral ribbon of metallic paint descending from above into the pool.
  const streamTurns = 1.1 + 0.3 * swirl;
  const streamStart = phase + 1.7;
  fx.ribbon({
    name: 'stream', dur: streamDur, segments: 32,
    head: keys([0, 0], [0.34, 1], [1, 1]),
    tail: keys([0, 0], [0.58, 0], [0.98, 1], [1, 1]),
    width: (u: number) => 0.13 * k * keys([0, 0.6], [0.12, 1], [0.78, 1], [0.97, 0])(u),
    taper: (s: number) => Math.pow(Math.min(1, s * 2.2), 0.7) * (0.55 + 0.45 * s),
    color: ['primary', 'accent', 'core'], glow: 0.32,
    path: (s: number, u: number): Vec3 => {
      const ang = streamStart + turn * (s * streamTurns * TAU + u * 0.35 * TAU);
      const rad = 0.035 * k + 0.16 * R * Math.pow(1 - s, 1.25);
      const y = 0.02 + streamTop * (1 - s);
      return [rad * Math.cos(ang), y, rad * Math.sin(ang)];
    },
  });

  // ---- Metallic flakes drifting down through the air and settling into the paint.
  const flakeCount = Math.round(flakes * fx.intensity);
  if (flakeCount > 0) {
    fx.field({
      name: 'flakes', sprite: 'shard', at: 0, emit: duration * 0.55,
      count: flakeCount, life: [0.62, 0.88],
      from3d: { shape: 'box', at: [0, 1.0 * k, 0], w: 1.1 * R, h: 0.7 * k, d: 1.1 * R },
      dir: -Math.PI / 2, spread: 1.25, speed: [0.02 * k, 0.2 * k], drag: 0.7,
      gravity: 1.4 * k,
      flow: { strength: 0.1 * k, scale: 0.55, scroll: 1.2, z: 0.14 * k },
      size: [0.045 * k, 0.095 * k], aspect: [1, 1.9], spin: [-2.5, 2.5],
      sizeOver: keys([0, 0.8], [0.12, 1], [0.7, 1], [0.92, 0.25], [1, 0]),
      alphaOver: keys([0, 0.85], [0.1, 1], [0.75, 1], [0.93, 0.15], [1, 0]),
      color: ['core', 'accent', 'primary'], glow: 0.55,
    });
  }

  // ---- Heavy beads of paint falling from the pour and vanishing into the pool.
  const dropCount = Math.round(drops * fx.intensity);
  if (dropCount > 0) {
    fx.sprites({
      name: 'drops', sprite: 'mote', count: dropCount, emit: duration * pourEnd * 0.85,
      life: [0.62, 0.78],
      from: { shape: 'box', w: 1.1 * R, h: 0.14 * k, at: [0, 1.08 * k] },
      speed: [0.02 * k, 0.26 * k], drag: 0.6, gravity: 2.8 * k,
      size: [0.065 * k, 0.13 * k], aspect: [1.1, 1.5], rot: 'velocity',
      sizeOver: (u: number) => 0.86 + 0.3 * u,
      alphaOver: keys([0, 0.85], [0.12, 1], [0.72, 1], [0.92, 0.12], [1, 0]),
      color: ['primary', 'accent', 'core'], glow: 0.28,
      depthOffset: (pt) => (pt.r[3] - 0.5) * 1.0 * R,
    });
  }

  fx.sound('splash', { at: duration * 0.08, volume: 0.26, pitch: 0.78 });
  fx.sound('bubble', { at: duration * 0.34, volume: 0.15, pitch: 0.82 });
  fx.sound('shimmer', { at: duration * 0.62, volume: 0.22, pitch: 1.02 });
  fx.sound('drip', { at: duration * 0.46, volume: 0.16, pitch: 1.15 });
}

export default defineEffect({
  id: 'liquid.metallic-paint-settle',
  title: 'Metallic paint settling at bottom',
  category: 'liquid',
  use: 'Place on the floor of a vat or drain where metallic paint pours down, swirls and settles into a glossy pool at the bottom.',
  find: {
    en: ['metallic paint settling at bottom', 'metallic paint settling', 'metal paint pour', 'glittering paint pool', 'metallic paint swirl', 'silver paint settling'],
    zh: ['金属漆沉入底部', '金属颜料沉淀', '金属漆沉降', '金属漆汇聚', '闪亮油漆倒入', '金属漆流平'],
  },
  events: ['water.splash'],
  timing: 'once', duration,
  elemental: true,
  center: [0, 0.25], extent: 1.6, extentMax: 1.8,
  kind: 'liquid', objects: [],
  params: {
    radius: { default: 1.1, min: 0.8, max: 1.42, about: 'Radius of the settled pool of metallic paint.' },
    lobes: { default: 8, min: 5, max: 13, about: 'Number of soft lobes around the pool edge.' },
    bulge: { default: 0.1, min: 0.05, max: 0.15, about: 'How far the lobes push the pool edge outward.' },
    swirl: { default: 1, min: 0.55, max: 1.7, about: 'How tightly the metallic bands twist across the pool.' },
    spin: { default: 1, min: 0.4, max: 2, about: 'Turns the surface bands and swirl arms make before resting.' },
    gloss: { default: 1, min: 0.5, max: 1.6, about: 'Width and brightness of the glint sweeping over the paint.' },
    flakes: { default: 260, min: 0, max: 520, about: 'Number of metallic flakes settling through the air; 0 for none.' },
    drops: { default: 10, min: 0, max: 20, about: 'How many heavy drops fall into the pool; 0 for none.' },
    pour: { default: 0.42, min: 0.22, max: 0.62, about: 'Fraction of the play the paint keeps pouring before it settles.' },
  },
  variants: {
    mercury: {
      about: 'A bright cold silver pour with tight fast swirls and a narrow glint.',
      colors: ['#c8d4ff', '#2c3566', '#7ff1ff', '#ffffff'],
      params: { swirl: 1.5, spin: 1.7, gloss: 1.35, flakes: 190, radius: 1.02, lobes: 10 },
    },
    goldPour: {
      about: 'A broad warm gold spill with a long pour, fat lobes and heavy drops.',
      colors: ['#ffcf4d', '#8f3c12', '#fff09c', '#fffbe8'],
      params: { radius: 1.32, lobes: 11, bulge: 0.145, drops: 17, gloss: 0.82, pour: 0.56 },
    },
    slowSettle: {
      about: 'A thick slow paint that keeps swirling long after the pour stops.',
      speed: 0.78,
      params: { pour: 0.58, spin: 0.72, radius: 1.3, gloss: 0.68, flakes: 360, drops: 13 },
    },
    dustFlurry: {
      about: 'A quick pour under a dense flurry of tiny metallic flakes.',
      speed: 1.28,
      params: { flakes: 500, drops: 20, swirl: 1.62, pour: 0.28, radius: 0.9, gloss: 1.45 },
    },
  },
  build(fx) { buildPaint(fx, false); },
  reduced(fx) { buildPaint(fx, true); },
});
