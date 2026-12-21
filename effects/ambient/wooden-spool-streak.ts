import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { spoolShadow, woodenSpool } from '../../shapes/wooden-spool-streak.ts';

type Param = 'travel' | 'radius' | 'width' | 'twists' | 'fullness' | 'wraps' | 'fluff' | 'sheen';

const DURATION = 2.4;
/** Quick scale-in of the spool at the left end of the pass. */
const ENTER_T = 0.12;
/** The roll runs from ROLL_A to ROLL_B; the spool rests, then shrinks out and the thread retracts. */
const ROLL_A = 0.12;
const ROLL_B = 1.66;
const SHRINK_A = 1.76;
const SHRINK_B = 2.04;
const RETRACT_A = 1.78;
const RETRACT_B = 2.06;
/** Emitter groups along the pass, each a burst when the spool crosses its spot. */
const GROUPS = 5;
/** Shape quad half-size in spool radii: must hold the near flange, the far flange and the barrel in between. */
const COVER = 1.96;

/** ease.inOut is symmetric, so its inverse is closed form on both halves. */
function invInOut(y: number): number {
  const t = clamp01(y);
  return t < 0.5 ? Math.sqrt(t * 0.5) : 1 - Math.sqrt((1 - t) * 0.5);
}

function buildSpool(fx: Fx<Param>, calm: boolean): void {
  const { travel, radius, width, twists, fullness, wraps, fluff, sheen } = fx.p as Record<Param, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const pathL = travel * k * (calm ? 0.64 : 1);
  const xa = -0.5 * pathL;
  const xb = 0.5 * pathL;
  const R = radius * k;
  const W = width * k;
  const phase = fx.rand.angle();
  const rollSpan = ROLL_B - ROLL_A;

  const atU = (u: number): number => u * DURATION;
  const rollAt = (t: number): number => ease.inOut(clamp01((t - ROLL_A) / rollSpan));
  const xAt = (t: number): number => xa + pathL * rollAt(t);
  const shrinkAt = (t: number): number => 1 - ease.inOut(clamp01((t - SHRINK_A) / (SHRINK_B - SHRINK_A)));
  const spoolScale = (t: number): number => ease.outCubic(clamp01(t / ENTER_T)) * shrinkAt(t);
  const turnAt = (t: number): number => phase + (xAt(t) - xa) / R;

  // ---- 1. Contact shadow on the floor under the rolling spool (`spool`, part of the object)
  fx.shape(spoolShadow, {
    name: 'spool', space: 'ground', dur: DURATION,
    pos: (u) => {
      const t = atU(u);
      const sc = spoolScale(t);
      return [xAt(t) + 0.28 * R * sc, 0];
    },
    size: [(u) => R * 1.4 * spoolScale(atU(u)), (u) => R * 0.52 * spoolScale(atU(u))],
    color: 'primary', color2: 'secondary', glow: 0,
    p: { soft: 0.58 },
  });

  // ---- 2. The colored streak laid on the floor behind the spool (`streak`)
  const head = (u: number): number => rollAt(atU(u));
  const tail = (u: number): number => ease.inOut(clamp01((atU(u) - RETRACT_A) / (RETRACT_B - RETRACT_A)));
  const roundEnds = (q: number): number => Math.sqrt(clamp01(Math.min(q, 1 - q) / 0.055));
  const wander = (s: number): number => 0.09 * W * Math.sin(s * 6.0 + phase);

  // Wide darker under-band giving the laid thread a settled edge and a grounded weight.
  fx.ribbon({
    name: 'streak', space: 'ground', dur: DURATION, segments: 44,
    head, tail,
    path: (s): Vec2 => [xa + s * pathL, wander(s)],
    width: W * 1.72, taper: roundEnds, alpha: 1,
    color: ['secondary', 'primary', 'accent', 'accent'],
    glow: soft ? 0.12 : 0,
  });

  // Main colored thread band, deep at the old tail and bright near the fresh head under the spool.
  fx.ribbon({
    name: 'streak', space: 'ground', dur: DURATION, segments: 56,
    head, tail,
    path: (s): Vec2 => [xa + s * pathL, wander(s)],
    width: W, taper: roundEnds, alpha: 1,
    color: ['secondary', 'primary', 'accent', 'core'],
    glow: soft ? 0.42 : 0,
  });

  // Two twisted plies weaving across the band so the laid thread reads as a braided strand.
  const twistN = Math.max(2, Math.round(twists));
  const amp = W * 0.52;
  const plies: ReadonlyArray<{ side: number; w: number; colors: readonly Role[] }> = [
    { side: -1, w: 0.40, colors: ['primary', 'accent', 'core'] },
    { side: 1, w: 0.34, colors: ['secondary', 'accent', 'primary'] },
  ];
  for (const ply of plies) {
    const ph0 = phase + (ply.side < 0 ? 0 : Math.PI);
    fx.ribbon({
      name: 'streak', space: 'ground', dur: DURATION, segments: 68,
      head, tail,
      path: (s): Vec2 => {
        const a = s * twistN * TAU + ph0;
        return [xa + s * pathL, wander(s) + ply.side * amp * Math.sin(a)];
      },
      width: W * ply.w,
      taper: (q) => roundEnds(q) * (0.45 + 0.55 * Math.abs(Math.cos(q * twistN * TAU + ph0))),
      alpha: 1, color: ply.colors, glow: soft ? 0.55 : 0,
    });
  }

  // ---- 3. The wooden spool itself (`spool`, the object): far flange, wound thread, near flange, back to front
  const spoolPos = (u: number): Vec2 => {
    const t = atU(u);
    return [xAt(t), R * spoolScale(t)];
  };
  const spoolSize = (u: number): number => COVER * R * spoolScale(atU(u));
  const turnCurve = (u: number): number => turnAt(atU(u));
  const wrapN = Math.round(wraps);
  const shapeP = { turn: turnCurve, fullness, wraps: wrapN, sheen };

  fx.shape(woodenSpool, {
    name: 'spool', dur: DURATION, pos: spoolPos, size: spoolSize,
    color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
    p: { mode: 0, ...shapeP },
  });
  fx.shape(woodenSpool, {
    name: 'spool', dur: DURATION, pos: spoolPos, size: spoolSize,
    color: 'accent', color2: 'core', color3: 'secondary', glow: soft ? 0.2 : 0,
    p: { mode: 1, ...shapeP },
  });
  fx.shape(woodenSpool, {
    name: 'spool', dur: DURATION, pos: spoolPos, size: spoolSize,
    color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
    p: { mode: 2, ...shapeP },
  });

  // ---- 4. Loose colored fibres (`fibers`) and bright glints (`glints`) thrown up along the contact line
  const bump = calm ? 0.6 : 1;
  for (let g = 0; g < GROUPS; g += 1) {
    const c0 = g / GROUPS;
    const c1 = (g + 1) / GROUPS;
    const xg = xa + 0.5 * (c0 + c1) * pathL;
    const tStart = ROLL_A + rollSpan * invInOut(c0);
    const span = Math.max(0.05, rollSpan * (invInOut(c1) - invInOut(c0)));
    const reach = Math.min(R * 0.52, (pathL / GROUPS) * 0.5);
    const fiberPer = Math.max(1, Math.round((fluff * fx.intensity) / GROUPS));
    const glintPer = Math.max(2, Math.round((fluff * 0.9 * fx.intensity) / GROUPS));

    fx.sprites({
      name: 'fibers', sprite: 'spark', at: tStart, emit: span, count: fiberPer,
      life: [0.24, 0.42],
      from: { shape: 'disc', at: [xg, 0.07 * k], r: reach * 0.8 },
      flight: { from3d: { shape: 'sphere', at: [xg, 0.08 * k, 0], r: reach * 0.8 }, tilt: 0.72, dragZ: 1.2 },
      dir: Math.PI / 2, spread: 1.7,
      speed: [0.55 * k * bump, 1.75 * k * bump],
      gravity: 4.6, drag: 1.2,
      size: [0.045 * k, 0.085 * k],
      aspect: [1.4, 2.3],
      rot: [0, TAU], spin: [-8, 8],
      sizeOver: keys([0, 0.42], [0.25, 1], [0.66, 0.78], [0.86, 0], [1, 0]),
      alphaOver: keys([0, 0.9], [0.55, 1], [0.9, 0.2], [1, 0]),
      color: ['core', 'accent', 'primary', 'secondary'],
      glow: soft ? 0.35 : 0,
    });

    fx.field({
      name: 'glints', sprite: 'flare', at: tStart, emit: span, count: glintPer,
      life: [0.2, 0.4],
      from: { shape: 'disc', at: [xg, 0.065 * k], r: reach * 0.78 },
      from3d: { shape: 'sphere', at: [xg, 0.07 * k, 0], r: reach * 0.75 },
      dir: Math.PI / 2, tilt: 0.55, spread: 1.25,
      speed: [0.22 * k * bump, 0.9 * k * bump],
      gravity: 1.7, drag: 1.6, dragZ: 1.6,
      size: [0.03 * k, 0.055 * k],
      sizeOver: keys([0, 0.28], [0.34, 1], [0.72, 0.55], [0.9, 0], [1, 0]),
      alphaOver: keys([0, 0.9], [0.45, 1], [0.82, 0.15], [1, 0]),
      color: ['core', 'accent', 'primary'],
      glow: soft ? 0.85 : 0,
    });
  }

  fx.sound('whoosh', { at: ROLL_A, volume: 0.42 });
  fx.sound('tick', { at: ROLL_A + 0.02, volume: 0.28, pitch: 1.15 });
  fx.sound('click', { at: ROLL_B, volume: 0.3, pitch: 0.9 });
}

export default defineEffect({
  id: 'ambient.wooden-spool-streak',
  title: 'Wooden spool lays a colored streak',
  category: 'ambient',
  use: 'Play along a floor when a wooden bobbin rolls across it, unwinding a colored thread that stays laid behind it.',
  find: {
    en: ['wooden spool leaves colored streak', 'wooden bobbin rolls laying colored line', 'spool unwinding colored thread on floor', 'rolling wooden bobbin with thread trail'],
    zh: ['木线轴滚出彩色线条', '木线轴留下彩色拖痕', '绕线木轴滚出彩线', '木线轴滚动画线'],
  },
  events: ['item.drop', 'dash'],
  timing: 'once',
  duration: DURATION,
  extent: 2.45,
  extentMax: 3.45,
  center: [0.27, 0.58],
  kind: 'trace',
  objects: ['spool'],
  params: {
    travel: { default: 3.0, min: 2.0, max: 4.0, about: 'Ground distance the spool rolls from left to right.' },
    radius: { default: 0.58, min: 0.44, max: 0.76, about: 'Radius of the spool flanges.' },
    width: { default: 0.15, min: 0.09, max: 0.22, about: 'Width of the colored streak laid on the floor.' },
    twists: { default: 7, min: 3, max: 11, about: 'Number of braid twists along the laid thread; rounded to a whole number.' },
    fullness: { default: 0.64, min: 0.46, max: 0.80, about: 'Thread wound on the barrel as a share of the flange radius.' },
    wraps: { default: 6, min: 4, max: 10, about: 'Thread turns visible around the barrel; rounded to a whole number.' },
    fluff: { default: 30, min: 10, max: 48, about: 'Loose fibers and glints thrown up along the pass.' },
    sheen: { default: 0.6, min: 0.2, max: 1, about: 'Strength of the polish sheen on the wood and the highlight on the thread.' },
  },
  variants: {
    indigo: {
      about: 'A compact blue-thread spool rolls briskly and lays a tight twisted stripe.',
      colors: ['#4f8ff7', '#1b2d6b', '#bfe4ff'],
      speed: 1.15,
      params: { radius: 0.5, travel: 2.5, width: 0.12, twists: 9, fullness: 0.58, wraps: 10 },
    },
    bakerTwine: {
      about: 'A big heavy spool rolls slowly and lays a thick warm twine with few twists.',
      colors: ['#e39a52', '#6b3a1e', '#ffe1a8'],
      speed: 0.85,
      params: { radius: 0.72, travel: 3.9, width: 0.21, twists: 4, fullness: 0.74, wraps: 6, sheen: 0.75 },
    },
    neonRibbon: {
      about: 'A fast slim spool lays a bright glowing magenta streak with many twists and flecks.',
      colors: ['#ff3ea5', '#5a0b73', '#fff6b0'],
      speed: 1.3, glow: 1.3,
      params: { radius: 0.52, width: 0.15, twists: 11, fullness: 0.55, fluff: 42, sheen: 0.95 },
    },
    streakOnly: {
      about: 'The colored streak, its fibers and glints lay themselves with the spool hidden, for games that draw their own spool.',
      colors: ['#38d9c8', '#145e74', '#eafff8'],
      params: { width: 0.16, twists: 8, fluff: 30 },
      parts: { spool: { off: true } },
    },
  },
  build(fx) {
    buildSpool(fx, false);
  },
  reduced(fx) {
    buildSpool(fx, true);
  },
});
