import { clamp01, defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/index.ts';
import { hourglassFrame2d, hourglassGlass2d } from '../../shapes/earth-hourglass-mirage.ts';
import { miragePool } from '../../shapes/earth-hourglass-mirage.ts';

type Control = 'timer' | 'pool' | 'ripples' | 'shimmer' | 'glints' | 'sand' | 'turn' | 'lift';

const DUR = 3.0;
const EXTENT = 2.0;
const EXTENT_MAX = 2.85;
const FLIP_START = 0.55;

/** Solid hourglass profile (radius, half-height) bottom to top: a wide heavy foot, a narrow knob top and two uneven bulbs. */
function hourglassProfile(): Vec2[] {
  return [
    [0.7, -0.8], [0.7, -0.69], [0.52, -0.63], [0.45, -0.55],
    [0.46, -0.36], [0.37, -0.19], [0.16, -0.06], [0.07, 0],
    [0.16, 0.06], [0.28, 0.2], [0.34, 0.36], [0.31, 0.52],
    [0.22, 0.64], [0.22, 0.8],
  ];
}

/** Solid wooden cradle around the glass: a wide foot plate, a narrower head plate and two side posts. */
function frameSolid(): { kind: 'custom'; positions: number[]; indices: number[] } {
  const boxes: readonly (readonly [number, number, number, number, number, number])[] = [
    [0, 0, -0.74, 0.74, 0.44, 0.085],
    [0, 0, 0.735, 0.6, 0.24, 0.075],
    [-0.52, 0, 0, 0.05, 0.075, 0.7],
    [0.52, 0, 0, 0.05, 0.075, 0.7],
  ];
  const corners = [
    [-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1],
    [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1],
  ] as const;
  const faces = [
    0, 3, 2, 0, 2, 1, 4, 5, 6, 4, 6, 7,
    0, 1, 5, 0, 5, 4, 3, 7, 6, 3, 6, 2,
    0, 4, 7, 0, 7, 3, 1, 2, 6, 1, 6, 5,
  ] as const;
  const positions: number[] = [];
  const indices: number[] = [];
  for (const [cx, cy, cz, hx, hy, hz] of boxes) {
    const base = positions.length / 3;
    for (const [sx, sy, sz] of corners) positions.push(cx + sx * hx, cy + sy * hy, cz + sz * hz);
    for (const i of faces) indices.push(base + i);
  }
  return { kind: 'custom', positions, indices };
}

/** Shared builder for the full and reduced-motion (calm) versions: a flipping hourglass spilling sand that casts mirages. */
function make(fx: Fx<Control>, calm: boolean): void {
  const { timer, pool, ripples, shimmer, glints, sand, turn, lift } = fx.p as Record<Control, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const seed = fx.rand.next();
  const phase = fx.rand.next() * Math.PI * 2;
  const flipSpan = turn * (calm ? 1.2 : 1);
  const landAt = FLIP_START + flipSpan;
  const body = timer * k;
  const solidHourglass = { kind: 'lathe' as const, profile: hourglassProfile(), segments: 16 };
  const cradle = frameSolid();

  // 1. The mirage cast across the sand: false-water pools with wavy reflection bands and a cast hourglass silhouette.
  const poolStart = landAt - 0.04;
  const poolDur = DUR - poolStart - 0.02;
  fx.shape(miragePool, {
    name: 'mirage', at: poolStart, dur: poolDur, space: 'ground', pos: [0, -0.16],
    size: (u: number) => pool * k * 1.2 * (0.42 + 0.66 * ease.outCubic(clamp01(u / 0.55))),
    color: 'primary', color2: 'secondary', color3: 'accent',
    alpha: keys([0, 0], [0.07, 1], [0.64, 0.95], [0.88, 0.4], [0.96, 0]),
    glow: soft ? 0.5 : 0.12,
    p: {
      ripples: Math.round(ripples),
      shimmer: 1,
      seed,
      glare: 1,
      cast: keys([0, 0.15], [0.25, 1], [0.78, 1], [0.95, 0.25]),
    },
  });

  // 2. Rising heat shimmer veils above the mirage pools, wavering in depth.
  const ribDur = DUR - poolStart - 0.1;
  const tremble = calm ? 0.35 : 1;
  for (let i = 0; i < 3; i += 1) {
    const baseX = (i - 1) * pool * 0.62 * k;
    const baseZ = (i - 1) * 0.34 + (seed - 0.5) * 0.1;
    const ph = phase + i * 2.15;
    const ribH = shimmer * (0.95 + 0.22 * i) * k;
    fx.ribbon({
      name: 'heatShimmer', at: poolStart, dur: ribDur, segments: 22,
      path: (s: number, u: number): Vec3 => {
        const t = u * ribDur;
        const sway = Math.sin(s * 4.6 + ph + t * 2.2) * 0.2 * tremble
          + Math.sin(s * 8.2 - ph * 1.3 + t * 1.5) * 0.06 * tremble;
        const x = baseX + sway * s;
        const y = 0.05 + ribH * s * (1 + 0.05 * Math.sin(s * 7 + ph + t * 3.2));
        const z = baseZ + Math.cos(s * 4.4 + ph * 1.3 + t * 1.9) * 0.16 * tremble * s;
        return [x, y, z];
      },
      head: (u: number) => ease.outCubic(clamp01(u / 0.45)),
      tail: (u: number) => ease.smooth(clamp01((u - 0.34) / 0.58)),
      width: (u: number) => 0.28 * (0.7 + 0.3 * shimmer) * (1 - 0.5 * clamp01((u - 0.82) / 0.14)),
      color: ['secondary', 'primary', 'accent'],
      alpha: 1,
      glow: soft ? 0.8 : 0.3,
      taper: (s: number) => Math.sin(Math.PI * clamp01(s)) ** 0.45,
    });
  }

  // 3. Desert dust kicked up from the sand where the hourglass lands.
  const dustCount = Math.max(8, Math.round(sand * 0.4));
  fx.field({
    name: 'desertDust', sprite: 'puff', count: dustCount * fx.intensity, emit: 0.16,
    at: landAt - 0.03, life: [0.5, 0.9], size: [0.06, 0.14], sizeOver: (u: number) => 0.75 + 0.6 * u,
    from3d: { shape: 'box', w: 0.55 * body, h: 0.06 * body, d: 0.55 * body, at: [0, 0.05, 0] },
    dir: Math.PI / 2, spread: 2.9, speed: [0.5, 1.25], gravity: 1.5, drag: 2.6,
    color: ['accent', 'primary', 'secondary'], alphaOver: fade(0.1, 0.55), glow: 0.15,
    flow: { strength: 0.12, scale: 0.4, scroll: 1 },
  });

  // 4. Glowing sand grains spilling around the turning waist, falling with real gravity.
  fx.field({
    name: 'sandStream', sprite: 'mote', count: sand * fx.intensity, emit: flipSpan + 0.1,
    at: FLIP_START + 0.03, life: [0.35, 0.62], size: [0.018, 0.048], sizeOver: (u: number) => 1 - 0.3 * u,
    from3d: { shape: 'box', w: 0.62 * body, h: 0.1 * body, d: 0.62 * body, at: [0, 0.86 * body, 0] },
    dir: -Math.PI / 2, spread: 2.4, speed: [0.12, 0.5], gravity: 6.2, drag: 0.3,
    color: ['core', 'accent', 'primary'], alphaOver: fade(0.1, 0.4), glow: 0.75,
    flow: { strength: 0.1, scale: 0.35, scroll: 1.4 },
  });

  // 5. Sun glints twinkling over the false water and floating upward with negative gravity.
  const gSpan = Math.max(0.6, DUR - poolStart - 0.12);
  fx.field({
    name: 'glints', sprite: 'flare', count: glints * fx.intensity, emit: 0.5 * gSpan,
    at: poolStart + 0.05, life: [0.35 * gSpan, 0.5 * gSpan], size: [0.024, 0.058],
    sizeOver: (u: number) => 0.75 + 0.35 * Math.sin(Math.PI * u),
    from3d: { shape: 'box', w: pool * 1.0 * k, h: 0.06, d: pool * 1.0 * k, at: [0, 0.1, 0.16] },
    speed: [0.08, 0.42], gravity: -0.5, drag: 0.7,
    color: ['core', 'accent', 'primary'], alphaOver: fade(0.1, 0.5), glow: 0.95,
    flow: { strength: 0.1, scale: 0.5, scroll: 1.2, z: 0.14 },
  });

  // 6. The hourglass prop itself: solid turned glass in a wooden cradle, flipping end over end and settling.
  const closeSize = (u: number): number => 1 - ease.inCubic(clamp01((u - 0.86) / 0.11));
  const hourSize = (u: number): number => body * closeSize(u);
  const hop = (u: number): number => {
    if (calm) return 0;
    const p = clamp01((u * DUR - FLIP_START) / flipSpan);
    return lift * 0.26 * body * Math.sin(Math.PI * p);
  };
  const tiltOf = (u: number): number => {
    const t = u * DUR;
    if (calm) return Math.PI * ease.smooth(clamp01((t - FLIP_START) / flipSpan));
    const pre = 0.12 * Math.sin(Math.PI * clamp01(t / FLIP_START));
    const fl = ease.inOut(clamp01((t - FLIP_START) / flipSpan));
    const landT = t - landAt;
    const settle = landT > 0 ? 0.11 * Math.exp(-landT * 8) * Math.sin(landT * 20) : 0;
    return -pre + Math.PI * fl + settle;
  };
  const place = (u: number): Vec3 => [0, 0, 0.8 * hourSize(u) + hop(u)];
  const meshAlpha = (u: number): number => (flat ? (hourSize(u) < 0.06 ? 0 : 1) : 1);
  const fbPos = (u: number): Vec2 => [0, 0.866 * (0.8 * hourSize(u) + hop(u))];
  const fbSx = (u: number): number => hourSize(u) * 0.95;
  const fbSy = (u: number): number => hourSize(u) * 0.95 * 0.866;
  const fbRot = (u: number): number => -tiltOf(u);
  fx.mesh({
    name: 'hourglass', geometry: solidHourglass, dur: DUR,
    size: hourSize, pos: place, tilt: tiltOf, variation: 0, rot: 0,
    color: 'primary', color2: 'secondary', color3: 'core',
    rim: 0.72, emissive: flat ? 0.14 : 0.32, alpha: meshAlpha,
    fallback: {
      shape: hourglassGlass2d,
      spec: {
        dur: DUR, pos: fbPos, size: [fbSx, fbSy], rot: fbRot, alpha: meshAlpha,
        color: 'primary', color2: 'secondary', color3: 'core', glow: soft ? 0.25 : 0.1,
        p: { sheen: 1 },
      },
    },
  });
  fx.mesh({
    name: 'hourglass', geometry: cradle, dur: DUR,
    size: hourSize, pos: place, tilt: tiltOf, variation: 0, rot: 0,
    color: 'secondary', color2: 'primary', color3: 'accent',
    rim: 0.6, emissive: flat ? 0.1 : 0.22, alpha: meshAlpha,
    fallback: {
      shape: hourglassFrame2d,
      spec: {
        dur: DUR, pos: fbPos, size: [fbSx, fbSy], rot: fbRot, alpha: meshAlpha,
        color: 'secondary', color2: 'primary', color3: 'accent', glow: soft ? 0.2 : 0.08,
        p: { sheen: 1 },
      },
    },
  });

  fx.signal('landed', landAt);
  fx.sound('sweep', { at: FLIP_START, volume: 0.3, pitch: 0.92 });
  fx.sound('tick', { at: landAt, volume: 0.34, pitch: 0.82 });
  fx.sound('shimmer', { at: poolStart + 0.14, volume: 0.26, pitch: 1.08 });
  fx.feel({ at: landAt, shake: 0.16, zoom: 0.018 });
}

export default defineEffect({
  id: 'earth.hourglass-mirage',
  title: 'Hourglass casts desert mirages',
  category: 'earth',
  kind: 'reflect',
  objects: ['hourglass'],
  elemental: true,
  use: 'Play on the desert floor when a flipped hourglass spills glowing sand that spreads shimmering mirage pools across the ground.',
  find: {
    en: ['flipping hourglass casts desert mirages', 'turn over sand timer mirage', 'hourglass spills false water on sand', 'desert heat mirage from hourglass', 'sand timer flips mirage pools'],
    zh: ['翻转沙漏投下沙漠蜃景', '沙漏海市蜃楼', '倒转沙漏掀起热浪', '沙漠蜃楼绿洲', '沙漏翻倒流沙'],
  },
  events: ['scene.change', 'level.start'],
  timing: 'once',
  duration: DUR,
  extent: EXTENT,
  extentMax: EXTENT_MAX,
  params: {
    timer: { default: 1, min: 0.8, max: 1.25, about: 'Height of the flipping hourglass on the sand.' },
    pool: { default: 1.5, min: 0.95, max: 2.05, about: 'Reach of the shimmering mirage pools spread across the sand.' },
    ripples: { default: 4, min: 2, max: 7, about: 'How many wavering reflection bands cross the mirage pools.' },
    shimmer: { default: 1, min: 0.55, max: 1.45, about: 'Height of the rising heat shimmer above the pools.' },
    glints: { default: 14, min: 5, max: 28, about: 'How many sun glints twinkle over the mirage.' },
    sand: { default: 80, min: 30, max: 160, about: 'How many glowing sand grains spill from the hourglass.' },
    turn: { default: 0.7, min: 0.4, max: 0.9, about: 'Seconds the hourglass takes to flip end over end.' },
    lift: { default: 1, min: 0.35, max: 1.6, about: 'Height of the hourglass hop during its flip.' },
  },
  variants: {
    oasis: {
      about: 'A wide teal oasis mirage with dense glints and a slow, high flip.',
      colors: ['#39d6c4', '#0c4a6e', '#fff1b8', '#f8fdff'],
      params: { pool: 1.95, ripples: 6, glints: 24, shimmer: 1.15, turn: 0.78, lift: 1.45 }, speed: 0.9,
    },
    heatwave: {
      about: 'A scorching amber mirage with tall wavering heat veils and few glints.',
      colors: ['#ff9a3c', '#7c2d12', '#ffe8a3', '#fff7dc'],
      params: { shimmer: 1.45, ripples: 3, glints: 7, pool: 1.75, turn: 0.44, lift: 1.55 }, speed: 1.12,
    },
    parched: {
      about: 'A small dry mirage with a compact pool, a short flip and sparse glints.',
      params: { pool: 1.05, ripples: 2, glints: 5, shimmer: 0.62, sand: 36, timer: 0.86, lift: 0.45 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
