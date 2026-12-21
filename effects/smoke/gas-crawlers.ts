import { defineEffect, keys } from '../../core/index.ts';
import type { Vec3 } from '../../core/types.ts';
import { gasFold } from '../../shapes/gas-crawlers.ts';

/** A sheet's normal in effect axes (right, height, toward the viewer), turned by yaw and pitch. */
const sheet = (yaw: number, pitch: number): Vec3 => {
  const c = Math.cos(pitch);
  return [Math.sin(yaw) * c, Math.sin(pitch), Math.cos(yaw) * c];
};

function cloud(fx: Parameters<Parameters<typeof defineEffect>[0]['build']>[0], calm: boolean) {
  const { radius, count, grain, swell, crawl, curl } = fx.p as Record<'radius' | 'count' | 'grain' | 'swell' | 'crawl' | 'curl', number>;
  const size = radius * Math.sqrt(fx.intensity);
  // The bank rolls in space: the main body billows to the back, the curling front wisp and the
  // low lane of lights lean out toward the viewer, and the upper lane curls back over the top.
  // Each sheet sits on its own depth plane and turns to its own facing, so the bank has real
  // thickness and its layers separate as the camera orbits. Flat hosts ignore z and facing and
  // keep the exact place, size, colour and timing of the original 2D drawing.
  const basePitch = 0.42; // the floor view's downward look at 0 degrees
  const stage: readonly { z: number; yaw: number; pitch: number }[] = [
    { z: -0.06, yaw: -0.03, pitch: -0.02 }, // gas body
    { z: 0.12, yaw: 0.07, pitch: -0.06 },   // wisp: curling front edge
    { z: 0.13, yaw: 0.055, pitch: -0.05 },  // specks: low lane, at the front
    { z: 0.04, yaw: 0.02, pitch: 0.00 },    // specks: middle lane
    { z: -0.11, yaw: -0.075, pitch: 0.05 }, // specks: upper lane, curled back over the top
  ];
  const cells = Math.max(3, Math.round(count * Math.sqrt(fx.intensity)));
  const turn = 2 * Math.PI;
  const phase = (u: number) => calm ? 0.12 * Math.sin(turn * u) : turn * u;
  // Each lane returns by a whole number of cells. The small hesitation at a
  // crest changes the pace without changing the distance covered in one loop.
  const travel = (u: number) => cells * (calm ? 0.023 * Math.sin(turn * u)
    : u + crawl * Math.sin(2 * turn * u) / (2 * turn));
  const p = { phase, fold: swell, travel, count: cells, grain, seed: curl };
  const close = { size: keys([0, 1], [0.22, 0.93], [0.58, 0.36], [0.85, 0]) };
  fx.shape(gasFold, {
    name: 'gas', size, color: 'secondary', color2: 'primary', color3: 'accent',
    pos: [0, 0, stage[0]!.z * size], facing: sheet(stage[0]!.yaw, basePitch + stage[0]!.pitch),
    p: { ...p, layer: 0 }, close,
  });
  fx.shape(gasFold, {
    name: 'wisp', size, color: 'primary', color2: 'accent',
    pos: [0, 0, stage[1]!.z * size], facing: sheet(stage[1]!.yaw, basePitch + stage[1]!.pitch),
    p: { ...p, layer: 1 }, close,
  });
  for (const layer of [2, 3, 4]) {
    const st = stage[layer - 1]!;
    fx.shape(gasFold, {
      name: 'specks', size, color: layer === 3 ? 'primary' : 'accent', color2: 'core', glow: 0.76,
      pos: [0, 0, st.z * size], facing: sheet(st.yaw, basePitch + st.pitch),
      p: { ...p, layer }, close,
    });
  }
  fx.sound('hiss' as Parameters<typeof fx.sound>[0], { loop: true, volume: 0.15 });
}

export default defineEffect({
  id: 'smoke.gas-crawlers',
  title: 'Bright specks crawling on gas',
  category: 'smoke',
  use: 'Place at the centre of a charged gas pocket to show pinpoints of light crawling over its rolling folds.',
  find: {
    en: ['bright specks crawling on gas', 'glowing motes on vapor', 'charged gas cloud', 'sparks creeping across fog'],
    zh: ['气体上爬动的亮点', '带电气云', '雾气表面游动的光粒'],
  },
  events: ['ambient.fireflies', 'weather.fog'],
  timing: 'loop',
  duration: 6,
  release: 0.6,
  extent: 2.4,
  extentMax: 3.2,
  kind: 'motes',
  objects: [],
  elemental: true,
  params: {
    radius: { default: 2.4, min: 1.5, max: 3.2, about: 'Size of the entire rolling gas bank.' },
    count: { default: 6, min: 3, max: 9, about: 'Number of lights per turn of each current.' },
    grain: { default: 0.036, min: 0.023, max: 0.052, about: 'Radius of a bright speck relative to the cloud.' },
    swell: { default: 0.14, min: 0.04, max: 0.23, about: 'Height of the billows carrying the specks.' },
    crawl: { default: 0.64, min: 0.1, max: 0.95, about: 'How much the specks slow and surge along a fold.' },
    curl: { default: 1.4, min: 0, max: 5, about: 'Starting turn of the rolling folds and their eddies.' },
  },
  variants: {
    swamp: {
      about: 'Large yellow lights creep over a slow bank of marsh gas.',
      colors: ['#56be75', '#184f57', '#bcf640', '#fffad5'], speed: 0.6,
      params: { count: 4, grain: 0.05, swell: 0.21 },
    },
    static: {
      about: 'Fine, fast lights race across a shallow blue ion cloud.',
      colors: ['#4889cf', '#332780', '#45e9fa', '#f5ffff'], speed: 1.4,
      params: { count: 9, grain: 0.026, swell: 0.06, crawl: 0.92 },
    },
    cinders: {
      about: 'A compact plume carries a handful of hot orange embers.',
      colors: ['#b84828', '#532337', '#ff9131', '#fff4ae'],
      params: { radius: 1.65, count: 3, grain: 0.046, curl: 4.3 },
    },
  },
  build(fx) { cloud(fx, false); },
  reduced(fx) { cloud(fx, true); },
});
