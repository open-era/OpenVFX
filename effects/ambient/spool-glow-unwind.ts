import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { disc, glow, ring } from '../../shapes/basic.ts';
import { spoolFlange } from '../../shapes/spool-glow-unwind.ts';

type Param = 'radius' | 'turns' | 'reach' | 'gauge' | 'unwind' | 'curl' | 'motes' | 'wraps';

const DURATION = 2;
const LIFT = Math.sqrt(3) / 2; // screen height of one world unit on the flat floor view
const R0 = 0.46; // flange radius at default parameters
const Z_BASE = 0.12; // world height of the bottom flange centre
const Z_TOP = 0.98; // world height of the top flange centre
const Z_BARREL = 0.06; // world bottom of the barrel column
const H_BARREL = 0.98; // world height of the barrel column
const FLAT_Y = 0.5; // a horizontal disc's ellipse is half as tall as it is wide in the floor view
const PEEL = 0.96; // whose share of the barrel radius the thread leaves from, on the +x side

/** Catmull-Rom through a small list of control points, s in 0..1. */
function spline(pts: readonly Vec2[], s: number): Vec2 {
  const n = pts.length - 1;
  const t = clamp01(s) * n;
  const i = Math.min(n - 1, Math.floor(t));
  const f = t - i;
  const p0 = pts[Math.max(0, i - 1)]!, p1 = pts[i]!, p2 = pts[i + 1]!, p3 = pts[Math.min(n, i + 2)]!;
  const f2 = f * f;
  const f3 = f2 * f;
  const c = (a: number, b: number, cc: number, d: number): number =>
    0.5 * (2 * b + (-a + cc) * f + (2 * a - 5 * b + 4 * cc - d) * f2 + (-a + 3 * b - 3 * cc + d) * f3);
  return [c(p0[0], p1[0], p2[0], p3[0]), c(p0[1], p1[1], p2[1], p3[1])];
}

function unwinding(calm: boolean) {
  return function build(fx: Fx<Param>): void {
    const { radius, turns, reach, gauge, unwind: span, curl, motes, wraps } = fx.p;
    const k = Math.sqrt(fx.intensity);
    const flat = fx.look.solid > 0;
    const soft = fx.look.edge > 0.2;
    const S = (radius / R0) * k;
    const R = radius * k;
    const turnCount = Math.max(1, Math.round(turns));
    const spinTurns = calm ? Math.max(1, Math.round(turnCount / 3)) : turnCount;
    const seed = fx.rand.range(0, TAU);
    const spot = fx.rand.range(-0.05, 0.05);

    // The 3D layout in world units, projected into the flat floor view: a spool stands upright on the floor.
    const yBase = LIFT * Z_BASE * S;
    const yTop = LIFT * Z_TOP * S;
    const yMid = LIFT * (Z_BARREL + H_BARREL / 2) * S;
    const barrelR = 0.22 * H_BARREL * S; // the unit column mesh has radius 0.22 at height 1
    const flangeR = R / 0.95;
    const yLo = yBase + FLAT_Y * R * 0.94; // visible barrel just above the bottom flange
    const yHi = yTop - FLAT_Y * R * 0.94; // visible barrel just below the top flange
    const px = barrelR * PEEL;
    const py = yMid + 0.03 * S;
    const reachR = reach * k;

    // The paid-out line: leaves the barrel on its tangent, dips to the floor, runs across it and lifts into a curl.
    const pts: Vec2[] = [
      [px, py],
      [px + 0.11 * reachR, py - 0.13 * S],
      [px + 0.21 * reachR, 0.5 * yBase + 0.02 * k],
      [px + 0.34 * reachR, 0.075 * k + 0.3 * spot],
      [px + 0.55 * reachR, 0.058 * k + spot],
      [px + 0.74 * reachR, 0.13 * k + 0.05 * curl + spot],
      [px + 0.86 * reachR, 0.42 * k + 0.35 * curl],
      [px + 0.90 * reachR, 0.70 * k + 0.95 * curl],
      [px + 0.82 * reachR, 0.80 * k + 1.85 * curl],
    ];
    const path = (s: number): Vec2 => spline(pts, s);
    const tipPoint = pts[pts.length - 1]!;

    // Timing envelopes. The spool spins up fast, pays the line out, holds, then spins out and shrinks away.
    const steer = (u: number): number => {
      if (u < 0.1) return ease.out(u / 0.1);
      if (u <= 0.8) return 1;
      return Math.max(0, 1 - ease.in(clamp01((u - 0.8) / 0.155)));
    };
    const spin = (u: number): number =>
      TAU * spinTurns * (calm ? ease.inOut(clamp01(u)) : ease.out(clamp01(u / 0.95)));
    const start = 0.06;
    const finish = start + span * 0.78;
    const progress = (u: number): number => {
      const t = clamp01((u - start) / Math.max(0.06, finish - start));
      return calm ? ease.smooth(t) : ease.outCubic(t);
    };
    const lineEnv = keys([0, 0], [0.055, 1], [0.8, 1], [0.92, 0]);
    const finishFlash = (u: number): number => Math.max(0, 1 - Math.abs(u - finish) / 0.1);
    const tipEnv = keys([0, 0], [start, 0], [start + 0.055, 1], [0.82, 1], [0.925, 0]);

    // Floor light: a soft pool under the spool and floor run in soft themes, a solid footprint and ground ring in flat ones.
    const glowEnv = keys([0, 0], [0.1, 1], [0.82, 1], [0.94, 0]);
    const gx = px + 0.22 * reachR;
    const gw = 0.5 * k + 0.36 * reachR;
    const gh = 0.38 * k + 0.25 * reachR;
    if (flat) {
      fx.shape(disc, {
        name: 'groundGlow', space: 'ground', dur: DURATION, pos: [0, 0],
        size: [(u: number): number => R * 1.79 * glowEnv(u), (u: number): number => R * 1.67 * glowEnv(u)],
        color: 'secondary', color2: 'primary', glow: 0,
        p: { radius: 0.78, hole: -0.1, bloom: 0.5 },
      });
      fx.shape(ring, {
        name: 'groundGlow', space: 'ground', dur: DURATION, pos: [0, 0],
        size: [(u: number): number => (R * 1.84 + 0.07 * reachR) * glowEnv(u), (u: number): number => R * 2.0 * glowEnv(u)],
        color: 'primary', color2: 'secondary', glow: 0,
        p: { radius: 0.78, width: 0.085, bloom: 0.7 },
      });
    } else {
      fx.shape(glow, {
        name: 'groundGlow', space: 'ground', dur: DURATION, pos: [gx, 0],
        size: [(u: number): number => gw * glowEnv(u), (u: number): number => gh * glowEnv(u)],
        color: 'secondary', color2: 'accent', glow: 0.5,
        alpha: keys([0, 0.5], [0.1, 0.85], [0.82, 0.8], [0.94, 0]),
        p: { radius: 1, power: 2.2 },
      });
    }

    // ---- The spool: two turning flanges (projected discs), a 3D barrel column and pegs orbiting the top hub.
    const flangeTurn = (u: number): number => spin(u);
    const flangeP = { turn: flangeTurn, flatten: FLAT_Y };
    const flangeSize = (u: number): number => flangeR * steer(u);
    fx.shape(spoolFlange, {
      name: 'spool', dur: DURATION, pos: [0, yBase], size: flangeSize,
      color: 'secondary', color2: 'primary', color3: 'accent', glow: soft ? 0.18 : 0, p: flangeP,
    });
    fx.mesh({
      name: 'spool', geometry: 'column', dur: DURATION,
      pos: [0, 0, Z_BARREL * S],
      size: (u: number): number => H_BARREL * S * steer(u),
      rot: spin,
      color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.4, emissive: 0.1,
      fallback: {
        shape: disc,
        spec: {
          pos: [0, yMid], size: [(u: number): number => barrelR * 1.09 * steer(u), (u: number): number => 0.54 * (yTop - yBase) * steer(u)],
          color: 'primary', color2: 'secondary', glow: 0, p: { radius: 0.78, hole: -0.1, bloom: 0.5 },
        },
      },
    });

    // Wound thread on the drum: a helix ribbon whose phase follows the spin and whose top wraps pay off first.
    const nWraps = Math.max(2, Math.round(wraps));
    const coilX = barrelR * 0.98;
    const coilPhase = (u: number): number => seed + (calm ? 0.55 : 0.92) * spin(u);
    const coilW = Math.max(0.032, gauge * 0.85) * k;
    fx.ribbon({
      name: 'spool', dur: DURATION, segments: 46, head: 1,
      tail: (u: number): number => 0.38 * progress(u),
      path: (s: number, u: number): Vec2 => [
        coilX * Math.sin(coilPhase(u) + s * TAU * nWraps),
        yHi + (yLo - yHi) * s,
      ],
      width: (u: number): number => coilW * steer(u),
      alpha: keys([0, 1], [0.8, 1], [0.94, 0]),
      color: ['accent', 'primary', 'accent'], glow: 0.85,
    });

    fx.shape(spoolFlange, {
      name: 'spool', dur: DURATION, pos: [0, yTop], size: flangeSize,
      color: 'secondary', color2: 'primary', color3: 'accent', glow: soft ? 0.18 : 0, p: flangeP,
    });

    const pegR = 0.64 * R;
    fx.mesh({
      name: 'spool', geometry: 'chunks', count: 3, dur: DURATION, variation: 0,
      pos: [0, 0, Z_TOP * S + 0.015 * S],
      radius: pegR,
      size: (u: number): number => 0.15 * R * steer(u),
      rot: spin, speed: 0, lift: 0, gravity: 0, drag: 0, spin: calm ? 0 : 6.5,
      color: 'accent', color2: 'core', color3: 'primary', rim: 0.45, emissive: 0.5,
      fallback: {
        shape: ring,
        spec: {
          pos: (u: number): Vec2 => [pegR * Math.cos(spin(u)), yTop + FLAT_Y * pegR * Math.sin(spin(u))],
          size: (u: number): number => 0.19 * R * steer(u),
          color: 'accent', color2: 'core', glow: 0.3, p: { radius: 0.58, width: 0.16, bloom: 0.8 },
        },
      },
    });

    // ---- The glowing line paying out: a soft halo, a bright body and a white-hot core, all sharing one path.
    const lineHead = (u: number): number => progress(u);
    const pathAt = (s: number, _u: number): Vec2 => path(s);
    const bodyW = (u: number): number => gauge * k * lineEnv(u);
    const lineAlpha = keys([0, 1], [0.82, 1], [0.95, 0]);
    fx.ribbon({
      name: 'thread', dur: DURATION, segments: 34, head: lineHead, tail: 0, path: pathAt,
      width: (u: number): number => bodyW(u) * (flat ? 2.0 : 2.6), taper: () => 1,
      color: 'secondary', alpha: (u: number): number => (flat ? 1 : 0.42) * lineAlpha(u), glow: soft ? 1 : 0,
    });
    fx.ribbon({
      name: 'thread', dur: DURATION, segments: 34, head: lineHead, tail: 0, path: pathAt,
      width: (u: number): number => bodyW(u) * (flat ? 1.0 : 1.15), taper: () => 1,
      color: 'primary', alpha: lineAlpha, glow: 0.6,
    });
    fx.ribbon({
      name: 'thread', dur: DURATION, segments: 34, head: lineHead, tail: 0, path: pathAt,
      width: (u: number): number => bodyW(u) * 0.42, taper: () => 1,
      color: 'core', alpha: lineAlpha, glow: 0.9,
    });

    // White-hot bead riding the head of the line, flaring as the thread finishes paying out.
    fx.shape(disc, {
      name: 'tip', dur: DURATION,
      pos: (u: number): Vec2 => path(progress(u)),
      size: (u: number): number => gauge * k * (1.625 + 1.875 * finishFlash(u)) * tipEnv(u),
      color: 'core', color2: 'accent', glow: 0.9,
      p: { radius: 0.68, hole: -0.12, bloom: 1.0 },
    });

    // ---- Motes shed off the barrel where the thread peels away, drifting in 3D around the spool.
    fx.field({
      name: 'motes', dur: DURATION, sprite: 'mote', count: Math.max(4, Math.round(motes * fx.intensity)), emit: 0.97,
      from3d: { shape: 'sphere', r: 0.1 * k, at: [px, py, 0.12 * k] },
      life: [0.32, 0.88], speed: [0.4, 1.4], gravity: 1.0, gravityZ: 0, drag: 1.5, dragZ: 1.5,
      size: [0.03, 0.065], sizeOver: (u: number): number => 1 - u * 0.7,
      alphaOver: keys([0, 0], [0.1, 1], [0.55, 0.8], [1, 0]),
      color: ['core', 'accent', 'primary'], glow: 0.9,
      flow: { strength: 0.16, z: 0.22, scale: 0.55, scroll: 0.9 },
    });

    // A small three-dimensional spark burst at the line tip when it finishes paying out.
    const burstAt = finish * DURATION;
    fx.sprites({
      name: 'motes', sprite: 'spark', at: burstAt, dur: 0.46,
      count: Math.max(3, Math.round(14 * fx.intensity)), life: [0.2, 0.44],
      from: { shape: 'point', at: [tipPoint[0], tipPoint[1]] },
      flight: { from3d: { shape: 'sphere', at: [tipPoint[0], tipPoint[1], 0], r: 0.055 * k }, tilt: 0.7, dragZ: 1.4 },
      speed: [0.45, 1.6], gravity: 0.8, drag: 1.9, size: [0.022, 0.048], aspect: [1, 2.4],
      sizeOver: keys([0, 0.3], [0.8, 0]), color: ['core', 'accent', 'primary'], glow: 1,
    });

    fx.sound('sweep', { at: 0.01, volume: 0.42, pitch: 1.05 });
    fx.sound('shimmer', { at: burstAt, volume: 0.5, pitch: 1.12 });
    fx.signal('unwound', burstAt);
  };
}

export default defineEffect({
  id: 'ambient.spool-glow-unwind',
  title: 'Spool unwinding glowing line',
  category: 'ambient',
  use: 'Place the base of a standing spool on the floor when it spins and pays out a glowing thread across the ground.',
  find: {
    en: ['spinning spool unwinding glowing line', 'glowing thread paying out', 'spool unwinding glowing filament', 'spinning reel glowing line', 'neon thread off a spool'],
    zh: ['旋转线轴放出发光线', '线轴解绕发光线条', '纺轮放出光丝', '旋转卷轴发光细线'],
  },
  events: ['spawn'],
  timing: 'once',
  duration: DURATION,
  center: [0.62, 0.38],
  extent: 1.45,
  extentMax: 2.4,
  kind: 'cord',
  objects: ['spool'],
  params: {
    radius: { default: 0.46, min: 0.34, max: 0.6, about: 'Radius of the spool flanges.' },
    turns: { default: 6, min: 2, max: 10, about: 'Whole revolutions the spool makes while it unwinds.' },
    reach: { default: 2, min: 1.25, max: 2.75, about: 'How far the glowing line pays out beyond the spool.' },
    gauge: { default: 0.095, min: 0.06, max: 0.15, about: 'Thickness of the glowing line.' },
    unwind: { default: 0.66, min: 0.42, max: 0.82, about: 'Share of the play spent paying the line out before it settles.' },
    curl: { default: 0.22, min: 0.05, max: 0.4, about: 'How high the far end of the line curls upward.' },
    motes: { default: 70, min: 24, max: 140, about: 'Glowing motes shed off the spinning spool and the line tip.' },
    wraps: { default: 5, min: 3, max: 8, about: 'Thread wraps left on the drum.' },
  },
  variants: {
    quickFlick: {
      about: 'A fast, tightly wound spool that pays out a short bright line in a hurry.',
      params: { turns: 10, unwind: 0.45, reach: 1.45, gauge: 0.08 },
    },
    longTrail: {
      about: 'A broad slow spool that pays out a long thick line high into the air.',
      params: { radius: 0.56, reach: 2.7, gauge: 0.135, curl: 0.36, unwind: 0.8, turns: 4, wraps: 8 },
    },
    ember: {
      about: 'A warm ember-orange spool shedding a thick shower of sparks.',
      colors: ['#ff8a2a', '#7a1f08', '#ffd76a', '#fff6d8'],
      params: { motes: 130, gauge: 0.115 },
    },
    mini: {
      about: 'A little pocket spool with a short, crisp bright thread.',
      scale: 0.62, params: { turns: 7, reach: 1.4, motes: 36 },
    },
  },
  build: unwinding(false),
  reduced: unwinding(true),
});
