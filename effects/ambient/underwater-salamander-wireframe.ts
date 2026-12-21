import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';

// Whole play, in seconds. Must cover the slowest bubble (emit + life) and every fade.
const DUR = 3.4;
// The salamander is modelled in 3D: x runs snout to tail tip, y is up, z is lateral (the side the tail sweeps in).
// The 2D view is a perspective projection of that model, turned in yaw so its wireframe volume reads.
const SNOUT = 1.12;
const LENGTH = 3.0;
const SCALE = 1.48;
const CAM = 8.6;
const YAW_A = 0.98;
const YAW_B = 0.46;
const PITCH = -0.14;
const WAVES = 1.32;

type Params = 'sway' | 'turns' | 'gills' | 'ribs' | 'legSpan' | 'fin' | 'blushAt' | 'bubbles' | 'ripple' | 'aura';

type Pt = { x: number; y: number; z: number; t: number };

/** One bundled polyline table: every wire vertex of a body part, with its taper weight and paint zone. */
type Rig = {
  xs: number[]; ys: number[]; zs: number[]; ts: number[];
  amps: number[]; phs: number[]; wt: number[]; roles: number[];
};

/** Cross-section of the body along its length: t from snout (0) to tail tip (1), then half-height and half-width. */
const PROFILE: readonly (readonly [number, number, number])[] = [
  [0.00, 0.040, 0.034],
  [0.035, 0.102, 0.090],
  [0.08, 0.148, 0.132],
  [0.14, 0.172, 0.155],
  [0.23, 0.190, 0.166],
  [0.34, 0.198, 0.168],
  [0.45, 0.186, 0.150],
  [0.55, 0.158, 0.116],
  [0.68, 0.115, 0.070],
  [0.82, 0.072, 0.040],
  [1.00, 0.010, 0.008],
];

function profile(t: number): readonly [number, number] {
  const u = clamp01(t);
  for (let i = 0; i < PROFILE.length - 1; i += 1) {
    const a = PROFILE[i]!;
    const b = PROFILE[i + 1]!;
    if (u <= b[0]) {
      const f = (u - a[0]) / Math.max(1e-5, b[0] - a[0]);
      const s = f * f * (3 - 2 * f);
      return [a[1] + (b[1] - a[1]) * s, a[2] + (b[2] - a[2]) * s];
    }
  }
  const last = PROFILE[PROFILE.length - 1]!;
  return [last[1], last[2]];
}

/** Swimming wave along the body: still at the snout, sweeping widest at the tail tip. */
const ampAt = (t: number): number => 0.34 * Math.pow(clamp01((t - 0.07) / 0.93), 1.7);
const phsAt = (t: number): number => TAU * WAVES * t;
const axisX = (t: number): number => SNOUT - LENGTH * t;
const spineY = (t: number): number => 0.05 * Math.sin(Math.PI * clamp01(t));
/** Tail fin height profile along the tail (0 before the hips, tallest mid-tail, closed at the tip). */
const finAt = (t: number): number => {
  const x = clamp01((t - 0.56) / 0.44);
  return x <= 0 || x >= 1 ? 0 : Math.pow(Math.sin(Math.PI * Math.pow(x, 1.02)), 1.3);
};

/** The tail fin's height at fin = 1, in model units. */
const FIN = 0.24;

function newRig(): Rig {
  return { xs: [], ys: [], zs: [], ts: [], amps: [], phs: [], wt: [], roles: [] };
}

function put(rig: Rig, p: Pt, w: number, role: number): void {
  rig.xs.push(p.x); rig.ys.push(p.y); rig.zs.push(p.z); rig.ts.push(p.t);
  rig.amps.push(ampAt(p.t)); rig.phs.push(phsAt(p.t)); rig.wt.push(w); rig.roles.push(role);
}

/** One wire stroke. The duplicated ends (weight 0) keep the jump to the next stroke invisible. */
function line(rig: Rig, pts: readonly Pt[], role: number, w = 1): void {
  const first = pts[0]!;
  const last = pts[pts.length - 1]!;
  put(rig, first, 0, role);
  for (const p of pts) put(rig, p, w, role);
  put(rig, last, 0, role);
}

/** One closed wire loop (hoop, eye ring): starts and ends at the same point, tapered shut at the seam. */
function loop(rig: Rig, pts: readonly Pt[], role: number, w = 1): void {
  const p0 = pts[0]!;
  put(rig, p0, 0, role);
  put(rig, p0, w, role);
  for (let i = 1; i < pts.length; i += 1) put(rig, pts[i]!, w, role);
  put(rig, p0, w, role);
  put(rig, p0, 0, role);
}

function span(t0: number, t1: number, n: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < n; i += 1) out.push(t0 + (t1 - t0) * (i / (n - 1)));
  return out;
}

const bodyPt = (t: number, dy: number, dz: number): Pt => {
  const [h, w] = profile(t);
  return { x: axisX(t), y: spineY(t) + dy * h, z: dz * w, t };
};

/** Head, trunk, gills and legs: the front half of the wireframe. */
function buildBody(gills: number, ribs: number, legSpan: number): Rig {
  const r = newRig();
  // Back and belly outlines.
  for (const side of [1, -1]) line(r, span(0, 0.56, 8).map((t) => bodyPt(t, side, 0)), 0, 1.05);
  // Lateral lines, showing the body's width in space.
  for (const side of [1, -1]) line(r, span(0.1, 0.56, 4).map((t) => bodyPt(t, 0.12, side)), 1, 0.82);
  // Spine down the middle.
  line(r, span(0, 0.56, 6).map((t) => ({ x: axisX(t), y: spineY(t), z: 0, t })), 2, 0.65);
  // Cross-section hoops: wireframe rings that show the body is round.
  const n = Math.max(2, Math.round(ribs));
  for (let i = 0; i < n; i += 1) {
    const t = 0.13 + 0.47 * (i / (n - 1));
    const [h, w] = profile(t);
    const pts: Pt[] = [];
    for (let j = 0; j < 6; j += 1) {
      const a = (j / 6) * TAU;
      pts.push({ x: axisX(t), y: spineY(t) + h * Math.cos(a), z: w * Math.sin(a), t });
    }
    loop(r, pts, 1, 0.74);
  }
  // Jaw line along the near side of the head.
  line(r, span(0.02, 0.17, 4).map((t) => bodyPt(t, -0.46, 0.86)), 2, 0.8);
  // Eyes: two small rings set on the sides of the head.
  for (const side of [1, -1]) {
    const t = 0.105;
    const [h, w] = profile(t);
    const ex = axisX(t), ey = spineY(t) + 0.42 * h, ez = side * w * 1.02;
    const pts: Pt[] = [];
    for (let j = 0; j < 4; j += 1) {
      const a = (j / 4) * TAU;
      pts.push({ x: ex + 0.036 * Math.cos(a), y: ey + 0.036 * Math.sin(a), z: ez, t });
    }
    loop(r, pts, 2, 0.8);
  }
  // Feathery external gills: three fronds per side, fanning out and back from behind the head.
  const g = Math.max(0, Math.round(gills));
  for (let k = 0; k < g; k += 1) {
    const up = [0.40, 0.22, 0.02][k] ?? 0.1;
    const reach = [0.40, 0.34, 0.27][k] ?? 0.3;
    for (const side of [1, -1]) {
      const tb = 0.195 + 0.022 * k;
      const [h, w] = profile(tb);
      const bx = axisX(tb), by = spineY(tb) + 0.42 * h, bz = side * 0.58 * w;
      const pts: Pt[] = [];
      for (let j = 0; j < 3; j += 1) {
        const f = j / 2;
        pts.push({
          x: bx - reach * Math.pow(f, 1.05) - 0.03 * f,
          y: by + (up + 0.05 * k) * Math.pow(f, 0.9) + 0.03 * Math.sin(f * Math.PI),
          z: bz + side * (0.10 + 0.26 * f + 0.05 * k) * f,
          t: tb,
        });
      }
      line(r, pts, 0, 0.82);
    }
  }
  // Four stubby legs, each ending in a three-toed foot.
  for (const [t, len] of [[0.26, 0.5], [0.54, 0.62]] as const) {
    for (const side of [1, -1]) {
      const [h, w] = profile(t);
      const L = len * legSpan;
      const sx = axisX(t), sy = spineY(t) - 0.3 * h, sz = side * 0.84 * w;
      const wx = sx + 0.02, wy = sy - 0.44 * L, wz = sz + side * (0.12 + 0.24 * L);
      const ankle: Pt = { x: wx, y: wy, z: wz, t };
      const pts: Pt[] = [
        { x: sx, y: sy, z: sz, t },
        ankle,
        { x: wx + 0.07, y: wy - 0.055, z: wz + side * 0.05, t },
        ankle,
        { x: wx - 0.01, y: wy - 0.075, z: wz + side * 0.03, t },
        ankle,
        { x: wx - 0.075, y: wy - 0.045, z: wz + side * 0.01, t },
      ];
      line(r, pts, 0, 0.95);
    }
  }
  return r;
}

/** Tail and its tall fin: the back half of the wireframe. */
function buildTail(finH: number): Rig {
  const r = newRig();
  for (const side of [1, -1]) line(r, span(0.52, 1, 8).map((t) => bodyPt(t, side, 0)), 0, 1);
  for (const side of [1, -1]) line(r, span(0.52, 1, 5).map((t) => bodyPt(t, 0.1, side)), 1, 0.78);
  line(r, span(0.52, 1, 7).map((t) => ({ x: axisX(t), y: spineY(t), z: 0, t })), 2, 0.72);
  // Fin outline above and below the tail.
  for (const side of [1, -1]) {
    const k = side > 0 ? 1 : 0.75;
    line(r, span(0.56, 1, 8).map((t) => {
      const [h] = profile(t);
      return { x: axisX(t), y: spineY(t) + side * (h + k * FIN * finH * finAt(t)), z: 0, t };
    }), 0, 0.95);
  }
  // Fin rays inside the dorsal fin.
  for (const t of [0.68, 0.79, 0.9]) {
    const [h] = profile(t);
    line(r, [
      { x: axisX(t), y: spineY(t) + h, z: 0, t },
      { x: axisX(t) - 0.015, y: spineY(t) + h + FIN * finH * finAt(t), z: 0, t },
    ], 2, 0.6);
  }
  return r;
}

/** Perspective projection of the 3D model, turned in yaw and gently pitching as the play unfolds. Pure per u. */
function makePath(rig: Rig, turns: number, sway: number, env: (u: number) => number): (s: number, u: number) => Vec2 {
  const M = rig.xs.length;
  let cu = Number.NaN;
  let cy = 1, sy = 0, cp = 1, sp = 0, ec = 1;
  return (s: number, u: number): Vec2 => {
    if (u !== cu) {
      cu = u;
      ec = env(u);
      const yaw = YAW_A + (YAW_B - YAW_A) * u;
      cy = Math.cos(yaw); sy = Math.sin(yaw);
      const pitch = PITCH + 0.04 * Math.sin(Math.PI * u);
      cp = Math.cos(pitch); sp = Math.sin(pitch);
    }
    const i = Math.round(clamp01(s) * (M - 1));
    const wave = rig.amps[i]! * sway * Math.sin(rig.phs[i]! - TAU * turns * u);
    const x = rig.xs[i]!;
    const y = rig.ys[i]!;
    const z = rig.zs[i]! + wave;
    const x1 = x * cy - z * sy;
    const z1 = x * sy + z * cy;
    const y2 = y * cp - z1 * sp;
    const z2 = y * sp + z1 * cp;
    const p = CAM / (CAM - z2);
    return [x1 * p * SCALE * ec, y2 * p * SCALE * ec];
  };
}

const riseTo = (u: number, a: number, b: number): number => ease.outCubic(clamp01((u - a) / Math.max(1e-4, b - a)));
const fallFrom = (u: number, a: number, b: number): number => 1 - ease.inOut(clamp01((u - a) / Math.max(1e-4, b - a)));

/** Shared builder for the full and the calm (reduced-motion) builds. */
function make(fx: Fx<Params>, calm: boolean): void {
  const D = DUR;
  const flat = fx.look.solid > 0;
  const k = Math.sqrt(fx.intensity);
  const sway = fx.p.sway * (calm ? 0.35 : 1);
  const turns = fx.p.turns * (calm ? 0.55 : 1);
  const wire = 0.062 * (flat ? 1.42 : 1) * k;

  // The pink turn: the front half blushes first, then the wave travels down the tail.
  const blushT = Math.min(D - 1.2, Math.max(0.35, fx.p.blushAt));
  const uB = blushT / D;
  const uIn = 0.72 / D;
  const shift = 0.32 / D;
  const turn = 0.55 / D;
  const outA = 2.82 / D;
  const outB = 3.34 / D;
  const pulse = (u: number): number => 0.94 + 0.06 * Math.sin(TAU * (1.1 * u + 0.15));
  // Flat themes paint solid: they snap cool to pink at full width and shrink the model shut, instead of thinning
  // ribbons to sub-pixel lines or fading them into ghosts.
  const env = (u: number): number => flat
    ? (0.55 + 0.45 * riseTo(u, 0, 0.5 / D)) * (1 - ease.inCubic(clamp01((u - outA) / (outB - outA))))
    : 1;
  const coolW = (lag: number) => (u: number): number =>
    flat ? wire * (u < uB + lag ? 1 : 0) * pulse(u)
      : wire * riseTo(u, lag, lag + uIn) * fallFrom(u, uB + lag, uB + lag + turn) * pulse(u);
  const pinkW = (lag: number) => (u: number): number =>
    flat ? wire * (u >= uB + lag ? 1 : 0) * pulse(u)
      : wire * 1.04 * riseTo(u, uB + lag, uB + lag + turn) * fallFrom(u, outA, outB) * pulse(u);
  // Let the layers stop drawing once the last drawing is over.
  const endAlpha = (u: number): number => 1 - clamp01((u - 0.96) / 0.025);

  const rigBody = buildBody(fx.p.gills, fx.p.ribs, fx.p.legSpan);
  const rigTail = buildTail(fx.p.fin);
  const coolRoles: readonly Role[] = ['primary', 'secondary', 'core'];
  const pinkRoles: readonly Role[] = ['accent', 'secondary', 'core'];
  const ribbon = (name: string, rig: Rig, roles: readonly Role[], width: (u: number) => number, glowAmt: number): void => {
    const M = rig.xs.length;
    const wt = rig.wt;
    fx.ribbon({
      name, dur: D, segments: Math.max(2, M - 1),
      path: makePath(rig, turns, sway, env),
      width,
      alpha: endAlpha,
      taper: (q) => wt[Math.round(clamp01(q) * (M - 1))] ?? 0,
      color: rig.roles.map((i) => roles[i] ?? 'primary'),
      glow: glowAmt,
    });
  };
  // Cool wireframe that fades as the blush arrives, and the pink wireframe that replaces it.
  ribbon('body', rigBody, coolRoles, coolW(0), 0.72);
  ribbon('tail', rigTail, coolRoles, coolW(shift), 0.72);
  ribbon('body', rigBody, pinkRoles, pinkW(0), 0.84);
  ribbon('tail', rigTail, pinkRoles, pinkW(shift), 0.84);

  // Rising bubbles in the water column: emitted through a 3D sphere and lifted by buoyant gravity.
  if (fx.p.bubbles > 0) {
    fx.field({
      name: 'bubbles', sprite: 'mote',
      count: Math.round(fx.p.bubbles * fx.intensity),
      emit: 1.7, life: [0.9, 1.45],
      from3d: { shape: 'box', w: 2.3, h: 0.85, d: 0.9, at: [-0.25, -0.12, 0] },
      dir: Math.PI / 2, spread: 0.9,
      speed: [0.12, 0.42], gravity: -1.05, drag: 0.65,
      flow: { strength: 0.14, z: 0.08, scale: 0.55, scroll: 0.4 },
      size: [0.05, 0.105],
      sizeOver: (u) => 0.25 + 0.75 * riseTo(u, 0, 0.12) * fallFrom(u, 0.72, 1),
      alphaOver: keys([0, 0], [0.12, 0.95], [0.68, 0.9], [1, 0]),
      color: ['core', 'primary', 'accent'], glow: 1,
    });
  }

  // Ripples on the riverbed, lying on the ground plane, and turning pink with the wireframe.
  const rb = 0.62 * fx.p.ripple * (0.85 + 0.15 * k);
  const rippleLayer = (at: number, dur: number, size: number, color: Role, color2: Role, glowAmt: number): void => {
    fx.shape(ring, {
      name: 'ripple', space: 'ground', at, dur, size,
      color, color2, glow: glowAmt,
      p: { radius: (u) => 0.16 + 0.76 * ease.outCubic(u), width: (u) => 0.075 * fallFrom(u, 0, 1) + 0.01, bloom: 0.7 },
      alpha: (u) => riseTo(u, 0, 0.12) * fallFrom(u, 0.42, 1),
    });
  };
  rippleLayer(0.02, 1.45, rb * 1.65, 'primary', 'core', 0.5);
  rippleLayer(0.46, 1.4, rb * 1.35, 'primary', 'core', 0.42);
  rippleLayer(blushT, 1.45, rb * 1.78, 'accent', 'core', 0.6);

  // Soft glow of lit water around the animal, cool first and swimming in pink once it turns.
  const auraSize = (0.68 + 0.26 * fx.p.aura) * (0.85 + 0.15 * k);
  fx.shape(glow, {
    name: 'aura', dur: D, pos: [0.02, 0.03], size: auraSize * 1.2,
    color: 'primary', color2: 'core', glow: 0.35,
    p: { radius: 0.9, power: 2.6 },
    alpha: (u) => 0.42 * riseTo(u, 0.02, 0.5 / D) * fallFrom(u, uB, uB + turn),
  });
  const rest = D - blushT;
  fx.shape(glow, {
    name: 'aura', at: blushT, dur: rest, pos: [0.02, 0.03], size: auraSize * 1.4,
    color: 'accent', color2: 'core', glow: 0.5,
    p: { radius: 0.9, power: 2.4 },
    alpha: (u) => 0.62 * riseTo(u, 0, 0.5 / rest) * fallFrom(u, (2.82 - blushT) / rest, (3.34 - blushT) / rest),
  });

  // A short light on hosts that light the scene, cool then pink.
  fx.light({
    name: 'aura', dur: D, pos: [0, 0], color: 'primary', radius: 2.6 + 0.8 * fx.p.aura,
    intensity: (u) => 0.45 * riseTo(u, 0.02, 0.5 / D) * fallFrom(u, uB, uB + turn),
  });
  fx.light({
    name: 'aura', at: blushT, dur: rest, pos: [0, 0], color: 'accent', radius: 3.0 + 0.9 * fx.p.aura,
    intensity: (u) => 0.7 * riseTo(u, 0, 0.5 / rest) * fallFrom(u, (2.82 - blushT) / rest, (3.34 - blushT) / rest),
  });

  fx.sound('rise', { volume: 0.32, pitch: 0.9 });
  fx.sound('shimmer', { at: blushT, volume: 0.36, pitch: 1.1 });
}

export default defineEffect({
  id: 'ambient.underwater-salamander-wireframe',
  title: 'Salamander wireframe',
  category: 'ambient',
  use: 'An underwater salamander drawn in glowing wireframe that turns pink as it swims: place it where a creature or hologram appears in water.',
  find: {
    en: ['underwater salamander wireframe turns pink', 'wireframe salamander', 'pink wireframe newt', 'axolotl wireframe', 'swimming hologram animal', 'underwater wireframe creature'],
    zh: ['水下蝾螈线框变粉', '蝾螈线框', '粉色线框动物', '水下全息生物', '美西螈线框'],
  },
  events: ['spawn', 'levelup', 'checkpoint'],
  timing: 'once', duration: DUR,
  extent: 2.0, extentMax: 2.62, center: [-0.4, 0],
  kind: 'rim', objects: [],
  params: {
    sway: { default: 1, min: 0, max: 1.6, about: 'How far the tail sweeps from side to side; 0 keeps the spine straight.' },
    turns: { default: 1.4, min: 0.5, max: 2.4, about: 'Swimming beats during the play: 0.5 slow, 2.4 brisk.' },
    gills: { default: 3, min: 0, max: 3, about: 'Feathery gill fronds on each side of the head; 0 for none.' },
    ribs: { default: 3, min: 2, max: 5, about: 'Cross-section wireframe hoops along the trunk; 2 sparse, 5 dense.' },
    legSpan: { default: 1, min: 0.6, max: 1.4, about: 'Length of the four legs, as a share of the usual size.' },
    fin: { default: 1, min: 0.35, max: 1.5, about: 'Height of the tail fin, as a share of the usual height.' },
    blushAt: { default: 1.3, min: 0.85, max: 1.8, about: 'When the wireframe turns pink, in seconds after it appears.' },
    bubbles: { default: 44, min: 0, max: 60, about: 'Bubbles rising through the water; 0 for none.' },
    ripple: { default: 1, min: 0.5, max: 1.5, about: 'Size of the ripple rings on the riverbed.' },
    aura: { default: 1, min: 0.35, max: 1.6, about: 'Strength and reach of the soft glow around the wireframe.' },
  },
  variants: {
    rose: {
      about: 'Rose and ash-pink from the first frame, turning deeper rose with a strong glow and many bubbles.',
      colors: ['#ff8fb8', '#d1558a', '#fff0f6'], params: { blushAt: 0.85, aura: 1.35, bubbles: 46 },
    },
    deepSea: {
      about: 'A slow, cold abyssal swimmer with tall fins and no bubbles, its cold blue light turning pale.',
      colors: ['#3cf0ff', '#1b4dff', '#9ff8ff'], params: { turns: 0.7, sway: 0.7, aura: 0.7, fin: 1.35, ribs: 2 },
      parts: { bubbles: { off: true } },
    },
    storm: {
      about: 'A fast, turbulent swimmer throwing many bubbles and wide ripples across the riverbed.',
      params: { turns: 2.3, sway: 1.55, bubbles: 58, ripple: 1.45, fin: 0.7, legSpan: 1.35 },
    },
    axolotl: {
      about: 'A broad axolotl with big feathery gills, a tall fin and few bubbles, turning pink early.',
      params: { gills: 3, fin: 1.45, ribs: 2, legSpan: 1.15, bubbles: 14, blushAt: 1.0 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
