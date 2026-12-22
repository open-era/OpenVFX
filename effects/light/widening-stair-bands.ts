import { clamp01, defineEffect } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { glow } from '../../shapes/basic.ts';

const duration = 2.6;

const smooth = (x: number): number => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};

function stairBands(calm: boolean) {
  return function build(fx: Fx) {
    const { steps, span, rise, thickness, widen, climb, glints, pool } = fx.p as Record<
      'steps' | 'span' | 'rise' | 'thickness' | 'widen' | 'climb' | 'glints' | 'pool',
      number
    >;
    const N = Math.max(2, Math.round(steps));
    const k = Math.sqrt(fx.intensity);
    const spanK = span * k;
    const riseK = rise * k;
    const runK = riseK * 0.8;
    const thickK = thickness * k;
    const phase = fx.rand.range(0, Math.PI * 2);
    const warm = (part: string): 'primary' | 'gold' => (fx.recoloured(part) || fx.look.element ? 'primary' : 'gold');

    // The whole staircase opens quickly and vanishes at the tail: widths shrink to nothing and alphas fall to zero by
    // the last frames, so no ribbon lingers as a ghost in the flat themes.
    const open = (u: number) => smooth((u - 0.035) / 0.15) * (1 - smooth((u - 0.82) / 0.17));
    const fade = (u: number) => 1 - smooth((u - 0.85) / 0.14);
    const climbSpan = calm ? 0.16 : 0.72 * climb;
    const arrive = (t: number) => (u: number) => smooth((u - (0.03 + climbSpan * t)) / (calm ? 0.16 : 0.11));
    const pulse = (u: number, t: number) =>
      1 + (calm ? 0.025 : 0.07) * Math.sin(phase + Math.PI * 2 * ((calm ? 0.6 : 2.4) * u + 0.37 * t));

    // Light spilled onto the floor at the foot of the stairs: the only mark lying on the ground.
    fx.shape(glow, {
      name: 'pool', space: 'ground', pos: [0, 0.06, 0.015],
      size: (u: number) => spanK * pool * 0.42 * open(u),
      color: 'secondary', color2: warm('pool'), alpha: 1, glow: 0.45,
      p: { radius: 0.96, power: 2 },
    });

    for (let i = 0; i < N; i += 1) {
      const t = N > 1 ? i / (N - 1) : 0;
      const y = (i + 1) * riseK;
      const z = -i * runK;
      const spanI = spanK * (0.92 + 0.22 * t);
      const thick = thickK * (1 + widen * t);
      const born = 0.03 + climbSpan * t;
      const arriveI = arrive(t);
      // The fixed stair trim (the object the light climbs): a stone riser face under each nosing, receding upstairs.
      fx.ribbon({
        name: 'stairs', dur: duration,
        path: (s: number) => [-spanK * 0.94 + 2 * spanK * 0.94 * s, y - riseK * 0.5, z],
        width: (u: number) => riseK * 0.92 * open(u) * (1 + (calm ? 0 : 0.05) * Math.sin(phase + Math.PI * 2 * (1.6 * u + t * 0.5))),
        taper: () => 1,
        color: ['secondary', 'secondary', 'primary', 'secondary', 'secondary'],
        alpha: fade, glow: 0.06, segments: 6,
      });
      // The golden band on the fixed nosing: higher bands are wider across and thicker, and each opens as the front
      // of light climbs to it, swelling a little further while it lingers.
      fx.ribbon({
        name: 'bands', dur: duration,
        path: (s: number) => [-spanI + 2 * spanI * s, y + 0.01, z + 0.06],
        width: (u: number) => thick * open(u) * arriveI(u) * (1 + 0.22 * smooth((u - born) / 0.5)) * pulse(u, t),
        taper: (s: number) => 0.74 + 0.26 * Math.sin(Math.PI * s),
        color: ['accent', warm('bands'), 'core', warm('bands'), 'accent'],
        alpha: fade, glow: 0.58, segments: 8,
      });
    }

    // Golden glints caught in the stair volume: they drift sideways along the step edges, lifting as they fade.
    const totalH = N * riseK;
    const totalD = Math.max(0.12, (N - 1) * runK);
    const life: readonly [number, number] = calm ? [0.6, 1.0] : [0.55, 0.95];
    const at = 0.04;
    const emit = Math.min(duration * (climbSpan + 0.02), duration - 0.08 - life[1] - at);
    fx.field({
      name: 'glints', sprite: 'spark', at, emit: Math.max(0.08, emit),
      count: Math.max(1, Math.round(glints * fx.intensity)),
      life,
      from3d: { shape: 'box', w: spanK * 1.52, h: totalH * 0.92, d: Math.max(0.16, totalD + 0.28), at: [0, totalH * 0.5, -totalD * 0.5] },
      dir: 0, spread: calm ? 0.1 : 0.16, tilt: 0.06,
      speed: calm ? [0.12 * k, 0.3 * k] : [0.28 * spanK, 0.6 * spanK],
      drag: 0.9, gravity: calm ? -0.35 * k : -1.05 * k,
      size: [0.024 * k, 0.052 * k], aspect: [1.8, 3.2], rot: 'velocity',
      sizeOver: (u: number) => 0.6 + 0.4 * Math.sin(Math.PI * clamp01(u)),
      alphaOver: (u: number) => Math.sin(Math.PI * clamp01(u)) ** 0.7,
      color: [warm('glints'), 'accent', 'core'],
      glow: 0.9,
      flow: { strength: calm ? 0.1 : 0.32, scale: 0.6, scroll: calm ? 0.4 : 1.2, z: 0.25 },
    });

    fx.light({
      name: 'pool', color: warm('pool'), radius: 2.8 * k, pos: [0, 0.16, 0.1],
      intensity: (u: number) => 1.5 * open(u),
    });
    fx.light({
      name: 'bands', color: warm('bands'), radius: 3.0 * k, pos: [0, totalH, -(N - 1) * runK - 0.05],
      intensity: (u: number) => 2.4 * open(u) * arrive(1)(u),
    });

    fx.sound('rise', { at: 0.08, volume: 0.28 });
    fx.sound('shimmer', { at: duration * 0.42, volume: 0.2 });
  };
}

export default defineEffect({
  id: 'light.widening-stair-bands',
  title: 'Golden light bands widening upstairs',
  category: 'light',
  use: 'Place at the foot of a staircase when a golden light climbs the steps, widening its band on every higher step and shimmering along the fixed stair trim.',
  find: {
    en: [
      'golden light bands widening upstairs',
      'light climbing stairs',
      'golden stair trim shimmer',
      'widening warm bands up a staircase',
      'stairs lighting up one step at a time',
    ],
    zh: ['金色光带沿楼梯变宽', '光芒上楼', '楼梯踏步流光', '逐级变宽的金色光带'],
  },
  events: ['level.start', 'checkpoint'],
  timing: 'once',
  duration,
  extent: 1.85,
  extentMax: 2.32,
  center: [0, 1.35],
  kind: 'sweep',
  objects: ['stairs'],
  elemental: true,
  params: {
    steps: { default: 5, min: 3, max: 6, about: 'Number of steps the light climbs, rounded to whole steps.' },
    span: { default: 1.35, min: 1, max: 1.75, about: 'Half-width of the lowest band across the stair.' },
    rise: { default: 0.4, min: 0.3, max: 0.5, about: 'Height of each step and how far back it climbs.' },
    thickness: { default: 0.16, min: 0.1, max: 0.24, about: 'Thickness of the lowest golden band.' },
    widen: { default: 1.3, min: 0.5, max: 2.4, about: 'How much thicker each higher band becomes than the lowest.' },
    climb: { default: 0.58, min: 0.35, max: 0.8, about: 'Share of the play the light takes to climb from the foot to the top step.' },
    glints: { default: 80, min: 24, max: 160, about: 'Number of golden glints shimmering along the steps.' },
    pool: { default: 0.75, min: 0.4, max: 1.2, about: 'Size of the warm light pool spilled on the floor at the foot.' },
  },
  variants: {
    dawn: {
      about: 'Soft amber-pink bands widen slowly up a broad four-step flight with only a few glints.',
      colors: ['#ffb45c', '#93405e', '#ff7f60', '#fff0cc'],
      params: { steps: 4, span: 1.55, rise: 0.42, thickness: 0.2, widen: 1.7, climb: 0.72, glints: 44, pool: 0.95 },
      speed: 0.85,
    },
    overlay: {
      about: 'Thin cyan bands climb an existing staircase with the stone steps left out.',
      objects: false,
      colors: ['#33ffe0', '#2f6fe0', '#a8fffb', '#f0ffff'],
      params: { span: 1.5, thickness: 0.12, widen: 0.9, climb: 0.45, glints: 96 },
      speed: 1.15,
    },
    grand: {
      about: 'Six tall steps carry thick blazing gold bands that climb fast under a dense shimmer.',
      colors: ['#ffcf3a', '#c46a20', '#ff9c2c', '#fff6cf'],
      params: { steps: 6, span: 1.55, rise: 0.46, thickness: 0.22, widen: 1.6, climb: 0.42, glints: 130, pool: 0.9 },
    },
    quiet: {
      about: 'A narrow, slow violet flight with thin bands and a sparse shimmer of glints.',
      colors: ['#b58cff', '#4e3aa8', '#e28bff', '#f3ecff'],
      params: { steps: 4, span: 1.05, rise: 0.36, thickness: 0.13, widen: 1, climb: 0.78, glints: 30, pool: 0.5 },
      speed: 0.8,
    },
  },
  build: stairBands(false),
  reduced: stairBands(true),
});
