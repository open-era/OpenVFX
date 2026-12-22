import { clamp01, defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { materialPaint } from '../../core/index.ts';
import { clod, clodCluster, grubBody, grubHead, rootCrack } from '../../shapes/grub-roots.ts';

type Params = 'roots' | 'reach' | 'girth' | 'arch' | 'crack' | 'grubSize' | 'pace' | 'dirt';

const DUR = 2.8;
const TAU2 = TAU;

const unit = (x: number): number => clamp01(x);
const smooth = (x: number): number => {
  const v = clamp01(x);
  return v * v * (3 - 2 * v);
};
const easeT = (t: number): number => {
  const v = clamp01(t);
  return v * v * (3 - 2 * v);
};

/** Under-damped spring step: 0 at t = 0, overshoots a little, settles at 1. */
const spring = (t: number): number => {
  if (t <= 0) return 0;
  const w = 16;
  const z = 0.36;
  const wd = w * Math.sqrt(1 - z * z);
  return 1 - Math.exp(-z * w * t) * (Math.cos(wd * t) + (z / Math.sqrt(1 - z * z)) * Math.sin(wd * t));
};

interface RootData {
  xCross: number;
  xA: number;
  xB: number;
  zA: number;
  zB: number;
  H: number;
  phase: number;
  tCross: number;
}

/** Shared builder for the full and reduced-motion builds, so the two cannot drift apart. */
function burrow(fx: Fx<Params>, calm: boolean): void {
  const { roots, reach, girth, arch, crack, grubSize, pace, dirt } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const rk = reach * k;
  const soft = fx.look.edge > 0.2;
  const gs = grubSize * k;

  // The grub travels left to right over the tunnel; particle emission and splits follow its progress.
  const travSpan = Math.min(0.74, 0.66 / pace);
  const xStart = -1.12 * rk;
  const xEnd = 1.16 * rk;
  const gx = (u: number): number => xStart + (xEnd - xStart) * easeT(u / travSpan);
  const crossingU = (x: number): number => {
    const f = clamp01((x - xStart) / (xEnd - xStart));
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 22; i += 1) {
      const mid = (lo + hi) / 2;
      if (easeT(mid) < f) lo = mid;
      else hi = mid;
    }
    return ((lo + hi) / 2) * travSpan;
  };

  // A small seeded variation for the wriggle, so two plays never draw the same picture.
  const wrigPhase = fx.rand.range(0, TAU2);
  const wrigFreq = 7.5 + 0.5 * fx.rand.next();
  const wrigAmp = calm ? 0.6 : 1;

  // 1. Roots: each one arches across the tunnel at its own x, spanning depth, and springs apart when the grub
  // crosses it (one ribbon per root: the two halves are separated by a zero-width gap at the crack).
  const nRoots = Math.max(2, Math.min(5, Math.round(roots)));
  const rootList: RootData[] = [];
  for (let i = 0; i < nRoots; i += 1) {
    const t = (i + 0.5) / nRoots;
    const xCross = (-0.72 + 1.42 * t + fx.rand.range(-0.05, 0.05)) * rk;
    const flip = i % 2 === 0 ? 1 : -1;
    const zA = -flip * (0.55 + 0.25 * fx.rand.next()) * rk;
    const zB = flip * (0.52 + 0.28 * fx.rand.next()) * rk;
    const xA = xCross - (0.40 + 0.11 * fx.rand.next()) * rk;
    const xB = xCross + (0.42 + 0.11 * fx.rand.next()) * rk;
    const H = arch * (0.80 + 0.25 * fx.rand.next()) * k;
    const phase = fx.rand.range(0, TAU2);
    rootList.push({ xCross, xA, xB, zA, zB, H, phase, tCross: crossingU(xCross) * DUR });
  }
  const rootAt = (i: number): RootData => rootList[Math.max(0, Math.min(nRoots - 1, i))] as RootData;
  const rootEnv = (u: number): number => 1 - smooth((u - 0.80) / 0.17);

  for (const r of rootList) {
    const path = (s: number, u: number): [number, number, number] => {
      const dt = u * DUR - r.tCross;
      const g = dt > 0 ? Math.min(1.5, spring(calm ? dt * 0.55 : dt)) * crack : 0;
      const archY = Math.pow(Math.max(0, Math.sin(Math.PI * s)), 1.05);
      const gnarl = 0.10 * rk * (Math.sin(s * 8.5 + r.phase) + 0.45 * Math.sin(s * 17.0 + r.phase * 1.7)) * Math.sin(Math.PI * s);
      let x = r.xA + (r.xB - r.xA) * s + gnarl;
      let y = 0.04 * k + r.H * archY + 0.045 * k * Math.sin(s * 13.0 + r.phase) * archY;
      let z = r.zA + (r.zB - r.zA) * s + 0.10 * rk * Math.sin(s * 6.5 + r.phase) * Math.sin(Math.PI * s);
      if (g > 0) {
        const side = s < 0.5 ? -1 : 1;
        const m = Math.pow(Math.max(0, 1 - Math.abs(2 * s - 1)), 1.2);
        x += side * 0.50 * rk * g * m;
        y += 0.24 * k * g * m * (0.65 + 0.35 * r.H);
        z += side * 0.22 * rk * g * m;
      }
      return [x, y, z];
    };
    fx.ribbon({
      name: 'roots',
      dur: DUR,
      segments: 28,
      path,
      width: (u: number) => girth * k * (0.9 + 0.1 * Math.sin(u * 22 + r.phase)) * rootEnv(u),
      taper: (s: number) => {
        const ends = smooth(Math.min(s, 1 - s) / 0.12);
        const gap = smooth((Math.abs(2 * s - 1) - 0.17) / 0.10);
        const bark = 0.80 + 0.20 * Math.sin(s * 24 + r.phase);
        return ends * gap * bark;
      },
      alpha: (u: number) => 1 - smooth((u - 0.86) / 0.10),
      color: ['secondary', 'primary', 'core', 'primary', 'secondary'],
      glow: soft ? 0.28 : 0.06,
    });
  }

  // 2. The soil fissure along the tunnel on the floor, branching at the root crossings.
  const cw = 1.5 * rk + 0.25;
  const cd = 0.78 * rk + 0.18;
  const turn = fx.rand.range(-0.04, 0.04);
  const crackOpen = keys([0, 0.25], [0.06, 0.85], [0.55, 1], [0.82, 1], [0.90, 0.72], [0.985, 0]);
  fx.shape(rootCrack, {
    name: 'cracks',
    space: 'ground',
    dur: DUR,
    pos: [0, 0, 0.006],
    size: [cw, cd],
    rot: turn,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: (u: number) => 1 - smooth((u - 0.84) / 0.11),
    glow: soft ? 0.12 : 0.02,
    p: {
      head: (u: number) => (gx(u) + 0.06) / cw,
      open: crackOpen,
      r1: rootAt(0).xCross / cw,
      r2: rootAt(Math.floor(nRoots / 2)).xCross / cw,
      r3: rootAt(nRoots - 1).xCross / cw,
    },
  });

  // 3. Dust puffs rising out of the disturbed soil along the tunnel (3D volume emission).
  const emitWin = Math.max(0.2, travSpan * DUR * 0.95);
  fx.field({
    name: 'dust',
    sprite: 'puff',
    at: 0.06,
    emit: emitWin * 0.92,
    count: Math.max(4, Math.round(dirt * 0.85 * fx.intensity)),
    from3d: { shape: 'box', w: 1.8 * rk, h: 0.24, d: 0.85 * rk, at: [0.02 * rk, 0.16, 0] },
    dir: Math.PI / 2,
    spread: 1.1,
    tilt: 0.30,
    speed: [0.3 * k, 0.95 * k],
    gravity: -0.35,
    drag: 1.1,
    life: [0.42, 0.66],
    size: [0.15 * k, 0.32 * k],
    sizeOver: keys([0, 0.42], [0.26, 1], [0.78, 1.06], [1, 1]),
    alphaOver: keys([0, 0], [0.2, 0.82], [0.68, 0.55], [1, 0]),
    color: ['primary', 'secondary'],
    glow: soft ? 0.18 : 0.03,
  });

  // 4. The grub itself: a chain of plump segments and a mandibled head, placed along a wriggling 3D path.
  const lapse = 0.085;
  const rise = (u: number): number => smooth(u / 0.05);
  const dive = (u: number): number => smooth((u - (travSpan + 0.03)) / Math.max(0.06, 0.84 - travSpan - 0.03));
  const vanish = (u: number): number => 1 - smooth((u - 0.86) / 0.10);
  const grow = (u: number): number => 0.55 + 0.45 * smooth(u / 0.06);
  const grubX = (u: number, j: number): number => gx(clamp01(u - j * lapse));
  const grubY = (u: number, j: number): number => {
    const wave = Math.sin(u * TAU2 * wrigFreq - j * 0.95 + wrigPhase) * 0.055 * gs * wrigAmp;
    const base = 0.34 * gs;
    return (base + wave) * (0.35 + 0.65 * rise(u)) - (1 - rise(u)) * 0.30 * gs - dive(u) * 0.40 * gs;
  };
  const grubZ = (u: number, j: number): number => 0.10 * gs * Math.sin(u * TAU2 * 3.6 - j * 0.95 + wrigPhase + 1.1);
  const grubRot = (u: number, j: number): number => 0.16 * Math.sin(u * TAU2 * wrigFreq - j * 0.95 + wrigPhase + 0.6);
  const segW = (u: number, j: number): number => {
    const env = grow(u) * vanish(u);
    return (j === 0 ? 0.32 : j === 3 ? 0.24 : j === 1 ? 0.31 : 0.29) * gs * env;
  };
  const segH = (u: number, j: number): number => {
    const env = grow(u) * vanish(u);
    return (j === 0 ? 0.27 : j === 3 ? 0.22 : j === 1 ? 0.29 : 0.27) * gs * env;
  };
  // Tail first, head last, so the segments overlap toward the front.
  for (const j of [3, 2, 1]) {
    fx.shape(grubBody, {
      name: 'grub',
      dur: DUR,
      facing: 'upright',
      pos: (u: number) => [grubX(u, j), grubY(u, j), grubZ(u, j)],
      size: [(u: number) => segW(u, j), (u: number) => segH(u, j)],
      rot: (u: number) => grubRot(u, j),
      color: 'primary',
      color2: 'accent',
      color3: 'secondary',
      glow: soft ? 0.16 : 0.02,
      p: { plump: j === 1 ? 0.88 : j === 2 ? 0.86 : 0.82, phase: 0.17 * j + 0.3 },
    });
  }
  fx.shape(grubHead, {
    name: 'grub',
    dur: DUR,
    facing: 'upright',
    pos: (u: number) => [grubX(u, 0), grubY(u, 0), grubZ(u, 0)],
    size: [(u: number) => segW(u, 0), (u: number) => segH(u, 0)],
    rot: (u: number) => -0.20 * Math.cos(u * TAU2 * wrigFreq + wrigPhase) + 0.10 * Math.sin(u * TAU2 * wrigFreq * 0.5),
    color: 'primary',
    color2: 'accent',
    color3: 'secondary',
    glow: soft ? 0.16 : 0.02,
    p: { open: (u: number) => 0.42 + 0.30 * Math.sin(u * TAU2 * wrigFreq * 0.5 + wrigPhase + 0.4), phase: 0.5 },
  });

  // 5. Thrown soil clods at the first and the last root split (3D tumbling chunks with a flat fallback).
  const clodErode = keys([0, 0], [0.62, 0], [0.95, 1], [1, 1]);
  const clodShrink = (u: number): number => 1 - 0.95 * smooth((u - 0.62) / 0.34);
  for (const r of [rootAt(0), rootAt(nRoots - 1)]) {
    const at = r.tCross;
    const durC = 0.92;
    fx.mesh({
      name: 'clods',
      geometry: 'chunks',
      at,
      dur: durC,
      count: Math.max(2, Math.round((3.2 + dirt / 24) * fx.intensity)),
      pos: [r.xCross, 0, 0.05],
      radius: 0.14 * rk,
      speed: 1.7 * k,
      lift: 3.4 * k,
      gravity: 8.5,
      drag: 0.55,
      spin: 8,
      variation: 0.42,
      tilt: 0.22,
      size: (u: number) => 0.13 * k * clodShrink(u) * (0.75 + 0.25 * Math.sin(Math.PI * unit(u))),
      erode: (u: number) => clodErode(u),
      color: 'primary',
      color2: 'secondary',
      color3: 'core',
      rim: 0.65,
      emissive: soft ? 0.18 : 0.06,
      fallback: {
        shape: clodCluster,
        spec: {
          name: 'clods',
          at,
          dur: durC,
          pos: (u: number) => [r.xCross, 0.20 + 0.34 * Math.sin(Math.PI * unit(u))],
          size: (u: number) => 0.50 * k * clodShrink(u) * (0.75 + 0.25 * Math.sin(Math.PI * unit(u))),
          color: 'primary',
          color2: 'secondary',
          color3: 'core',
          glow: soft ? 0.12 : 0.02,
          p: { erode: (u: number) => clodErode(u), spread: 0.85, turn: r.phase },
        },
      },
    });
  }

  // 6. Grit and dirt grains flung up out of the split soil along the tunnel (3D volume emission).
  fx.field({
    name: 'dirt',
    sprite: 'mote',
    at: 0.04,
    emit: emitWin,
    count: Math.max(6, Math.round(dirt * fx.intensity)),
    from3d: { shape: 'box', w: 1.8 * rk, h: 0.16, d: 0.80 * rk, at: [0.02 * rk, 0.12, 0] },
    dir: Math.PI / 2,
    spread: 0.8,
    tilt: 0.30,
    speed: [1.4 * k, 3.4 * k],
    gravity: 6.4,
    drag: 1.6,
    life: [0.30, 0.60],
    size: [0.038 * k, 0.085 * k],
    aspect: [1, 1.7],
    rot: [0, TAU2],
    spin: [-8, 8],
    sizeOver: keys([0, 0.9], [0.16, 1], [0.72, 0.82], [1, 0]),
    alphaOver: keys([0, 0], [0.08, 1], [0.68, 1], [1, 0]),
    color: materialPaint('earth'),
    glow: soft ? 0.32 : 0.06,
  });

  // 7. Sounds and feel timed to the splits.
  const first = rootAt(0);
  const last = rootAt(nRoots - 1);
  fx.sound('hiss', { at: 0.02, pitch: 0.5, volume: 0.5 });
  fx.sound('pop', { at: first.tCross, pitch: 0.42, volume: 0.55 });
  fx.sound('pop', { at: last.tCross, pitch: 0.38, volume: 0.5 });
  fx.feel({ at: first.tCross, shake: calm ? 0.08 : 0.2, zoom: 0.015 });
}

export default defineEffect({
  id: 'nature.grub-cracking-roots',
  title: 'Grub tunneling through cracking roots',
  category: 'nature',
  use: 'Play at ground level when a burrowing grub tunnels across a root mat, splitting the roots and tearing the soil as it advances.',
  find: {
    en: ['grub tunneling through cracking roots', 'grub in roots', 'larva burrowing through roots', 'roots cracking as grub tunnels', 'worm through root mat'],
    zh: ['蛴螬钻裂树根', '幼虫钻树根', '树根裂开虫子钻过', '虫子在地下钻根'],
  },
  events: ['spawn.enemy', 'spell.cast'],
  timing: 'once',
  duration: DUR,
  extent: 1.9,
  extentMax: 2.8,
  center: [0.05, 0.5],
  kind: 'branch',
  objects: ['grub'],
  params: {
    roots: { default: 3, min: 2, max: 5, about: 'How many root arches the grub breaks through.' },
    reach: { default: 1, min: 0.75, max: 1.3, about: 'How far the tunnel and roots spread across the ground.' },
    girth: { default: 0.24, min: 0.16, max: 0.34, about: 'Thickness of each root at its middle.' },
    arch: { default: 0.85, min: 0.55, max: 1.2, about: 'How high the root arches rise over the soil.' },
    crack: { default: 1, min: 0.6, max: 1.5, about: 'How far the split root halves spring apart.' },
    grubSize: { default: 1, min: 0.75, max: 1.3, about: 'Size of the grub.' },
    pace: { default: 1, min: 0.85, max: 1.35, about: 'How fast the grub tunnels across the roots.' },
    dirt: { default: 70, min: 24, max: 140, about: 'Number of dirt grains and dust puffs thrown up.' },
  },
  variants: {
    ancientRoots: {
      about: 'Thick old dark roots arch high over a smaller grub and split slowly apart.',
      colors: ['#8a5b34', '#5a3a22', '#d9a566', '#f7e3bd'],
      speed: 0.95,
      params: { roots: 3, reach: 0.95, girth: 0.33, arch: 1.15, crack: 0.75, grubSize: 0.85, pace: 0.88, dirt: 40 },
    },
    tinyGrub: {
      about: 'A small pale grub darts beneath a web of thin low roots with light dust.',
      colors: ['#c9b26b', '#6e5a2e', '#f0e2a9', '#fff6d8'],
      speed: 1.1,
      params: { roots: 4, reach: 1.08, girth: 0.17, arch: 0.62, crack: 0.85, grubSize: 0.78, pace: 1.25, dirt: 55 },
    },
    rootChurn: {
      about: 'Five thick roots snap wide apart in a heavy burst of clods and flying dirt.',
      colors: ['#a5522e', '#4e2a1c', '#e39a5e', '#ffe2c2'],
      speed: 1.08,
      params: { roots: 5, reach: 1.12, girth: 0.27, arch: 0.95, crack: 1.45, grubSize: 1.08, pace: 1.12, dirt: 135 },
    },
  },
  build(fx) { burrow(fx, false); },
  reduced(fx) { burrow(fx, true); },
});
