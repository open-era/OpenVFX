import { clamp01, defineEffect, keys, TAU, type Fx, type Role } from '../../core/index.ts';
import { scentCloud } from '../../shapes/scent-cloud.ts';

type Params = 'clouds' | 'size' | 'span' | 'rise' | 'crossings' | 'billow' | 'glints';

// Colour triples (crown, body, underside) cycled across the clouds so one drift shows every role a recolour reaches.
const TINTS: readonly (readonly [Role, Role, Role])[] = [
  ['core', 'primary', 'secondary'],
  ['accent', 'secondary', 'secondary'],
  ['core', 'accent', 'primary'],
  ['primary', 'secondary', 'secondary'],
];

/** Shared builder for the full-motion drift and its calm reduced-motion counterpart. */
function drift(fx: Fx<Params>, calm: boolean): void {
  const { clouds, size, span, rise, crossings, billow, glints } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const airy = fx.look.solid > 0 ? 1 / fx.look.chunk : 1;
  const fine = soft ? 1 : 0.5;
  const laps = Math.max(1, Math.round(crossings));
  const motion = calm ? 0.36 : 1;
  const rateK = calm ? 0.72 : 1;
  // Cloud centres cross the scene at this speed (units per second), and the loose vapour follows them.
  const v = (2 * span * k * laps) / fx.duration;
  const phase = (u: number) => (calm ? 0.035 * Math.sin(TAU * u) : u);
  const n = Math.max(1, Math.round(clouds));

  // 1. clouds: ray-marched banks of tinted vapour crossing the scene, each brightening as it enters and thinning out behind.
  for (let i = 0; i < n; i++) {
    const seed = fx.rand.next();
    const start = (i + 0.5) / n + fx.rand.range(-0.035, 0.035);
    const lane = i % 2 === 0 ? -1 : 1;
    const y = lane * rise * 0.85 + fx.rand.range(-0.12, 0.12);
    const w0 = 2.38 * size * k * fx.rand.range(0.86, 1.12);
    const h0 = w0 * (0.5 + 0.12 * seed);
    const bob = 0.07 + 0.05 * seed;
    const tint = TINTS[i % TINTS.length]!;
    const track = (u: number) => {
      const t = start + (calm ? phase(u) : laps * u);
      return t - Math.floor(t);
    };
    const envelope = (t: number) => {
      const w = clamp01(Math.min(t, 1 - t) / 0.14);
      return w * w * (3 - 2 * w);
    };
    const width = (u: number) => w0 * envelope(track(u));
    const height = (u: number) => h0 * envelope(track(u));
    const bx = (u: number) => (track(u) - 0.5) * 2 * span * k;
    const by = (u: number) => y * k + bob * Math.sin(TAU * (u * (calm ? 1 : 2) + seed));
    fx.volume({
      name: 'clouds', material: 'holy', fallback: scentCloud,
      dur: fx.duration,
      pos: (u) => [bx(u), by(u)],
      size: [width, height],
      thickness: 0.62 + 0.2 * seed,
      density: 0.95,
      turbulence: 0.45 + 0.35 * billow,
      flow: 0.25,
      color: tint[0], color2: tint[1], color3: tint[2],
      glow: soft ? 0.32 : 0,
      p: {
        billow,
        roll: (u) => (calm ? 0.5 * Math.sin(TAU * u) : laps * u) + seed,
        age: 0,
      },
      close: { size: keys([0, 1], [0.34, 0.82], [0.8, 0], [1, 0]) },
    });
  }

  // 2. billows: three-dimensional puffs of vapour born across the scene that roll through with the clouds and curl away.
  fx.field({
    name: 'billows', sprite: 'puff',
    rate: (5 + 1.5 * clouds) * k * rateK * fine,
    life: [2, 4],
    from3d: { shape: 'box', w: span * 1.35 * k, h: rise * 1.8 * k + 0.9, d: 1.7, at: [-0.32 * span * k, 0, 0] },
    dir: 0, spread: 0.22, tilt: 0.05,
    speed: [0.32 * v * motion, 0.68 * v * motion],
    gravity: -0.05, drag: 0.4, gravityZ: 0, dragZ: 0.4,
    size: [0.15 * size * airy, 0.34 * size * airy],
    sizeOver: keys([0, 0.2], [0.28, 0.95], [0.68, 1.06], [1, 0]),
    alpha: soft ? 0.5 : 1,
    alphaOver: keys([0, 0], [0.16, 1], [0.72, 0.82], [1, 0]),
    flow: { strength: 0.42 * billow * motion, scale: 0.72, scroll: 0.85, z: 0.17 * motion },
    color: ['accent', 'primary', 'secondary'],
    glow: soft ? 0.28 : 0,
    close: { size: keys([0, 1], [0.34, 0]) },
  });

  // 3. motes: luminous grains of fragrance carried through the clouds at every depth.
  if (glints > 0) {
    fx.field({
      name: 'motes', sprite: 'mote',
      rate: glints * 0.42 * k * rateK * fine,
      life: [1, 2],
      from3d: { shape: 'box', w: span * 1.4 * k, h: rise * 1.8 * k + 0.9, d: 1.8, at: [-0.3 * span * k, 0, 0] },
      dir: 0, spread: 0.3, tilt: 0.08,
      speed: [0.35 * v * motion, 0.72 * v * motion],
      gravity: -0.07, drag: 0.32, gravityZ: 0, dragZ: 0.32,
      size: [0.05 * airy, 0.095 * airy],
      sizeOver: keys([0, 0.25], [0.45, 1], [0.74, 0.82], [1, 0]),
      alpha: soft ? 0.85 : 1,
      alphaOver: keys([0, 0], [0.15, 1], [0.72, 0.85], [1, 0]),
      flow: { strength: 0.45 * billow * motion, scale: 0.58, scroll: 1.05, z: 0.2 * motion },
      color: ['core', 'accent', 'primary'],
      glow: 0.9,
      close: { size: keys([0, 1], [0.34, 0]) },
    });
  }

  fx.sound('wind', { loop: true, volume: 0.15, pitch: 0.66 });
}

export default defineEffect({
  id: 'weather.fragrance-cloud-drift',
  title: 'Colourful fragrance clouds',
  category: 'weather',
  kind: 'vapour',
  objects: [],
  source: 'theme-parks/scent-current-ride',
  use: 'Place across a ride or open stretch of air as perfumed clouds of tinted vapour drift past, brighten and thin out behind.',
  find: {
    en: ['colourful fragrance clouds drifting past', 'colorful scent clouds', 'perfume mist drifting', 'scent current ride', 'bright coloured fragrance clouds', 'fragrance clouds wafting across'],
    zh: ['彩色香氛云飘过', '飘动的香氛云', '彩色香雾', '香气云团'],
  },
  events: ['weather.fog'],
  timing: 'loop',
  duration: 8,
  release: 0.8,
  extent: 4.6,
  extentMax: 6.8,
  params: {
    clouds: { default: 4, min: 2, max: 7, about: 'Number of big tinted fragrance clouds drifting across the scene.' },
    size: { default: 1, min: 0.6, max: 1.5, about: 'Size of each cloud, as a share of the usual: small puffs or broad banks.' },
    span: { default: 2.8, min: 1.8, max: 3.5, about: 'Half the distance a cloud travels across the scene, in units.' },
    rise: { default: 1.15, min: 0.35, max: 1.35, about: 'How high and low the clouds ride around the centre line, in units.' },
    crossings: { default: 2, min: 1, max: 3, about: 'Whole crossings each cloud makes per loop: 1 slow, 3 swift.' },
    billow: { default: 0.7, min: 0.15, max: 1.2, about: "How lumpy and ragged each cloud's rolling lobes are." },
    glints: { default: 34, min: 0, max: 70, about: 'Luminous fragrance motes drifting through the clouds; 0 for none.' },
  },
  variants: {
    roseGarden: {
      about: 'A rose garden in full bloom: many pink and amber clouds full of bright drifting motes.',
      colors: ['#ff7fc4', '#d6468f', '#ffb25c', '#fff4fa'],
      params: { clouds: 7, size: 1.15, billow: 0.9, glints: 48, rise: 1.05 },
    },
    citrusBakery: {
      about: 'Warm bread and orange-peel clouds: a few large slow golden banks with a gentle glow.',
      colors: ['#ffb347', '#c9661c', '#ffe27a', '#fff8de'],
      params: { clouds: 4, size: 1.35, billow: 0.45, crossings: 1, glints: 20, rise: 0.75 },
    },
    mintBreeze: {
      about: 'Cool mint and sky-blue clouds swept briskly past, small and many, glittering with motes.',
      colors: ['#5ff0c0', '#159b82', '#8fd8ff', '#f2fff9'],
      params: { clouds: 6, size: 0.78, billow: 1.05, crossings: 3, glints: 60, rise: 1.1 },
    },
    duskPerfume: {
      about: 'A slow violet dusk: three huge indigo and orchid clouds drifting past with a few lingering motes.',
      colors: ['#b78bff', '#5c40c4', '#ff9ad6', '#f4edff'],
      params: { clouds: 3, size: 1.45, crossings: 1, glints: 12, billow: 0.85, span: 2.1 },
    },
  },
  build(fx) { drift(fx, false); },
  reduced(fx) { drift(fx, true); },
});
