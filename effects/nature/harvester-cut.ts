import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { cutSwath, wheatRow } from '../../shapes/harvester-cut.ts';

type Params = 'row' | 'height' | 'bladeSize' | 'huskCount' | 'grainCount' | 'toss' | 'spread' | 'spin' | 'sweepTime' | 'huskSize';

/** Whole play in seconds: cutter sweep, flung grain, fluttering husks and the swath settling. */
const D = 2.0;
/** Centre of the standing grain row along +x. */
const CX = -0.35;
/** Height of the blade's hub above the ground. */
const BLADE_Y = 0.32;
/** Height of the stubble left standing on cut stalks. */
const STUB = 0.32;
/** Forward reach of the sickle outline along local x. */
const BLADE_LEN = 1.0;

const OUTER: readonly Vec2[] = [[0.00, 0.19], [0.20, 0.20], [0.42, 0.245], [0.64, 0.33], [0.84, 0.47], [1.00, 0.66]];
const INNER: readonly Vec2[] = [[0.95, 0.53], [0.84, 0.39], [0.70, 0.29], [0.54, 0.215], [0.37, 0.16], [0.20, 0.12], [0.02, 0.07]];

/** A curved sickle cutter: a smooth outer spine and a toothed inner cutting edge, in local (right, up) units. */
function buildSickle(): Vec2[] {
  const pts: Vec2[] = [...OUTER];
  for (let i = 0; i < INNER.length - 1; i++) {
    const a = INNER[i]!;
    const b = INNER[i + 1]!;
    pts.push(a);
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1;
    let nx = -dy / len;
    let ny = dx / len;
    if (ny > 0) { nx = -nx; ny = -ny; }
    pts.push([(a[0] + b[0]) * 0.5 + nx * 0.065, (a[1] + b[1]) * 0.5 + ny * 0.065]);
  }
  pts.push(INNER[INNER.length - 1]!);
  return pts;
}

const SICKLE = buildSickle();
const HUB_PROFILE: readonly Vec2[] = [[0.10, 0.0], [0.16, 0.05], [0.16, 0.30], [0.12, 0.37], [0.055, 0.42]];

/** The tall standing rows: back, middle and front lane across the scene depth. */
const LANES: readonly { z: number; lean: number; salt: number }[] = [
  { z: -0.72, lean: -0.07, salt: 1 },
  { z: 0.0, lean: 0.02, salt: 2 },
  { z: 0.72, lean: 0.09, salt: 3 },
];

/** Shared builder for the full play and the calm reduced-motion version. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { row, height, bladeSize, huskCount, grainCount, toss, spread, spin, sweepTime, huskSize } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const calmSpin = calm ? 0.45 : 1;
  const calmFlow = calm ? 0.45 : 1;
  const calmN = calm ? 0.75 : 1;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const bs = bladeSize * k;
  const rowHalf = row * k;
  const H = height * k;
  const tipLen = BLADE_LEN * bs;
  // The hub starts far enough left that the blade tip sits just before the row, and finishes with the heel past it.
  const hubStart = CX - rowHalf - 0.06 - tipLen;
  const hubEnd = CX + rowHalf * 0.82 + 0.06;
  const span = hubEnd - hubStart;
  const hubAt = (t: number): number => hubStart + span * ease.smooth(clamp01(t / sweepTime));
  const cutAt = (t: number): number => hubAt(t) + tipLen - CX;
  const exitAt = (u: number): number => ease.in(clamp01((u - 0.84) / 0.16));
  const outAt = (u: number): number => 1 - exitAt(u);

  // 1. The freshly cut swath on the floor, trailing the blade tip.
  fx.shape(cutSwath, {
    name: 'swath', space: 'ground', dur: D,
    pos: [CX, 0], size: [rowHalf, 0.56 * k],
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
    alpha: keys([0, 1], [0.74, 1], [0.90, 0], [1, 0]),
    p: { cut: (u: number) => cutAt(u * D), chaff: 1, tuft: 1 },
  });

  // 2. Standing wheat rows, back to front. The blade's sweep clips each stalk to stubble.
  for (const lane of LANES) {
    fx.shape(wheatRow, {
      name: 'stalks', dur: D, facing: 'upright',
      pos: [CX, 0.46 * H, lane.z * k],
      size: [rowHalf, 0.5 * H],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      alpha: keys([0, 1], [0.80, 1], [0.92, 0], [1, 0]),
      p: {
        cut: (u: number) => cutAt(u * D),
        stub: keys([0, STUB], [0.72, STUB], [0.88, -0.10], [1, -0.4]),
        sway: 0.035, lean: lane.lean, salt: lane.salt,
      },
    });
  }

  // 3. The sickle cutter itself: a curving toothed crescent on a short turned hub, sweeping left to right.
  fx.mesh({
    name: 'blade', dur: sweepTime,
    geometry: { kind: 'extrude', outline: SICKLE, depth: 0.09, bevel: 0.003 },
    pos: (u: number) => [hubAt(u * sweepTime) + 0.30 * bs * exitAt(u), 0, BLADE_Y],
    size: (u: number) => bs * outAt(u),
    rot: (u: number) => -0.10 + 0.16 * ease.smooth(clamp01(u / 0.84)),
    tilt: 0.12, spin: 0,
    color: 'primary', color2: 'secondary', color3: 'core',
    rim: 0.72, emissive: soft ? 0.22 : 0.12,
    alpha: flat ? 1 : outAt, fallback: 'none',
  });
  fx.mesh({
    name: 'blade', dur: sweepTime,
    geometry: { kind: 'lathe', profile: HUB_PROFILE, segments: 12 },
    pos: (u: number) => [hubAt(u * sweepTime) + 0.30 * bs * exitAt(u), 0, BLADE_Y - 0.21],
    size: (u: number) => bs * outAt(u),
    spin: 0,
    color: 'secondary', color2: 'primary', color3: 'accent',
    rim: 0.65, emissive: soft ? 0.16 : 0.08,
    alpha: flat ? 1 : outAt, fallback: 'none',
  });

  // 4. Low pale chaff dust kicked up along the cut line.
  fx.sprites({
    name: 'dust', sprite: 'puff', at: 0.04, emit: sweepTime * 0.9,
    count: Math.max(3, Math.round((huskCount * 0.07 + 2) * fx.intensity * calmN)),
    from: { shape: 'box', w: 2 * rowHalf, h: 0.2, at: [CX, BLADE_Y + 0.06] },
    depthOffset: (p) => (p.r[2] - 0.5) * 1.1 * k,
    dir: 0.22, spread: 1.25,
    speed: [0.4 * k, 1.2 * k], drag: 2.6, gravity: -0.45,
    life: [0.36, 0.62],
    size: [0.065 * k, 0.125 * k], aspect: [1.1, 1.7],
    sizeOver: keys([0, 0.5], [0.2, 1], [0.75, 0.9], [1, 0]),
    alphaOver: fade(0.05, 0.5),
    color: ['secondary', 'primary', 'accent'], glow: soft ? 0.15 : 0.05,
  });

  // 5. Papery husks scattered off the cut in a big spatial cloud, fluttering down over the ground.
  fx.field({
    name: 'husks', sprite: 'petal', at: 0.02, emit: sweepTime * 0.96,
    count: Math.max(6, Math.round(huskCount * fx.intensity * calmN)),
    life: [0.6, 1.0],
    from3d: { shape: 'box', w: 2 * rowHalf, h: 0.34 * k, d: 1.25 * k, at: [CX, BLADE_Y + 0.16, 0] },
    dir: 0.52, spread, tilt: 0,
    speed: [toss * 0.8 * k, toss * 1.5 * k],
    gravity: 2.6, drag: 1.5, dragZ: 1.2,
    flow: { strength: 0.7 * calmFlow, scale: 0.55, scroll: 1.3, z: 0.28 * calmFlow },
    size: [huskSize * 0.68 * k, huskSize * 1.15 * k],
    sizeOver: keys([0, 0.55], [0.1, 1], [0.72, 0.92], [1, 0]),
    aspect: [2.0, 3.2],
    rot: [0, TAU], spin: [-spin * calmSpin, spin * calmSpin],
    alphaOver: fade(0.04, 0.5),
    color: ['core', 'accent', 'primary'], glow: soft ? 0.25 : 0.08,
  });

  // 6. Ripe kernels and short cut ear pieces flung out ahead of the blade, tumbling under gravity.
  fx.sprites({
    name: 'grain', sprite: 'disc', at: 0.02, emit: sweepTime * 0.94,
    count: Math.max(4, Math.round(grainCount * fx.intensity * calmN)),
    from: { shape: 'box', w: 2 * rowHalf, h: 0.3, at: [CX, BLADE_Y + 0.16] },
    depthOffset: (p) => (p.r[3] - 0.5) * 1.3 * k,
    dir: 0.62, spread: spread * 0.9,
    speed: [toss * 0.6 * k, toss * 1.25 * k],
    gravity: 6.2, drag: 0.9,
    life: [0.5, 0.85],
    size: [0.055 * k, 0.095 * k], aspect: [1.5, 2.2],
    rot: [0, TAU], spin: [-spin * 1.3 * calmSpin, spin * 1.3 * calmSpin],
    sizeOver: keys([0, 0.7], [0.12, 1], [0.78, 0.9], [1, 0]),
    alphaOver: fade(0.05, 0.55),
    color: ['core', 'primary', 'accent'], glow: soft ? 0.2 : 0.06,
  });

  // 7. Torn straw bits and awn fragments lifted off the clipped stalks.
  fx.sprites({
    name: 'straw', sprite: 'shard', at: 0.01, emit: sweepTime * 0.95,
    count: Math.max(3, Math.round(grainCount * 0.9 * fx.intensity * calmN)),
    from: { shape: 'box', w: 2 * rowHalf, h: 0.34, at: [CX, BLADE_Y + 0.22] },
    depthOffset: (p) => (p.r[3] - 0.5) * 1.35 * k,
    dir: 0.50, spread: spread * 1.05,
    speed: [toss * 0.55 * k, toss * 1.15 * k],
    gravity: 5.5, drag: 1.2,
    life: [0.45, 0.8],
    size: [0.05 * k, 0.085 * k], aspect: [2.2, 3.6],
    rot: [0, TAU], spin: [-spin * 1.6 * calmSpin, spin * 1.6 * calmSpin],
    sizeOver: keys([0, 0.75], [0.1, 1], [0.78, 0.85], [1, 0]),
    alphaOver: fade(0.05, 0.55),
    color: ['primary', 'accent', 'secondary'], glow: soft ? 0.22 : 0.06,
  });

  fx.feel({ shake: 0.06 });
  fx.sound('whoosh', { at: 0.02, volume: 0.18, pitch: 0.75 });
  fx.sound('slash', { at: 0.05, volume: 0.26, pitch: 0.82 });
}

export default defineEffect({
  id: 'nature.harvester-cut',
  title: 'Harvester cutting grain',
  category: 'nature',
  use: 'Play at the front of a harvester or sickle as its cutter sweeps along a row of standing grain, clipping the stalks and scattering husks and kernels aside.',
  find: {
    en: ['harvester cutting grain scattering husks', 'harvester cutting grain', 'sickle sweeping through wheat', 'reaping ripe grain', 'combine header cuts stalks', 'chaff and husks flung aside', 'mowing standing grain'],
    zh: ['收割机割麦扬糠', '镰刀割麦', '收割麦穗', '谷壳飞散', '割麦机作业'],
  },
  events: ['hit.light', 'hit.heavy'],
  timing: 'once', duration: D,
  extent: 2.65, extentMax: 3.45, center: [0, 0.9],
  kind: 'spray', objects: ['blade', 'stalks'],
  params: {
    row: { default: 1.05, min: 0.75, max: 1.35, about: 'Half-width of the standing grain row along the cut.' },
    height: { default: 1.7, min: 1.35, max: 2.0, about: 'Height of the standing wheat card in effect units.' },
    bladeSize: { default: 1.0, min: 0.8, max: 1.2, about: 'Size of the sickle cutter relative to its drawn shape.' },
    huskCount: { default: 110, min: 50, max: 180, about: 'Number of papery husks scattered by the cut.' },
    grainCount: { default: 38, min: 16, max: 64, about: 'Number of kernels and cut straw pieces flung out.' },
    toss: { default: 3.0, min: 2.2, max: 3.9, about: 'Speed of the fastest flung grains in units per second.' },
    spread: { default: 0.95, min: 0.55, max: 1.35, about: 'Full opening angle of the flung fan in radians.' },
    spin: { default: 6.5, min: 2.0, max: 10.5, about: 'Maximum tumble of husks and kernels in radians per second.' },
    sweepTime: { default: 0.72, min: 0.5, max: 0.95, about: 'Seconds the cutter takes to sweep through the row.' },
    huskSize: { default: 0.07, min: 0.052, max: 0.095, about: 'Half-width of a papery husk in effect units.' },
  },
  variants: {
    wheat: {
      about: 'Ripe golden wheat, tall and full, sheds a thick cloud of pale husks.',
      colors: ['#f4b84e', '#a8621f', '#fff1b8'],
      params: { height: 1.78, row: 1.08, huskCount: 128, grainCount: 42, huskSize: 0.075, spin: 6.5, sweepTime: 0.72, toss: 3.05, spread: 0.95, bladeSize: 1.0 },
    },
    barley: {
      about: 'Pale slender barley with broad papery chaff and a slower, lighter scatter.',
      colors: ['#e6d592', '#9b7a3c', '#fff8d4'],
      params: { height: 1.58, row: 1.14, huskCount: 86, grainCount: 28, huskSize: 0.085, spin: 4.4, sweepTime: 0.62, toss: 2.75, spread: 1.1, bladeSize: 0.92 },
    },
    swift: {
      about: 'A fast, low sickle pass throws a tight fan of grain and husks far down the field.',
      params: { sweepTime: 0.5, spread: 0.72, toss: 3.55, spin: 9.2, grainCount: 46, huskCount: 128, height: 1.62 },
    },
    dense: {
      about: 'A tall, thick standing crop and a slow deliberate cut shed a heavy husk drift.',
      colors: ['#d9a83e', '#8f5a1d', '#ffe9a8'],
      params: { height: 1.96, row: 1.28, bladeSize: 1.08, huskCount: 168, grainCount: 56, huskSize: 0.068, spin: 3.6, toss: 2.5, spread: 1.25, sweepTime: 0.9 },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
