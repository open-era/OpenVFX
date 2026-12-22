import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { carriedGrub, floodSurface, raftWake, raftWorker } from '../../shapes/ant-raft-larvae.ts';

type Params = 'count' | 'raft' | 'size' | 'larva' | 'reach' | 'stride' | 'wake' | 'spray' | 'sway';

const DURATION = 3;
const RELEASE = 1.2;
// Each shape batch draws eight worker slots; three batches cover the whole raft.
const BATCH = 8;
const MAX_ANTS = 24;
const CLOSE = { size: (u: number): number => Math.max(0, 1 - u * u * 1.03) };
const tailShrink = (u: number): number => (u < 0.82 ? 1 : Math.max(0, 1 - (u - 0.82) / 0.18));
const RECEDE = { size: tailShrink, p: { keep: (u: number): number => Math.max(0, 1 - u * 1.25) } };
const COLLAPSE = { size: tailShrink, p: { fade: (u: number): number => Math.max(0, 1 - u * 2.1) } };
const DROP_CLOSE = { size: (u: number): number => Math.max(0, 1 - u * 1.3) };

function make(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const phase = fx.rand.angle();
  const phase2 = fx.rand.angle();
  const phase3 = fx.rand.angle();
  const tone = 0.9 + 0.12 * fx.rand.next();

  const count = Math.max(1, Math.min(MAX_ANTS, Math.round(p.count * fx.intensity)));
  const raftR = k * p.raft;
  const ant = k * p.size;
  const larva = p.larva;
  const reach = p.reach;
  const stride = Math.max(1, Math.round(p.stride));
  const calmGait = Math.max(1, Math.round(stride / 3));
  const swayAmp = k * p.sway * (calm ? 0.22 : 1);

  // Slot radii follow the golden-angle packing in the shape file.
  const clusterR = raftR * 0.92 * Math.sqrt((Math.max(1, count) - 0.5) / 12) * 1.04;
  const workerQuad = clusterR + ant * 1.25 + 0.04;
  const larvaQuad = clusterR + ant * 2.55 + 0.05;
  const edgeR = clusterR + ant * (1.35 + 0.75 * reach + 0.5 * larva);
  const wakeQuad = edgeR + 0.85 * p.wake * k;
  const waterQuad = wakeQuad * 1.1;
  const liftZ = k * (0.16 + 0.62 * reach);
  const wakeInner = Math.max(0.2, Math.min(0.88, edgeR / wakeQuad));

  // The whole raft rocks on the flood: horizontal sway is visible from above, the lift from the side.
  const drift = (u: number): [number, number, number] => [
    swayAmp * 0.09 * Math.sin(TAU * u + phase),
    swayAmp * 0.06 * Math.sin(2 * TAU * u + phase2),
    swayAmp * 0.014 * Math.sin(TAU * u + phase3),
  ];

  // 1. Floodwater sheet under everything, lying on the ground plane.
  fx.shape(floodSurface, {
    name: 'water', space: 'ground', size: waterQuad, color: 'primary', color2: 'secondary', color3: 'accent',
    glow: 0.14, close: RECEDE, p: { chop: calm ? 0.35 : 1, ragged: calm ? 0.55 : 1, flow: calm ? 0 : 1 },
  });

  // 2. Broken foam wake rings spreading out from the drifting raft, also on the water plane.
  fx.shape(raftWake, {
    name: 'wake', space: 'ground', size: wakeQuad, color: 'accent', color2: 'core', color3: 'secondary',
    glow: 0.3, close: COLLAPSE, pos: (u) => { const d = drift(u); return [d[0], d[1], 0]; },
    p: { inner: wakeInner, chop: calm ? 0.35 : 1, flow: calm ? 0 : 1 },
  });

  // 3. Workers and the pale larvae they hold above the water, in batches of eight slots.
  const batches = Math.max(1, Math.ceil(count / BATCH));
  for (let b = 0; b < batches; b++) {
    const first = b * BATCH;
    fx.shape(raftWorker, {
      name: 'ants', space: 'ground', size: workerQuad, color: 'secondary', color2: 'accent', color3: 'core',
      glow: 0.12, close: CLOSE,
      pos: (u) => { const d = drift(u); return [d[0], d[1], 0.024 + d[2]]; },
      p: { first, total: count, raft: raftR, ant, quad: workerQuad, stride: calm ? calmGait : stride },
    });
    fx.shape(carriedGrub, {
      name: 'larvae', space: 'ground', size: larvaQuad, color: 'core', color2: 'primary', color3: 'accent',
      glow: 0.26, close: CLOSE,
      pos: (u) => { const d = drift(u); return [d[0], d[1], liftZ + d[2]]; },
      p: { first, total: count, raft: raftR, ant, quad: larvaQuad, larva, reach },
    });
  }

  // 4. Droplets kicked up off the water around the raft, launched in 3D and pulled back down.
  if (p.spray > 0) {
    fx.field({
      name: 'droplets', space: 'ground', sprite: 'drop', rate: p.spray * fx.intensity * (calm ? 0.4 : 1), life: [0.75, 1.5],
      from: { shape: 'box', w: raftR * 1.6, h: raftR * 1.6, at: [0, 0] },
      from3d: { shape: 'box', w: raftR * 1.6, h: raftR * 1.6, d: 0.05 * k, at: [0, 0, 0.035 * k] },
      speed: [0.32 * k, 1.2 * k], tilt: 1.15, gravityZ: -4.8 * k, drag: 1.45, dragZ: 1.5,
      size: [0.032 * k, 0.062 * k], sizeOver: keys([0, 0.42], [0.16, 1], [0.72, 0.86], [1, 0.4]),
      alphaOver: keys([0, 0], [0.12, 1], [0.72, 0.88], [1, 0]),
      color: ['core', 'accent', 'primary'], glow: 0.55, close: DROP_CLOSE,
    });
  }

  fx.sound('water', { loop: true, volume: 0.2, pitch: tone });
}

export default defineEffect({
  id: 'nature.ant-raft-larvae',
  title: 'Ants carrying larvae over floodwater',
  category: 'nature',
  use: 'Play over a floodwater surface to show a living raft of ants drifting with their white larvae held above the water.',
  find: {
    en: ['ants carrying larvae above floodwater', 'ant raft in flood', 'fire ants carrying brood over water', 'ants floating on floodwater with larvae', 'insect raft on flood water', 'ants rescuing larvae from a flood'],
    zh: ['蚂蚁搬幼虫过洪水', '蚁筏渡洪水', '蚂蚁扛着幼虫浮在水面', '洪水中的蚁群', '蚂蚁救幼虫'],
  },
  events: ['ambient.fireflies'],
  kind: 'flock', objects: ['water'], elemental: true,
  timing: 'loop', duration: DURATION, release: RELEASE,
  extent: 3.14, extentMax: 4.3,
  params: {
    count: { default: 14, min: 6, max: 18, about: 'Worker ants in the floating raft, rounded to whole insects.' },
    raft: { default: 1.25, min: 1, max: 1.5, about: 'Half-width of the drifting raft in units.' },
    size: { default: 0.32, min: 0.2, max: 0.42, about: 'Half-length of one worker ant in units.' },
    larva: { default: 0.95, min: 0.6, max: 1.2, about: 'Size of the pale larva each worker carries, relative to its carrier.' },
    reach: { default: 0.45, min: 0.1, max: 0.75, about: 'How far ahead of its jaws each worker holds its larva, and how much higher above the water it rides.' },
    stride: { default: 7, min: 3, max: 11, about: 'Leg paddling cycles per loop, rounded to whole cycles.' },
    wake: { default: 1, min: 0.65, max: 1.25, about: 'Reach of the foam wake rings spreading out from the raft.' },
    spray: { default: 12, min: 0, max: 26, about: 'Water droplets kicked up around the raft per second; 0 for none.' },
    sway: { default: 0.6, min: 0.05, max: 1.2, about: 'How far the whole raft rocks and drifts on the current.' },
  },
  variants: {
    flashFlood: {
      about: 'A fast, wide rush of floodwater with a dense scrambling raft and plenty of spray.',
      speed: 1.3, params: { count: 18, raft: 1.42, wake: 1.2, spray: 24, stride: 9, sway: 1 },
    },
    larvaBridge: {
      about: 'A slow, tight knot of big workers holding oversized pale larvae far out in front.',
      speed: 0.75, params: { count: 8, raft: 1.05, size: 0.4, larva: 1.15, reach: 0.72, stride: 4, wake: 0.78, spray: 4 },
    },
    nightDrift: {
      about: 'A cool blue-black raft gliding slowly on dark calm floodwater with faint spray.',
      colors: ['#4a6fa5', '#16243d', '#9fd4ff', '#f0fbff'], speed: 0.8,
      params: { count: 12, raft: 1.35, wake: 0.85, spray: 5, sway: 1.1, stride: 5, reach: 0.35 },
    },
    muddySweep: {
      about: 'A warm muddy brown current with a broad busy raft and heavy droplets.',
      colors: ['#b07a45', '#3c2614', '#f0b96a', '#fff0cf'], speed: 1.15,
      params: { count: 16, raft: 1.4, size: 0.28, larva: 0.75, spray: 18, wake: 1.1, reach: 0.55 },
    },
  },
  build(fx) {
    make(fx, fx.reduced === true);
  },
});
