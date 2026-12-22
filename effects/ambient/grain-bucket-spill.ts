import { defineEffect, fade, keys, type Fx, type Vec2 } from '../../core/index.ts';
import { grainCrest, grainPail } from '../../shapes/grain-bucket-spill.ts';

type Param =
  | 'count'
  | 'grainSize'
  | 'heap'
  | 'pour'
  | 'bucketSize'
  | 'tilt'
  | 'spread'
  | 'gravity'
  | 'chaff'
  | 'tumble';

function spill(fx: Fx<Param>, calm: boolean): void {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const dur = fx.duration;

  // Bucket geometry: body leaning toward the pouring side, in its own local frame (uv -1..1).
  const S = p.bucketSize * (0.86 + 0.14 * k);
  const ang = -p.tilt;
  const ca = Math.cos(ang);
  const sa = Math.sin(ang);
  const px = -0.35 * S;
  const py = 0.30 * S;
  const local = (ux: number, uy: number): Vec2 => [
    px + S * (ca * ux - sa * uy),
    py + S * (sa * ux + ca * uy),
  ];

  // Appearance envelope: the bucket and its crest settle in, hold while pouring, then retire cleanly.
  const hold = keys([0, 0], [0.08, 1], [0.84, 1], [0.95, 0], [1, 0]);
  const crestHold = keys([0, 0], [0.065, 1], [0.85, 1], [0.96, 0], [1, 0]);
  const rattle = keys([0, 0], [0.09, 1], [0.72, 0.45], [0.88, 0], [1, 0]);
  // Slight seeded yaw variation adds per-play variety without altering the 2D silhouette.
  const rattlePhase = fx.rand.angle();
  const sway = (u: number): number => ang + 0.016 * Math.sin(u * 22 + rattlePhase) * rattle(u);

  fx.shape(grainPail, {
    name: 'bucket', dur, pos: [px, py, 0], facing: 'upright', rot: sway, size: u => S * hold(u),
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
  });

  const spillCurve = keys([0, 0.08], [0.055, 0.5], [0.16, 1], [1, 1]);
  fx.shape(grainCrest, {
    name: 'crest', dur, pos: [px, py, 0.075 * S], facing: 'upright', rot: sway, size: u => S * crestHold(u),
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: { heap: p.heap, spill: spillCurve, grain: 14 },
  });

  // Kernels leave the crest over the right lip and tumble down under real gravity, fanning in Z in 3D hosts.
  const pourStart = 0.20;
  const pourDur = p.pour;
  const calmK = calm ? 0.62 : 1;
  const grain = p.grainSize * (0.86 + 0.14 * k);
  const lipA = local(0.38, 0.66);
  const lipB = local(0.84, 0.30);
  const from = {
    shape: 'line' as const,
    from: [lipA[0], lipA[1]] as [number, number],
    to: [lipB[0], lipB[1]] as [number, number],
  };
  fx.sprites({
    name: 'kernels', sprite: 'mote', from, at: pourStart, emit: pourDur,
    count: p.count * fx.intensity, gravity: p.gravity, dir: -1.12, spread: p.spread,
    speed: [0.15 * calmK, 1.35 * calmK], drag: 0.18, life: [0.46, 0.7],
    depthOffset: (pt) => 0.08 * S + (pt.r[3] - 0.5) * 0.72 * S * (0.45 + 0.9 * pt.u),
    size: [grain * 0.66, grain * 1.08], sizeOver: fade(0.07, 0.2),
    aspect: [0.74, 1.28], rot: [0, 6.28], spin: [-p.tumble * calmK, p.tumble * calmK],
    alphaOver: fade(0.06, 0.18), color: ['core', 'primary', 'secondary'], glow: 0.18,
  });

  if (p.chaff > 0) {
    fx.sprites({
      name: 'fines', sprite: 'mote', from, at: pourStart + 0.02, emit: pourDur,
      count: p.chaff * fx.intensity, gravity: p.gravity * 0.42, dir: -1.0, spread: p.spread * 1.4 + 0.35,
      speed: [0.2 * calmK, 1.2 * calmK], drag: 1.1, life: [0.38, 0.68],
      depthOffset: (pt) => 0.09 * S + (pt.r[3] - 0.5) * 1.05 * S * (0.45 + 1.1 * pt.u),
      size: [grain * 0.3, grain * 0.62], sizeOver: fade(0.12, 0.24),
      spin: [-p.tumble * 0.6 * calmK, p.tumble * 0.6 * calmK],
      alphaOver: fade(0.1, 0.28), color: ['accent', 'core', 'primary'], glow: 0.22,
    });
  }

  fx.sound('sweep', { at: 0.12, volume: 0.16, pitch: 1.15 });
  fx.sound('rain', { at: pourStart, volume: 0.42, pitch: 1.38 });
  fx.sound('hit', { at: pourStart + 0.06, volume: 0.14, pitch: 1.66 });
}

export default defineEffect({
  id: 'ambient.grain-bucket-spill',
  title: 'Grain spilling over bucket rim',
  category: 'ambient',
  use: 'Place at the foot of a brimming bucket when kernels heap above the rim and tumble over its edge.',
  find: {
    en: ['grain spilling over bucket edge', 'kernels tumbling over bucket rim', 'bucket overflowing grain', 'grain pouring over pail lip', 'spilled kernels from bucket'],
    zh: ['谷物从桶沿溢出', '谷粒溢出桶边', '满桶谷粒洒落', '谷堆翻过桶沿'],
  },
  events: ['item.drop'],
  timing: 'once',
  duration: 2.4,
  center: [-0.03, -0.17],
  extent: 1.5,
  extentMax: 1.95,
  kind: 'grains',
  objects: ['bucket'],
  params: {
    count: { default: 170, min: 64, max: 260, about: 'Number of kernels tumbling over the rim.' },
    grainSize: { default: 0.095, min: 0.065, max: 0.125, about: 'Size of each kernel in effect units.' },
    heap: { default: 0.55, min: 0.2, max: 0.9, about: 'Height of the grain heap above the rim.' },
    pour: { default: 1, min: 0.5, max: 1.15, about: 'Seconds the kernels take to slip over the rim.' },
    bucketSize: { default: 1, min: 0.78, max: 1.24, about: 'Size of the bucket.' },
    tilt: { default: 0.26, min: 0, max: 0.5, about: 'Radians the bucket leans toward the spill.' },
    spread: { default: 0.5, min: 0.18, max: 1, about: 'Fan angle of kernels tumbling over the lip.' },
    gravity: { default: 4.8, min: 2.8, max: 5.4, about: 'Downward acceleration of the falling kernels.' },
    chaff: { default: 34, min: 0, max: 70, about: 'Number of fine chaff motes lifted from the spill; 0 for none.' },
    tumble: { default: 6, min: 2, max: 10, about: 'Spin rate of the tumbling kernels in radians per second.' },
  },
  variants: {
    brimming: {
      about: 'An overfull bucket heaps grain high and pours a broad fast stream of golden kernels.',
      colors: ['#efbf4c', '#8f5a1f', '#ffeea0', '#fff9df'],
      params: { heap: 0.87, count: 240, pour: 0.72, spread: 0.7, grainSize: 0.1 },
    },
    trickle: {
      about: 'A low heap releases a slow sparse trickle of small kernels close to the rim.',
      params: { heap: 0.23, count: 64, pour: 1.13, spread: 0.22, grainSize: 0.068, chaff: 16 }, speed: 0.8,
    },
    chaffy: {
      about: 'Pale dry husks and chaff drift far off a shallow heap in a powdery spill.',
      colors: ['#d8c08b', '#6e5a36', '#f5e9bd', '#fffbe9'],
      params: { heap: 0.38, count: 92, chaff: 68, spread: 0.82, gravity: 3.2 },
    },
    coarse: {
      about: 'Big heavy kernels surge quickly over a steeply leaning bucket.',
      colors: ['#d9a441', '#6f4420', '#ffe09a', '#fff6d6'],
      params: { grainSize: 0.122, count: 92, tilt: 0.48, spread: 0.4, heap: 0.68, gravity: 5.2, tumble: 9 },
    },
    toastedSesame: {
      about: 'Loose pale sesame seeds tumble freely and toast from cream to chestnut brown as they spill from a warm wooden bucket.',
      colors: [{ at: 0, color: '#fdf0cf' }, { at: 0.35, color: '#e6bc76' }, { at: 0.7, color: '#a9642a' }, { at: 1, color: '#4a2410' }],
      parts: {
        crest: { colors: ['#c99a52', '#f6e4b8', '#a8672a'] },
        kernels: { colors: [{ at: 0, color: '#fff7df' }, { at: 0.34, color: '#efcb88' }, { at: 0.7, color: '#b56b2a' }, { at: 1, color: '#522810' }] },
        fines: { colors: ['#c98a45', '#7a4620', '#f3dfb4'] },
      },
      params: { grainSize: 0.078, count: 260, heap: 0.62, pour: 1.05, spread: 0.82, gravity: 3.4, tumble: 10, chaff: 20, tilt: 0.34 },
      speed: 0.85,
      glow: 0.6,
    },
  },
  build: fx => spill(fx, false),
  reduced: fx => spill(fx, true),
});
