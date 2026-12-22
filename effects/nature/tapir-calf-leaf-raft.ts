import { clamp01, defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import {
  pondWater, raftLeaf, tapirCalfBack, tapirCalfBody, tapirCalfHead, tapirCalfLegs,
} from '../../shapes/nature-tapir-calf-leaf-raft.ts';

type Param = 'raftSize' | 'calfHeight' | 'bob' | 'orbit' | 'ripple' | 'spray' | 'motes' | 'sway' | 'snout';

interface LeafSpec {
  x: number;
  y: number;
  w: number;
  h: number;
  height: number;
  rot: number;
  phase: number;
}

// The raft under the calf, far leaves first so the near ones overlap them in draw order.
const RAFT: readonly LeafSpec[] = [
  { x: -0.30, y: 0.34, w: 0.94, h: 0.78, height: 0.035, rot: 0.42, phase: 0.0 },
  { x: 0.80, y: 0.20, w: 0.78, h: 0.64, height: 0.030, rot: 0.95, phase: 1.9 },
  { x: 0.00, y: 0.08, w: 1.14, h: 0.92, height: 0.052, rot: -0.16, phase: 3.1 },
  { x: -0.52, y: -0.36, w: 0.84, h: 0.70, height: 0.064, rot: -0.62, phase: 4.4 },
  { x: 0.52, y: -0.44, w: 0.80, h: 0.66, height: 0.058, rot: 0.38, phase: 5.3 },
];

// Loose leaves drifting round the raft, each on its own phase of the current.
const DRIFT: readonly { hw: number; hh: number; phase: number; height: number }[] = [
  { hw: 0.44, hh: 0.37, phase: 0.15, height: 0.024 },
  { hw: 0.36, hh: 0.31, phase: 2.35, height: 0.020 },
  { hw: 0.40, hh: 0.34, phase: 4.55, height: 0.022 },
];

function ride(fx: Fx<Param>, calm: boolean): void {
  const { raftSize, calfHeight, bob, orbit, ripple, spray, motes, sway, snout } = fx.p as Record<Param, number>;
  const k = Math.sqrt(fx.intensity);
  const dur = fx.duration;
  const motion = calm ? 0.35 : 1;
  const play = fx.rand.next();
  const start = fx.rand.range(0, TAU);
  const driftTurn = fx.rand.range(0, TAU);

  // 1. The pond surface lies flat on the floor, with ripple rings and broken reflections rolling across it.
  fx.shape(pondWater, {
    name: 'pond', space: 'ground', dur, pos: [0, 0.02, 0.004], size: [1.95, 1.30],
    color: 'accent', color2: 'secondary', color3: 'core', glow: 0.1,
    p: { ring: ripple, phase: play },
  });

  // 2. The raft of broad floating leaves under the calf, bobbing and rocking on the swell at their own heights.
  for (const leaf of RAFT) {
    const ph = leaf.phase + start;
    fx.shape(raftLeaf, {
      name: 'raft', space: 'ground', dur,
      pos: (u: number): Vec3 => [
        leaf.x * raftSize,
        leaf.y * raftSize + 0.020 * raftSize * motion * Math.sin(TAU * u + ph),
        leaf.height * raftSize + 0.012 * raftSize * bob * motion * Math.sin(TAU * u + ph + 0.6),
      ],
      size: [leaf.w * raftSize, leaf.h * raftSize],
      rot: (u: number) => leaf.rot + 0.085 * bob * motion * Math.sin(TAU * u + ph),
      color: 'primary', color2: 'secondary', color3: 'core', glow: 0.06,
      p: { bend: (u: number) => 0.38 * bob * motion * Math.sin(TAU * u + ph + 0.9), phase: leaf.phase, notch: 1 },
    });
  }

  // 3. Loose leaves circling on the water around the raft, each on its own ground position and height.
  for (const [i, leaf] of DRIFT.entries()) {
    const ph = driftTurn + leaf.phase + play * 0.4;
    fx.shape(raftLeaf, {
      name: 'leaves', space: 'ground', dur,
      pos: (u: number): Vec3 => {
        const a = ph + TAU * u;
        return [
          Math.cos(a) * 1.18 * orbit,
          0.14 + Math.sin(a) * 0.64 * orbit,
          leaf.height + 0.008 * motion * Math.sin(TAU * u + i * 2.1),
        ];
      },
      rot: (u: number) => ph * 0.4 + TAU * u + 0.7 * i + 0.10 * motion * Math.sin(TAU * 2 * u + i),
      size: [leaf.hw, leaf.hh],
      color: 'primary', color2: 'secondary', color3: 'core', glow: 0.06,
      p: { bend: (u: number) => 0.32 * motion * Math.sin(TAU * u + i * 1.7 + 0.5), phase: leaf.phase + i * 0.37, notch: 1 },
    });
  }

  // 4. The tapir calf standing on the raft. Its pieces stand upright at their own depths: the far legs and tail sit
  //    behind, the torso on the raft's centre plane, the near legs in front of it and the head and trunk out front.
  const s = 0.95 * calfHeight;
  const baseX = 0.02;
  const rock = (u: number) => 0.020 * sway * motion * Math.sin(TAU * u + play * TAU + 0.8);
  const bobY = (u: number) => 0.028 * bob * motion * Math.sin(TAU * u + play * TAU);
  const lift = (u: number) => 0.12 + 0.88 * s + bobY(u);
  const calf = {
    name: 'calf', dur, facing: 'upright' as const, size: s,
    color: 'primary' as const, color2: 'secondary' as const, color3: 'core' as const, glow: 0.05,
  };
  fx.shape(tapirCalfBack, { ...calf, pos: (u: number): Vec3 => [baseX, lift(u), -0.20], rot: rock });
  fx.shape(tapirCalfBody, { ...calf, pos: (u: number): Vec3 => [baseX, lift(u), 0.0], rot: rock });
  fx.shape(tapirCalfLegs, { ...calf, pos: (u: number): Vec3 => [baseX, lift(u), 0.16], rot: rock });
  const blink = (u: number) => clamp01(1 - Math.abs(u - 0.63) / 0.038);
  const pulse = (u: number, at: number, w: number) => Math.exp(-((u - at) / w) * ((u - at) / w));
  fx.shape(tapirCalfHead, {
    ...calf, pos: (u: number): Vec3 => [baseX, lift(u), 0.22], rot: rock,
    p: {
      trunk: (u: number) => 0.16 * snout * motion * Math.sin(TAU * 2 * u + start + 1.1),
      blink,
      ear: (u: number) => 0.75 * pulse(u, 0.27, 0.030) + 0.55 * pulse(u, 0.72, 0.035),
    },
  });

  // 5. Droplets flicked up from the raft edge and the wet leaves, thrown upward in space and pulled back down.
  if (spray > 0) {
    fx.field({
      name: 'droplets', space: 'ground', sprite: 'drop',
      rate: 7 * spray * k * (calm ? 0.5 : 1),
      life: [0.6, 1.2],
      from: { shape: 'box', w: 1.7 * raftSize, h: 1.0 * raftSize, at: [0, 0.10] },
      from3d: { shape: 'box', w: 1.7 * raftSize, h: 1.0 * raftSize, d: 0.08, at: [0, 0.10, 0.07] },
      tilt: 1.25, spread: 1.2, speed: [0.55, 1.45],
      gravityZ: -4.6, drag: 0.9, dragZ: 1.2,
      size: [0.045, 0.10],
      sizeOver: keys([0, 0.25], [0.15, 1], [0.75, 0.85], [1, 0]),
      alphaOver: keys([0, 0], [0.12, 1], [0.72, 0.85], [1, 0]),
      color: ['core', 'accent', 'primary'],
      glow: 0.5,
    });
  }

  // 6. Small glowing motes drifting up over the pond at their own heights above the water.
  if (motes > 0) {
    fx.sprites({
      name: 'motes', space: 'ground', sprite: 'mote',
      rate: 5 * motes * k * (calm ? 0.45 : 1),
      life: [1.0, 2.0],
      from: { shape: 'box', w: 1.9 * raftSize, h: 1.2 * raftSize, at: [0, 0.18] },
      speed: [0.03, 0.16],
      gravity: -0.10,
      drag: 0.5,
      wobble: { amp: 0.10, freq: 1.4 },
      depthOffset: (p) => 0.16 + (p.r[3] - 0.5) * 0.75 + 0.50 * p.u,
      size: [0.035, 0.065],
      sizeOver: keys([0, 0.5], [0.2, 1], [0.8, 0.95], [1, 0.4]),
      alphaOver: keys([0, 0], [0.2, 1], [0.72, 0.9], [1, 0]),
      color: ['core', 'accent'],
      glow: 0.75,
    });
  }

  fx.sound('water', { loop: true, volume: 0.24, pitch: 0.78 });
  fx.sound('rain', { loop: true, volume: 0.08, pitch: 1.05 });
}

export default defineEffect({
  id: 'nature.tapir-calf-leaf-raft',
  title: 'Tapir calf on a floating leaf raft',
  category: 'nature',
  use: 'Place on a pond when a young tapir should drift past riding a raft of floating leaves, with ripples, droplets and drifting motes.',
  find: {
    en: ['tapir calf riding floating leaves', 'baby tapir on a leaf raft', 'calf drifting on a raft of leaves', 'floating leaf raft on a pond', 'young tapir riding leaves'],
    zh: ['貘幼崽坐在漂浮的树叶上', '小貘乘树叶漂流', '水面漂浮的树叶筏', '小貘骑在落叶上', '池塘里乘叶漂流的小动物'],
  },
  events: ['ambient.fireflies'],
  timing: 'loop', duration: 6, release: 0.9,
  center: [0, 0.18], extent: 2.05,
  kind: 'motes', objects: ['calf', 'raft'],
  params: {
    raftSize: { default: 1, min: 0.78, max: 1.2, about: 'Scale of the leaf raft spread on the water.' },
    calfHeight: { default: 1, min: 0.78, max: 1.2, about: 'Height of the tapir calf relative to its default size.' },
    bob: { default: 0.55, min: 0, max: 1, about: 'How much the raft and calf rock and bob on the swell, 0 for still water.' },
    orbit: { default: 0.86, min: 0.45, max: 1.25, about: 'How far the loose leaves circle out from the raft.' },
    ripple: { default: 1, min: 0.35, max: 1.6, about: 'Strength of the ripple rings rolling across the pond.' },
    spray: { default: 0.55, min: 0, max: 1, about: 'Droplets flicked up from the water each second, 0 for none.' },
    motes: { default: 0.6, min: 0, max: 1.4, about: 'Glowing motes rising over the pond each second, 0 for none.' },
    sway: { default: 0.8, min: 0.2, max: 1.5, about: 'How far the calf rocks from side to side on the raft.' },
    snout: { default: 0.9, min: 0.2, max: 1.6, about: 'How far the calf sways its trunk from side to side.' },
  },
  variants: {
    lotusDawn: {
      about: 'A dawn-pink pond with a taller calf and broad slow ripples.',
      colors: ['#ff8fb0', '#7b3a8f', '#ffe08a', '#fff7ee'],
      params: { calfHeight: 1.12, raftSize: 1.08, ripple: 1.35, bob: 0.72 }, speed: 0.85,
    },
    reedWet: {
      about: 'A rain-glossed green pond dappled with droplets and broad ripples.',
      colors: ['#8fd14f', '#1f5a4a', '#d7f27a', '#f2fff4'],
      params: { spray: 1, motes: 0.25, ripple: 1.45, orbit: 0.7 }, speed: 1.15,
    },
    tinyPond: {
      about: 'A compact miniature pond with a small calf on a small raft.',
      colors: ['#6fd3e8', '#2c4a8c', '#f8d977', '#f6fbff'],
      params: { raftSize: 0.8, calfHeight: 0.84, orbit: 0.55, spray: 0.3, motes: 0.35 }, scale: 0.86,
    },
    amberDrift: {
      about: 'Amber leaves on violet water with a playful high bob and a wide orbit.',
      colors: ['#ffb347', '#7a2f6d', '#ffe9a3', '#fff9e8'],
      params: { bob: 1, orbit: 1.2, raftSize: 1.14, snout: 1.4, sway: 1.2 }, speed: 0.9,
    },
  },
  build: (fx) => ride(fx, false),
  reduced: (fx) => ride(fx, true),
});
