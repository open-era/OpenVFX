import { defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { leafFlake, shearBlades, snipGlint } from '../../shapes/nature-topiary-hedge-beast-clip.ts';
import { solidRing } from '../../shapes/solid.ts';

type Param =
  | 'bladeGleam'
  | 'snipCount'
  | 'bladeSize'
  | 'jawAngle'
  | 'flakeCount'
  | 'dewCount'
  | 'spraySpread';

const DUR = 1.05;
const SHEAR_DUR = 0.86;
const SHEAR_ROOM = 1.5;
const GLINT_ROOM = 1.48;
const LEAF_ROOM = 1.34;
const RING_ROOM = 1.24;

function getSnipTimes(count: number): readonly number[] {
  if (count <= 1) return [0.23];
  if (count === 2) return [0.18, 0.45];
  const t0 = 0.13;
  const step = 0.195;
  return [t0, t0 + step, t0 + step * 2];
}

/** Jaw half-angle in radians over SHEAR_DUR: opens wide, snaps shut on each snip, then reopens ready for the next stroke. */
function jawOpen(tSec: number, snips: readonly number[], maxAng: number, calm: boolean): number {
  if (calm) {
    if (tSec < 0.34) {
      const p = tSec / 0.34;
      return maxAng * 0.85 * (1 - ease.inOut(p)) + 0.05;
    }
    const p = Math.min(1, (tSec - 0.34) / 0.34);
    return 0.05 + maxAng * 0.78 * ease.outCubic(p);
  }

  const first = snips[0]!;
  if (tSec <= first) {
    const pre = first * 0.42;
    if (tSec <= pre) {
      const p = tSec / Math.max(pre, 0.01);
      return maxAng * (0.76 + 0.24 * ease.out(p));
    }
    const p = (tSec - pre) / Math.max(first - pre, 0.01);
    return 0.022 + (maxAng - 0.022) * (1 - ease.inCubic(p));
  }

  const last = snips[snips.length - 1]!;
  if (tSec >= last) {
    const p = Math.min(1, (tSec - last) / 0.21);
    return 0.022 + (maxAng * 0.9 - 0.022) * ease.outCubic(p);
  }

  let segStart = first;
  let segEnd = last;
  for (let i = 0; i < snips.length - 1; i++) {
    const a = snips[i]!;
    const b = snips[i + 1]!;
    if (tSec >= a && tSec <= b) {
      segStart = a;
      segEnd = b;
    }
  }
  const mid = segStart + (segEnd - segStart) * 0.54;
  const peak = maxAng * 0.86;
  if (tSec <= mid) {
    const p = (tSec - segStart) / Math.max(mid - segStart, 0.01);
    return 0.022 + (peak - 0.022) * ease.outCubic(p);
  }
  const p = (tSec - mid) / Math.max(segEnd - mid, 0.01);
  return 0.022 + (peak - 0.022) * (1 - ease.inCubic(p));
}

/** Specular glint position along the shear blade edge (0 heel .. 1 tip) peaking right across each snip. */
function glintSweep(tSec: number, snips: readonly number[]): number {
  let nearest = snips[0]!;
  let best = Math.abs(tSec - nearest);
  for (let i = 1; i < snips.length; i++) {
    const d = Math.abs(tSec - snips[i]!);
    if (d < best) {
      best = d;
      nearest = snips[i]!;
    }
  }
  const local = (tSec - (nearest - 0.08)) / 0.2;
  return Math.max(0, Math.min(1, local));
}

/** Natural gardener wrist tilt as the shears make shaping snips on the hedge. */
function wristTilt(tSec: number, snips: readonly number[], calm: boolean): number {
  const base = -0.14;
  if (calm) return base;
  let tilt = base;
  for (let i = 0; i < snips.length; i++) {
    const s = snips[i]!;
    const sign = i % 2 === 0 ? 1 : -1;
    const kick = Math.exp(-Math.pow((tSec - s) / 0.085, 2));
    tilt += sign * 0.085 * kick;
  }
  return tilt;
}

function make(fx: Fx<Param>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const gleam = fx.p.bladeGleam;
  const snips = Math.max(1, Math.min(3, Math.round(fx.p.snipCount)));
  const bScale = fx.p.bladeSize;
  const jaw = fx.p.jawAngle;
  const flakesPerSnip = fx.p.flakeCount;
  const dewPerSnip = fx.p.dewCount;
  const spread = fx.p.spraySpread;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const pChunk = flat ? 0.72 + 0.28 * chunk : chunk;

  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) || fx.look.backdrop === 'light' ? 'primary' : 'core');
  const glintRole = (part: string): Role => (own(part) ? 'core' : fx.look.backdrop === 'light' ? 'accent' : 'core');

  const snipTimes = getSnipTimes(snips);
  const shearPos: Vec2 = [-0.26 * bScale, 0.04 * bScale];
  const pinchPos: Vec2 = [0.22 * bScale, -0.02 * bScale];

  // ---- 1. Privet hedge tuft jutting into the shear jaws, quivering and popping away as snips land
  const sprigs: readonly { pos: Vec2; rot: number; size: number; cutIdx: number; col: readonly [Role, Role, Role] }[] = [
    { pos: [0.34 * bScale, 0.24 * bScale], rot: 0.48, size: 0.32 * bScale, cutIdx: 0, col: ['primary', 'secondary', 'accent'] },
    { pos: [0.5 * bScale, -0.04 * bScale], rot: -0.1, size: 0.36 * bScale, cutIdx: snips - 1, col: ['secondary', 'primary', 'accent'] },
    { pos: [0.3 * bScale, -0.26 * bScale], rot: -0.58, size: 0.31 * bScale, cutIdx: Math.min(1, snips - 1), col: ['primary', 'secondary', 'accent'] },
  ];

  for (let i = 0; i < sprigs.length; i++) {
    const sp = sprigs[i]!;
    const cutAt = calm ? 0.34 : snipTimes[sp.cutIdx]!;
    const sprigDur = cutAt + 0.16;
    fx.shape(leafFlake, {
      name: 'hedgeTuft',
      at: 0,
      dur: sprigDur,
      pos: (u): Vec2 => {
        const t = u * sprigDur;
        if (t <= cutAt) {
          const shiver = calm ? 0 : Math.sin(t * 48 + i * 2.1) * 0.02 * Math.max(0, 1 - (cutAt - t) * 5.5);
          return [sp.pos[0], sp.pos[1] + shiver];
        }
        const dt = (t - cutAt) / 0.16;
        const fly = ease.out(dt);
        return [
          sp.pos[0] + fly * 0.42 * bScale,
          sp.pos[1] + (i === 0 ? 0.18 : i === 2 ? -0.22 : -0.1) * fly - 0.18 * dt * dt,
        ];
      },
      size: (u) => {
        const t = u * sprigDur;
        const openScale = Math.min(1, t / 0.045);
        const trimScale = t <= cutAt ? 1 : Math.max(0, 1 - ease.in((t - cutAt) / 0.16));
        return sp.size * LEAF_ROOM * openScale * trimScale;
      },
      rot: (u) => {
        const t = u * sprigDur;
        const kick = t <= cutAt ? 0 : ease.out((t - cutAt) / 0.16) * (i === 0 ? 0.9 : -1.05);
        return sp.rot + kick;
      },
      color: sp.col[0],
      color2: sp.col[1],
      color3: sp.col[2],
      alpha: (u) => {
        const t = u * sprigDur;
        if (t <= cutAt) return Math.min(1, t / 0.04);
        return Math.max(0, 1 - ease.in((t - cutAt) / 0.16));
      },
      glow: 0.45,
      p: {
        aspect: 0.56,
        midrib: 0.82,
        room: LEAF_ROOM,
      },
    });
  }

  // ---- 2. Crossed steel garden shear blades with handle loops, snapping shut on the twig and reopening ready
  fx.shape(shearBlades, {
    name: 'shears',
    at: 0,
    dur: SHEAR_DUR,
    pos: (u): Vec2 => {
      const t = u * SHEAR_DUR;
      const enter = 1 - ease.outCubic(Math.min(1, t / 0.075));
      const exit = t > SHEAR_DUR - 0.16 ? ease.in((t - (SHEAR_DUR - 0.16)) / 0.16) : 0;
      return [shearPos[0] - (enter * 0.22 + exit * 0.18) * bScale, shearPos[1]];
    },
    size: (u) => {
      const enter = keys([0, 0.72], [0.07, 1], [0.87, 1], [0.97, 0.16], [1, 0])(u);
      return 1.56 * bScale * enter;
    },
    rot: (u) => wristTilt(u * SHEAR_DUR, snipTimes, calm),
    color: 'secondary',
    color2: 'primary',
    color3: glintRole('shears'),
    alpha: keys([0, 0], [0.05, 1], [0.85, 1], [0.97, 0]),
    glow: 0.74 * Math.min(1.45, 0.78 + 0.32 * gleam),
    p: {
      open: (u) => jawOpen(u * SHEAR_DUR, snipTimes, jaw, calm),
      gleam: (u) => {
        const t = u * SHEAR_DUR;
        let pulseBoost = 0;
        for (let i = 0; i < snipTimes.length; i++) {
          const d = (t - snipTimes[i]!) / 0.085;
          pulseBoost = Math.max(pulseBoost, Math.exp(-d * d));
        }
        return (0.58 + 0.95 * pulseBoost) * gleam;
      },
      sweep: (u) => glintSweep(u * SHEAR_DUR, snipTimes),
      length: 0.96,
      width: pix ? 0.19 : 0.165,
      room: SHEAR_ROOM,
    },
  });

  // ---- 3. Razor cut flash ribbon, snip glint star, crisp cut ring, leaf flakes & dew spray per snip
  const flashTimes = calm ? [0.34] : snipTimes;
  const tiltBase = -0.14;
  const ct = Math.cos(tiltBase);
  const stSin = Math.sin(tiltBase);

  for (let i = 0; i < flashTimes.length; i++) {
    const st = flashTimes[i]!;
    const isFinal = i === flashTimes.length - 1;
    const accentMul = isFinal ? 1.14 : 0.94;
    const ribbonStart = -0.32 * bScale;
    const ribbonEnd = (0.94 + 0.34 * gleam) * bScale * accentMul;
    const ribbonW = Math.max((0.11 + 0.055 * gleam) * bScale * (flat ? 1.15 : 1), pix ? 0.12 : 0);

    // Thin flash of light slicing cleanly along the closing shear seam
    fx.ribbon({
      name: 'cutFlash',
      at: st,
      dur: calm ? 0.24 : 0.2,
      path: (s): Vec2 => {
        const d = ribbonStart + s * (ribbonEnd - ribbonStart);
        return [pinchPos[0] + d * ct, pinchPos[1] + d * stSin];
      },
      head: ramp(0, 1, ease.outCubic),
      tail: ramp(0.22, 1, ease.in),
      width: (u) => ribbonW * keys([0, 0.35], [0.22, 1], [0.76, 0.42], [1, 0])(u),
      taper: (s) => Math.sin(s * Math.PI),
      color: soft ? [glintRole('cutFlash'), 'accent', 'primary'] : ['accent', 'primary'],
      alpha: flat ? keys([0, 1], [0.84, 1], [0.95, 0]) : fade(0.05, 0.28),
      glow: calm ? 0.7 : 1.0,
      segments: 14,
    });

    // Sharp metallic 4-point snip star right at the shear pinch point
    fx.shape(snipGlint, {
      name: 'cutFlash',
      at: st,
      dur: calm ? 0.26 : 0.22,
      pos: pinchPos,
      size: (u) => {
        const sCurve = keys([0, 0.22], [0.18, 1], [0.66, 0.4], [0.94, 0.04], [1, 0])(u);
        return (0.64 + 0.36 * gleam) * bScale * accentMul * sCurve;
      },
      rot: tiltBase + (i % 2 === 0 ? 0.05 : -0.06),
      color: 'accent',
      color2: 'primary',
      color3: glintRole('cutFlash'),
      alpha: flat ? keys([0, 1], [0.84, 1], [0.95, 0]) : keys([0, 0.3], [0.15, 1], [0.74, 0.55], [0.95, 0]),
      glow: calm ? 0.65 : 1.0,
      p: {
        stretch: 3.2 + 0.85 * Math.min(1.6, gleam),
        gleam: calm ? 0.6 * gleam : 1.0 * gleam,
        room: GLINT_ROOM,
      },
    });

    // Crisp outward cut ring (accent + primary), sized to frame the snip without overwhelming the blades
    const arcSize = (0.62 + 0.22 * gleam) * bScale * accentMul * RING_ROOM;
    if (flat) {
      fx.shape(solidRing, {
        name: 'snipArc',
        at: st,
        dur: 0.25,
        pos: pinchPos,
        size: arcSize,
        color: 'accent',
        color2: 'primary',
        alpha: keys([0, 1], [0.42, 1], [0.46, 0]),
        glow: 0,
        p: {
          radius: (u) => (0.2 + 0.58 * ease.outCubic(u)) / RING_ROOM,
          width: (u) => {
            const base = pix ? 0.16 : 0.14;
            return (base * keys([0, 1], [0.24, 0.72], [0.42, 0])(u)) / RING_ROOM;
          },
        },
      });
    } else {
      fx.shape(ring, {
        name: 'snipArc',
        at: st,
        dur: 0.26,
        pos: pinchPos,
        size: arcSize,
        color: 'accent',
        color2: 'primary',
        alpha: (u) => fade(0.04, 0.2)(u) * 0.78,
        glow: 0.72,
        p: {
          radius: (u) => (0.18 + 0.64 * ease.outCubic(u)) / RING_ROOM,
          width: (u) => (0.09 * (1 - 0.78 * ease.out(u))) / RING_ROOM,
          bloom: 0.78,
        },
      });
    }

    // Dynamic snip light pulse
    fx.light({
      name: 'light',
      at: st,
      dur: 0.22,
      pos: pinchPos,
      color: 'accent',
      intensity: (u) => fade(0.05, 0.24)(u) * (0.7 + 0.55 * gleam) * accentMul,
      radius: (1.7 + 0.8 * bScale) * k,
    });

    // Crisp shear snip audio + tactile micro-kick
    fx.sound('slash', { at: st, volume: 0.46 * Math.min(1.25, accentMul), pitch: 1.48 + i * 0.14 });
    fx.sound('sparkle', { at: st + 0.02, volume: 0.28 * Math.min(1.3, gleam), pitch: 1.68 + i * 0.12 });
    if (!calm) {
      fx.feel({ at: st, shake: 0.11 * Math.min(1.4, gleam) * accentMul });
    }
  }

  // ---- 4. Wide cascading spray of privet leaf flakes & trimmed twig shards dropping from each cut under gravity
  if (flakesPerSnip > 0) {
    const emitTimes = calm ? [0.34] : snipTimes;
    const totalPerSnip = Math.max(2, Math.round(flakesPerSnip * k));
    const petalCount = Math.max(1, Math.round(totalPerSnip * 0.65));
    const shardCount = Math.max(1, totalPerSnip - petalCount);

    for (let i = 0; i < emitTimes.length; i++) {
      const st = emitTimes[i]!;
      const boost = i === emitTimes.length - 1 ? 1.1 : 0.94;

      fx.sprites({
        name: 'leafFlakes',
        sprite: 'petal',
        at: st,
        count: petalCount,
        emit: 0.035,
        from: { shape: 'line', from: [0.04 * bScale, -0.06], to: [0.46 * bScale, 0.04] },
        dir: 0.15,
        spread: 1.85,
        speed: [1.75 * spread * boost, 3.5 * spread * boost],
        gravity: 4.5,
        drag: 0.62,
        life: [0.34, 0.48],
        size: flat ? [0.095 * pChunk, 0.155 * pChunk] : [0.125 * pChunk, 0.21 * pChunk],
        sizeOver: keys([0, 0.55], [0.14, 1], [0.74, 0.72], [1, 0]),
        aspect: [1.35, 1.85],
        rot: [-Math.PI, Math.PI],
        spin: calm ? [-2.5, 2.5] : [-10.5, 10.5],
        color: ['primary', 'secondary'],
        alpha: 1,
        alphaOver: flat ? 1 : fade(0.05, 0.65),
        glow: 0.65,
        wobble: calm ? undefined : { amp: 0.42, freq: 6.2 },
      });

      fx.sprites({
        name: 'leafFlakes',
        sprite: 'shard',
        at: st,
        count: shardCount,
        emit: 0.03,
        from: { shape: 'disc', r: 0.14 * bScale, at: pinchPos },
        dir: 0.05,
        spread: 1.8,
        speed: [1.85 * spread * boost, 3.6 * spread * boost],
        gravity: 4.8,
        drag: 0.52,
        life: [0.3, 0.45],
        size: flat ? [0.075 * pChunk, 0.12 * pChunk] : [0.1 * pChunk, 0.16 * pChunk],
        sizeOver: keys([0, 0.6], [0.14, 1], [0.74, 0.65], [1, 0]),
        rot: [-Math.PI, Math.PI],
        spin: calm ? [-2, 2] : [-12, 12],
        color: ['secondary', 'primary'],
        alpha: 0.98,
        alphaOver: flat ? 1 : fade(0.05, 0.62),
        glow: 0.58,
      });
    }
  }

  // ---- 5. Morning dew droplets & fine metallic glint sparks flung off the cut blades under gravity
  if (dewPerSnip > 0) {
    const emitTimes = calm ? [0.34] : snipTimes;
    const totalDew = Math.max(2, Math.round(dewPerSnip * k));
    const dropCount = Math.max(1, Math.round(totalDew * 0.62));
    const sparkCount = Math.max(1, totalDew - dropCount);

    for (let i = 0; i < emitTimes.length; i++) {
      const st = emitTimes[i]!;
      const boost = i === emitTimes.length - 1 ? 1.12 : 0.94;

      fx.sprites({
        name: 'dewBeads',
        sprite: 'drop',
        at: st,
        count: dropCount,
        emit: 0.03,
        from: { shape: 'disc', r: 0.12 * bScale, at: pinchPos },
        dir: 0.35,
        spread: 2.0,
        speed: [1.65 * spread * boost, 3.45 * spread * boost],
        gravity: 4.8,
        drag: 0.45,
        life: [0.3, 0.46],
        size: flat ? [0.075 * pChunk, 0.12 * pChunk] : [0.095 * pChunk, 0.155 * pChunk],
        sizeOver: keys([0, 0.5], [0.16, 1], [0.74, 0.62], [1, 0]),
        rot: 'velocity',
        color: own('dewBeads') ? ['core', 'accent'] : [hot('dewBeads'), 'accent'],
        alpha: 0.98,
        alphaOver: flat ? 1 : fade(0.05, 0.62),
        glow: 0.85,
      });

      fx.sprites({
        name: 'dewBeads',
        sprite: 'spark',
        at: st,
        count: sparkCount,
        emit: 0.025,
        from: { shape: 'disc', r: 0.1 * bScale, at: pinchPos },
        dir: 0.05,
        spread: 2.25,
        speed: [1.85 * spread * boost, 3.65 * spread * boost],
        gravity: 4.2,
        drag: 0.6,
        life: [0.24, 0.42],
        size: flat ? [0.068 * pChunk, 0.11 * pChunk] : [0.085 * pChunk, 0.14 * pChunk],
        sizeOver: keys([0, 0.6], [0.18, 1], [0.74, 0.5], [1, 0]),
        aspect: [1.5, 2.4],
        rot: 'velocity',
        color: [glintRole('dewBeads'), 'accent'],
        alpha: 1,
        alphaOver: flat ? 1 : fade(0.05, 0.55),
        glow: 0.95,
      });
    }
  }
}

export default defineEffect({
  id: 'nature.topiary-hedge-beast-clip',
  title: 'Topiary Hedge Beast Clip',
  category: 'nature',
  kind: 'spray',
  objects: ['hedgeTuft', 'shears'],
  use: 'Crossed steel garden shears snap shut on a privet hedge sprig, throwing a crisp razor flash and spraying cut leaf flakes and morning dew downward before reopening ready for the next stroke. Place it at the cut point, facing along +x.',
  find: {
    en: [
      'topiary clip',
      'garden shears',
      'hedge snip',
      'privet trim',
      'leaf clippings',
      'shear glint',
      'hedge beast',
      'pruning cut',
    ],
    zh: ['园艺修剪', '树篱大剪', '绿篱剪刃', '剪叶飞溅', '剪刀闪光', '修剪树兽'],
  },
  events: ['attack.slash', 'break.wood', 'hit.light'],
  timing: 'once',
  duration: DUR,
  attack: 0.19,
  extent: 2.1,
  center: [0.22, -0.22],
  extentMax: 4.1,
  elemental: true,
  source: 'topiary-hedge-beast-clip/shear-blade-snip-glint',
  params: {
    bladeGleam: {
      default: 1.1,
      min: 0.25,
      max: 2,
      about: 'Strength and reach of the razor light flash and bevel sheen thrown when the shear blades snap shut.',
    },
    snipCount: {
      default: 2,
      min: 1,
      max: 3,
      about: 'Number of consecutive shear snips in the clipping flourish; rounded to a whole number.',
    },
    bladeSize: {
      default: 1.05,
      min: 0.6,
      max: 1.6,
      about: 'Overall size of the garden shear blades, privet tuft, and cut flash, in units.',
    },
    jawAngle: {
      default: 0.56,
      min: 0.28,
      max: 0.82,
      about: 'How wide the steel shear blades open before snapping shut, in radians.',
    },
    flakeCount: {
      default: 18,
      min: 0,
      max: 42,
      about: 'Privet leaf clippings and twig shards sprayed out per snip; 0 for none.',
    },
    dewCount: {
      default: 10,
      min: 0,
      max: 28,
      about: 'Morning dew droplets and metallic glints flung off the blades per snip; 0 for none.',
    },
    spraySpread: {
      default: 1.15,
      min: 0.45,
      max: 1.95,
      about: 'Outward scatter speed and reach of the falling leaf clippings and dew spray.',
    },
  },
  variants: {
    privetTrim: {
      about: 'Fresh garden privet trim: crisp emerald-lime clippings, cool steel blades and bright morning dew sparks.',
      colors: ['#51cf66', '#2b8a3e', '#d8f5a2'],
      params: { snipCount: 2, bladeGleam: 1.25, flakeCount: 24, dewCount: 14 },
    },
    thornwoodHeavy: {
      about: 'A single heavy lop through tough autumn thornwood: wide dark-copper shears, amber-crimson leaves and thick shards.',
      colors: ['#f76707', '#7f1d1d', '#ffd43b'],
      speed: 0.82,
      params: { snipCount: 1, bladeSize: 1.48, jawAngle: 0.78, flakeCount: 36, dewCount: 0, spraySpread: 1.6 },
    },
    dawnDewFlurry: {
      about: 'Rapid triple-snip at sunrise: nimble shears throwing bright silver-cyan glints and a sparkling shower of dew.',
      colors: ['#38d9a9', '#1971c2', '#fff3bf'],
      speed: 1.2,
      params: { snipCount: 3, bladeGleam: 1.85, bladeSize: 0.84, jawAngle: 0.44, flakeCount: 14, dewCount: 26, spraySpread: 1.45 },
    },
    dryBoxwoodSnip: {
      about: 'Quick neat shaping snip on dry boxwood: compact muted olive blades and tidy clippings with no cut ring.',
      colors: ['#a9e34b', '#5c940d', '#f1f3f5'],
      params: { snipCount: 2, bladeGleam: 0.45, bladeSize: 0.78, jawAngle: 0.36, flakeCount: 20, dewCount: 4, spraySpread: 0.72 },
      parts: { snipArc: { off: true } },
    },
    goldenChatterJaws: {
      about: 'Chattering gold shears bite three quick times with wide jaws, spraying a dense shower of golden flakes.',
      colors: ['#ffd700', '#c98a00', '#fff1a8'],
      speed: 1.5,
      params: { snipCount: 3, bladeGleam: 1.75, bladeSize: 1.02, jawAngle: 0.78, flakeCount: 42, dewCount: 4, spraySpread: 1.65 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
