import { bump, defineEffect, ease, fade, fall, keys, pulse, ramp, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { hornbeamBlock, hornbeamRidges, markingGauge } from '../../shapes/ambient-shoe-last-carving.ts';

type Params =
  | 'blockSize'
  | 'scribeDepth'
  | 'lineSpeed'
  | 'ridgeSteps'
  | 'ridgeSpread'
  | 'gaugeSize'
  | 'grain'
  | 'shavings';

/** One full carving cycle: 2 s is a whole number of drawings at both 12 fps (pixel) and 15 fps (toon). */
const PERIOD = 2;
/** Seconds the block takes to turn and clear after stop(). */
const RELEASE = 0.55;
/** Seconds the hornbeam block takes to settle open at the start. */
const OPEN = 0.25;
/** Half-size aspect of the block & ridge quads in blockSize units. */
const QUAD_W = 1.18;
const QUAD_H = 0.82;

// Exact TypeScript mirror of footLastSdf(p) in shapes/ambient-shoe-last-carving.ts so the marking gauge,
// pale scribe ribbon and shavings ride the exact zero-contour of the carved shoe last.
function sminLast(a: number, b: number, k: number): number {
  const h = Math.max(0, Math.min(1, 0.5 + (0.5 * (b - a)) / k));
  return b + (a - b) * h - k * h * (1 - h);
}

function segLast(px: number, py: number, ax: number, ay: number, bx: number, by: number, r: number): number {
  const pax = px - ax;
  const pay = py - ay;
  const bax = bx - ax;
  const bay = by - ay;
  const h = Math.max(0, Math.min(1, (pax * bax + pay * bay) / (bax * bax + bay * bay)));
  return Math.hypot(pax - bax * h, pay - bay * h) - r;
}

function footLastSdf(px: number, py: number): number {
  const heel = Math.hypot(px + 0.54, py + 0.04) - 0.19;
  const waist = segLast(px, py, -0.48, -0.04, 0.14, 0.025, 0.132);
  const ball = Math.hypot(px - 0.26, py - 0.02) - 0.255;
  const toe = Math.hypot(px - 0.55, py - 0.055) - 0.165;
  const d = sminLast(heel, waist, 0.11);
  return sminLast(sminLast(d, ball, 0.14), toe, 0.1);
}

/**
 * Point on the shoe-last outline at normalized perimeter angle `frac` in 0..1 (0 at heel, sweeping CCW).
 * Uses monotonic bisection across [0.06, 0.88] so every ray from the origin converges cleanly with zero spikes.
 */
function footPoint(frac: number, scale: number): Vec2 {
  const ang = -Math.PI + (((frac % 1) + 1) % 1) * TAU;
  const cx = Math.cos(ang);
  const cy = Math.sin(ang);
  let lo = 0.06;
  let hi = 0.88;
  for (let i = 0; i < 14; i += 1) {
    const mid = (lo + hi) * 0.5;
    if (footLastSdf(cx * mid, cy * mid) < 0) lo = mid;
    else hi = mid;
  }
  const r = (lo + hi) * 0.5;
  return [cx * r * scale, cy * r * scale];
}

/** Outward surface normal angle at normalized perimeter angle `frac` so the marking gauge rests squarely against the outline. */
function footNormalAngle(frac: number): number {
  const [px, py] = footPoint(frac, 1);
  const eps = 0.003;
  const gx = footLastSdf(px + eps, py) - footLastSdf(px - eps, py);
  const gy = footLastSdf(px, py + eps) - footLastSdf(px, py - eps);
  return Math.atan2(gy, gx);
}

/** Turning-the-block close curve over the release (0 at stop, 1 at end): stays solid and shrinks cleanly to 0 before release ends. */
function turnClose(e: number): number {
  if (e < 0.18) return 1 + 0.05 * ease.out(e / 0.18);
  return 1.05 * Math.max(0, 1 - ease.in(Math.min(1, (e - 0.18) / 0.58)));
}

function make(fx: Fx<Params>, calm: boolean): void {
  const S = fx.p.blockSize;
  const depth = fx.p.scribeDepth;
  const laps = calm ? 1 : Math.max(1, Math.round(fx.p.lineSpeed));
  const steps = Math.max(2, Math.round(fx.p.ridgeSteps));
  const spread = fx.p.ridgeSpread;
  const gSize = fx.p.gaugeSize;
  const grain = fx.p.grain;
  const shavRate = fx.p.shavings;
  const k = Math.sqrt(fx.intensity);

  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const pix = fx.look.theme.pixel > 0;
  const phase = fx.rand.next();

  const quadW = S * QUAD_W;
  const quadH = S * QUAD_H;
  const big = S / 1.25;
  const by = (a: number, b: number, s: number): [number, number] => [a * s, b * s];

  // Clean close: gauge & active scribe line lift off first (by e = 0.22), then block & ridges tilt and turn over (`turn` 1 -> 0).
  const turnCurve = keys([0, 1], [0.14, 1], [0.76, 0]);
  const blockClose = flat
    ? { size: (e: number): number => (turnClose(e) < 0.24 ? 0 : turnClose(e)), p: { turn: turnCurve } }
    : { size: turnClose, alpha: keys([0, 1], [0.42, 1], [0.76, 0]), p: { turn: turnCurve } };
  const liftOut = (e: number): number => Math.max(0, 1 - ease.in(Math.min(1, e / 0.22)));
  const gaugeClose = flat
    ? { size: (e: number): number => (liftOut(e) < 0.24 ? 0 : liftOut(e)) }
    : { size: liftOut, alpha: keys([0, 1], [0.12, 0.85], [0.22, 0]) };
  const shrinkParticles = { size: keys([0, 1], [0.35, 0]) };

  // ---- 1. Rough hornbeam block lying flat on the workbench/floor with real 3D slab thickness.
  const topZ = 0.09 * S;
  const openGrow = (u: number): number => 0.55 + 0.45 * ease.outBack(u);
  fx.shape(hornbeamBlock, {
    name: 'block',
    space: 'ground',
    loop: false,
    dur: OPEN,
    pos: [0, 0, topZ],
    size: [(u) => quadW * openGrow(u), (u) => quadH * openGrow(u)],
    rot: (u) => -0.05 * (1 - ease.outCubic(u)),
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: 0.1,
    alpha: flat ? (u) => (u < 1 ? 1 : 0) : (u) => (u < 1 ? ease.out(u) : 0),
    p: { grain, solid: flat ? 1 : 0, phase, tone: ramp(0.45, 1), turn: 1 },
    close: blockClose,
  });
  for (const slice of [0, 0.03 * S, 0.06 * S, topZ] as const) {
    const isTop = slice === topZ;
    fx.shape(hornbeamBlock, {
      name: 'block',
      space: 'ground',
      at: OPEN,
      pos: [0, 0, slice],
      size: [quadW, quadH],
      color: 'secondary',
      color2: isTop ? 'primary' : 'secondary',
      color3: isTop ? 'accent' : 'primary',
      glow: isTop ? 0.1 : 0,
      p: { grain, solid: flat ? 1 : 0, phase, tone: 1, turn: 1 },
      close: blockClose,
    });
  }

  // ---- 2. Stepped foot-last outline & concentric carved ridges lying on top of the timber block.
  const ridgeZ = topZ + 0.02 * S;
  fx.shape(hornbeamRidges, {
    name: 'ridges',
    space: 'ground',
    loop: false,
    dur: OPEN,
    pos: [0, 0, ridgeZ],
    size: [(u) => quadW * openGrow(u), (u) => quadH * openGrow(u)],
    rot: (u) => -0.05 * (1 - ease.outCubic(u)),
    color: 'primary',
    color2: 'core',
    color3: 'accent',
    glow: 0.55,
    alpha: flat ? (u) => (u < 1 ? 1 : 0) : (u) => (u < 1 ? ease.out(u) : 0),
    p: {
      depth: ramp(Math.max(0.35, depth * 0.45), depth, ease.outCubic),
      steps,
      spread,
      laps: 1,
      solid: flat ? 1 : 0,
      reveal: 1,
      active: 1,
      phase,
      turn: 1,
    },
    close: blockClose,
  });
  fx.shape(hornbeamRidges, {
    name: 'ridges',
    space: 'ground',
    at: OPEN,
    pos: [0, 0, ridgeZ],
    size: [quadW, quadH],
    color: 'primary',
    color2: 'core',
    color3: 'accent',
    glow: 0.55,
    p: {
      depth,
      steps,
      spread,
      laps,
      solid: flat ? 1 : 0,
      reveal: 1,
      active: calm ? 0.35 : 1,
      phase,
      turn: 1,
    },
    close: blockClose,
  });

  // ---- 3. Active thin pale scribe line trailing freshly behind the marking gauge along the exact 3D ground contour.
  const arcSpan = calm ? 0.34 : 0.42;
  const lineWidth = (0.045 + 0.036 * depth) * big * (pix ? 1.35 : 1);
  const lineZ = topZ + 0.035 * S;
  fx.ribbon({
    name: 'scribeLine',
    space: 'ground',
    at: OPEN,
    segments: 30,
    path: (s, u) => {
      const head = calm ? 0.62 : (u * laps) % 1;
      const [px, py] = footPoint(head - (1 - s) * arcSpan, S);
      return [px, py, lineZ];
    },
    width: lineWidth,
    taper: (s) => 0.25 + 0.75 * ease.out(s),
    color: ['accent', 'primary', 'core'],
    alpha: flat ? 1 : 0.94,
    glow: 0.85,
    close: { size: keys([0, 1], [0.22, 0]), alpha: keys([0, 1], [0.22, 0]) },
  });

  // ---- 4. Carver's marking gauge riding along the exact foot outline on top of the carved block.
  const gaugeZ = topZ + 0.055 * S;
  const gaugeHalf = 0.36 * gSize * big * (pix ? 1.15 : 1);
  const [g0x, g0y] = footPoint(0, S);
  const gaugePos = (u: number): [number, number, number] => {
    const [gx, gy] = footPoint(calm ? 0.62 : (u * laps) % 1, S);
    return [gx, gy, gaugeZ];
  };
  const gaugeRot = (u: number): number => footNormalAngle(calm ? 0.62 : (u * laps) % 1);

  fx.shape(markingGauge, {
    name: 'gauge',
    space: 'ground',
    loop: false,
    dur: OPEN,
    pos: [g0x, g0y, gaugeZ],
    size: (u) => gaugeHalf * (0.35 + 0.65 * ease.outBack(u)),
    rot: footNormalAngle(0),
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    glow: 0.65,
    alpha: flat ? (u) => (u < 1 ? 1 : 0) : (u) => (u < 1 ? ease.out(u) : 0),
    p: { solid: flat ? 1 : 0, depth, active: 1 },
    close: gaugeClose,
  });
  fx.shape(markingGauge, {
    name: 'gauge',
    space: 'ground',
    at: OPEN,
    pos: gaugePos,
    size: calm ? (u) => gaugeHalf * (0.96 + 0.06 * pulse(1)(u)) : gaugeHalf,
    rot: gaugeRot,
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    glow: 0.65,
    p: { solid: flat ? 1 : 0, depth, active: calm ? 0.4 : 1 },
    close: gaugeClose,
  });

  // ---- 5. Fine hornbeam wood shavings & carving dust falling in 3D space under real gravity (respects gravity, wind, floor).
  // Max life 0.5 s divides PERIOD (2 s) four times cleanly so the sustained stream loops seamlessly.
  if (shavRate > 0) {
    const shavSize = by(0.065, 0.115, big * (pix ? 0.88 : 1) * (0.75 + 0.25 * depth));
    fx.sprites({
      name: 'shavings',
      at: OPEN,
      sprite: 'shard',
      rate: shavRate * 0.65 * fx.intensity,
      life: [0.3, 0.5],
      from: { shape: 'box', w: S * 1.32, h: S * 0.28, at: [0, topZ + 0.08 * S] },
      depthOffset: (p) => (p.r[3] - 0.5) * S * 1.15,
      dir: Math.PI * 0.5,
      spread: 1.7,
      speed: by(calm ? 0.25 : 0.48, calm ? 0.6 : 1.1, big),
      gravity: 3.8,
      drag: 1.7,
      size: shavSize,
      aspect: pix ? [1, 1.4] : [1.4, 2.5],
      rot: pix ? 0 : [0, TAU],
      spin: calm || pix ? 0 : [-7, 7],
      sizeOver: pix ? keys([0, 0.5], [0.2, 1], [0.75, 0.75], [1, 0]) : fall(0.35),
      ...(flat ? {} : { alphaOver: fade(0.1, 0.35) }),
      color: ['accent', 'primary'],
      glow: 0.5,
      close: shrinkParticles,
    });
    fx.sprites({
      name: 'shavings',
      at: OPEN,
      sprite: 'mote',
      rate: shavRate * 0.35 * fx.intensity,
      life: [0.28, 0.5],
      from: { shape: 'box', w: S * 1.38, h: S * 0.3, at: [0, topZ + 0.09 * S] },
      depthOffset: (p) => (p.r[3] - 0.5) * S * 1.2,
      dir: Math.PI * 0.5,
      spread: 2.1,
      speed: by(calm ? 0.2 : 0.35, calm ? 0.5 : 0.85, big),
      gravity: 2.5,
      drag: 2.3,
      size: by(0.055, 0.085, big),
      sizeOver: pix ? keys([0, 0.5], [0.2, 1], [0.75, 0.7], [1, 0]) : bump(0.3),
      ...(flat ? {} : { alphaOver: fade(0.1, 0.4) }),
      color: ['core', 'accent'],
      glow: 0.75,
      close: shrinkParticles,
    });

    // When stopped ("until the block is turned"): loose wood shavings lift and fall off as the block turns.
    fx.sprites({
      name: 'shavings',
      when: 'stop',
      at: 0.04,
      sprite: 'shard',
      count: Math.max(4, Math.round(shavRate * 0.65 * k)),
      life: flat ? [0.22, 0.36] : [0.26, 0.44],
      from: { shape: 'box', w: S * 1.45, h: S * 0.34, at: [0, topZ + 0.1 * S] },
      depthOffset: (p) => (p.r[3] - 0.5) * S * 1.25,
      dir: Math.PI * 0.55,
      spread: 2.2,
      speed: by(calm ? 0.45 : 0.9, calm ? 1.0 : 1.9, big),
      gravity: 4.2,
      drag: 2.2,
      size: shavSize,
      aspect: pix ? [1, 1.4] : [1.4, 2.4],
      rot: pix ? 0 : [0, TAU],
      spin: calm || pix ? 0 : [-8, 8],
      sizeOver: fall(0.35),
      ...(flat ? {} : { alphaOver: fall(0.45) }),
      color: ['accent', 'primary'],
      glow: 0.55,
    });
  }

  // ---- 6. Raking workshop lamp highlight: warm light on the carved edge & soft sheen in glowing themes.
  fx.light({
    name: 'lamp',
    at: OPEN,
    color: 'core',
    radius: S * 1.9,
    intensity: (u) => (0.55 + 0.25 * pulse(laps)(u)) * k,
    close: { alpha: keys([0, 1], [0.6, 0]) },
  });
  if (soft) {
    fx.shape(glow, {
      name: 'lamp',
      space: 'ground',
      at: OPEN,
      pos: (u) => {
        const [gx, gy] = footPoint(calm ? 0.62 : (u * laps) % 1, S);
        return [gx, gy, gaugeZ + 0.03 * S];
      },
      size: 0.52 * gSize * big,
      color: 'accent',
      color2: 'core',
      glow: 0.9,
      alpha: (u) => 0.36 + 0.18 * pulse(laps)(u),
      p: { power: 1.8 },
      close: { size: keys([0, 1], [0.22, 0]), alpha: keys([0, 1], [0.22, 0]) },
    });
  }

  // ---- Sound & tactile workshop feel
  fx.sound('sweep', { volume: 0.45, pitch: 1.15 });
  fx.sound('sparkle', { at: OPEN + 0.45, volume: 0.22, pitch: 0.8 });
  fx.sound('whoosh', { when: 'stop', volume: 0.5, pitch: 0.9 });
  if (!calm) {
    fx.feel({ shake: 0.025 });
    fx.feel({ when: 'stop', shake: 0.055, zoom: 0.012 });
  }
}

export default defineEffect({
  id: 'ambient.shoe-last-carving',
  title: 'Shoe Last Carving',
  category: 'ambient',
  use: 'A cobbler scribes a foot outline into a rough hornbeam block in deepening steps with a marking gauge until the block is turned.',
  find: {
    en: [
      'shoe last carving',
      'hornbeam block',
      'marking gauge',
      'outline scribe',
      'woodworking',
      'cobbler workshop',
      'carved ridges',
      'foot outline',
    ],
    zh: ['鞋楦雕刻', '木楦划线', '木工划规', '制鞋作坊', '木块刻痕', '脚形轮廓'],
  },
  events: ['ambient.dust'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: OPEN,
  extent: 2.1,
  extentMax: 3.6,
  source: 'shoe-last-carving/hornbeam-block-outline-scribe',
  params: {
    blockSize: {
      default: 1.25,
      min: 0.7,
      max: 2.1,
      about: 'Half-length scale of the rough hornbeam block and carved foot last in units.',
    },
    scribeDepth: {
      default: 1,
      min: 0.4,
      max: 2,
      about: 'Depth and width of the scribed foot-last groove and its stepped ridges.',
    },
    lineSpeed: {
      default: 1,
      min: 1,
      max: 3,
      about: 'Full passes the marking gauge traces around the foot outline per 2 s cycle; rounded to a whole number.',
    },
    ridgeSteps: {
      default: 4,
      min: 2,
      max: 6,
      about: 'Number of stepped concentric ridges left around the foot outline as the scribe deepens; rounded to a whole number.',
    },
    ridgeSpread: {
      default: 1,
      min: 0.4,
      max: 1.8,
      about: 'Spacing between each stepped ridge outward from the foot-last outline.',
    },
    gaugeSize: {
      default: 1,
      min: 0.5,
      max: 1.8,
      about: 'Size of the carver marking gauge and fence bar riding the outline.',
    },
    grain: {
      default: 1,
      min: 0.2,
      max: 2,
      about: 'Prominence of the rough hornbeam wood-grain bands and hand-hewn block bevel.',
    },
    shavings: {
      default: 14,
      min: 0,
      max: 34,
      about: 'Fine hornbeam shavings and carving dust lifted per second; 0 for none.',
    },
  },
  variants: {
    chalkPattern: {
      about: 'A fine pale chalk outline traced swiftly with tight ridges and no wood shavings, for marking pattern templates.',
      colors: ['#e4f0ff', '#4b6c9e', '#ffe97a'],
      params: { scribeDepth: 0.6, lineSpeed: 2, ridgeSteps: 3, ridgeSpread: 0.65, shavings: 0 },
      parts: { shavings: { off: true } },
    },
    deepCarve: {
      about: 'Broad gouged hornbeam steps with heavy ridges, a bold gauge and thick falling shavings, for roughing a heavy boot last.',
      colors: ['#ffad42', '#9e4c1d', '#ffe066'],
      params: { blockSize: 1.6, scribeDepth: 1.8, ridgeSteps: 6, ridgeSpread: 1.5, gaugeSize: 1.35, shavings: 28 },
      shake: 1.6,
      pitch: 0.85,
    },
    brassGauge: {
      about: 'A warm brass-and-walnut workshop pass with a prominent marking gauge moving in slow, deliberate strokes.',
      colors: ['#f5c542', '#7a4420', '#48e0bd'],
      params: { scribeDepth: 1.3, lineSpeed: 1, gaugeSize: 1.65, grain: 1.7, ridgeSpread: 1.2 },
      speed: 0.75,
    },
    miniLast: {
      about: 'A compact practice last with crisp narrow ridges and light dust, suited to a small workbench prop.',
      params: { blockSize: 0.8, scribeDepth: 0.85, ridgeSteps: 3, gaugeSize: 0.75, shavings: 8 },
      volume: 0.65,
      shake: 0.4,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
