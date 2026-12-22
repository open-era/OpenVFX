import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';
import { billow } from '../../shapes/matter.ts';

type Param = 'span' | 'height' | 'north' | 'lobes' | 'puff' | 'swell' | 'rim' | 'motes';

const D = 2.8;
const UP = Math.PI / 2;

/** Full and reduced-motion builds of the same arch, so the two cannot drift apart. */
function arch(fx: Fx<Param>, calm: boolean): void {
  const { span, height, north, lobes, puff, swell, rim, motes } = fx.p as Record<Param, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const motion = calm ? 0.35 : 1;
  const A = span * k;
  const H = height * k;
  const drift = north * k;
  const puffK = puff * k;
  const foot = 0.08;
  const phase = fx.rand.next() * TAU;

  // Global motion: the whole arch lifts off the floor and travels northward (away, -z) over its life.
  const liftAt = (t: number): number => drift * motion * 0.42 * ease.inOut(clamp01(t / D));
  const northAt = (t: number): number => -drift * motion * 1.05 * ease.inOut(clamp01(t / D));
  const archAt = (s: number, t: number): [number, number, number] => {
    const th = Math.PI * clamp01(s);
    const x = -A * Math.cos(th);
    const y = foot + H * Math.pow(Math.max(0, Math.sin(th)), 0.82) + liftAt(t);
    const z = -drift * 0.55 * Math.sin(th) + northAt(t);
    return [x, y, z];
  };

  // 1. Crest halo: the gathered dawn light behind the top of the arch, drawn first so the clouds overlap it.
  const haloAt = D * 0.32;
  const haloDur = D - haloAt;
  const haloCurve = keys([0, 0], [0.42, 1], [0.78, 1], [1, 0]);
  const haloPos = (u: number): [number, number, number] => {
    const t = haloAt + u * haloDur;
    return [0, foot + H + liftAt(t) + 0.06, -drift * 0.55 + northAt(t) - 0.1];
  };
  const haloSize = (u: number): number =>
    (H * (soft ? 0.46 : 0.34) + 0.26 * puffK * (soft ? 1 : 0.7)) * haloCurve(u)
      * (1 + 0.05 * Math.sin(TAU * (u + phase / TAU)));
  const haloAlpha = keys([0, 0], [0.32, 1], [0.68, 0.9], [0.88, 0], [1, 0]);
  if (soft) {
    fx.shape(glow, {
      name: 'halo', at: haloAt, dur: haloDur,
      pos: haloPos, size: haloSize,
      color: 'secondary', color2: 'core', color3: 'accent',
      glow: 0.75, alpha: haloAlpha,
      p: { radius: 1, power: 2 },
    });
  } else {
    fx.shape(disc, {
      name: 'halo', at: haloAt, dur: haloDur,
      pos: haloPos, size: haloSize,
      color: 'secondary', color2: 'core',
      glow: 0, alpha: haloAlpha,
      p: { radius: 0.72, hole: -0.12, bloom: 1 },
    });
  }

  // 2. Ground pools: the luminous contact marks where each leg of the arch meets the floor.
  const poolCurve = keys([0, 0.24], [0.22, 1], [0.7, 1.12], [1, 1.22]);
  const poolAlpha = keys([0, 0], [0.14, 1], [0.66, 1], [0.92, 0], [1, 0]);
  const poolR = puffK * (soft ? 0.78 : 0.4);
  for (const side of [-1, 1] as const) {
    const poolSize = (u: number): number => poolR * poolCurve(u) * (1 + 0.06 * Math.sin(TAU * (u + phase / TAU)));
    const poolPos: [number, number] = [side * A * 0.94, 0];
    if (soft) {
      fx.shape(glow, {
        name: 'pool', space: 'ground', pos: poolPos, size: poolSize,
        color: 'secondary', color2: 'accent', glow: 0.7, alpha: poolAlpha,
        p: { radius: 1, power: 1.8 },
      });
    } else {
      fx.shape(disc, {
        name: 'pool', space: 'ground', pos: poolPos, size: poolSize,
        color: 'secondary', color2: 'core', glow: 0, alpha: poolAlpha,
        p: { radius: 0.82, hole: -0.12, bloom: 1 },
      });
    }
  }

  // 3. Cloud billows: a row of volumetric cloud lobes along the arch, the feet first and the crest last.
  //    Each lobe is a ray-marched steam volume whose billow fallback is the same cloud in ordinary views.
  const n = Math.max(3, Math.round(lobes));
  const grow = (u: number): number => 0.12 + 0.88 * ease.outCubic(clamp01(u / 0.26));
  const lobeAlpha = keys([0, 0], [0.16, 1], [0.72, 1], [0.94, 0], [1, 0]);
  const lobeAge = keys([0, 0.05], [0.35, 0.2], [0.68, 0.48], [1, 0.92]);
  for (let i = 0; i < n; i++) {
    const s = (i + 0.5) / n;
    const hs = Math.pow(Math.max(0, Math.sin(Math.PI * s)), 1.1);
    const seed = fx.rand.next();
    const seed2 = fx.rand.next();
    const seed3 = fx.rand.next();
    const at = D * (0.02 + 0.34 * hs + 0.04 * (seed - 0.5) * hs);
    const dur = D - at;
    const r = puffK * (0.56 + 0.2 * Math.sin(Math.PI * s)) * (0.86 + 0.26 * seed);
    const jx = (seed2 - 0.5) * 0.1 * A;
    const jy = (seed3 - 0.5) * 0.1 * H;
    const jz = (seed - 0.5) * 0.55;
    const light = 2.0 + 0.6 * seed2;
    fx.volume({
      name: 'billows', material: 'water', fallback: billow,
      at, dur,
      pos: (u) => {
        const p = archAt(s, at + u * dur);
        return [p[0] + jx, p[1] + jy, p[2] + jz];
      },
      size: [
        (u) => r * 1.1 * grow(u) * (1 + 0.07 * Math.sin(TAU * (u * 1.4 + seed))),
        (u) => r * 0.94 * grow(u),
      ],
      thickness: 0.82,
      density: 1.15,
      turbulence: 0.5 + 0.55 * swell,
      flow: 0.32 + 0.22 * motion,
      color: 'core', color2: 'primary', color3: 'accent',
      glow: soft ? 0.26 : 0,
      alpha: lobeAlpha,
      p: { age: lobeAge, light, relief: swell },
    });
  }

  // 4. Luminous arc: a glowing band tracing the arch in space, from the left foot over the crest to the
  //    right foot, its z riding the same northward lean as the cloud row.
  const arcAt = D * 0.1;
  const arcDur = D * 0.85;
  const arcWidth = keys([0, 0.35], [0.16, 1], [0.8, 0.9], [0.97, 0.25], [1, 0]);
  fx.ribbon({
    name: 'arc', at: arcAt, dur: arcDur, segments: 40,
    path: (s, u) => {
      const p = archAt(s, arcAt + u * arcDur);
      return [p[0], p[1] + 0.02, p[2] + 0.55];
    },
    head: keys([0, 0.04], [0.34, 1], [1, 1]),
    tail: keys([0, 0], [0.72, 0], [0.86, 0.55], [0.98, 0.98], [1, 1]),
    width: (u) => rim * k * 1.6 * arcWidth(u),
    taper: (s) => 0.4 + 0.6 * Math.pow(Math.max(0, Math.sin(Math.PI * s)), 0.6),
    color: ['secondary', 'core', 'accent'],
    alpha: 1,
    glow: soft ? 0.9 : 0,
  });

  // 5. Rising motes: luminous specks born along the arch that drift up and northward with the cloud body.
  fx.field({
    name: 'motes', sprite: 'mote',
    at: D * 0.14, emit: D * 0.28,
    count: motes * fx.intensity * (calm ? 0.5 : 1),
    life: [0.8 * (calm ? 1.1 : 1), 1.35 * (calm ? 1.1 : 1)],
    from3d: { shape: 'box', w: A * 1.75, h: H * 0.86, d: 0.55, at: [0, foot + H * 0.55, -drift * 0.3] },
    dir: UP, spread: 1.1, tilt: 0.12,
    speed: [0.16, 0.55],
    gravity: -0.42 * motion, gravityZ: -0.3 * motion, drag: 0.75, dragZ: 0.75,
    size: [0.05 * k, 0.105 * k],
    aspect: [1, 1.8],
    sizeOver: keys([0, 0.1], [0.25, 1], [0.7, 0.8], [1, 0]),
    alphaOver: keys([0, 0], [0.16, 1], [0.65, 1], [1, 0]),
    color: ['core', 'secondary', 'accent'],
    glow: soft ? 0.85 : 0,
  });

  fx.sound('rise', { at: D * 0.1, volume: 0.4, pitch: 0.72 });
  fx.sound('whoosh', { at: D * 0.32, volume: 0.34, pitch: 0.82 });
}

export default defineEffect({
  id: 'weather.luminous-cloud-arch',
  title: 'Luminous cloud arch',
  category: 'weather',
  use: 'Play on the horizon or over a landmark when an arch of glowing clouds rises and drifts northward.',
  find: {
    en: ['luminous cloud arch', 'glowing cloud arch rising north', 'arch of dawn clouds', 'bright cloud bridge over the horizon', 'northward rising cloud band'],
    zh: ['发光云拱', '云拱向北升起', '晨光云拱桥', '向北升起的发光云带', '天际云拱'],
  },
  events: ['level.start', 'spawn'],
  timing: 'once',
  duration: D,
  extent: 2.3,
  extentMax: 3.4,
  center: [0, 1.15],
  kind: 'vapour',
  objects: [],
  params: {
    span: { default: 1.45, min: 1.05, max: 1.95, about: 'Half-width of the arch from foot to foot.' },
    height: { default: 1.7, min: 1.15, max: 2.25, about: 'Height of the arch crest above the floor.' },
    north: { default: 0.95, min: 0.45, max: 1.45, about: 'How far the arch lifts and travels northward over its life.' },
    lobes: { default: 6, min: 4, max: 9, about: 'How many cloud billows make up the arch.' },
    puff: { default: 1, min: 0.72, max: 1.32, about: 'Size of each cloud billow.' },
    swell: { default: 1, min: 0.55, max: 1.4, about: 'Turbulence and relief of the cloud billows.' },
    rim: { default: 0.16, min: 0.08, max: 0.24, about: 'Thickness of the glowing arc band.' },
    motes: { default: 30, min: 8, max: 54, about: 'Number of luminous motes lifted along the arch.' },
  },
  variants: {
    dawn: {
      about: 'A warm apricot arch rises over the horizon in slow golden light.',
      colors: ['#ffc078', '#ff8f6e', '#7a5cff', '#fff4cf'],
      params: { height: 1.85, north: 1.15, rim: 0.15 },
    },
    aurora: {
      about: 'A tall narrow ribbon of pale green light climbs high into the night.',
      colors: ['#7dffc8', '#2f8dff', '#c8fff0', '#eafff7'],
      speed: 0.8,
      params: { span: 1.1, height: 2.05, north: 1.3, lobes: 5, rim: 0.17, motes: 44, swell: 0.7 },
    },
    stormhead: {
      about: 'A heavy wide front of violet cloud rolls north with dense billows.',
      colors: ['#b58cff', '#4b3a9e', '#9fe6ff', '#efe6ff'],
      speed: 1.25,
      params: { span: 1.85, height: 1.45, north: 0.85, lobes: 9, puff: 1.24, swell: 1.32, motes: 40 },
    },
    candle: {
      about: 'A small low arch of pearl and gold glows close to the ground.',
      colors: ['#ffe7a8', '#ffb45e', '#ff6f61', '#fff8e6'],
      scale: 0.72,
      params: { span: 1.15, height: 1.15, north: 0.5, lobes: 4, puff: 0.8, rim: 0.09, motes: 12, swell: 0.7 },
    },
  },
  build(fx) { arch(fx, false); },
  reduced(fx) { arch(fx, true); },
});
