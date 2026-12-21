import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { soilChunk, soilFissure, soilHeap } from '../../shapes/branching-roots.ts';

type Params = 'branches' | 'reach' | 'heave' | 'girth' | 'fork' | 'clods' | 'dirt' | 'burst';

const D = 2.6;

const unit = (x: number): number => clamp01(x);
const smooth = (x: number): number => {
  const v = clamp01(x);
  return v * v * (3 - 2 * v);
};

interface Limb {
  side: number;
  startX: number;
  tipX: number;
  tipY: number;
  peak: number;
  phase: number;
  u0: number;
  gu: number;
  s0a: number;
  s0b: number;
  forkDx: number;
  forkDy: number;
  forkBend: number;
  forkDx2: number;
  forkDy2: number;
  forkBend2: number;
}

/** Shared builder for the full and reduced-motion builds, so the two cannot drift apart. */
function bloom(fx: Fx<Params>): void {
  const { branches, reach, heave, girth, fork, clods, dirt, burst } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const R = reach * k;
  const moundR = heave * k;
  const turn = fx.rand.angle();
  const ridgeTurn = fx.rand.angle();

  // Timeline, as fractions of D: the heap heaves up quickly, holds while the roots fork out, then sinks.
  const riseAt = 0.04;
  const riseSpan = 0.17;
  const sinkAt = 0.68;
  const sinkSpan = 0.25;
  const heaveLift = (u: number): number => ease.outCubic(unit((u - riseAt) / riseSpan)) * (1 - smooth(unit((u - sinkAt) / sinkSpan)));
  const rootRetract = (u: number): number => smooth(unit((u - 0.68) / 0.25));

  // Main root limbs: each one arches up out of the soil, spreads to its side and forks once near its crest.
  const limbCount = Math.max(2, Math.round(branches));
  const limbs: Limb[] = [];
  for (let i = 0; i < limbCount; i += 1) {
    const side = i % 2 === 0 ? 1 : -1;
    const h = (): number => fx.rand.next();
    limbs.push({
      side,
      startX: side * (0.14 + 0.10 * h()),
      tipX: side * R * (0.92 + 0.22 * h()),
      tipY: 0.05 + (0.06 + 0.24 * h()) * R,
      peak: (0.45 + 0.44 * h()) * Math.max(moundR, 0.42) + 0.18,
      phase: h() * TAU,
      u0: 0.035 + 0.075 * h(),
      gu: 0.27 + 0.09 * h(),
      s0a: 0.28 + 0.08 * h(),
      s0b: 0.44 + 0.12 * h(),
      forkDx: side * fork * R * (0.42 + 0.16 * h()),
      forkDy: fork * R * (0.28 + 0.22 * h()),
      forkBend: fork * R * (0.10 + 0.08 * h()),
      forkDx2: side * fork * R * (0.18 + 0.18 * h()),
      forkDy2: fork * R * (0.46 + 0.30 * h()),
      forkBend2: fork * R * (0.10 + 0.08 * h()),
    });
  }

  const mainPoint = (r: Limb, s: number, u: number): [number, number] => {
    const sp = Math.min(1, s);
    const gnarl = Math.sin(sp * 8.0 + r.phase) * 0.045 * Math.sqrt(Math.max(0, Math.sin(Math.PI * sp)));
    const sway = 0.035 * Math.sin(u * 42 + r.phase * 1.7) * sp;
    const x = r.startX + (r.tipX - r.startX) * s + r.side * (0.075 * Math.sin(s * 5.6 + r.phase) * s + gnarl * 0.5 + sway);
    const ground = 0.07;
    const arch = r.peak * Math.pow(Math.max(0, Math.sin(Math.PI * sp)), 1.12) * (1 - 0.16 * s);
    const y = ground + (r.tipY - ground) * s + arch + gnarl;
    return [x, y * (0.68 + 0.32 * heaveLift(u))];
  };
  const forkPoint = (r: Limb, which: number, s: number, u: number): [number, number] => {
    const dx = which === 0 ? r.forkDx : r.forkDx2;
    const dy = which === 0 ? r.forkDy : r.forkDy2;
    const bendAmt = which === 0 ? r.forkBend : r.forkBend2;
    const [mx, my] = mainPoint(r, which === 0 ? r.s0a : r.s0b, u);
    const bend = Math.sin(s * Math.PI * 0.9) * bendAmt;
    return [mx + s * dx + r.side * bend * 0.35, my + s * dy + bend * 0.8];
  };
  const mainGrow = (r: Limb, u: number): number => ease.outCubic(unit((u - r.u0) / r.gu));
  const forkGrow = (r: Limb, which: number, u: number): number =>
    ease.outCubic(unit((mainGrow(r, u) - (which === 0 ? r.s0a : r.s0b)) / 0.40));

  // 1. Ground fissures opening on the floor as the soil splits.
  const crackOpen = (u: number): number => ease.outCubic(unit((u - 0.01) / 0.15)) * (1 - smooth(unit((u - 0.68) / 0.24)));
  const crackSize = (u: number): number =>
    R * 1.25 * (0.50 + 0.50 * ease.outCubic(unit((u - 0.005) / 0.17))) * (1 - 0.85 * smooth(unit((u - 0.76) / 0.20)));
  fx.shape(soilFissure, {
    name: 'cracks', space: 'ground', dur: D,
    size: crackSize,
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: soft ? 0.16 : 0.03,
    p: { open: crackOpen, turn },
  });

  // 2. Branching root ridges crawling outward across the ground (forked 3D ridges on the floor).
  const ridgeGrow = (u: number): number => ease.outCubic(unit((u - 0.02) / 0.28)) * (1 - smooth(unit((u - 0.68) / 0.26)));
  fx.mesh({
    name: 'roots', geometry: 'cracks', dur: D,
    count: Math.max(3, limbCount + 1),
    pos: [0, 0, 0.004],
    radius: (u: number) => 0.12 * R * ridgeGrow(u),
    size: (u: number) => R * (0.85 + 0.18 * fork) * ridgeGrow(u),
    rot: ridgeTurn,
    variation: 0.32,
    color: 'primary', color2: 'secondary', color3: 'accent',
    erode: (u: number) => smooth(unit((u - 0.70) / 0.24)),
    rim: 0.35, emissive: 0.2,
    fallback: 'none',
  });

  // 3. Dust billowing around and behind the heap from the broken soil (3D volume emission).
  fx.field({
    name: 'dirt', sprite: 'puff', at: 0.08, emit: 0.30,
    count: Math.max(3, Math.round(dirt * 0.18 * fx.intensity)),
    from3d: { shape: 'box', w: 1.75 * R, h: 0.40, d: 1.40 * R, at: [0, 0.20, 0] },
    dir: Math.PI / 2, spread: 1.15, tilt: 0.35,
    speed: [0.35 * k, 1.05 * k], gravity: 0.35, drag: 0.95,
    life: [0.60, 1.05],
    size: [0.16 * k, 0.29 * k],
    sizeOver: keys([0, 0.25], [0.22, 1], [0.70, 0.95], [1, 0.06]),
    alphaOver: keys([0, 0], [0.14, 0.85], [0.62, 0.55], [1, 0]),
    color: ['primary', 'secondary'],
    glow: soft ? 0.15 : 0.03,
  });

  // 4. The soil heap heaving up from the ground (3D dome), then sinking and crumbling away.
  const heapSize = (u: number): number => moundR * heaveLift(u);
  const heapErode = (u: number): number => smooth(unit((u - 0.70) / 0.25));
  fx.mesh({
    name: 'heave', geometry: 'dome', dur: D,
    count: 2,
    size: (u: number) => heapSize(u) * 0.66,
    radius: (u: number) => 0.28 * moundR * heaveLift(u),
    rot: turn, variation: 0.22,
    erode: heapErode, rim: 0.85, emissive: 0.12,
    color: 'primary', color2: 'secondary', color3: 'accent',
    fallback: {
      shape: soilHeap,
      spec: {
        name: 'heave', dur: D,
        pos: (u: number) => [0, 0.50 * heapSize(u) * 0.92],
        size: (u: number) => heapSize(u) * 0.92,
        color: 'accent', color2: 'primary', color3: 'secondary',
        glow: 0.1,
        p: { erode: heapErode, crack: (u: number) => 0.25 + 0.75 * heaveLift(u), lump: 0.8, turn: 0, phase: 0 },
      },
    },
  });

  // 5. Branching root limbs erupting from the heap (forked ribbons), forks first so the main limb covers the joins.
  for (const r of limbs) {
    for (const which of [0, 1]) {
      fx.ribbon({
        name: 'roots', dur: D, segments: 12,
        head: (u: number) => forkGrow(r, which, u) * (1 - rootRetract(u)),
        tail: 0,
        width: (u: number) => girth * k * (which === 0 ? 0.86 : 0.72) * (0.35 + 0.65 * forkGrow(r, which, u))
          * (1 - smooth(unit((u - 0.67) / 0.23))),
        taper: (q: number) => Math.pow(1 - Math.min(1, q), 0.78) * (0.88 + 0.12 * Math.sin(q * 15 + r.phase)),
        path: (s: number, u: number) => forkPoint(r, which, s, u),
        color: ['secondary', 'primary', 'accent'],
        glow: soft ? 0.3 : 0.08,
      });
    }
  }
  for (const r of limbs) {
    fx.ribbon({
      name: 'roots', dur: D, segments: 20,
      head: (u: number) => mainGrow(r, u) * (1 - rootRetract(u)),
      tail: 0,
      width: (u: number) => girth * k * 1.55 * (0.40 + 0.60 * mainGrow(r, u)) * (1 - smooth(unit((u - 0.67) / 0.23))),
      taper: (q: number) => Math.pow(1 - Math.min(1, q), 0.68) * (0.86 + 0.14 * Math.sin(q * 17 + r.phase)),
      path: (s: number, u: number) => mainPoint(r, s, u),
      color: ['secondary', 'primary', 'accent'],
      glow: soft ? 0.35 : 0.08,
    });
  }

  // 6. Lifted clods of soil tumbling up out of the split heap and landing back on the ground (3D chunks).
  const clodDur = 0.88;
  const clodAt = 0.14;
  const clodShape = keys([0, 0.05], [0.10, 0.7], [0.30, 1], [0.72, 0.95], [0.94, 0.10], [1, 0.02]);
  const clodErode = (u: number): number => keys([0, 0], [0.62, 0], [0.94, 1], [1, 1])(u);
  fx.mesh({
    name: 'clods', geometry: 'chunks', at: clodAt, dur: clodDur,
    count: Math.max(2, Math.round(clods * fx.intensity)),
    pos: [0, 0, 0.06],
    radius: 0.42 * moundR,
    speed: 1.55 * k * (0.75 + 0.25 * burst),
    lift: 3.6 * burst * k,
    gravity: 9.0 * burst,
    drag: 0.6,
    spin: 7,
    variation: 0.36,
    tilt: 0.25,
    size: (u: number) => 0.16 * k * clodShape(u),
    erode: clodErode,
    color: 'primary', color2: 'secondary', color3: 'accent',
    rim: 0.7, emissive: 0.1,
    fallback: {
      shape: soilChunk,
      spec: {
        name: 'clods', at: clodAt, dur: clodDur,
        pos: (u: number) => [0, 0.14 + 0.50 * Math.sin(Math.PI * clamp01(u))],
        size: (u: number) => 0.20 * k * Math.sin(Math.PI * clamp01(u)) + 0.01,
        color: 'accent', color2: 'primary', color3: 'secondary',
        glow: 0.06,
        p: { erode: clodErode, lump: 0.6, turn: 0.4 },
      },
    },
  });

  // 7. Grit and dirt grains flung up out of the split soil (3D volume emission).
  const burstB = 0.72 + 0.28 * burst;
  fx.field({
    name: 'dirt', sprite: 'mote', at: 0.10, emit: 0.30,
    count: Math.max(1, Math.round(dirt * fx.intensity)),
    from3d: { shape: 'box', w: 0.85 * R, h: 0.30, d: 0.75 * R, at: [0, 0.16, 0] },
    dir: Math.PI / 2, spread: 1.45, tilt: 0.42,
    speed: [1.0 * k * burstB, 2.1 * k * burstB],
    gravity: 6.6, drag: 1.5,
    life: [0.34, 0.78],
    size: [0.032 * k, 0.074 * k], aspect: [1, 1.65],
    rot: [0, TAU], spin: [-7, 7],
    sizeOver: keys([0, 0.95], [0.18, 1], [0.72, 0.85], [1, 0]),
    alphaOver: keys([0, 0], [0.08, 1], [0.70, 1], [1, 0]),
    color: ['core', 'accent', 'primary', 'secondary'],
    glow: soft ? 0.35 : 0.08,
  });

  fx.sound('heavy', { at: 0.05, pitch: 0.56, volume: 0.78 });
  fx.sound('rise', { at: 0.14, pitch: 0.46, volume: 0.5 });
  fx.sound('pop', { at: 0.30, pitch: 0.42, volume: 0.35 });
  fx.feel({ at: 0.09, shake: 0.24, zoom: 0.02 });
}

export default defineEffect({
  id: 'earth.branching-roots-lifting-soil',
  title: 'Branching roots lifting soil',
  category: 'earth',
  use: 'Play on a patch of earth when thick branching roots burst out, fork, and heave the soil and clods upward.',
  find: {
    en: ['branching roots lifting soil', 'roots bursting from soil', 'root heave', 'roots splitting ground', 'earth roots erupt', 'roots lifting dirt'],
    zh: ['树根顶起泥土', '分枝根须掀土', '根系撑裂地面', '树根破土', '根须翻土'],
  },
  events: ['spell.cast', 'hit.heavy'],
  timing: 'once',
  duration: D,
  extent: 1.7,
  extentMax: 2.3,
  center: [0, 0.45],
  kind: 'growth',
  objects: [],
  params: {
    branches: { default: 3, min: 2, max: 4, about: 'Number of main root limbs that break out and fork.' },
    reach: { default: 1, min: 0.72, max: 1.4, about: 'How far the roots and cracks spread across the ground.' },
    heave: { default: 0.78, min: 0.5, max: 1.1, about: 'Height of the lifted soil heap in units.' },
    girth: { default: 0.30, min: 0.19, max: 0.44, about: 'Thickness of the root limbs at the base.' },
    fork: { default: 1, min: 0.6, max: 1.4, about: 'Length of the forked side roots and ground ridges.' },
    clods: { default: 13, min: 5, max: 24, about: 'Number of lifted soil clods.' },
    dirt: { default: 85, min: 28, max: 140, about: 'Number of flung dirt grains and dust puffs.' },
    burst: { default: 1, min: 0.6, max: 1.5, about: 'How hard the clods and dirt are flung upward.' },
  },
  variants: {
    ancientOak: {
      about: 'A thick, slow old oak root mass heaves a heavy pale heap with bark-brown limbs and heavy clods.',
      colors: ['#b6a48a', '#4f3a2a', '#c0894f', '#f6ddb8'],
      speed: 0.85, scale: 1.08,
      params: { branches: 3, reach: 1.05, heave: 1.05, girth: 0.44, fork: 1.15, clods: 10, dirt: 55, burst: 0.8 },
    },
    eruption: {
      about: 'A violent clay-red burst with a tall heap, many tumbling clods and a thick shower of grit.',
      colors: ['#cf6d45', '#5c2a1d', '#f3b57a', '#ffe9cb'],
      speed: 1.1,
      params: { branches: 4, reach: 0.95, heave: 1.08, girth: 0.38, fork: 0.75, clods: 24, dirt: 140, burst: 1.5 },
    },
    shallowGrid: {
      about: 'Thin mossy roots spread wide and low across the floor with few clods and a gentle heave.',
      colors: ['#93b070', '#2c4528', '#cddc8e', '#f3f8d8'],
      speed: 0.95,
      params: { branches: 4, reach: 1.4, heave: 0.52, girth: 0.19, fork: 1.4, clods: 6, dirt: 40, burst: 0.7 },
    },
  },
  build(fx) { bloom(fx); },
});
