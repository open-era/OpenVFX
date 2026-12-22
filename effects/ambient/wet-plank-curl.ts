import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { plankBoard, wetPuddle } from '../../shapes/wet-plank-curl.ts';

type Controls = 'curl' | 'length' | 'width' | 'curlTime' | 'gloss' | 'droplets' | 'puddle' | 'mist';

const DUR = 2.8;
const SEGMENTS = 8;
const THICK = 0.09;
const FADE_START = 1.85;
const FADE_END = 2.55;
/** 2D fallback card half-sizes relative to one board segment and the board's width. */
const CARD_X = 1.2;
const CARD_Y = 0.62;

function scene(fx: Fx<Controls>, calm: boolean): void {
  const { curl, length, width, curlTime, gloss, droplets, puddle, mist } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const n = SEGMENTS;
  // Seeded choices: the board bends a little differently each play.
  const lenJit = 1 + 0.04 * fx.rand.range(-1, 1);
  const curlJit = 1 + 0.07 * fx.rand.range(-1, 1);
  const seed = fx.rand.range(0, 1);

  const L = (length * k * lenJit) / n; // length of one solid segment
  const T = THICK * k; // board thickness
  const W = width * k; // board width
  const Ltot = L * n;
  const anchorX = -Ltot * 0.5;
  const anchorZ = T * 0.5;
  const amp = 2.35 * curl * curlJit;
  const weight = (i: number): number => Math.pow((i + 0.5) / n, 1.35);

  const tOf = (u: number): number => u * DUR;
  const shrink = (u: number): number => 1 - ease.inOut(clamp01((tOf(u) - FADE_START) / (FADE_END - FADE_START)));
  const curlP = (u: number): number => ease.smooth(clamp01(tOf(u) / Math.max(0.25, curlTime)));
  const angles = (u: number): number[] => {
    const c = curlP(u);
    const out: number[] = [];
    for (let i = 0; i < n; i += 1) out.push(amp * weight(i) * c);
    return out;
  };
  const chain = (u: number) => {
    const sc = shrink(u);
    const ang = angles(u);
    const hx: number[] = [];
    const hz: number[] = [];
    let x = 0;
    let z = 0;
    for (let i = 0; i < n; i += 1) {
      hx.push(sc * (anchorX + x));
      hz.push(anchorZ + sc * z);
      const a = ang[i] as number;
      x += L * Math.cos(a);
      z += L * Math.sin(a);
    }
    return { sc, ang, hx, hz };
  };
  const centreAt = (u: number, i: number): [number, number] => {
    const ch = chain(u);
    const a = ch.ang[i] as number;
    const hx = ch.hx[i] as number;
    const hz = ch.hz[i] as number;
    return [hx + ch.sc * 0.5 * L * Math.cos(a), hz + ch.sc * 0.5 * L * Math.sin(a)];
  };
  // Top-surface point along the board: s runs 0 at the grounded end to 1 at the curling tip.
  const topAt = (s: number, u: number): [number, number] => {
    const ch = chain(u);
    const si = clamp01(s) * n;
    const i = Math.min(n - 1, Math.floor(si));
    const f = si - i;
    const a = ch.ang[i] as number;
    const off = (T * 0.5 + 0.04 * k) * ch.sc;
    const x = (ch.hx[i] as number) + ch.sc * L * f * Math.cos(a) - Math.sin(a) * off;
    const z = (ch.hz[i] as number) + ch.sc * L * f * Math.sin(a) + Math.cos(a) * off;
    return [x, z];
  };
  // Miter slope for the 2D fallback card ends: (Hy/Hx) * tan(half the bend angle to that neighbour).
  const Hx = CARD_X * L;
  const Hy = CARD_Y * W;
  const slope = (u: number, i: number, side: -1 | 1): number => {
    const ang = angles(u);
    const j = i + side;
    if (j < 0 || j >= n) return 0;
    const delta = ((ang[i] as number) - (ang[j] as number)) * -side;
    return (Hy / Hx) * Math.tan(Math.max(-1.05, Math.min(1.05, delta)) * 0.5);
  };

  // 1. The wet puddle under the plank, its rings spreading as the water shakes loose. Drawn first so the board
  // rests on it in flat hosts.
  const R = puddle * k;
  fx.shape(wetPuddle, {
    name: 'puddle', space: 'ground', dur: DUR,
    pos: [0.02 * Ltot, 0],
    size: [(u): number => R * 1.12 * shrink(u), (u): number => R * 0.78 * shrink(u)],
    color: 'secondary', color2: 'primary', color3: 'core',
    alpha: 1,
    glow: soft ? 0.18 : 0.04,
    p: {
      grow: (u): number => 0.72 + 0.28 * ease.outCubic(clamp01(tOf(u) / 0.6)),
      ripple: (u): number => tOf(u) * 0.85,
      gloss,
    },
  });

  // 2. The wet plank itself: six solid board segments hinged along its length, its far end curling upward.
  const geom = {
    kind: 'extrude' as const,
    outline: [[0, -T / 2], [L, -T / 2], [L, T / 2], [0, T / 2]] as [number, number][],
    depth: W,
  };
  for (let i = 0; i < n; i += 1) {
    fx.mesh({
      name: 'plank', geometry: geom, dur: DUR,
      pos: (u): Vec3 => {
        const ch = chain(u);
        return [ch.hx[i] as number, 0, ch.hz[i] as number];
      },
      tilt: (u): number => -(angles(u)[i] as number),
      size: (u): number => shrink(u),
      variation: 0,
      color: 'primary', color2: 'secondary', color3: 'accent',
      rim: 0.55, emissive: 0.16,
      fallback: {
        shape: plankBoard,
        spec: {
          dur: DUR,
          pos: (u): [number, number] => centreAt(u, i),
          rot: (u): number => angles(u)[i] as number,
          size: [(u): number => Hx * shrink(u), (u): number => Hy * shrink(u)],
          color: 'primary', color2: 'secondary', color3: 'accent',
          glow: soft ? 0.12 : 0.04,
          p: {
            seg: i,
            s0: (u): number => slope(u, i, -1),
            s1: (u): number => slope(u, i, 1),
            wet: gloss,
            cap0: i === 0 ? 1 : 0,
            cap1: i === n - 1 ? 1 : 0,
          },
        },
      },
    });
  }

  // 3. Wet sheen: a bright wet-wood glint sweeping along the top of the board as it curls.
  const sweepT = Math.min(FADE_START * 0.94, Math.max(0.45, curlTime * 1.4));
  fx.ribbon({
    name: 'sheen', dur: DUR, segments: 36,
    path: (s, u): [number, number, number] => {
      const [x, z] = topAt(s, u);
      return [x, z, 0];
    },
    head: (u): number => 0.06 + 0.94 * ease.outCubic(clamp01(tOf(u) / sweepT)),
    tail: (u): number => ease.inOut(clamp01(tOf(u) / sweepT)),
    width: (u): number => 0.15 * gloss * k * shrink(u),
    taper: (s): number => Math.pow(Math.max(0, Math.sin(Math.PI * clamp01(s))), 0.55),
    color: ['primary', 'accent', 'core'],
    glow: 0.5,
  });

  // 4. Water beads shaken off the curling board, thrown out in 3D and falling back under gravity.
  const dropCount = Math.max(1, Math.round(droplets * fx.intensity * (calm ? 0.45 : 1)));
  const dropSize = 0.09 * k * (0.7 + 0.3 * width);
  fx.field({
    name: 'droplets', sprite: 'drop',
    at: 0.22, emit: 1.15, count: dropCount,
    life: [0.35, 0.7],
    from3d: { shape: 'box', w: Ltot * 0.72, h: 0.95 * k, d: W * 0.8, at: [0, 0.56 * k, 0] },
    speed: [0.15 * k, 0.85 * k],
    gravity: 4.6,
    drag: 0.4,
    size: [dropSize * 0.5, dropSize],
    aspect: [1.1, 1.7],
    rot: 'velocity',
    sizeOver: (u): number => 1 - 0.65 * ease.inCubic(clamp01((u - 0.62) / 0.38)),
    color: ['core', 'primary', 'accent'],
    alphaOver: (u): number => Math.min(1, u * 11) * (1 - ease.in(clamp01((u - 0.66) / 0.34))),
    glow: soft ? 0.75 : 0.15,
  });

  // 5. Faint vapour lifting off the wet wood as it bends.
  const mistCount = Math.round(mist * fx.intensity * (calm ? 0.55 : 1));
  fx.field({
    name: 'mist', sprite: 'puff',
    at: 0.35, emit: 1.25, count: mistCount,
    life: [0.7, 1.1],
    from3d: { shape: 'box', w: Ltot * 0.7, h: 0.85 * k, d: W * 0.85, at: [0.02 * Ltot, 0.5 * k, 0] },
    speed: [0.05 * k, 0.28 * k],
    gravity: -0.8,
    drag: 1.1,
    size: [0.12 * k, 0.26 * k],
    sizeOver: keys([0, 0.45], [0.35, 0.95], [1, 0.72]),
    color: ['secondary', 'primary', 'accent'],
    alphaOver: (u): number => Math.min(1, u * 7) * (1 - ease.smooth(clamp01((u - 0.45) / 0.55))),
    glow: soft ? 0.45 : 0.08,
    flow: { strength: 0.1 * k, z: 0.12 * k, scale: 0.5 * k, scroll: 0.4 },
  });

  fx.sound('drip', { at: 0.08, volume: calm ? 0.26 : 0.34, pitch: 0.9 + 0.1 * seed });
  fx.sound('water', { at: 0.45, volume: calm ? 0.2 : 0.3, pitch: 1.12 });
  fx.sound('tick', { at: 1.5, volume: 0.24, pitch: 0.75 });
}

export default defineEffect({
  id: 'ambient.wet-plank-curl',
  title: 'Wet wood plank curling upward',
  category: 'ambient',
  use: 'Place on a soggy wooden plank lying on the floor when it starts to warp: its far end curls upward off the wet puddle, shedding water beads and a wet sheen.',
  find: {
    en: ['wet wood plank curling upward', 'warping wet plank', 'soggy board curling up', 'wet timber bending up', 'plank warping dry'],
    zh: ['湿木板向上卷曲', '湿木头翘起', '木板受潮卷起', '湿木板变形翘起'],
  },
  events: ['water.splash'],
  timing: 'once', duration: DUR, extent: 2.05, extentMax: 3.1, center: [0, 0.55],
  kind: 'peel', objects: ['plank'],
  params: {
    curl: { default: 1, min: 0.4, max: 1.35, about: 'How tightly the wet plank curls upward; 1 is a full hook.' },
    length: { default: 2.6, min: 1.8, max: 3.4, about: 'Length of the plank in units.' },
    width: { default: 0.74, min: 0.45, max: 1, about: 'Width of the plank in units.' },
    curlTime: { default: 1.35, min: 0.8, max: 2, about: 'Seconds until the plank has curled all the way up.' },
    gloss: { default: 0.85, min: 0.3, max: 1.4, about: 'Strength of the wet sheen, glints and wet streaks.' },
    droplets: { default: 34, min: 8, max: 72, about: 'Number of water beads thrown off the curling plank.' },
    puddle: { default: 1.15, min: 0.5, max: 1.8, about: 'Radius of the wet puddle under the plank, in units.' },
    mist: { default: 10, min: 0, max: 24, about: 'Number of faint vapour wisps lifting off the wet plank (0 for none).' },
  },
  variants: {
    soaked: {
      about: 'A drenched dark board that curls slowly under heavy beads, mist and a broad glossy puddle.',
      colors: ['#9c6b3f', '#3d2413', '#6fe0ef', '#eafcff'],
      params: { curlTime: 1.9, droplets: 58, puddle: 1.55, mist: 18, gloss: 1.15, curl: 0.85, length: 2.8 },
    },
    snapCurl: {
      about: 'A short, narrow board that snaps upward into a tight spiral with a quick spray of drops.',
      colors: ['#c68a45', '#5a3116', '#ffd27a', '#fff7e0'],
      params: { curl: 1.35, curlTime: 0.85, length: 2.1, width: 0.56, droplets: 18, puddle: 0.75, mist: 0, gloss: 1 },
    },
    gentleBow: {
      about: 'A long pale board that lifts and bows gently over a wide thin puddle with a slow sheen.',
      colors: ['#c9a97a', '#6b5233', '#9fe6f2', '#ffffff'],
      params: { length: 3.25, curl: 0.5, width: 0.92, curlTime: 1.7, gloss: 0.65, droplets: 26, puddle: 1.65, mist: 8 },
    },
  },
  build(fx) { scene(fx, false); },
  reduced(fx) { scene(fx, true); },
});
