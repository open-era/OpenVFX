import { clamp01, defineEffect, ease, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/types.ts';
import { lilyPad, pondRipple, snakeHead } from '../../shapes/snake-lily-pads.ts';

const DUR = 2.8;
/** Head progress along the slither track per unit of layer time; the tail keeps pace at 1. */
const HEAD_RATE = 2.3;
/** Tail progress along the track; a touch faster so the last of it is gone before the final frame. */
const TAIL_RATE = 1.04;
const X0 = -2.35;
const SPAN = 3.95;
const PAD_DEPTH = 0.09;
/** Visible pad radius in the drawn fallback shape, as a share of its quad's half-size. */
const PAD_SHAPE_R = 0.9;

const outCubic = ease.outCubic;
const smooth = ease.smooth;

interface PadDef {
  /** Place along the track where the snake's body crosses this pad. */
  s: number;
  /** Which side of the track the pad floats on. */
  side: number;
  sizeK: number;
  pushK: number;
}

const PADS: readonly PadDef[] = [
  { s: 0.34, side: 1, sizeK: 1.0, pushK: 0.94 },
  { s: 0.58, side: -1, sizeK: 0.84, pushK: 1.0 },
  { s: 0.78, side: 1, sizeK: 0.92, pushK: 0.86 },
];

const PAD_COLS: readonly (readonly [Role, Role, Role])[] = [
  ['primary', 'secondary', 'accent'],
  ['accent', 'primary', 'secondary'],
  ['primary', 'accent', 'core'],
];

/** A notched lily-pad outline: a round pad with a V-shaped slit opening toward +x. */
function padProfile(notch: number, inner: number, lobes: number): readonly Vec2[] {
  const pts: [number, number][] = [];
  const steps = 20;
  for (let i = 0; i <= steps; i += 1) {
    const a = notch + (TAU - 2 * notch) * (i / steps);
    const r = 1 + 0.035 * Math.sin(a * lobes + 0.7);
    pts.push([r * Math.cos(a), r * Math.sin(a)]);
  }
  pts.push([inner, 0]);
  return pts;
}

interface PadShape {
  notch: number;
  inner: number;
  lobes: number;
}

const PAD_SHAPES: readonly PadShape[] = [
  { notch: 0.30, inner: 0.18, lobes: 5 },
  { notch: 0.24, inner: 0.16, lobes: 6 },
  { notch: 0.36, inner: 0.20, lobes: 4 },
];

/** A flat solid notched disc lying on the pond: top cap, bottom cap and rim wall, centred on z = 0. */
function padSolid(shape: PadShape): { kind: 'custom'; positions: number[]; indices: number[] } {
  const rim = padProfile(shape.notch, shape.inner, shape.lobes);
  const half = PAD_DEPTH * 0.5;
  const positions: number[] = [0, 0, half, 0, 0, -half];
  rim.forEach(([x, y]) => { positions.push(x, y, -half, x, y, half); });
  const indices: number[] = [];
  const top = (i: number): number => 2 + 2 * i + 1;
  const bot = (i: number): number => 2 + 2 * i;
  const n = rim.length;
  for (let i = 0; i < n; i += 1) {
    const j = (i + 1) % n;
    indices.push(0, top(i), top(j));
    indices.push(1, bot(j), bot(i));
    indices.push(bot(i), bot(j), top(j), bot(i), top(j), top(i));
  }
  return { kind: 'custom', positions, indices };
}

const PAD_SOLIDS = PAD_SHAPES.map(padSolid);

/** How far the snake has dipped a pad under: 0 while it floats, 1 under the body, then sinking away. */
function padLift(u: number, u0: number, u1: number): number {
  if (u <= u0) return 0;
  const mid = (u0 + u1) / 2;
  if (u < mid) return outCubic((u - u0) / Math.max(1e-4, mid - u0));
  return 1;
}

function run(fx: Fx, calm: boolean) {
  const p = fx.p as Record<'girth' | 'meander' | 'wave' | 'radius' | 'sink' | 'push' | 'ripples' | 'drops' | 'bubbles', number>;
  const { girth, meander, wave, radius, sink, push, ripples, drops, bubbles } = p;
  const k = Math.sqrt(fx.intensity);
  const slow = calm ? 0.6 : 1;
  const amp = meander * (calm ? 0.6 : 1);
  const bend = wave * (calm ? 0.75 : 1);
  const phase = fx.rand.angle();

  const routeX = (s: number): number => X0 + SPAN * s;
  const routeY = (s: number): number => amp * Math.sin(TAU * bend * s + phase);
  const routeDy = (s: number): number => amp * TAU * bend * Math.cos(TAU * bend * s + phase);
  const headAt = (u: number): number => clamp01(u * HEAD_RATE);
  const tailAt = (u: number): number => clamp01(u * TAIL_RATE);

  // ---- the water: wake rings left along the track and where the snake dives under
  const wakeReach = 0.82 * ripples * (calm ? 0.82 : 1);
  fx.shape(pondRipple, {
    name: 'wake', space: 'ground', at: (0.15 / HEAD_RATE) * DUR, dur: 1.2,
    pos: [routeX(0.15), routeY(0.15), 0.016], size: wakeReach / 0.9,
    color: 'primary', color2: 'accent', color3: 'core', glow: 0.2,
    alpha: keys([0, 0], [0.07, 1], [0.5, 0.9], [1, 0]),
    p: {
      radius: ramp(0.16, 0.9, outCubic),
      width: keys([0, 0.11], [0.34, 0.08], [1, 0.01]),
      inner: 0.48,
      innerWidth: keys([0, 0.075], [0.34, 0.058], [1, 0.007]),
      wobble: 0.035,
      bloom: 0.8,
    },
  });
  const diveAt = (1 / HEAD_RATE) * DUR;
  fx.shape(pondRipple, {
    name: 'wake', space: 'ground', at: diveAt, dur: Math.min(1.3, DUR - diveAt - 0.05),
    pos: [routeX(1), routeY(1), 0.02], size: (wakeReach * 1.25) / 0.9,
    color: 'core', color2: 'accent', color3: 'primary', glow: 0.3,
    alpha: keys([0, 0], [0.08, 1], [0.5, 0.9], [1, 0]),
    p: {
      radius: ramp(0.1, 0.9, outCubic),
      width: keys([0, 0.12], [0.3, 0.095], [1, 0.012]),
      inner: 0.54,
      innerWidth: keys([0, 0.09], [0.3, 0.065], [1, 0.008]),
      wobble: 0.04,
      bloom: 0.9,
    },
  });

  // ---- the lily pads: solid notched discs afloat, shoved aside and sunk under as the snake passes
  const pads = PADS.map((spec, i) => {
    const padR = radius * spec.sizeK * (calm ? 0.94 : 1);
    const tx = SPAN;
    const ty = routeDy(spec.s);
    const tl = Math.hypot(tx, ty) || 1;
    const nx = (-ty / tl) * spec.side;
    const ny = (tx / tl) * spec.side;
    const off = padR + 0.28 * girth;
    const restX = routeX(spec.s) + nx * off;
    const restY = routeY(spec.s) + ny * off;
    const dx0 = nx + 0.22;
    const dy0 = ny;
    const dl = Math.hypot(dx0, dy0) || 1;
    const pdx = dx0 / dl;
    const pdy = dy0 / dl;
    const ang = Math.atan2(pdy, pdx);
    const yaw = fx.rand.range(-0.18, 0.18);
    const u0 = spec.s / HEAD_RATE;
    const u1 = spec.s / TAIL_RATE;
    const uEnd = Math.min(0.95, u1 + 0.28);
    const at = u0 * DUR;
    const travel = push * spec.pushK * (calm ? 0.66 : 1);
    const tiltMax = 1.2 * sink * (calm ? 0.68 : 1);
    const lift = (u: number): number => padLift(u, u0, u1);
    const sinkP = (u: number): number => smooth(clamp01((u - u1) / Math.max(0.1, uEnd - u1)));
    const slide = (u: number): number => outCubic(clamp01((u - u0) / Math.max(0.08, Math.min(0.95, u1 + 0.08) - u0)));
    const jitter = (): number => fx.rand.range(-0.05, 0.05);
    const x0 = restX + pdx * travel * 0.35 + jitter();
    const y0 = restY + pdy * travel * 0.35 + jitter();
    const restZ = 0.026 + PAD_DEPTH * 0.5 * padR;
    const shape = PAD_SHAPES[i]!;
    return {
      spec, i, shape, padR, restX, restY, pdx, pdy, ang, yaw, u0, u1, uEnd, at, travel, tiltMax,
      lift, sinkP, slide, x0, y0, restZ,
    };
  });

  // ripples on the water where each pad goes under
  pads.forEach((pad, i) => {
    const reach = pad.padR + 0.58 * ripples * (calm ? 0.8 : 1);
    const dur = Math.min(1.05, DUR - pad.at - 0.08);
    const cols = PAD_COLS[i]!;
    fx.shape(pondRipple, {
      name: 'ripples', space: 'ground', at: pad.at, dur,
      pos: [pad.x0, pad.y0, 0.018], size: reach / 0.9,
      color: i === 1 ? 'accent' : 'primary', color2: i === 1 ? 'core' : 'accent', color3: cols[2], glow: 0.18,
      alpha: keys([0, 0], [0.07, 1], [0.55, 0.92], [1, 0]),
      p: { radius: ramp(0.24, 0.9, outCubic), width: keys([0, 0.12], [0.34, 0.085], [1, 0.01]),
        inner: 0.48, innerWidth: keys([0, 0.085], [0.34, 0.065], [1, 0.007]), wobble: 0.028, bloom: 0.8 },
    });
  });

  // the pads themselves, as solid extruded discs that tip onto their notched edge and sink
  pads.forEach((pad, i) => {
    const cols = PAD_COLS[i]!;
    const padSize = (u: number): number => pad.padR * (1 - 0.18 * pad.lift(u) - 0.82 * pad.sinkP(u));
    const padPos = (u: number): [number, number, number] => {
      const d = pad.travel * pad.slide(u);
      return [
        pad.restX + pad.pdx * d,
        pad.restY + pad.pdy * d,
        pad.restZ - 0.10 * sink * Math.max(0, pad.lift(u)) - 0.26 * sink * pad.sinkP(u),
      ];
    };
    fx.mesh({
      name: 'pads', geometry: PAD_SOLIDS[i]!,
      size: padSize, pos: padPos,
      rot: pad.ang + pad.yaw,
      tilt: (u) => pad.tiltMax * (pad.lift(u) + 0.55 * pad.sinkP(u)),
      color: cols[0], color2: cols[1], color3: cols[2],
      rim: 0.55, emissive: 0.10,
      fallback: {
        shape: lilyPad,
        spec: {
          space: 'ground', dur: DUR, pos: padPos, size: (u) => padSize(u) / PAD_SHAPE_R,
          rot: (u) => pad.ang + pad.yaw + 0.3 * pad.spec.side * (pad.lift(u) + 0.55 * pad.sinkP(u)),
          color: cols[0], color2: cols[1], color3: cols[2], glow: 0.08,
          p: { notch: pad.shape.notch, inner: pad.shape.inner, radius: PAD_SHAPE_R, veins: 8, sheen: 0.55 },
        },
      },
    });
  });

  // ---- the snake: a slithering band riding the surface, its drawn head leading it under
  const zBase = 0.07 + 0.22 * girth;
  const diveAtS = (s: number): number => Math.pow(smooth(clamp01((s - 0.78) / 0.22)), 1.35);
  const zAt = (s: number, u: number): number => zBase
    + 0.055 * Math.sin(TAU * bend * s + phase + 2.4 * u) * (1 - diveAtS(s))
    - 0.62 * diveAtS(s);
  const snakeTaper = (q: number): number => Math.pow(Math.max(0, q), 0.38)
    * (1 - 0.22 * Math.pow(q, 7)) * (1 + 0.055 * Math.sin(TAU * 5 * q));

  fx.ribbon({
    name: 'snake', space: 'ground', dur: DUR, segments: 46,
    head: (u) => headAt(u), tail: (u) => tailAt(u),
    path: (s, u) => [routeX(s), routeY(s), zAt(s, u)],
    width: (u) => girth * (0.94 + 0.06 * Math.sin(TAU * 1.3 * u + 0.6))
      * (1 - smooth(clamp01((u - 0.9) / 0.1))),
    taper: snakeTaper,
    color: ['primary', 'secondary', 'primary', 'accent', 'core'],
    glow: 0.32,
  });

  const headSize = girth * 1.18;
  fx.shape(snakeHead, {
    name: 'snake', space: 'ground', dur: DUR,
    pos: (u): [number, number, number] => {
      const s = headAt(u);
      return [routeX(s), routeY(s), zAt(s, u) + 0.03];
    },
    rot: (u) => {
      const s = headAt(u);
      return Math.atan2(routeDy(s), SPAN);
    },
    size: (u) => headSize * (1 - smooth(clamp01((u - 0.6) / 0.12))),
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.12,
    p: { eye: 0.115, brow: 1, stripe: 0.55 },
  });

  // ---- droplets flung up off each pad as it tips under
  pads.forEach((pad) => {
    const at = pad.at + 0.02;
    fx.field({
      name: 'spray', space: 'ground', at, emit: 0.28,
      sprite: 'mote',
      count: Math.max(2, Math.round(drops * fx.intensity * pad.spec.pushK)),
      from: { shape: 'disc', at: [pad.x0, pad.y0], r: pad.padR * 0.55 },
      from3d: { shape: 'sphere', at: [pad.x0, pad.y0, 0.04], r: pad.padR * 0.45 },
      life: [0.42, 0.78],
      speed: [0.55 * k, 2.1 * k],
      tilt: 1.12,
      gravityZ: -7.0,
      drag: 1.1, dragZ: 0.5,
      size: [0.062 * k, 0.12 * k],
      sizeOver: keys([0, 0.55], [0.16, 1], [0.7, 0.85], [1, 0]),
      alphaOver: keys([0, 0], [0.08, 1], [0.68, 0.85], [1, 0]),
      color: ['core', 'accent', 'primary'],
      glow: 0.5,
    });
  });

  // ---- bubbles rising through the disturbed water
  fx.field({
    name: 'bubbles', space: 'ground', at: 0.34, emit: 1.42,
    sprite: 'mote',
    count: Math.max(3, Math.round(bubbles * fx.intensity)),
    from: { shape: 'box', w: 3.2, h: 1.3, at: [-0.32, 0.02] },
    from3d: { shape: 'box', w: 3.2, h: 1.3, d: 0.06, at: [-0.32, 0.02, 0.02] },
    life: [0.45, 0.82],
    speed: [0.18 * k, 0.62 * k],
    tilt: 1.18,
    gravityZ: 0.95,
    drag: 0.9, dragZ: 1.05,
    flow: { strength: 0.12, scale: 0.45, scroll: 0.9, z: 0.1 },
    size: [0.05 * k, 0.09 * k],
    sizeOver: keys([0, 0.3], [0.12, 1], [0.78, 0.95], [1, 0]),
    alphaOver: keys([0, 0], [0.1, 1], [0.75, 0.9], [1, 0]),
    color: ['core', 'accent', 'primary'],
    glow: 0.6,
  });

  // ---- sound
  const v = (a: number): number => a * (calm ? 0.72 : 1);
  fx.sound('water', { at: 0.04, volume: v(0.26), pitch: 0.86 });
  pads.forEach((pad, i) => {
    fx.sound('splash', { at: pad.at + 0.04, volume: v(0.32 + 0.05 * i), pitch: 0.9 + 0.07 * i });
  });
  fx.sound('bubble', { at: 0.95, volume: v(0.18), pitch: 1.1 });
  fx.sound('bubble', { at: 1.72, volume: v(0.22), pitch: 0.9 });
  fx.sound('splash', { at: diveAt, volume: v(0.3), pitch: 0.84 });
}

export default defineEffect({
  id: 'water.snake-lily-pads',
  title: 'Snake pushing lily pads underwater',
  category: 'water',
  use: 'Place on a pond surface when a swimming snake winds through lily pads and shoves them under.',
  find: {
    en: ['snake pushes lily pads underwater', 'water snake weaving through lily pads', 'serpent shoving lily pads under', 'pond snake pushing pads aside', 'snake swimming through lily pads'],
    zh: ['蛇把睡莲叶推入水下', '水蛇穿过荷叶', '蛇游过莲叶', '蛇推开莲叶'],
  },
  events: ['water.splash'],
  timing: 'once',
  duration: DUR,
  extent: 3.0,
  extentMax: 3.9,
  kind: 'wave',
  objects: ['snake', 'pads'],
  elemental: true,
  params: {
    girth: { default: 0.44, min: 0.3, max: 0.58, about: 'Width of the snake body and size of its head.' },
    meander: { default: 0.46, min: 0.2, max: 0.68, about: 'Sideways reach of the snake slither curve.' },
    wave: { default: 1.6, min: 1.1, max: 2.2, about: 'Number of S-bends in the slither track across the pond.' },
    radius: { default: 0.54, min: 0.42, max: 0.66, about: 'Size of the lily pads floating on the pond.' },
    sink: { default: 0.55, min: 0.25, max: 0.78, about: 'How steeply and deeply a pad tips under the water.' },
    push: { default: 0.5, min: 0.25, max: 0.75, about: 'How far the snake shoves a pad aside.' },
    ripples: { default: 1.0, min: 0.6, max: 1.4, about: 'Reach of the water rings spreading from the wakes.' },
    drops: { default: 12, min: 5, max: 22, about: 'Droplets flung off each pad as it goes under.' },
    bubbles: { default: 12, min: 4, max: 22, about: 'Bubbles rising from the churned water.' },
  },
  variants: {
    bigPads: {
      about: 'A slow heavy pond with broad lily pads that tip far under and slide aside.',
      speed: 0.85,
      colors: ['#3f8f5a', '#123b33', '#9bd96b', '#f4ffd8'],
      params: { radius: 0.62, girth: 0.52, sink: 0.74, push: 0.68, meander: 0.4, wave: 1.3, ripples: 1.25 },
    },
    tinyQuick: {
      about: 'A small quick green snake slips between little pads and only dips them shallowly.',
      scale: 0.8, speed: 1.25,
      colors: ['#63c24a', '#1c5a41', '#b8f070', '#f3ffe0'],
      params: { girth: 0.32, radius: 0.44, sink: 0.34, push: 0.38, drops: 8, bubbles: 7, wave: 1.9 },
    },
    moonlit: {
      about: 'A pale silver snake glides across dark water with wide glowing rings.',
      speed: 0.92,
      colors: ['#cdd9ff', '#26386b', '#8fb0ff', '#ffffff'],
      params: { girth: 0.38, meander: 0.64, radius: 0.58, sink: 0.62, ripples: 1.32, drops: 16, bubbles: 16 },
    },
  },
  build(fx) { run(fx, false); },
  reduced(fx) { run(fx, true); },
});
