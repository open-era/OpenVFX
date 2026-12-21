import { clamp01, defineEffect, ease, fade, fall, keys, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { burst, glow } from '../../shapes/basic.ts';
import { floorScorch, outletPlate, plateScorch } from '../../shapes/socket-arc-scorch.ts';

type Params =
  | 'sparks' | 'embers' | 'speed' | 'gravity'
  | 'arcReach' | 'arcBend' | 'scorchSize' | 'scorchSpread' | 'smoke';

const DUR = 2.8;
const PLATE_X = 0;
const PLATE_Y = 0.88;
const PLATE_R = 0.88;
const SLOT_L: Vec2 = [-0.158, 1.074];
const SLOT_R: Vec2 = [0.158, 1.074];

/** A jagged polyline from a to b with seeded kinks and an optional sideways bow. */
function jagPath(fx: Fx<Params>, a: Vec2, b: Vec2, seg: number, amp: number, sway: number): Vec2[] {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const pts: Vec2[] = [a];
  for (let i = 1; i < seg; i++) {
    const s = i / seg;
    const env = Math.sin(Math.PI * s);
    const off = (fx.rand.range(-1, 1) * amp + sway * len * 0.2 * Math.sin(Math.PI * s)) * env;
    pts.push([a[0] + dx * s + nx * off, a[1] + dy * s + ny * off]);
  }
  pts.push(b);
  return pts;
}

/** Point at s along a polyline. */
function alongPts(pts: readonly Vec2[], s: number): Vec2 {
  const place = Math.max(0, Math.min(1, s)) * (pts.length - 1);
  const i = Math.min(pts.length - 2, Math.max(0, Math.floor(place)));
  const a = pts[i]!;
  const b = pts[i + 1]!;
  const t = place - i;
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

/** Shared builder for the full and reduced-motion versions so the two cannot drift apart. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { sparks, embers, speed, gravity, arcReach, arcBend, scorchSize, scorchSpread, smoke } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const reach = arcReach;
  const bend = arcBend;
  const wob = calm ? 0.35 : 1;
  const jag = bend * (calm ? 0.6 : 1);
  const arcW = 0.122 * (1 + 0.34 * fx.look.solid) * k;
  const own = (part: string): boolean => fx.recoloured(part);

  // ---- 1. The wall outlet faceplate standing on the floor (object part).
  fx.shape(outletPlate, {
    name: 'outlet', pos: [PLATE_X, PLATE_Y], size: PLATE_R * k,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: { rim: 1 },
  });

  // ---- 2. Arc flash at the socket slots, flickering in step with the arcs (shape plus a short point light).
  const flashCurve = keys([0, 0.35], [0.03, 1], [0.15, 0.22], [0.24, 0.92], [0.36, 0.3], [0.46, 0.86], [0.6, 0.22], [0.72, 0.62], [0.94, 0], [1, 0]);
  if (soft) {
    fx.shape(glow, {
      name: 'flash', at: 0, dur: 0.74, pos: [0, 1.06], size: 1.0 * k,
      color: 'primary', color2: 'core', glow: 1,
      alpha: (u) => 0.72 * flashCurve(u), p: { radius: 0.92, power: 1.8 },
    });
  } else {
    fx.shape(burst, {
      name: 'flash', at: 0, dur: 0.74, pos: [0, 1.06], size: (u) => 0.95 * k * flashCurve(u),
      rot: fx.rand.angle(), color: 'primary', color2: 'core', glow: 0.4,
      p: { radius: 0.86, spikes: 7, sharp: 1.75, inner: 0.22, jitter: 0.45 },
    });
  }
  fx.light({
    name: 'flash', at: 0, dur: 0.74, color: 'primary', pos: [0, 1.08],
    intensity: (u) => 1.05 * flashCurve(u), radius: 2.6 * k,
  });

  // ---- 3. Jagged arcs lashing out of the two slots, up and outward, then striking the floor on both sides.
  const arc = (pts: Vec2[], at: number, dur: number, width: number, colors: readonly Role[], segs: number) => {
    const ph = fx.rand.range(0, TAU);
    fx.ribbon({
      name: 'arcs', at, dur, segments: segs,
      path: (s, u) => {
        const q = alongPts(pts, s);
        const qa = alongPts(pts, Math.max(0, s - 0.02));
        const qb = alongPts(pts, Math.min(1, s + 0.02));
        const tx = qb[0] - qa[0];
        const ty = qb[1] - qa[1];
        const l = Math.hypot(tx, ty) || 1;
        const o = Math.sin(Math.PI * s) * Math.sin(s * 14 + u * 44 + ph) * width * 2.8 * wob * bend;
        return [q[0] - (ty / l) * o, q[1] + (tx / l) * o];
      },
      head: (u) => ease.outCubic(clamp01(u / 0.26)),
      tail: (u) => keys([0, 0], [0.42, 0], [0.88, 0.78], [1, 1])(u),
      width: (u) => width * keys([0, 0.42], [0.08, 1], [0.55, 0.85], [0.88, 0.28], [1, 0])(u),
      taper: (s) => 1 - 0.42 * s,
      color: colors,
      alpha: soft ? (u) => 0.84 + 0.16 * Math.sin(u * 48 + ph) : 1,
      glow: 0.95,
    });
  };
  const toDir = (from: Vec2, ang: number, len: number): Vec2 =>
    [from[0] + Math.cos(ang) * len * reach, from[1] + Math.sin(ang) * len * reach];

  const aEnd = toDir(SLOT_R, 0.66, 1.08);
  const arcA = jagPath(fx, SLOT_R, aEnd, 9, 0.165 * reach * jag, 1);
  arc(arcA, 0.03, 0.38, arcW, ['core', 'accent', 'accent', 'primary'], 16);
  const fA = alongPts(arcA, 0.55);
  arc(jagPath(fx, fA, toDir(fA, 0.2, 0.52), 6, 0.11 * reach * jag, -0.7), 0.12, 0.26, arcW * 0.64,
    ['accent', 'accent', 'primary', 'secondary'], 10);

  const bEnd = toDir(SLOT_L, Math.PI - 0.7, 1.14);
  const arcB = jagPath(fx, SLOT_L, bEnd, 9, 0.17 * reach * jag, -1);
  arc(arcB, 0.14, 0.36, arcW, ['core', 'accent', 'accent', 'primary'], 16);
  const fB = alongPts(arcB, 0.52);
  arc(jagPath(fx, fB, toDir(fB, Math.PI - 0.2, 0.48), 6, 0.1 * reach * jag, 0.7), 0.22, 0.24, arcW * 0.62,
    ['accent', 'accent', 'primary', 'secondary'], 10);

  const cEnd: Vec2 = [SLOT_L[0] - 0.66 * reach, 0.03];
  arc(jagPath(fx, SLOT_L, cEnd, 7, 0.115 * reach * jag, 0.8), 0.25, 0.32, arcW * 0.94,
    ['core', 'accent', 'accent', 'primary'], 13);
  const dEnd: Vec2 = [SLOT_R[0] + 0.62 * reach, 0.03];
  const arcD = jagPath(fx, SLOT_R, dEnd, 7, 0.115 * reach * jag, -0.8);
  arc(arcD, 0.31, 0.32, arcW * 0.92, ['core', 'accent', 'accent', 'primary'], 13);
  const fD = alongPts(arcD, 0.5);
  arc(jagPath(fx, fD, toDir(fD, 0.15, 0.46), 6, 0.1 * reach * jag, -0.7), 0.4, 0.22, arcW * 0.6,
    ['accent', 'accent', 'primary', 'secondary'], 10);

  // ---- 4. Spatial spark burst: young streaks flung up and out of the slot volume in 3D, falling under gravity.
  fx.field({
    name: 'sparks', sprite: 'spark', at: 0.01, emit: 0.62,
    count: Math.max(1, Math.round(sparks * fx.intensity)),
    life: [0.3, 0.85], size: [0.048, 0.09], aspect: [2.2, 4.4], rot: 'velocity',
    from: { shape: 'disc', at: [0, 1.07], r: 0.22 },
    from3d: { shape: 'cone', at: [0, 1.05, 0.08], r: 0.36, h: 0.34 },
    dir: Math.PI / 2, spread: calm ? 1.5 : 2.3,
    speed: [2.0, speed], drag: 2.6, dragZ: 2.0, gravity,
    sizeOver: fall(0.34), alphaOver: fade(0.04, 0.44),
    color: ['core', 'accent', 'accent', 'primary', 'secondary'], glow: 0.94,
  });

  // ---- 5. Slower embers spitting out in every direction in 3D, cooling as they drop and bounce.
  fx.field({
    name: 'sparks', sprite: 'mote', at: 0.02, emit: 0.56,
    count: Math.max(1, Math.round(embers * fx.intensity)),
    life: [0.35, 0.85], size: [0.038, 0.07],
    from: { shape: 'disc', at: [0, 1.05], r: 0.22 },
    from3d: { shape: 'sphere', at: [0, 1.05, 0.14], r: 0.26 },
    speed: [0.5, 2.2], drag: 2.1, gravity: gravity * 0.66,
    sizeOver: fall(0.3), alphaOver: fade(0.05, 0.5),
    color: ['accent', 'accent', 'primary', 'secondary'], glow: 0.85,
  });

  // ---- 6. Thin smoke curling up off the scorched contacts (skipped at 0).
  if (smoke > 0) {
    const smokePaint: readonly Role[] = own('smoke')
      ? ['secondary', 'primary', 'accent']
      : soft ? ['secondary', 'primary', 'dark'] : ['secondary', 'dark', 'dark'];
    fx.field({
      name: 'smoke', sprite: 'puff', at: 0.08, emit: 0.5,
      count: Math.max(1, Math.round(smoke * fx.intensity)),
      life: [0.9, 1.7], size: [0.15, 0.28],
      from: { shape: 'disc', at: [0, 1.02], r: 0.2 },
      from3d: { shape: 'box', at: [0, 1.12, 0.1], w: 0.46, h: 0.34, d: 0.24 },
      dir: Math.PI / 2, spread: 1.15, tilt: 0.2,
      speed: [0.35, 0.95], drag: 1.4, dragZ: 1.7, gravity: -0.85,
      sizeOver: keys([0, 0.35], [0.3, 1], [0.7, 1.35], [1, 1.6]),
      alphaOver: keys([0, 0], [0.16, 0.9], [0.6, 0.55], [1, 0]),
      rot: [0, TAU], spin: [-0.6, 0.6], color: smokePaint, glow: 0.2,
    });
  }

  // ---- 7. Small black scorch marks left around the outlet: soot blooms on the plate face and on the floor
  // around its base, glowing as embers briefly before cooling to dark char and lingering after the sparks die.
  const revealCurve = (u: number): number => ease.out(clamp01((u - 0.055) / 0.3));
  const heatCurve = keys([0, 0], [0.08, 0], [0.16, 1], [0.3, 0.9], [0.58, 0.45], [0.76, 0]);
  const scorchAlpha = keys([0, 1], [0.86, 1], [0.98, 0], [1, 0]);
  const charRgb = own('scorch') ? 'primary' : 'dark';
  fx.shape(plateScorch, {
    name: 'scorch', pos: [PLATE_X, PLATE_Y], size: PLATE_R * k, dur: DUR,
    color: 'secondary', color2: 'accent', color3: charRgb, glow: 0,
    alpha: scorchAlpha,
    p: { reveal: revealCurve, heat: heatCurve, spread: scorchSpread },
  });
  fx.shape(floorScorch, {
    name: 'scorch', space: 'ground', pos: [0, 0], size: 1.35 * scorchSize * k, dur: DUR,
    color: 'secondary', color2: 'accent', color3: charRgb, glow: 0,
    alpha: scorchAlpha,
    p: { reveal: revealCurve, heat: heatCurve, spread: scorchSpread },
  });

  if (!calm) fx.feel({ shake: 0.14 });
  fx.sound('zap', { at: 0.02, volume: 0.9, pitch: 1.05 });
  fx.sound('sparkle', { at: 0.2, volume: 0.42, pitch: 1.32 });
  fx.sound('hiss', { at: 0.34, volume: 0.32 });
}

export default defineEffect({
  id: 'tech.socket-arc-scorch',
  title: 'Socket sparks and scorch',
  category: 'tech',
  use: 'Play at an electrical wall outlet as its contacts short: jagged arcs and sparks burst out, then small black scorch marks ring the socket.',
  find: {
    en: ['socket sparks', 'outlet sparks', 'outlet arcing', 'wall socket short', 'electrical socket sparking',
      'scorch marks around outlet', 'burnt socket', 'plug sparks'],
    zh: ['插座打火', '插座火花', '插座电弧', '插座焦痕', '插座烧焦'],
  },
  events: ['charge.release'],
  timing: 'once',
  duration: DUR,
  extent: 2.35,
  extentMax: 3.5,
  center: [0, 0.82],
  kind: 'spray',
  objects: ['outlet'],
  elemental: true,
  params: {
    sparks: { default: 84, min: 28, max: 170, about: 'Bright sparks flung up and out from the socket slots.' },
    embers: { default: 24, min: 6, max: 56, about: 'Slower glowing embers spitting out and falling around the outlet.' },
    speed: { default: 5, min: 3, max: 7.4, about: 'Launch speed of the fastest sparks, in units per second.' },
    gravity: { default: 11, min: 6.5, max: 16, about: 'Downward pull on the sparks and embers.' },
    arcReach: { default: 1, min: 0.62, max: 1.42, about: 'How far the jagged arcs lash out from the slots, in units.' },
    arcBend: { default: 1, min: 0.45, max: 1.55, about: 'Jaggedness and crackle wobble of the arcs.' },
    scorchSize: { default: 1, min: 0.68, max: 1.42, about: 'Size of the black scorch marks left around the outlet.' },
    scorchSpread: { default: 1, min: 0.6, max: 1.35, about: 'How far the scorch marks scatter around the outlet.' },
    smoke: { default: 3, min: 0, max: 8, about: 'Thin wisps of burnt smoke curling off the contacts; 0 for none.' },
  },
  variants: {
    overload: {
      about: 'A violent high-voltage surge: dense fast blue-white sparks, longer whipping arcs and larger black scorch marks.',
      colors: ['#92f5ff', '#2c6bff', '#ffe38a', '#ffffff'],
      params: { sparks: 168, embers: 44, speed: 7.2, gravity: 13.5, arcReach: 1.38, arcBend: 1.5, scorchSize: 1.32, scorchSpread: 1.25, smoke: 6 },
      volume: 1.2,
    },
    brownout: {
      about: 'A weak amber sputter from an old outlet: a few short flickering arcs, sparse sparks and small faint scorch marks.',
      colors: ['#ffb347', '#b3541e', '#ffe9a8', '#fff6d8'],
      params: { sparks: 34, embers: 10, speed: 3.4, gravity: 10, arcReach: 0.66, arcBend: 0.6, scorchSize: 0.72, scorchSpread: 0.72, smoke: 5 },
      volume: 0.65,
    },
    sooty: {
      about: 'A smoky mains flash: fewer sparks under heavy dark smoke with wide soot marks ringed around the outlet.',
      colors: ['#ffd27a', '#8a4a1c', '#fff1c4', '#fffbe8'],
      params: { sparks: 58, embers: 30, arcReach: 0.9, arcBend: 0.85, scorchSize: 1.38, scorchSpread: 1.32, smoke: 8 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
