import { clamp01, defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { MeshSpec, Vec2, Vec3 } from '../../core/index.ts';
import { formBoards, formFace, pourSeam } from '../../shapes/ambient-formwork.ts';

const UP = Math.PI / 2;
/** Seconds the whole play takes: the pour stands, the boards come away, the raking light finds the grain, the wall goes. */
const DURATION = 4.2;
// Where the beats fall, as a share of the play.
const RISE = 0.1;
const STRIP_FROM = 0.2;
const STRIP_TO = 0.5;
const BEAM_FROM = 0.46;
const BEAM_TO = 0.84;
const GONE_FROM = 0.87;
const GONE_TO = 0.975;
// The concrete slab's thickness and the timber boards' thickness and stand-off from its face, in units.
const WALL_T = 0.34;
const BOARD_T = 0.06;
const BOARD_GAP = 0.012;
// When the poured face is fully up in space (a little before the shape's own rise finishes, since the face is whole by then).
const SLAB_AT = 0.7 * RISE * DURATION;

/** A share of the way from `a` to `b`, held at 0 before and at 1 after. */
const between = (a: number, b: number) => (u: number): number => clamp01((u - a) / (b - a));
/** Inverse of ease.inOut on 0..1. */
const invInOut = (y: number): number => (y < 0.5 ? Math.sqrt(y / 2) : 1 - Math.sqrt((1 - y) / 2));
/** Seconds at which the strip curve reaches a share `s` of its travel. */
const stripTime = (s: number, D: number): number => (STRIP_FROM + invInOut(clamp01(s)) * (STRIP_TO - STRIP_FROM)) * D;

export default defineEffect({
  id: 'ambient.brutalism',
  title: 'Plank grain print',
  category: 'ambient',
  objects: ['wall'],
  kind: 'peel',
  use: 'A raw concrete wall cast against timber boards: the boards are stripped and every knot and saw line stays printed in the face. Place it on a wall section or a backdrop.',
  find: {
    en: ['concrete wall', 'brutalism', 'brutalist', 'board marked concrete', 'formwork', 'plank grain', 'timber boards', 'raw concrete', 'wall reveal', 'strip the forms', 'pour line'],
    zh: ['混凝土墙', '粗野主义', '清水混凝土', '模板木纹', '木板拆模', '浇筑缝', '建筑墙面'],
  },
  events: ['break.wood', 'break.stone'],
  timing: 'once',
  duration: DURATION,
  extent: 2.6,
  // The wall stands on the floor at the effect's origin; rubble falls below its foot and the boards are hoisted above it.
  center: [0, 1.15],
  extentMax: 4.2,
  params: {
    boards: { default: 5, min: 3, max: 8, about: 'How many timber boards stand across the wall; fewer are wider. Rounded to a whole number.' },
    uneven: { default: 0.5, min: 0, max: 1, about: 'How much the boards differ in width: 0 for even boards, 1 for a wide spread of narrow and wide ones.' },
    depth: { default: 1, min: 0.3, max: 1.6, about: 'How deeply the grain, knots and saw lines are pressed into the concrete, and how heavy the pour line is.' },
    lines: { default: 4, min: 2, max: 8, about: 'How many grain lines run down each board.' },
    knots: { default: 1, min: 0, max: 3, about: 'Knots per board, which bend the grain round them; 0 for clear boards. Rounded to a whole number.' },
    pour: { default: 0.5, min: 0.15, max: 0.85, about: 'Height of the pour line across the wall, from the foot (0) to the top (1).' },
    stagger: { default: 0.6, min: 0, max: 1, about: 'How much the boards come away one after another: 0 all together, 1 a slow ripple.' },
    shine: { default: 1, min: 0.2, max: 1.6, about: 'Strength of the low light that sweeps across the face and catches the pressed grain.' },
    debris: { default: 18, min: 0, max: 40, about: 'Splinters, crumbs and dust shaken loose as the boards come away; 0 for none.' },
    span: { default: 1.8, min: 1.2, max: 2.6, about: 'Half the width of the wall, in units.' },
    height: { default: 1.4, min: 1, max: 1.8, about: 'Half the height of the wall, in units.' },
  },
  variants: {
    concrete: {
      about: 'Honest materials: pale timber against grey cast concrete with dark graphite grain.',
      colors: ['#d8b88a', '#9a9ca0', '#3f4348', '#f6f1e6'],
    },
    rough: {
      about: 'Seven uneven, knotty boards with deep grain and a shower of splinters.',
      params: { boards: 7, uneven: 0.95, depth: 1.5, lines: 7, knots: 3, debris: 34 },
    },
    smooth: {
      about: 'Three wide, clear boards and a shallow imprint, as from fresh plywood.',
      params: { boards: 3, uneven: 0, depth: 0.45, lines: 2, knots: 0, debris: 5, shine: 1.4 },
    },
    bunker: {
      about: 'A long low wall whose boards all come off together, with a low pour line.',
      params: { span: 2.6, height: 1, boards: 7, stagger: 0.1, pour: 0.3 },
    },
    quick: {
      about: 'A fast site hoist: the boards are gone in a moment and the light barely lingers.',
      speed: 1.6, params: { stagger: 0.2, debris: 8, shine: 0.6 },
    },
  },
  build(fx) {
    const n = fx.intensity;
    const boards = Math.round(fx.p.boards);
    const knots = Math.round(fx.p.knots);
    const W = fx.p.span;
    const H = fx.p.height;
    const D = fx.duration;
    // The wall's centre stands H above the floor at the effect's origin, so its foot sits on the ground.
    const yc = H;
    // The quad is a little bigger than the wall (the shapes fill 0.94 of it), so the wall's edge keeps its ink outline.
    const size: [number, number] = [W / 0.94, H / 0.94];
    // The raking light enters from the left of the wall and leaves past the right.
    const beam = (u: number): number => -1.3 + 2.6 * ease.smooth(between(BEAM_FROM, BEAM_TO)(u));
    const born = (u: number): number => ease.outCubic(between(0, RISE)(u));
    const gone = (u: number): number => ease.in(between(GONE_FROM, GONE_TO)(u));
    // Shared by the three shapes so their boards line up; each alpha is solid until the last instant.
    const wall = { boards, uneven: fx.p.uneven, born, gone };
    const alpha = keys([0, 1], [0.985, 1], [1, 0]);
    // The pour line sits at fx.p.pour of the wall's height, in the shapes' own coordinates.
    const seamY = -0.94 + fx.p.pour * 1.88;

    // ---- the wall and its formwork in space: a solid concrete slab, solid timber planks, and the printed faces ----
    // One joint offset per interior board boundary, drawn once per play so the shaders and the solid planks share a layout.
    const jit: number[] = [];
    for (let j = 1; j <= 7; j += 1) jit.push((fx.rand.next() - 0.5) * 0.6 * fx.p.uneven);
    const joints = {
      j1: jit[0] ?? 0, j2: jit[1] ?? 0, j3: jit[2] ?? 0, j4: jit[3] ?? 0,
      j5: jit[4] ?? 0, j6: jit[5] ?? 0, j7: jit[6] ?? 0,
    };
    const stagger = fx.p.stagger;
    const strip = (u: number): number => ease.inOut(between(STRIP_FROM, STRIP_TO)(u));
    // World units per uv unit of the face shaders.
    const S = W / 0.94;
    const gapWorld = 0.008 * S;
    // The planks stop a little below the wall's top so the face card always covers their top edge while they stand.
    const topCut = 0.06 * S;
    const boardH = 2 * H - topCut;
    const boardY = -topCut / 2;
    const wallFront = WALL_T / 2;
    const boardZ = wallFront + BOARD_GAP + BOARD_T / 2;
    const cardZ = wallFront + BOARD_GAP + BOARD_T + 0.006;
    const slabDur = D - SLAB_AT;
    const slabTime = (u: number): number => SLAB_AT + u * slabDur;

    // The solid concrete slab, whose thickness and beveled edge show from any angle; it dissolves as the wall goes.
    const slabOutline: Vec2[] = [[-W, -H], [W, -H], [W, H], [-W, H]];
    fx.mesh({
      name: 'wall', size: 1, at: SLAB_AT, pos: [0, 0, yc], fallback: 'none',
      geometry: { kind: 'extrude', outline: slabOutline, depth: WALL_T, bevel: 0.018 },
      color: 'secondary', color2: 'accent', color3: 'core', rim: 0.45, emissive: 0.08,
      erode: (u) => gone(slabTime(u) / D),
    });

    // The concrete face with everything pressed into it, fixed upright on the slab's front.
    fx.shape(formFace, {
      name: 'wall', size, color: 'secondary', color2: 'accent', color3: 'core', alpha, glow: 0,
      pos: [0, yc, wallFront + 0.004], facing: 'upright',
      p: { ...wall, ...joints, depth: fx.p.depth, lines: fx.p.lines, knots, beam, shine: fx.p.shine },
    });
    // The cold joint where one pour met the next.
    fx.shape(pourSeam, {
      name: 'pourLine', size, color: 'core', color2: 'primary', color3: 'accent', alpha, glow: 0,
      pos: [0, yc, wallFront + 0.008], facing: 'upright',
      p: { born, gone, y: seamY, depth: fx.p.depth, wob: 1 },
    });

    // Board boundaries in board units, mapped onto the wall's width.
    const edge = (k: number): number => (k <= 0 ? 0 : k >= boards ? boards : k + (jit[k - 1] ?? 0));
    const xOf = (J: number): number => W * (2 * (J / boards) - 1);
    const delayDen = Math.max(0.001, 1 - 0.6 * stagger);
    const flightRise = 1.6 * H;
    const boardPlank = (i: number): { geometry: MeshSpec['geometry']; pos: Vec3; startT: number; dur: number; yaw: number } => {
      const xl = xOf(edge(i));
      const xr = xOf(edge(i + 1));
      const outline: Vec2[] = [[-BOARD_T / 2, -boardH / 2], [BOARD_T / 2, -boardH / 2], [BOARD_T / 2, boardH / 2], [-BOARD_T / 2, boardH / 2]];
      const geometry: MeshSpec['geometry'] = { kind: 'extrude', outline, depth: Math.max(0.02, xr - xl - 2 * gapWorld), bevel: 0.006 };
      const delay = (i / Math.max(1, boards - 1)) * 0.6 * stagger;
      const startT = stripTime(delay, D);
      const endT = stripTime(Math.min(1, delay + delayDen), D);
      return { geometry, pos: [(xl + xr) / 2, -boardZ, yc + boardY], startT, dur: Math.max(0.12, endT - startT), yaw: (i % 2 === 0 ? 1 : -1) * 1.1 };
    };
    const planks = Array.from({ length: boards }, (_, i) => boardPlank(i));

    // The timber boards' printed faces, over the planks, until each one is released.
    fx.shape(formBoards, {
      name: 'boards', size, color: 'primary', color2: 'accent', color3: 'core', alpha, glow: 0,
      pos: [0, yc, cardZ], facing: 'upright',
      p: { ...wall, ...joints, lines: fx.p.lines, knots, stagger, strip },
    });

    // A released board is hoisted up off the wall and swings about its vertical axis in space, turning its thickness
    // and its two broad faces to the light.
    for (const plank of planks) {
      fx.mesh({
        name: 'boards', geometry: plank.geometry, pos: plank.pos, size: 1, at: plank.startT, dur: plank.dur, fallback: 'none',
        lift: flightRise / plank.dur, rot: (u) => -UP + plank.yaw * u,
        color: 'primary', color2: 'accent', color3: 'core', rim: 0.38, emissive: 0.1,
        alpha: keys([0, 1], [0.7, 1], [1, 0]),
      });
    }

    // What shakes loose as the boards come away: splinters of timber, grit, and a breath of dust.
    const t0 = STRIP_FROM * D;
    const t1 = STRIP_TO * D;
    const amount = fx.p.debris * n;
    const shrink = keys([0, 0.4], [0.12, 1], [0.7, 0.85], [1, 0]);
    fx.sprites({
      name: 'splinters', sprite: 'shard', count: amount * 0.7, at: t0, emit: t1 - t0, life: [0.35, 0.7],
      from: { shape: 'box', w: 2 * W, h: 2 * H, at: [0, yc] }, dir: UP, spread: Math.PI * 1.4, speed: [0.3, 1.4], gravity: 5, drag: 0.4,
      flight: { from3d: { shape: 'sphere', at: [0, yc + 0.05, wallFront + 0.12], r: 0.8 * Math.min(W, H) }, tilt: 0.12, dragZ: 0.9 },
      depthOffset: (p) => (p.r[2] - 0.5) * 0.35 * p.u,
      size: [0.05, 0.1], aspect: [2, 4], sizeOver: shrink, alphaOver: fade(0.05, 0.3), rot: 'velocity', spin: [-6, 6], color: ['primary', 'secondary'],
    });
    fx.sprites({
      name: 'crumbs', sprite: 'mote', count: amount * 1.1, at: t0, emit: t1 - t0 + 0.2, life: [0.3, 0.6],
      from: { shape: 'box', w: 2 * W, h: 1.4 * H, at: [0, yc] }, dir: UP, spread: Math.PI * 1.6, speed: [0.1, 0.7], gravity: 3.5, drag: 0.8,
      flight: { from3d: { shape: 'sphere', at: [0, yc, wallFront + 0.1], r: 0.75 * Math.min(W, H) }, tilt: 0.1, dragZ: 0.8 },
      depthOffset: (p) => (p.r[2] - 0.5) * 0.3 * p.u,
      size: [0.03, 0.06], sizeOver: shrink, alphaOver: fade(0.05, 0.4), color: ['accent', 'secondary'],
    });
    fx.sprites({
      name: 'dust', sprite: 'puff', count: amount * 0.35, at: t0, emit: t1 - t0 + 0.3, life: [1, 1.6],
      from: { shape: 'box', w: 2 * W, h: 0.25, at: [0, 0] }, dir: UP, spread: 1.2, speed: [0.2, 0.8], gravity: -0.25, drag: 1.2,
      flight: { from3d: { shape: 'sphere', at: [0, 0.35, wallFront + 0.08], r: 0.45 * W }, tilt: 0.25, dragZ: 1.2 },
      depthOffset: (p) => (p.r[2] - 0.5) * 0.3 * p.u,
      size: [0.1, 0.2], sizeOver: keys([0, 0.3], [0.3, 1], [0.7, 0.9], [1, 0]), alphaOver: fade(0.15, 0.6), color: ['secondary', 'primary'], glow: 0.2,
    });

    // The low sun that rakes the face.
    fx.light({ name: 'light', at: BEAM_FROM * D, dur: (BEAM_TO - BEAM_FROM) * D, pos: [0, yc + 0.2], color: 'core', intensity: keys([0, 0], [0.25, 0.8], [0.75, 0.8], [1, 0]), radius: 2.5 * W });

    fx.sound('heavy', { at: 0.05, volume: 0.45 });
    fx.sound('whoosh', { at: t0 + 0.05, volume: 0.5 });
    fx.sound('hit', { at: t0 + 0.55 * (t1 - t0), volume: 0.5, pitch: 0.7 });
    fx.feel({ at: t0 + 0.4 * (t1 - t0), shake: 0.1 });
  },
});
