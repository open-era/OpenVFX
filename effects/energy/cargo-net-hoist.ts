import { clamp01, defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';

type Params = 'width' | 'lift' | 'hoist' | 'cells' | 'cord' | 'tether' | 'sparks';

/** Play length in seconds: weave the net, cinch it, hoist the crate, hold, then collapse into the tether. */
const DURATION = 2.7;
/** Seconds when the net has woven around the crate and drawn tight; the hoist starts right after. */
const CINCH_END = 0.46;
const LIFT_START = 0.46;
/** Seconds over which the whole rig shrinks up into the tether before the play ends. */
const EXIT_SPAN = 0.36;
/** Half-height of the cargo crate over its half-width. */
const CRATE_RATIO = 0.85;
/** How far the crate is squeezed by the cinching net. */
const PINCH = 0.07;

const smooth = (x: number): number => {
  const s = clamp01(x);
  return s * s * (3 - 2 * s);
};

/** Triangle wave 0..1..0 with period 2, for weaving a zigzag strand across a face. */
const tri = (x: number): number => {
  const m = ((x % 2) + 2) % 2;
  return m <= 1 ? m : 2 - m;
};

function assemble(fx: Fx<Params>): void {
  const D = fx.duration;
  const k = Math.sqrt(fx.intensity);
  const p = fx.p;
  const W = p.width * k;
  const HH = W * CRATE_RATIO;
  const H = p.lift * k;
  const n = Math.max(2, Math.round(p.cells));
  const hoist = p.hoist;
  const gauge = p.cord * k * (fx.look.edge < 0.2 ? 1.35 : 1);
  const beamW = p.tether * k;
  const phase = fx.rand.next() * Math.PI * 2;

  const tOf = (u: number): number => u * D;
  const intro = (t: number): number => smooth(clamp01(t / 0.09));
  const exit = (t: number): number => smooth(clamp01((D - t) / EXIT_SPAN));
  const unit = (t: number): number => intro(t) * exit(t);
  const cinchAt = (t: number): number => smooth(clamp01((t - 0.12) / (CINCH_END - 0.12)));
  const pinch = (t: number): number => 1 - PINCH * cinchAt(t);
  const liftAt = (t: number): number => ease.outCubic(clamp01((t - LIFT_START) / hoist));
  const hoistEnd = LIFT_START + hoist;
  const bob = (t: number): number => {
    const dt = Math.max(0, t - hoistEnd);
    return 0.03 * k * Math.sin(dt * 9) * Math.exp(-dt * 5.5);
  };
  // The crate rests on a low skid slab: half its thickness is sT.
  const sT = 0.045 * k;
  const crateY = (t: number): number => (HH + 0.3 * sT) * pinch(t) + H * liftAt(t) + bob(t);
  // How far the net stands off the crate: loose early, drawn tight at the cinch, collapsed as the play exits.
  const hug = (t: number): number => pinch(t) * (1.035 + 0.34 * (1 - cinchAt(t))) * exit(t);
  const pulse = (t: number): number => Math.exp(-(((t - CINCH_END) / 0.07) ** 2));
  const netW = (t: number): number => W * hug(t);
  const netH = (t: number): number => HH * hug(t);
  const netZ = (t: number): number => W * hug(t) * 1.02;
  const bow = (t: number, s: number): number => W * 0.22 * (1 - cinchAt(t)) * exit(t) * Math.sin(Math.PI * s);
  const apexH = W * 0.78;
  const apexY = (t: number): number => crateY(t) + netH(t) + apexH * exit(t);
  const topY = 2 * HH + H + apexH + (W * 0.35 + 0.45);
  const scl = (u: number): number => unit(tOf(u)) * pinch(tOf(u));

  // ---- 1. Floor contact: an energy ring rolls out from under the crate as the net cinches and the load leaves.
  const S = W * 1.85 + 0.3;
  fx.shape(ring, {
    name: 'ring', space: 'ground', at: 0.4, dur: 1.0, pos: [0, 0], size: S,
    color: 'primary', color2: 'accent', color3: 'core', glow: 0.72,
    alpha: fade(0.05, 0.55),
    p: {
      radius: (u) => 0.24 + 0.64 * ease.outCubic(u),
      width: (u) => 0.15 * (1 - 0.74 * ease.out(u)),
      bloom: 0.9,
    },
  });

  // ---- 2. Ground dust kicked out sideways where the crate breaks contact with the floor.
  fx.field({
    name: 'dust', sprite: 'puff', space: 'ground', at: 0.34, emit: 0.45,
    count: Math.max(4, Math.round(14 * fx.intensity)), life: [0.45, 0.8],
    from: { shape: 'ring', r: W * 0.95 }, speed: [0.5 * k, 1.35 * k], drag: 2.4,
    size: [0.08 * k, 0.17 * k], sizeOver: (u) => 1 + 0.65 * u,
    alphaOver: fade(0.1, 0.45), color: ['secondary', 'primary', 'accent'] as const, glow: 0.32,
  });

  // ---- 3. The energy tether pulling from above: a wide band anchored high in the air, its foot on the net apex.
  const appear = (t: number): number => smooth(clamp01((t - 0.14) / 0.24));
  fx.ribbon({
    name: 'tether', segments: 20,
    path: (s, u) => {
      const t = tOf(u);
      const y0 = apexY(t);
      const y = y0 + (topY - y0) * s;
      const sw = W * 0.09 * Math.sin(t * 5.4 + phase) * liftAt(t) * Math.sin(Math.PI * s);
      const sz = W * 0.05 * Math.cos(t * 4.1 + phase) * liftAt(t) * Math.sin(Math.PI * s);
      return [sw, y, sz];
    },
    width: (u) => {
      const t = tOf(u);
      return beamW * appear(t) * unit(t) * (0.55 + 0.45 * liftAt(t)) * (0.86 + 0.14 * Math.sin(t * 11 + phase));
    },
    alpha: (u) => exit(tOf(u)),
    taper: (s) => 0.15 + 0.85 * Math.sin(Math.PI * clamp01(0.1 + 0.9 * s)),
    color: ['primary', 'accent', 'core'] as const, glow: 0.85,
  });

  // ---- 4. The cargo crate: a beveled wooden body (extruded box) and a proud lid slab, both 3D solids.
  const bevel = Math.min(0.05 * k, W * 0.12);
  const lidT = 0.055 * k;
  const bodyGeo = {
    kind: 'extrude' as const,
    outline: [[-W, -HH], [W, -HH], [W, HH], [-W, HH]] as Vec2[],
    depth: 2 * W, bevel,
  };
  const lidGeo = {
    kind: 'extrude' as const,
    outline: [[-W * 1.05, -lidT], [W * 1.05, -lidT], [W * 1.05, lidT], [-W * 1.05, lidT]] as Vec2[],
    depth: 2 * W * 1.05, bevel: Math.min(lidT * 0.45, W * 0.04),
  };
  const skidGeo = {
    kind: 'extrude' as const,
    outline: [[-W * 1.08, -sT], [W * 1.08, -sT], [W * 1.08, sT], [-W * 1.08, sT]] as Vec2[],
    depth: 2 * W * 1.08, bevel: Math.min(sT * 0.4, W * 0.035),
  };
  fx.mesh({
    name: 'crate', geometry: skidGeo, size: scl,
    pos: (u) => [0, 0, crateY(tOf(u)) - (HH - 0.7 * sT) * scl(u)],
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.4, emissive: 0.08, fallback: 'none',
  });
  fx.mesh({
    name: 'crate', geometry: bodyGeo, size: scl,
    pos: (u) => [0, 0, crateY(tOf(u))],
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.45, emissive: 0.1, fallback: 'none',
  });
  fx.mesh({
    name: 'crate', geometry: lidGeo, size: scl,
    pos: (u) => [0, 0, crateY(tOf(u)) + (HH + lidT * 0.8) * scl(u)],
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.55, emissive: 0.16, fallback: 'none',
  });

  // ---- 5. The blue energy net: three diamond lattices in space, each a pair of weaving zigzag strands.
  const frontPath = (dir: 1 | -1) => (s: number, u: number): Vec3 => {
    const t = tOf(u);
    const cW = netW(t);
    const cH = netH(t);
    const v = dir > 0 ? tri(s * n) : 1 - tri(s * n);
    return [-cW + 2 * cW * s, crateY(t) + (-cH + 2 * cH * v), netZ(t) + bow(t, s)];
  };
  const sidePath = (side: 1 | -1, dir: 1 | -1) => (s: number, u: number): Vec3 => {
    const t = tOf(u);
    const cW = netW(t);
    const cH = netH(t);
    const v = dir > 0 ? tri(s * n) : 1 - tri(s * n);
    const z = -cW + 2 * cW * s;
    const x = side * (netZ(t) + bow(t, s));
    return [x, crateY(t) + (-cH + 2 * cH * v), z];
  };
  const segments = Math.min(64, n * 11 + 6);
  const netHead = (u: number): number => smooth(clamp01((tOf(u) - 0.02) / 0.2));
  const netWidth = (u: number): number => {
    const t = tOf(u);
    return gauge * unit(t) * (0.74 + 0.26 * cinchAt(t)) * (1 + 0.4 * pulse(t));
  };
  const netAlpha = (u: number): number => exit(tOf(u));
  for (const dir of [1, -1] as const) {
    fx.ribbon({ name: 'net', path: frontPath(dir), head: netHead, tail: 0, width: netWidth, alpha: netAlpha, taper: () => 1,
      color: ['secondary', 'primary', 'core'] as const, glow: 0.75, segments });
    fx.ribbon({ name: 'net', path: sidePath(1, dir), head: netHead, tail: 0, width: netWidth, alpha: netAlpha, taper: () => 1,
      color: ['secondary', 'primary', 'core'] as const, glow: 0.75, segments });
    fx.ribbon({ name: 'net', path: sidePath(-1, dir), head: netHead, tail: 0, width: netWidth, alpha: netAlpha, taper: () => 1,
      color: ['secondary', 'primary', 'core'] as const, glow: 0.75, segments });
  }

  // ---- 6. Harness ropes from the four top corners of the net up to the apex where the tether grabs it.
  const harnessPath = (side: 1 | -1) => (s: number, u: number): Vec3 => {
    const t = tOf(u);
    const cW = netW(t) * 0.98;
    const cTop = crateY(t) + netH(t);
    const zSide = side * W * hug(t);
    const ay = apexY(t);
    if (s < 0.5) {
      const a = s * 2;
      return [-cW * (1 - a), cTop + (ay - cTop) * a, zSide * (1 - a)];
    }
    const a = (s - 0.5) * 2;
    return [cW * a, ay + (cTop - ay) * a, zSide * a];
  };
  const harnessGrow = (u: number): number => smooth(clamp01((tOf(u) - 0.14) / 0.24));
  const harnessWidth = (u: number): number => {
    const t = tOf(u);
    return gauge * 1.25 * harnessGrow(u) * unit(t) * (1 + 0.3 * pulse(t));
  };
  for (const side of [1, -1] as const) {
    fx.ribbon({
      name: 'harness', path: harnessPath(side), segments: 20,
      head: (u) => 0.5 + 0.5 * harnessGrow(u), tail: (u) => 0.5 - 0.5 * harnessGrow(u),
      width: harnessWidth, alpha: (u) => exit(tOf(u)), taper: () => 0.85,
      color: ['accent', 'primary', 'accent'] as const, glow: 0.95,
    });
  }

  // ---- 7. Energy sparks popping off the net as it cinches, and motes drifting up around the hoist column.
  fx.field({
    name: 'sparks', sprite: 'spark', at: 0.16, emit: 0.4,
    count: Math.max(6, Math.round(p.sparks * 0.6 * fx.intensity)), life: [0.28, 0.6],
    from3d: { shape: 'sphere', at: [0, HH, 0], r: W * 1.2 },
    speed: [0.85 * k, 2.5 * k], gravity: 0.9, drag: 2.2,
    size: [0.045 * k, 0.1 * k], aspect: [1.8, 3.4], rot: 'velocity',
    sizeOver: (u) => 1 - 0.65 * u, alphaOver: fade(0.05, 0.42),
    color: ['core', 'accent', 'primary'] as const, glow: 0.95,
  });
  fx.field({
    name: 'motes', sprite: 'mote', at: 0.36, emit: 1.25,
    count: Math.max(8, Math.round(p.sparks * 0.9 * fx.intensity)), life: [0.35, 0.72],
    from3d: { shape: 'box', at: [0, HH + H * 0.45, 0], w: W * 2, h: H * 0.85, d: W * 2 },
    speed: [0.35 * k, 1.0 * k], gravity: -0.85, drag: 1.5,
    size: [0.04 * k, 0.085 * k], sizeOver: (u) => 0.7 + 0.45 * Math.sin(Math.PI * u),
    alphaOver: fade(0.1, 0.4), color: ['primary', 'core', 'accent'] as const, glow: 0.95,
  });

  // ---- 8. Light from the net on hosts that have lighting.
  fx.light({
    name: 'net', color: 'primary', radius: 2.6 * k, pos: [0, HH + H * 0.5],
    intensity: keys([0, 0], [0.12, 0.7], [0.45, 1.15], [0.86, 0.95], [1, 0]),
  });

  fx.feel({ at: CINCH_END, shake: 0.14 });
  fx.sound('zap', { at: 0.12, pitch: 1.12, volume: 0.36 });
  fx.sound('whoosh', { at: 0.28, pitch: 1.18, volume: 0.22 });
  fx.sound('rise', { at: LIFT_START - 0.02, pitch: 1.05, volume: 0.48 });
}

export default defineEffect({
  id: 'energy.cargo-net-hoist',
  title: 'Energy cargo net hoist',
  category: 'energy',
  use: 'Play at the foot of a cargo crate when a glowing blue energy net cinches around it and hoists it up off the floor.',
  find: {
    en: ['blue energy net lifts cargo', 'glowing net hoist cargo', 'magic net lifts crate', 'energy cargo net hoist', 'net lifts crate off ground', 'blue glowing net pulling a crate up'],
    zh: ['蓝色能量网吊起货物', '发光能量网抬起木箱', '能量网提升货箱', '魔法网吊起箱子', '蓝光网拉起货物'],
  },
  events: ['spell.cast'],
  timing: 'once',
  duration: DURATION,
  extent: 2.55,
  extentMax: 3.65,
  center: [0, 1.1],
  elemental: true,
  kind: 'cord',
  objects: ['crate'],
  params: {
    width: { default: 0.62, min: 0.42, max: 0.78, about: 'Half-width of the cargo crate in units.' },
    lift: { default: 1.4, min: 0.7, max: 2.0, about: 'How far the net hoists the crate off the ground, in units.' },
    hoist: { default: 1.15, min: 0.65, max: 1.6, about: 'Seconds the hoist takes to reach the top after the net cinches.' },
    cells: { default: 3, min: 2, max: 5, about: 'Diamond cells across each face of the net, rounded to a whole weave.' },
    cord: { default: 0.065, min: 0.036, max: 0.095, about: 'Width of each glowing cord in units.' },
    tether: { default: 0.42, min: 0.2, max: 0.6, about: 'Width of the energy tether pulling the net upward.' },
    sparks: { default: 28, min: 10, max: 56, about: 'Energy sparks and motes thrown off by the net.' },
  },
  variants: {
    amberWinch: {
      about: 'A heavy amber hold: a wider crate hauled higher on thick ropes by a slower, broad golden beam.',
      colors: ['#ffb43c', '#d95e1e', '#fff1b0'],
      speed: 0.85, intensity: 1.1,
      params: { width: 0.72, lift: 1.75, hoist: 1.45, cells: 2, cord: 0.078, tether: 0.5, sparks: 36 },
    },
    quickSnatch: {
      about: 'A fast violet snatch: a dense fine net yanks the crate up in one quick, bright pull.',
      colors: ['#c56bff', '#5a2be0', '#ffe0ff'],
      speed: 1.4,
      params: { lift: 1.35, hoist: 0.65, cells: 4, cord: 0.048, tether: 0.28, sparks: 46 },
    },
    miniHoist: {
      about: 'A small teal lift for a light parcel, with few sparks and a short gentle rise.',
      colors: ['#5cffc8', '#1f8f9c', '#e6fff6'],
      scale: 0.62,
      params: { width: 0.46, lift: 0.9, hoist: 0.85, cells: 2, cord: 0.05, tether: 0.24, sparks: 12 },
    },
    bareHoist: {
      about: 'A magenta net harness that lifts a cargo already drawn by the game, with no crate of its own.',
      colors: ['#ff5ed2', '#7a1f9c', '#fff0fb'],
      speed: 1.1,
      params: { cells: 4, cord: 0.058, lift: 1.6, hoist: 1.0, tether: 0.44, sparks: 38 },
      parts: { crate: { off: true } },
    },
  },
  build(fx) {
    assemble(fx);
  },
});
