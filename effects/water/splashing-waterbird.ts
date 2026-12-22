import { clamp01, defineEffect, ease, keys, TAU, type Fx, type Vec3 } from '../../core/index.ts';
import { lakeWake, waterbirdBody, waterbirdWing } from '../../shapes/splashing-waterbird.ts';

type Controls = 'reach' | 'girth' | 'beat' | 'skips' | 'count' | 'throw' | 'wake' | 'sheet';

const DURATION = 1.9;
const U_IN = 0.10;
const U_OUT = 0.72;

const ss = (x: number): number => ease.smooth(clamp01(x));

function scene(fx: Fx<Controls>, calm: boolean) {
  const { reach, girth, beat, skips, count, throw: fling, wake, sheet } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const n = Math.max(2, Math.round(skips));
  const g = girth;
  const R = reach;
  const kick = calm ? 0.4 : 1;
  const flapPhase = fx.rand.angle();
  const t = (u: number): number => u * DURATION;

  const xAt = (u: number): number => R * (-1 + 2 * u);
  const phaseAt = (u: number): number => Math.max(0, Math.min(n, ((u - U_IN) / (U_OUT - U_IN)) * n));
  const dipAt = (u: number): number => 0.5 - 0.5 * Math.cos(TAU * phaseAt(u));
  const enterAt = (u: number): number => (u < U_IN ? ((U_IN - u) / U_IN) ** 2 * 0.5 * g : 0);
  const leaveAt = (u: number): number => (u > U_OUT ? ((u - U_OUT) / (1 - U_OUT)) ** 1.4 * 0.95 * g : 0);
  const yAt = (u: number): number => 0.30 * g + 0.05 + g * 0.14 * (1 - dipAt(u)) + enterAt(u) + leaveAt(u);
  const pitch = (u: number): number => -0.17 * Math.sin(TAU * phaseAt(u)) + 0.22 * (u > U_OUT ? ((u - U_OUT) / (1 - U_OUT)) ** 1.2 : 0);
  const show = (u: number): number => ss(u / 0.06) * (1 - ss((u - 0.94) / 0.06));
  const wingAngle = (u: number, extra: number): number =>
    -0.95 + extra + 1.15 * beat * kick * Math.sin(TAU * (phaseAt(u) + flapPhase / TAU));

  const contactU = (i: number): number => U_IN + (U_OUT - U_IN) * ((i + 0.5) / n);
  const contactX = (i: number): number => xAt(contactU(i));

  // The bird: far wing behind the body, the body itself, then the near wing in front, each card upright in space.
  const wg = g * 0.74;
  const shoulder = (u: number, dx: number, dz: number): Vec3 => [xAt(u) + dx * g, yAt(u) + 0.12 * g, dz * g];

  fx.shape(waterbirdWing, {
    name: 'wings', facing: 'upright', dur: DURATION,
    pos: (u: number): Vec3 => shoulder(u, 0.04, -0.36),
    size: (u: number): number => wg * 0.94 * show(u),
    rot: (u: number): number => wingAngle(u, 0.10),
    color: 'secondary', color2: 'primary', color3: 'accent',
    p: { spread: 0.4 }, glow: 0.04,
  });
  fx.shape(waterbirdBody, {
    name: 'bird', facing: 'upright', dur: DURATION,
    pos: (u: number): Vec3 => [xAt(u), yAt(u), 0],
    size: (u: number): number => g * show(u),
    rot: pitch,
    color: 'primary', color2: 'secondary', color3: 'accent',
    p: { gloss: 1 }, glow: 0.06,
  });
  fx.shape(waterbirdWing, {
    name: 'wings', facing: 'upright', dur: DURATION,
    pos: (u: number): Vec3 => shoulder(u, 0.0, 0.36),
    size: (u: number): number => wg * show(u),
    rot: (u: number): number => wingAngle(u, -0.04),
    color: 'accent', color2: 'primary', color3: 'core',
    p: { spread: 0.35 }, glow: 0.06,
  });

  // The lake surface: one card on the ground holding the ripple rings and the torn foam wake behind the bird.
  const maxCx = R * (1 - 1 / n);
  const W = maxCx + 1.05 * wake + 0.12;
  const H = 0.62;
  fx.shape(lakeWake, {
    name: 'wake', space: 'ground', dur: DURATION,
    pos: [0, 0], size: [W, H],
    color: 'primary', color2: 'secondary', color3: 'core',
    p: { frameW: W, frameH: H, reach: R, skips: n, u0: U_IN, u1: U_OUT, wake, depth: 0.34, band: 0.06 },
    alpha: keys([0, 1], [0.88, 1], [1, 0]),
    glow: 0.16,
  });

  const shBase = sheet * (0.88 + 0.12 * k);
  const perBurst = Math.max(4, Math.round((count * fx.intensity) / n));
  const dropSize = 0.85 + 0.15 * k;

  for (let i = 0; i < n; i += 1) {
    const cu = contactU(i);
    const cx = contactX(i);
    const at = t(cu);
    const dirZ = (i % 2 === 0 ? 1 : -1) * 0.42;
    const jitter = fx.rand.range(0.85, 1.12);
    const sh = shBase * jitter;

    // A curved sheet of water kicked up and back from the strike, fanned out of the plane in depth.
    fx.ribbon({
      name: 'splash', at: at - 0.02, dur: 0.56, segments: 16,
      path: (s: number, u: number): Vec3 => {
        const grow = ease.outCubic(clamp01(u));
        const arc = 2.35 * s - 1.05 * s * s;
        return [
          cx - 0.80 * sh * (0.25 + 0.75 * grow) * s * s + 0.10 * sh * Math.sin(Math.PI * s) * u,
          0.02 + sh * arc * (0.32 + 0.68 * grow),
          dirZ * sh * (0.20 + 0.80 * s) * (0.35 + 0.65 * grow),
        ];
      },
      width: keys([0, 0], [0.12, 0.60 * sh * k], [0.50, 0.30 * sh * k], [1, 0]),
      taper: (s: number): number => (1 - s) ** 0.55,
      color: ['primary', 'core', 'accent'],
      glow: 0.34,
    });

    // Droplets flung up and back from the strike, fanned in depth through their flight.
    fx.sprites({
      name: 'spray', sprite: 'drop', count: perBurst, at, dur: 0.62,
      life: [0.34, 0.58],
      from: { shape: 'box', at: [cx, 0.05], w: 0.42, h: 0.05 },
      flight: { from3d: { shape: 'sphere', at: [cx, 0.05, 0], r: 0.2 }, tilt: 0.10, dragZ: 0.85 },
      dir: 1.88, spread: 0.85,
      speed: [2.2 * fling, 4.0 * fling],
      gravity: 6.8, drag: 0.8,
      size: [0.07 * dropSize, 0.155 * dropSize],
      sizeOver: keys([0, 0.55], [0.12, 1], [0.68, 0.78], [1, 0]),
      aspect: [1.1, 1.65], rot: 'velocity',
      color: ['core', 'primary', 'accent'], glow: 0.4,
      alphaOver: keys([0, 0.5], [0.08, 1], [0.72, 0.9], [1, 0]),
      depthOffset: p => (p.r[3] - 0.5) * 0.8 * p.u,
    });

    fx.sound('splash', { at, volume: 0.36 - 0.04 * (i % 2), pitch: 0.95 + 0.08 * ((i % 3) / 2) });
  }

  fx.sound('whoosh', { at: 0.02, volume: 0.2, pitch: 1.25 });
}

export default defineEffect({
  id: 'water.splashing-waterbird',
  title: 'Waterbird splashing across the lake',
  category: 'water',
  use: 'Play across a lake or pond as a waterbird dashes low over the surface, striking the water again and again.',
  find: {
    en: ['waterbird splashing across lake', 'duck skimming across a pond', 'water bird running over the surface', 'loon pattering across water spray', 'waterfowl dash wake ripples'],
    zh: ['水鸟掠过湖面', '水鸟拍水横越湖面', '鸭子踩水飞过水面', '水鸟溅起水花', '湖面水鸟涟漪'],
  },
  events: ['water.splash'],
  timing: 'once', duration: DURATION, center: [0, 0.5],
  extent: 2.8, extentMax: 3.8,
  kind: 'spray', objects: ['bird', 'wings'], elemental: true,
  params: {
    reach: { default: 1.9, min: 1.4, max: 2.45, about: 'Half the distance the bird skims across the water.' },
    girth: { default: 0.8, min: 0.6, max: 1.0, about: 'Size of the waterbird.' },
    beat: { default: 1, min: 0.5, max: 1.5, about: 'Strength of the wing beats.' },
    skips: { default: 3, min: 2, max: 5, about: 'Number of times the bird strikes the water.' },
    count: { default: 220, min: 80, max: 300, about: 'Number of water droplets flung up along the skim.' },
    throw: { default: 1, min: 0.65, max: 1.45, about: 'Speed of the flung droplets and splash sheets.' },
    wake: { default: 1, min: 0.6, max: 1.35, about: 'Size of the ripple rings and foam wake on the lake.' },
    sheet: { default: 1, min: 0.6, max: 1.35, about: 'Height of the curved water sheets at each strike.' },
  },
  variants: {
    heavySkim: {
      about: 'A heavy bird beats hard across the lake, showering heavy spray and broad rings on every strike.',
      params: { girth: 0.98, reach: 2.2, skips: 4, count: 250, throw: 1.3, wake: 1.3, sheet: 1.25, beat: 1.2 },
    },
    ducklingDash: {
      about: 'A tiny lively duckling patters fast across a short stretch with five quick little splashes.',
      speed: 1.15, params: { girth: 0.6, reach: 1.55, skips: 5, beat: 1.45, count: 90, throw: 0.8, wake: 0.65, sheet: 0.7 },
    },
    calmGlide: {
      about: 'A quiet glide over still water leaves broad rings and foam without any flying droplets.',
      params: { beat: 0.55, throw: 0.75, wake: 1.25, sheet: 0.7, count: 90 },
      parts: { spray: { off: true } },
    },
    dawnGlide: {
      about: 'A warm golden bird in the low dawn light glides slower with wide soft rings.',
      speed: 0.9, colors: ['#ffd27a', '#a34d7e', '#fff0c9', '#fffdf5'],
      params: { girth: 0.86, beat: 0.8, wake: 1.3, sheet: 0.9 },
    },
  },
  build(fx) { scene(fx, false); },
  reduced(fx) { scene(fx, true); },
});
