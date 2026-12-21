import { defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, MeshSpec } from '../../core/index.ts';
import { crushedStalkHeap, stalkPool, stalkSeep } from '../../shapes/crushed-stalk-heap.ts';

type Params =
  | 'spread'
  | 'height'
  | 'stalks'
  | 'crush'
  | 'glow'
  | 'glowReach'
  | 'pulse'
  | 'motes'
  | 'lift';

/** Three seconds: a whole number of drawings at 15 fps (45) and 12 fps (36), and a multiple of every mote life. */
const PERIOD = 3;
const RELEASE = 0.72;

/** Shrink to nothing by 62% of the release and stay gone: flat themes have no fades to hide behind. */
const shut = (e: number): number => (e >= 0.62 ? 0 : 1 - ease.in(e / 0.62));

/** Shared builder for the full and the reduced-motion play, so the two cannot drift apart. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { spread, height, stalks, crush, glow, glowReach, pulse: pulseAmt, motes, lift } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const R = spread * k;
  const H = height * k;
  const reach = glowReach;
  const F = pulseAmt * (calm ? 0.25 : 1);
  const soft = fx.look.edge > 0.2;
  // Per-play phase from the seed: two plays breathe differently while the loop still closes.
  const ph = fx.rand.angle();
  const breathe = (u: number): number =>
    1 + F * (0.30 * Math.sin(TAU * u + ph) + 0.16 * Math.sin(2 * TAU * u + ph * 1.7) + 0.08 * Math.sin(3 * TAU * u + ph * 2.3));
  const liftNow = lift * (calm ? 0.45 : 1);
  const calmK = calm ? 0.78 : 1;

  // Scene geometry: the heap stands on the ground at the origin, half-width R, crown at y = H. The shape quad
  // maps its base to y = 0 and its crown to y = H, so the 2D fallback lines up with the 3D stalks.
  const halfW = 1.136 * R;
  const halfH = 0.85 * H;
  const centerY = 0.5 * H;
  const nStalks = Math.round(stalks * (calm ? 0.8 : 1));

  // 1. Pool of inner light spilled on the ground around the foot of the heap (the floor plane in 3D hosts).
  //    Drawn first so the heap stands over it in 2D.
  const poolW = 1.34 * R * (0.72 + 0.28 * reach);
  const poolH = 0.66 * R * (0.72 + 0.28 * reach);
  fx.shape(stalkPool, {
    name: 'pool',
    space: 'ground',
    pos: [0, 0],
    size: [poolW, poolH],
    color: 'primary',
    color2: 'core',
    color3: 'accent',
    glow: soft ? 0.85 : 0.14,
    p: { glow: (u) => (0.40 + 0.55 * glow) * (0.78 + 0.22 * breathe(u)) },
    close: { size: shut },
  });

  // 2. Crushed heap in 3D: pairs of offset rings of packed core clumps, snapped stalk tips poking up at the crown,
  //    broken stalk lengths lying out along the flanks and split husks scattered at the foot. Each ring has its own
  //    count, angle, radius and lean, and no per-copy seed shake, so the heap stands still across loop periods
  //    while the inner light and motes breathe. All share the 'heap' part; the tall crown ring carries the matched
  //    heap silhouette as the ordinary fallback for Canvas 2D hosts.
  const heapRings: {
    geometry: 'chunks' | 'column' | 'spikes' | 'shards'; count: number; size: number; pos: [number, number, number];
    radius: number; tilt: number; rot: number; lit: 'primary' | 'secondary'; rim: number; em: number; fallback?: true;
  }[] = [
    // Core clumps packed under the crown.
    { geometry: 'chunks', count: Math.max(2, Math.round(stalks * 0.16 * calmK)), size: (0.30 + 0.06 * (1 - crush)) * R,
      pos: [0, 0, 0.10 * H], radius: 0.12 * R, tilt: 0.50 + 0.26 * crush, rot: 0.35, lit: 'primary', rim: 0.5, em: 0.20 },
    { geometry: 'chunks', count: Math.max(2, Math.round(stalks * 0.14 * calmK)), size: (0.25 + 0.05 * (1 - crush)) * R,
      pos: [0.05 * R, 0.03 * R, 0.09 * H], radius: 0.24 * R, tilt: 0.66 + 0.24 * crush, rot: 1.45, lit: 'secondary', rim: 0.5, em: 0.18 },
    // Broken stalk lengths lying out along the flanks.
    { geometry: 'column', count: Math.max(2, Math.round(stalks * 0.15 * calmK)), size: (0.56 + 0.12 * crush) * R,
      pos: [0, 0, 0.14 * H], radius: 0.34 * R, tilt: 1.12 + 0.18 * crush, rot: 0.65, lit: 'secondary', rim: 0.55, em: 0.22 },
    { geometry: 'column', count: Math.max(2, Math.round(stalks * 0.12 * calmK)), size: (0.48 + 0.10 * crush) * R,
      pos: [-0.04 * R, 0.04 * R, 0.12 * H], radius: 0.43 * R, tilt: 1.24 + 0.14 * crush, rot: 2.35, lit: 'primary', rim: 0.55, em: 0.22 },
    // Tall snapped stalk tips poking up from the crown.
    { geometry: 'spikes', count: Math.max(3, Math.round(stalks * 0.22 * calmK)), size: (0.74 + 0.14 * (1 - crush)) * H,
      pos: [0, 0, 0.12 * H], radius: 0.14 * R, tilt: 0.30 + 0.22 * crush, rot: 0.15, lit: 'primary', rim: 0.65, em: 0.30, fallback: true },
    { geometry: 'spikes', count: Math.max(3, Math.round(stalks * 0.18 * calmK)), size: (0.60 + 0.12 * (1 - crush)) * H,
      pos: [0.03 * R, -0.03 * R, 0.11 * H], radius: 0.23 * R, tilt: 0.50 + 0.22 * crush, rot: 1.05, lit: 'secondary', rim: 0.6, em: 0.26 },
    // Shorter snapped stubs leaning out on the flanks.
    { geometry: 'spikes', count: Math.max(4, Math.round(stalks * 0.30 * calmK)), size: (0.42 + 0.16 * (1 - crush)) * H,
      pos: [0, 0, 0.09 * H], radius: 0.42 * R, tilt: 0.66 + 0.28 * crush, rot: 0.40, lit: 'secondary', rim: 0.58, em: 0.24 },
    { geometry: 'spikes', count: Math.max(4, Math.round(stalks * 0.26 * calmK)), size: (0.34 + 0.14 * (1 - crush)) * H,
      pos: [-0.03 * R, 0.02 * R, 0.08 * H], radius: 0.56 * R, tilt: 0.84 + 0.26 * crush, rot: 1.85, lit: 'primary', rim: 0.55, em: 0.22 },
    // Split husks scattered at the foot of the heap.
    { geometry: 'shards', count: Math.max(3, Math.round(stalks * 0.18 * calmK)), size: (0.24 + 0.09 * crush) * R,
      pos: [0, 0, 0.06 * H], radius: 0.66 * R, tilt: 1.10 + 0.18 * crush, rot: 0.90, lit: 'secondary', rim: 0.55, em: 0.22 },
    { geometry: 'shards', count: Math.max(3, Math.round(stalks * 0.16 * calmK)), size: (0.20 + 0.08 * crush) * R,
      pos: [0.04 * R, -0.03 * R, 0.05 * H], radius: 0.78 * R, tilt: 1.22 + 0.15 * crush, rot: 2.15, lit: 'primary', rim: 0.5, em: 0.20 },
  ];
  for (const ring of heapRings) {
    const still = ring.geometry === 'chunks' || ring.geometry === 'shards';
    const base: Omit<MeshSpec, 'fallback'> = {
      name: 'heap', geometry: ring.geometry, count: ring.count, size: ring.size, pos: ring.pos,
      radius: ring.radius, tilt: ring.tilt, rot: ring.rot, variation: 0,
      ...(still ? { speed: 0, lift: 0, gravity: 0, spin: 0 } : {}),
      color: ring.lit, color2: ring.lit === 'primary' ? 'secondary' : 'primary', color3: 'accent',
      rim: ring.rim, emissive: soft ? ring.em : ring.em * 0.3, close: { size: shut },
    };
    if (ring.fallback) {
      fx.mesh({
        ...base,
        fallback: {
          shape: crushedStalkHeap,
          spec: {
            name: 'heap',
            pos: [0, centerY],
            size: [halfW, halfH],
            color: 'primary',
            color2: 'secondary',
            color3: 'accent',
            glow: soft ? 0.32 : 0.08,
            p: { crush, stalks: nStalks, glow, pulse: F, phase: ph },
            close: { size: shut },
          },
        },
      });
    } else {
      fx.mesh({ ...base, fallback: 'none' });
    }
  }

  // 3. The light seeping inside the heap: a radiance volume in 3D hosts, with its matching seeping shafts and
  //    heart drawn as the ordinary shape where ray marching is not available.
  fx.volume({
    name: 'seep',
    material: 'holy',
    fallback: stalkSeep,
    pos: [0, centerY],
    size: [halfW * reach, halfH * reach],
    thickness: 0.85,
    density: (u) => 0.92 + 0.30 * (breathe(u) - 1) * 2.0,
    turbulence: 0.42 + 0.30 * F,
    flow: 0.32,
    color: 'core',
    color2: 'accent',
    color3: 'primary',
    glow: soft ? 0.60 : 0.15,
    p: { glow, pulse: F, phase: ph, reach },
    close: { size: shut },
  });
  fx.light({
    name: 'seep',
    color: 'accent',
    pos: [0, 0.36 * H],
    radius: 2.5 * R * (0.7 + 0.3 * reach),
    intensity: (u) => (0.55 + 0.45 * glow) * (0.70 + 0.30 * breathe(u)),
    close: { alpha: shut },
  });

  // 4. Glowing motes and loose spores lifting out of the gaps of the heap on its warm air.
  fx.field({
    name: 'motes',
    sprite: 'mote',
    rate: motes * fx.intensity * (calm ? 0.5 : 1),
    life: [0.75, 1.5],
    from3d: { shape: 'box', w: 1.35 * R, h: 0.62 * H, d: 0.85 * R, at: [0, 0.46 * H, 0] },
    dir: Math.PI / 2,
    spread: 0.85,
    tilt: 0.14,
    speed: [0.22 * liftNow, 0.60 * liftNow],
    gravity: -0.38,
    drag: 0.55,
    flow: { strength: 0.18 * liftNow, z: 0.12 * liftNow, scale: 0.55 * R, scroll: 0.8 },
    size: [0.05, 0.105],
    sizeOver: keys([0, 0.35], [0.22, 1], [0.74, 0.82], [1, 0]),
    alphaOver: keys([0, 0], [0.10, 1], [0.68, 0.88], [1, 0]),
    color: ['core', 'accent', 'primary', 'secondary'],
    glow: soft ? 0.9 : 0.22,
    close: { size: shut },
  });

  fx.sound('fire', { loop: true, volume: 0.16, pitch: 0.7 });
}

export default defineEffect({
  id: 'nature.crushed-stalk-heap',
  title: 'Crushed stalk heap glow',
  category: 'nature',
  use: 'Place on the ground for a crushed heap of broken plant stalks with a warm light seeping out between the stems, as when a buried ember or glowing heart sits inside.',
  find: {
    en: [
      'crushed stalk heap glowing inside',
      'light seeping through broken stalks',
      'glowing heap of crushed plant stems',
      'buried ember glowing under a heap of dry stalks',
      'smouldering pile of snapped reeds',
    ],
    zh: ['碎裂茎秆堆内部发光', '碎植物茎堆透出光亮', '埋在碎秸秆堆里的微光', '压碎的草茎堆内部泛光', '从秸秆缝隙透出的光'],
  },
  events: ['ambient.fireflies', 'ambient.dust'],
  timing: 'loop',
  duration: PERIOD,
  attack: 0,
  release: RELEASE,
  center: [0, 0.7],
  extent: 1.95,
  extentMax: 2.8,
  kind: 'glow',
  objects: ['heap'],
  params: {
    spread: { default: 1.35, min: 0.95, max: 1.75, about: 'Half-width of the crushed stalk heap on the ground, in units.' },
    height: { default: 1, min: 0.65, max: 1.3, about: 'Height of the heap at its crown, in units.' },
    stalks: { default: 26, min: 14, max: 40, about: 'How many broken stalks are laid through the heap.' },
    crush: { default: 0.62, min: 0.15, max: 1, about: 'How thoroughly the stalks are crushed: 0.15 for long snapped stems, 1 for short splintered stubs.' },
    glow: { default: 1, min: 0.4, max: 1.6, about: 'Brightness of the inner light seeping through the heap.' },
    glowReach: { default: 1, min: 0.65, max: 1.4, about: 'How far the inner light reaches out between the stems and across the ground.' },
    pulse: { default: 0.5, min: 0, max: 1, about: 'How strongly the inner light breathes; 0 for a steady glow.' },
    motes: { default: 12, min: 4, max: 26, about: 'Glowing motes lifting out of the heap per second.' },
    lift: { default: 1, min: 0.35, max: 1.8, about: 'How high and wide the loose motes drift.' },
  },
  variants: {
    emberHeap: {
      about: 'A warm amber ember buried in burnt crushed stalks, glowing brighter and deeper than the plain heap.',
      colors: ['#b8763c', '#4f2713', '#ffb04a', '#fff2cc'],
      params: { glow: 1.15, pulse: 0.65, motes: 16, crush: 0.7 },
    },
    rotGlow: {
      about: 'A cold blue-green glow seeping through a dark, damp, sodden heap with almost no motes.',
      colors: ['#3d7f6a', '#16362f', '#7bffc4', '#eafff4'],
      speed: 0.85,
      params: { spread: 1.5, height: 0.8, stalks: 34, crush: 0.82, pulse: 0.35, motes: 8, lift: 0.7 },
    },
    tallPile: {
      about: 'A tall loose stack of long snapped stalks with a broad reach of light and many rising motes.',
      speed: 1.1,
      params: { spread: 1.6, height: 1.22, stalks: 34, crush: 0.3, glow: 1.25, glowReach: 1.3, motes: 22, lift: 1.5, pulse: 0.6 },
    },
    dimSmoulder: {
      about: 'A low, heavily crushed heap barely glowing, its light almost out with only a few slow motes.',
      speed: 0.8,
      params: { spread: 1.05, height: 0.7, stalks: 20, crush: 0.85, glow: 0.5, glowReach: 0.8, pulse: 0.22, motes: 5, lift: 0.6 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
