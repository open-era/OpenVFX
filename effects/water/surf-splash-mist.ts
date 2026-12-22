import { clamp01, defineEffect, ease, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { splash } from '../../shapes/matter.ts';
import { surfMist } from '../../shapes/surf-splash-mist.ts';

type Params = 'width' | 'height' | 'speed' | 'spread' | 'count' | 'mist' | 'drift' | 'curl';

/** Shared builder for the normal and reduced-motion plays; `calm` slows the spray and vapour drift. */
function compose(fx: Fx<Params>, calm: boolean): void {
  const { width, height, speed, spread, count, mist, drift, curl } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const calmK = calm ? 0.55 : 1;
  const phase = fx.rand.angle();
  const sideDrift = fx.rand.sign();
  const wobble = fx.rand.range(0.88, 1.12);
  const mScale = 0.82 + 0.18 * mist;

  // 1. Wash: foam rings spreading across the water surface where the surf slaps down.
  fx.shape(ring, {
    name: 'wash', space: 'ground', at: 0.03, dur: 1.25,
    size: [width * k * 1.48, width * k * 0.95],
    color: 'accent', color2: 'primary', glow: soft ? 0.26 : 0.04,
    alpha: keys([0, 0], [0.08, 1], [0.55, 0.86], [0.96, 0.2], [1, 0]),
    p: {
      radius: u => 0.1 + 0.68 * ease.outCubic(u),
      width: u => 0.16 * Math.pow(1 - u, 0.6) + 0.012,
      bloom: 1,
    },
  });
  fx.shape(ring, {
    name: 'wash', space: 'ground', at: 0.16, dur: 1.32,
    size: [width * k * 1.32, width * k * 0.85],
    color: 'core', color2: 'secondary', glow: soft ? 0.18 : 0.03,
    alpha: keys([0, 0], [0.12, 0.6], [0.6, 0.42], [0.96, 0.1], [1, 0]),
    p: {
      radius: u => 0.1 + 0.7 * ease.outCubic(u),
      width: u => 0.16 * Math.pow(1 - u, 0.8) + 0.01,
      bloom: 1,
    },
  });

  // 2. Splash crown: an upright card standing at the waterline, fixed in the scene so it foreshortens as the
  //    view turns. Its own age curve rises, breaks into beads and falls.
  const splashSpan = width * k * 1.4;
  const splashH = height * k * 1.3;
  const crownSize = (u: number) => 0.72 + 0.28 * ease.outCubic(clamp01(u / 0.35));
  fx.shape(splash, {
    name: 'splash', at: 0.02, dur: 0.92, facing: 'upright',
    pos: u => [0.02 * width * k * sideDrift * Math.sin(3 * u), 0.72 * splashH * crownSize(u) * (1 - 0.02 * u), 0],
    size: [u => splashSpan * crownSize(u), u => splashH * crownSize(u)],
    ...materialShapeWater(),
    glow: soft ? 0.22 : 0,
    alpha: keys([0, 0], [0.05, 1], [0.72, 1], [0.97, 0], [1, 0]),
    p: { age: u => u, lift: 1, spread: 0.9 + 0.25 * spread },
  });

  // 3. Foam: two sheets arcing off the flanks of the crown in depth, and a crest ribbon bowing out toward the
  //    viewer. Their paths carry z so the spray comb turns with the camera.
  for (let i = 0; i < 2; i++) {
    const side = i === 0 ? -1 : 1;
    const spin = phase + i * 1.9;
    fx.ribbon({
      name: 'foam', at: 0.06 + i * 0.025, dur: 0.7 - i * 0.03, material: 'water',
      path: (s, u) => {
        const open = 0.36 + 0.64 * ease.outCubic(clamp01(u / 0.46)) - 0.12 * ease.in(clamp01((u - 0.58) / 0.42));
        const x = side * width * k * (0.08 + (0.66 + 0.3 * curl) * s) * open;
        const y = height * k * (0.18 + 0.74 * Math.sin(Math.PI * (0.12 + 0.76 * s))) * open * (1 - 0.15 * ease.in(clamp01((u - 0.62) / 0.38)));
        const z = width * k * curl * ((side * 0.26 + 0.2 * (s - 0.35)) * (0.5 + 0.5 * open) + 0.06 * Math.sin(9 * s * wobble + spin));
        return [x, y, z];
      },
      width: u => k * width * 0.115 * Math.pow(Math.sin(Math.PI * u), 0.72) * (0.75 + 0.25 * curl),
      taper: s => Math.pow(Math.sin(Math.PI * s), 0.65) * (1 + 0.1 * Math.sin(11 * s * wobble + spin)),
      color: ['core', 'primary', 'accent'], glow: soft ? 0.16 : 0.04,
      alpha: keys([0, 0], [0.1, 1], [0.62, 0.9], [0.96, 0], [1, 0]),
    });
  }
  fx.ribbon({
    name: 'foam', at: 0.05, dur: 0.84, material: 'water', segments: 28,
    path: (s, u) => {
      const open = 0.45 + 0.55 * ease.outCubic(clamp01(u / 0.42));
      const lift = ease.outCubic(clamp01(u / 0.36)) * (1 - 0.55 * ease.in(clamp01((u - 0.55) / 0.45)));
      const x = width * k * (2 * s - 1) * (0.62 + 0.22 * curl) * open;
      const y = height * k * lift * (0.38 + 0.5 * Math.sin(Math.PI * s));
      const z = width * k * (0.14 + 0.34 * curl) * Math.sin(Math.PI * s) * lift;
      return [x, y, z];
    },
    head: ramp(0.16, 1, ease.outCubic), tail: keys([0, 0], [0.55, 0.12], [1, 1]),
    width: u => k * width * 0.15 * Math.pow(Math.sin(Math.PI * u), 0.7),
    taper: s => Math.pow(Math.sin(Math.PI * s), 0.5) * (0.8 + 0.2 * Math.sin(17 * s * wobble + phase)),
    color: ['core', 'primary', 'accent'], glow: soft ? 0.18 : 0.05,
    alpha: keys([0, 0], [0.1, 1], [0.6, 0.9], [0.96, 0], [1, 0]),
  });

  // 4. Spray: droplets flung from the crown tip in a full 3D cone, falling back under real gravity.
  const coneH = height * k * 0.42;
  const coneR = coneH * Math.tan(spread * 0.62);
  fx.field({
    name: 'spray', at: 0.1, emit: 0.3, count: Math.round(count * fx.intensity),
    material: 'water', sprite: 'mote',
    from3d: { shape: 'cone', r: coneR, h: coneH, at: [0, height * k * 0.16, 0] },
    speed: [speed * k * 0.5 * calmK, speed * k * 1.02 * calmK],
    gravity: (calm ? 5.6 : 8.2) * k, drag: 1.25,
    life: [0.3, 0.66],
    size: [0.034 * k, 0.082 * k],
    sizeOver: keys([0, 0.45], [0.16, 1], [0.62, 0.82], [1, 0]),
    alphaOver: keys([0, 0], [0.1, 1], [0.6, 0.85], [1, 0]),
    color: ['core', 'primary', 'accent'], glow: soft ? 0.4 : 0.08,
    flow: { strength: 0.12 * k, z: 0.14 * k, scale: 0.5, scroll: 0.8 },
  });

  // 5. Mist bank: an upright ray-marched volume (surfMist shape where ray marching is unavailable) that blooms
  //    from the dissolving splash, lifts and drifts with the breeze, then frays and thins away.
  const bankW = width * k * 0.88 * mScale;
  const bankH = height * k * 0.45 * mScale;
  fx.volume({
    name: 'mist', material: 'water', fallback: surfMist, at: 0.34, dur: 1.9,
    pos: u => {
      const g = ease.outCubic(clamp01(u / 0.55));
      return [
        0.16 * width * k * drift * sideDrift * g,
        height * k * (0.42 + (0.24 + 0.05 * curl) * drift * g),
        0.1 * width * k * drift * g * sideDrift,
      ];
    },
    size: [
      u => bankW * (0.2 + 0.8 * ease.outCubic(clamp01(u / 0.4))) * (1 + 0.08 * ease.out(clamp01((u - 0.2) / 0.55))) * (1 - 0.12 * ease.in(clamp01((u - 0.74) / 0.26))),
      u => bankH * (0.28 + 0.72 * ease.outCubic(clamp01(u / 0.38))) * (1 + 0.22 * ease.out(clamp01((u - 0.2) / 0.58))) * (1 - 0.16 * ease.in(clamp01((u - 0.74) / 0.26))),
    ],
    thickness: 0.9,
    density: u => (flat ? 1 : (0.42 + 0.4 * mist) * keys([0, 0.05], [0.18, 0.7], [0.5, 0.98], [0.8, 0.72], [1, 0])(u)),
    turbulence: 0.34 + 0.45 * curl,
    flow: 0.3 + 0.16 * drift,
    color: 'core', color2: 'primary', color3: 'secondary',
    glow: soft ? 0.28 : 0,
    alpha: keys([0, 0], [0.14, 1], [0.66, 0.9], [0.9, 0.24], [1, 0]),
    p: {
      age: keys([0, 0.05], [0.3, 0.3], [0.68, 0.68], [1, 1]),
      light: keys([0, -0.2], [0.2, 0.7], [0.5, 1.35], [0.82, 1.8], [1, 1.4]),
      relief: 0.7 + 0.35 * mist,
    },
  });

  // 6. Rising vapour puffs: soft 3D puffs thrown out from the same crown and lifted by buoyancy, so the
  //    splash visibly thins into drifting mist.
  fx.field({
    name: 'mist', at: 0.24, emit: 0.76, count: Math.round(28 * mist * fx.intensity),
    material: 'water', sprite: 'puff',
    from3d: { shape: 'cone', r: width * k * 0.68, h: height * k * 0.5, at: [0, height * k * 0.14, 0] },
    speed: [0.26 * drift * calmK * k, 0.72 * drift * calmK * k],
    drag: 1.1, gravity: -0.9 * drift * (calm ? 0.6 : 1) * k,
    life: [0.7, 1.15],
    size: [0.19 * k * mScale, 0.46 * k * mScale],
    sizeOver: keys([0, 0.32], [0.3, 0.72], [0.66, 1], [1, 1.06]),
    alphaOver: keys([0, 0], [0.14, 0.82], [0.62, 0.7], [1, 0]),
    color: ['core', 'primary'], glow: soft ? 0.16 : 0,
    flow: { strength: 0.11 * drift * calmK * k, z: 0.14 * drift * calmK * k, scale: 0.55, scroll: 0.6 },
  });

  // 7. Motes: fine droplets of the mist catching light inside the thinning cloud.
  fx.field({
    name: 'motes', at: 0.42, emit: 0.85, count: Math.round(30 * mist * fx.intensity),
    material: 'water', sprite: 'mote',
    from3d: { shape: 'cone', r: width * k * 0.56, h: height * k * 0.44, at: [0, height * k * 0.48, 0] },
    speed: [0.1 * k, 0.42 * k], drag: 1.35,
    gravity: -0.32 * k, gravityZ: 0.1 * k,
    life: [0.58, 0.88],
    size: [0.016 * k, 0.04 * k],
    sizeOver: keys([0, 0.35], [0.25, 1], [0.75, 0.95], [1, 0]),
    alphaOver: keys([0, 0], [0.14, 1], [0.6, 0.8], [1, 0]),
    color: ['core', 'primary', 'accent'], glow: soft ? 0.7 : 0.12,
    flow: { strength: 0.12 * k, z: 0.14 * k, scale: 0.5, scroll: 0.8 },
  });

  fx.feel({ at: 0.08, shake: 0.07 });
  fx.sound('splash', { volume: 0.55, pitch: 0.86 });
  fx.sound('hiss', { at: 0.42, volume: 0.4, pitch: 0.9 });
}

function materialShapeWater() {
  return { material: 'water' as const, color: 'core' as const, color2: 'primary' as const, color3: 'secondary' as const };
}

export default defineEffect({
  id: 'water.surf-splash-mist',
  title: 'Surf splash into mist',
  category: 'water',
  use: 'Place at the shoreline when a breaking surf splash rises from the waterline and thins into drifting sea mist.',
  find: {
    en: ['surf splash turning into mist', 'wave splash to sea mist', 'ocean spray becoming fog', 'shore break mist', 'seafoam vapour', 'beach splash dissolving'],
    zh: ['海浪飞溅化为水雾', '浪花变水雾', '海浪拍岸起雾', '浪花蒸发成雾', '海边水雾', '浪花喷雾'],
  },
  events: ['water.splash'],
  elemental: true,
  timing: 'once',
  duration: 2.3,
  extent: 1.85,
  extentMax: 2.55,
  center: [0, 0.95],
  kind: 'vapour',
  objects: [],
  params: {
    width: { default: 1.15, min: 0.85, max: 1.65, about: 'Half span of the surf wash and the splash crown.' },
    height: { default: 1.3, min: 0.85, max: 1.85, about: 'Height of the splash crown above the waterline.' },
    speed: { default: 4.4, min: 2.6, max: 5.4, about: 'Launch speed of the droplets in units per second.' },
    spread: { default: 0.95, min: 0.5, max: 1.35, about: 'Half-angle of the cone of spray in radians.' },
    count: { default: 46, min: 14, max: 96, about: 'Number of droplets flung from the crown.' },
    mist: { default: 1, min: 0.5, max: 1.55, about: 'Thickness and reach of the sea mist that the splash turns into.' },
    drift: { default: 1, min: 0.5, max: 1.6, about: 'How far the vapour bank rises and drifts sideways.' },
    curl: { default: 0.6, min: 0.2, max: 1.1, about: 'How far the foam arcs bend out in depth and how curled the mist is.' },
  },
  variants: {
    stormSpout: {
      about: 'A tall, fast blue spout throws dense spray high before folding into a lean veil of mist.',
      colors: ['#2f9fe0', '#0e3a6b', '#8fe6ff', '#f2ffff'], speed: 1.2,
      params: { height: 1.72, width: 1.32, speed: 5.2, count: 86, spread: 0.72, mist: 0.8, drift: 0.85, curl: 0.75 },
    },
    seaFog: {
      about: 'A low, wide turquoise wash quickly turns into a broad slow bank of thick sea fog.',
      colors: ['#62c2c9', '#245a66', '#bff0ef', '#ffffff'], speed: 0.86,
      params: { height: 0.92, width: 1.5, count: 26, speed: 2.9, spread: 1.12, mist: 1.5, drift: 1.5, curl: 0.8 },
    },
    miniSplash: {
      about: 'A small quick spurt and a little puff of vapour for tiny shallows.',
      scale: 0.62, speed: 1.24,
      params: { width: 0.9, height: 0.95, count: 18, speed: 3.4, spread: 0.68, mist: 0.72, drift: 0.78, curl: 0.5 },
    },
  },
  build(fx) {
    compose(fx, false);
  },
  reduced(fx) {
    compose(fx, true);
  },
});
