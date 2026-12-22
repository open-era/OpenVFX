import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Role } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';
import { featherStar } from '../../shapes/feather-star.ts';

/** Seconds the whole play lasts; everything is gone a little before the end. */
const DURATION = 3.2;
/** Seconds the finished stars take to shrink away. */
const OUT = 0.45;
/** Scale of the z spread of the floating volume. */
const DEPTH = 0.85;

/** Role triples for the feathers, in turn, so every main role paints a real share of the flock. */
const ROLE_SETS: readonly (readonly [Role, Role, Role])[] = [
  ['primary', 'secondary', 'core'],
  ['secondary', 'accent', 'core'],
  ['accent', 'primary', 'core'],
  ['primary', 'accent', 'core'],
];

type Param = 'feathers' | 'down' | 'spread' | 'featherSize' | 'drift' | 'turn' | 'transform' | 'twinkle';

type FState = { x: number; y: number; z: number; size: number; rot: number; morph: number; flare: number };

export default defineEffect({
  id: 'nature.feathers-to-stars',
  title: 'Floating feathers turn into stars',
  category: 'nature',
  use: 'Play in an open night sky or a quiet magical spot when floating feathers should drift, curl and turn into a shimmering cluster of stars.',
  find: {
    en: ['floating feathers turn into stars', 'feathers become stars', 'drifting feathers turn to starlight', 'feathers curl into stars', 'starlight feathers'],
    zh: ['漂浮的羽毛变成星星', '羽毛化作星光', '羽毛变成星星', '飘羽成星'],
  },
  events: ['pickup.item'],
  timing: 'once',
  duration: DURATION,
  extent: 1.85,
  extentMax: 2.7,
  kind: 'motes',
  objects: [],
  params: {
    feathers: { default: 8, min: 5, max: 11, about: 'Number of floating feathers that curl into stars.' },
    down: { default: 56, min: 20, max: 96, about: 'Loose down motes drifting through the air.' },
    spread: { default: 1.3, min: 0.9, max: 1.75, about: 'Half-size of the volume the feathers drift in.' },
    featherSize: { default: 0.36, min: 0.26, max: 0.45, about: 'Size of each feather and of the star it becomes.' },
    drift: { default: 0.22, min: 0.05, max: 0.45, about: 'Upward buoyancy of the floating feathers and down.' },
    turn: { default: 1, min: 0.65, max: 1.35, about: 'Seconds before the first feather starts turning into a star.' },
    transform: { default: 0.55, min: 0.32, max: 0.75, about: 'Seconds each feather takes to curl into a star.' },
    twinkle: { default: 1, min: 0.4, max: 1.6, about: 'Strength of each star twinkle and turn flare.' },
  },
  variants: {
    midnight: {
      about: 'Cool blue-white feathers drift wide and slow before becoming large, bright stars.',
      colors: ['#8fc8ff', '#3a4fa8', '#ffe8a8', '#f4fbff'], speed: 0.9,
      params: { feathers: 10, down: 60, spread: 1.55, featherSize: 0.34, drift: 0.15, turn: 1.15, transform: 0.7, twinkle: 1.35 },
    },
    goldfall: {
      about: 'Warm golden feathers turn quickly into a dense shower of amber stars.',
      colors: ['#ffb23a', '#c2531e', '#fff07a', '#fffbe6'], speed: 1.1,
      params: { feathers: 11, down: 82, spread: 1.35, featherSize: 0.32, drift: 0.38, turn: 0.72, transform: 0.42, twinkle: 1.5 },
    },
    gentleFew: {
      about: 'A small, calm handful of pale feathers turning into slow, soft stars.',
      colors: ['#b7ffd9', '#2f7f68', '#e8ffe0', '#f6fffb'], speed: 0.85,
      params: { feathers: 5, down: 20, spread: 1, featherSize: 0.36, drift: 0.1, turn: 1.28, transform: 0.72, twinkle: 0.6 },
    },
    roseDusk: {
      about: 'Deep rose and violet feathers with a lingering, twinkling star bloom.',
      colors: ['#ff7ab8', '#6a2a9a', '#ffd0e8', '#fff4fb'], speed: 1,
      params: { feathers: 9, down: 70, spread: 1.5, featherSize: 0.3, drift: 0.25, turn: 0.9, transform: 0.65, twinkle: 1.25 },
    },
  },
  build(fx) {
    const { feathers, down, spread, featherSize, drift, turn, transform, twinkle } = fx.p as Record<Param, number>;
    const D = DURATION;
    const k = Math.sqrt(fx.intensity);
    const density = fx.intensity;
    const calm = fx.reduced === true;
    const motion = calm ? 0.22 : 1;
    const shimmer = twinkle * (calm ? 0.4 : 1);
    const S = spread * k;
    const outAt = D - OUT;
    const fieldDur = D - OUT;
    const render = (t: number): number => 1 - ease.smooth(clamp01((t - outAt) / (OUT - 0.12)));
    const n = Math.max(5, Math.min(11, Math.round(feathers)));

    // The whole flock is laid out once in a box in space, scattered by the seed.
    const sx: number[] = [];
    const sy: number[] = [];
    const sz: number[] = [];
    const ph: number[] = [];
    const rot0: number[] = [];
    const spin: number[] = [];
    const baseScale: number[] = [];
    const turnAt: number[] = [];
    for (let i = 0; i < n; i++) {
      sx.push(fx.rand.range(-0.76, 0.76) * S);
      sy.push(fx.rand.range(-0.62, 0.48) * S);
      sz.push(fx.rand.range(-0.82, 0.82) * S * DEPTH);
      ph.push(fx.rand.range(0, TAU));
      rot0.push(fx.rand.range(0, TAU));
      spin.push(fx.rand.range(-0.42, 0.42));
      baseScale.push(fx.rand.range(0.82, 1.16));
      turnAt.push(turn + (i / Math.max(1, n - 1)) * 0.42 + fx.rand.range(0, 0.16));
    }

    // Floating feather at time t: sways and rises, then curls into a star with a bright flare.
    const stateAt = (i: number, t: number): FState => {
      const tStart = turnAt[i] as number;
      const raw = clamp01((t - tStart) / Math.max(0.05, transform));
      const m = ease.inOut(raw);
      const ms = ease.smooth(raw);
      const p0 = ph[i] as number;
      const sway = motion * (1 - 0.8 * ms);
      const rise = drift * 0.5 * t;
      const x = (sx[i] as number) + Math.sin(t * 0.9 + p0) * 0.1 * S * sway + Math.cos(t * 0.7 + p0 * 1.6) * 0.05 * S * sway;
      const y = (sy[i] as number) + rise + Math.sin(t * 1.1 + p0 * 1.3) * 0.09 * S * sway + 0.12 * S * ms;
      const z = (sz[i] as number) + Math.cos(t * 0.8 + p0 * 0.7) * 0.13 * S * sway;
      const flare = Math.exp(-Math.pow((t - tStart - transform * 0.55) / (0.13 + 0.08 * transform), 2)) * shimmer;
      const settle = ease.out(clamp01(t / 0.28));
      const out = render(t);
      const breathe = 1 + 0.07 * shimmer * ms * Math.sin(t * 3.1 + p0 * 2);
      const size = Math.max(0, featherSize * k * (baseScale[i] as number) * settle * out * (0.86 + 0.32 * ms) * (1 + 0.32 * flare) * breathe);
      const rot = (rot0[i] as number) + (spin[i] as number) * t * (1 - 0.65 * ms) + 0.5 * ms;
      return { x, y, z, size, rot, morph: m, flare };
    };

    // ---- Main subject: the floating feathers, each turning into a star in its place in the air.
    for (let i = 0; i < n; i++) {
      const roles = ROLE_SETS[i % ROLE_SETS.length] as readonly [Role, Role, Role];
      fx.shape(featherStar, {
        name: 'feathers',
        at: 0,
        dur: D,
        pos: (u) => {
          const s = stateAt(i, u * D);
          return [s.x, s.y, s.z];
        },
        facing: 'upright',
        size: (u) => stateAt(i, u * D).size,
        alpha: (u) => {
          const o = render(u * D);
          return o * o * o;
        },
        rot: (u) => stateAt(i, u * D).rot,
        color: roles[0],
        color2: roles[1],
        color3: roles[2],
        glow: 0.85,
        p: {
          morph: (u) => stateAt(i, u * D).morph,
          flare: (u) => stateAt(i, u * D).flare,
          bend: 0.55,
          glow: 0.7,
        },
      });
    }

    // ---- Loose down drifting through the same volume: planar from for the 2D view, flight depth in space.
    const downLife: [number, number] = [1.1, 1.7];
    fx.sprites({
      name: 'down',
      sprite: 'mote',
      count: Math.round(down * density),
      emit: Math.max(0.2, fieldDur - downLife[1]),
      life: downLife,
      from: { shape: 'box', at: [0, 0.04], w: 1.7 * S, h: 1.55 * S },
      flight: { from3d: { shape: 'sphere', at: [0, 0.04, 0], r: 0.85 * S }, tilt: 0.3, dragZ: 0.5, flowZ: 0.12 },
      speed: [0.02, 0.14],
      gravity: -drift,
      drag: 0.55,
      depthOffset: (p) => (p.r[3] - 0.5) * 0.7 * S * p.u,
      size: [0.04 * k, 0.075 * k],
      sizeOver: keys([0, 0], [0.16, 1], [0.76, 0.9], [1, 0]),
      alphaOver: keys([0, 0], [0.14, 1], [0.8, 0.95], [1, 0.3]),
      aspect: [1.2, 1.8],
      rot: [0, TAU],
      spin: [-0.6, 0.6],
      wobble: { amp: 0.06, freq: 1.5 },
      color: ['secondary', 'primary', 'accent', 'core'],
      glow: 0.7,
    });

    // ---- Sparkling stardust that blooms as the feathers turn.
    const glintAt = Math.max(0, turn * 0.75);
    const glintDur = Math.max(0.6, fieldDur - glintAt);
    const glintLife: [number, number] = [0.5, 0.95];
    fx.sprites({
      name: 'glints',
      sprite: 'flare',
      count: Math.round(n * 7 * density),
      at: glintAt,
      dur: glintDur,
      emit: Math.max(0.2, glintDur - glintLife[1]),
      life: glintLife,
      from: { shape: 'box', at: [0, 0.1], w: 1.8 * S, h: 1.6 * S },
      flight: { from3d: { shape: 'sphere', at: [0, 0.1, 0], r: 0.9 * S }, tilt: 0.25, dragZ: 0.8, flowZ: 0.1 },
      speed: [0.01, 0.08],
      gravity: -0.04,
      drag: 0.8,
      depthOffset: (p) => (p.r[3] - 0.5) * 0.5 * S * p.u,
      size: [0.035 * k, 0.07 * k],
      sizeOver: keys([0, 0], [0.18, 1], [0.7, 0.9], [1, 0]),
      alphaOver: keys([0, 0.35], [0.15, 1], [0.65, 0.85], [1, 0.3]),
      spin: [-1.2, 1.2],
      color: ['accent', 'primary', 'secondary', 'core'],
      glow: 0.95,
    });

    // ---- A single starburst behind the flock as the cluster lights up.
    const burstAt = Math.max(0, turn + 0.18);
    const burstDur = Math.max(0.45, Math.min(D - burstAt - 0.12, transform + 1.1));
    const burstSize = 1.02 * S;
    const burstRot = fx.rand.range(-0.4, 0.4);
    fx.shape(burst, {
      name: 'starburst',
      at: burstAt,
      dur: burstDur,
      pos: [0, 0.08 * S, 0],
      facing: 'upright',
      size: (u) => burstSize * (0.45 + 0.55 * ease.outCubic(u)),
      rot: (u) => 0.35 * u + burstRot,
      color: 'secondary',
      color2: 'accent',
      alpha: keys([0, 0], [0.12, 0.72], [0.55, 0.5], [1, 0]),
      glow: 0.9,
      p: { radius: 0.9, spikes: 8, sharp: 2.2, inner: 0.1, jitter: 0.4 },
    });

    fx.sound('sparkle', { at: Math.max(0, turn + 0.1), volume: 0.55 });
    fx.sound('chime', { at: Math.min(D - 0.8, turn + 0.42 + transform * 0.9), volume: 0.35 });
  },
});
