import { defineEffect, ease, fall, fade, keys, bump } from '../../core/index.ts';
import type { Vec2 } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { logSaw, logTrunk, logWedge } from '../../shapes/nature-logging.ts';

type Params = 'trunkSize' | 'notchDepth' | 'wedgeAngle' | 'sawStrokes' | 'popForce' | 'sawdust' | 'splinters' | 'bark';

const DURATION = 1.5;
/** Seconds each stage starts: the trunk is in, the sloping cut, the flat cut, the saw leaves, the wedge pops. */
const CUT_UP = 0.12;
const CUT_FLAT = 0.5;
const CUT_END = 0.8;
const POP = 0.86;
const EXIT = 0.94;
/** Seconds the wedge flies and the trunk lingers before it goes. */
const FLIGHT = 0.5;
const GONE = 1.28;
/** Half the trunk's width and the flat cut's height in the shapes' own units (shapes/nature-logging.ts). */
const HALF = 0.42;
const FLOOR_Y = -0.05;

const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));
const smooth = (x: number): number => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};

export default defineEffect({
  id: 'nature.logging-forestry',
  title: 'Face cut wedge',
  kind: 'debris',
  category: 'nature',
  use: 'A lumberjack\'s saw cuts a notch into a trunk and the wedge pops out, leaving a pale pocket; play it on a tree in a felling or forestry scene.',
  find: {
    en: ['face cut', 'notch', 'felling', 'logging', 'chop tree', 'saw wood', 'wedge', 'lumberjack', 'tree cutting', 'forestry'],
    zh: ['伐木', '锯木', '砍树', '树干缺口', '楔形', '林业', '砍伐'],
  },
  events: ['break.wood'],
  timing: 'once',
  duration: DURATION,
  extent: 3.4,
  center: [1, 1.44],
  extentMax: 6.2,
  params: {
    trunkSize: { default: 2, min: 1, max: 2.6, about: 'Size of the trunk in units: its half-length, so 2 is a trunk about one and a half characters wide.' },
    notchDepth: { default: 0.55, min: 0.25, max: 0.8, about: 'How deep the notch bites, as a share of the trunk\'s width.' },
    wedgeAngle: { default: 45, min: 20, max: 60, about: 'How steeply the upper cut slopes above the flat cut, in degrees: a wider angle opens a taller wedge.' },
    sawStrokes: { default: 6, min: 3, max: 12, about: 'Strokes the saw makes along each cut. Rounded to a whole number.' },
    popForce: { default: 1, min: 0.5, max: 2, about: 'How hard the wedge pops out: how far it flies and how fast it spins.' },
    sawdust: { default: 24, min: 0, max: 48, about: 'Sawdust thrown up by the saw while it cuts; 0 for none.' },
    splinters: { default: 12, min: 0, max: 30, about: 'Splinters that burst from the pocket as the wedge comes free; 0 for none.' },
    bark: { default: 1, min: 0, max: 1.5, about: 'How rough the bark is: 0 leaves it smooth, 1.5 deeply grooved, with growth rings in the pocket.' },
  },
  variants: {
    giant: {
      about: 'An old giant: a huge trunk, a deep wide notch, long slow strokes and a heavy thump when the wedge lands.',
      params: { trunkSize: 2.6, notchDepth: 0.65, wedgeAngle: 55, sawStrokes: 9, sawdust: 40, popForce: 1.4 }, shake: 1.6, pitch: 0.8,
    },
    sapling: {
      about: 'A young tree: a slim trunk, a shallow narrow notch and only a few quick strokes.',
      params: { trunkSize: 1.2, notchDepth: 0.35, wedgeAngle: 28, sawStrokes: 4, sawdust: 10, splinters: 5, bark: 0.3 }, speed: 1.2,
    },
    birch: {
      about: 'A pale birch: white bark with dark marks and a creamy pocket.',
      colors: ['#f0e0b0', '#f3f1e8', '#2b2b2b', '#fffdf2'], params: { bark: 0.7, wedgeAngle: 35 },
    },
    cedar: {
      about: 'A red cedar: rich red wood, a deep pocket and a burst of splinters.',
      colors: ['#e8743a', '#6a2418', '#ffb26b', '#ffe6c9'], params: { notchDepth: 0.62, splinters: 24, bark: 1.4 },
    },
  },
  build(fx) {
    const { trunkSize: S, sawStrokes, notchDepth: depth, wedgeAngle, popForce, sawdust, splinters, bark } = fx.p as Record<Params, number>;
    const strokes = Math.max(1, Math.round(sawStrokes));
    const thickness = 0.54;
    const face = (thickness / 2 + 0.004) * S;
    const scatter = S * fx.rand.range(0.38, 0.57);
    const chunk = fx.look.chunk;
    const flat = fx.look.solid > 0;
    const soft = fx.look.edge > 0.2;
    // The notch, in the shapes' units: how far in it goes, how high its sloping cut climbs, and its three corners.
    const apex = HALF - depth * 2 * HALF;
    const len = HALF - apex;
    const rise = Math.min(0.58, len * Math.tan((wedgeAngle * Math.PI) / 180));
    const A: Vec2 = [HALF, FLOOR_Y + rise];
    const B: Vec2 = [HALF, FLOOR_Y];
    const C: Vec2 = [apex, FLOOR_Y];
    const height = 0.72 * S;
    // The flat mesh projection looks down 30 degrees; set the trunk back so its centre
    // projects to the same height as the cut artwork while the foot stays on the floor.
    const back = height * (2 - Math.sqrt(3));
    const toUnits = (p: Vec2): Vec2 => [p[0] * S, height + p[1] * S];
    const along = (a: Vec2, b: Vec2, f: number): Vec2 => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
    const slopeAngle = Math.atan2(rise, len);

    // How far each cut has gone: the sloping one first, then the flat one.
    const cutOf = (t: number, from: number, to: number): number => ease.inOut(clamp01((t - from) / (to - from)));
    const cutU = (t: number): number => cutOf(t, CUT_UP, CUT_FLAT - 0.04);
    const cutL = (t: number): number => cutOf(t, CUT_FLAT + 0.06, CUT_END);

    // The saw: its tip rides the front of the cut, sliding back and forth along it; between the cuts it lifts out and
    // moves to the foot of the flat cut; at the end it draws back out of the notch.
    const sawHalf = 0.8 * S;
    const stroke = (t: number, from: number, to: number): number => 0.5 + 0.5 * Math.sin(Math.PI * 2 * strokes * ((t - from) / (to - from)));
    const pose = (t: number): { tip: Vec2; a: number } => {
      const out = (a: number): Vec2 => [Math.cos(a), Math.sin(a)];
      if (t < CUT_FLAT) {
        const d = out(slopeAngle);
        const f = along(A, C, cutU(t));
        const k = 0.17 * len * stroke(t, CUT_UP, CUT_FLAT);
        return { tip: [f[0] + d[0] * k, f[1] + d[1] * k], a: slopeAngle };
      }
      if (t < CUT_FLAT + 0.06) {
        const w = smooth((t - CUT_FLAT) / 0.06);
        const from = along(A, C, 1);
        const lift = 0.32 * Math.sin(Math.PI * w);
        return { tip: [from[0] + (B[0] + 0.12 - from[0]) * w, from[1] + (B[1] - from[1]) * w + lift], a: slopeAngle * (1 - w) };
      }
      if (t < CUT_END) {
        const f = along(B, C, cutL(t));
        const k = 0.17 * len * stroke(t, CUT_FLAT + 0.06, CUT_END);
        return { tip: [f[0] + k, f[1]], a: 0 };
      }
      const w = smooth((t - CUT_END) / (EXIT - CUT_END));
      return { tip: [C[0] + (HALF + 0.9 - C[0]) * w, FLOOR_Y], a: 0 };
    };
    const sawScale = (t: number): number => smooth((t - (CUT_UP - 0.06)) / 0.06) * (1 - smooth((t - (EXIT - 0.06)) / 0.06));
    const sawAt = (u: number): { c: Vec2; a: number } => {
      const t = u * DURATION;
      const { tip, a } = pose(t);
      // The blade's tip stays on the cut while the saw grows and shrinks about its middle.
      const reach = 0.9 * 0.8 * sawScale(t);
      return { c: toUnits([tip[0] + Math.cos(a) * reach, tip[1] + Math.sin(a) * reach]), a };
    };

    // The trunk grows in, stands with its notch, then shrinks away.
    const standing = (u: number): number => {
      const t = u * DURATION;
      return (0.85 + 0.15 * smooth(t / 0.1)) * (1 - smooth((t - GONE) / (DURATION - GONE)));
    };
    const surface = { apex, rise, floorY: FLOOR_Y, bark, kerf: 0.022 * chunk,
      cutU: (u: number) => cutU(u * DURATION), cutL: (u: number) => cutL(u * DURATION),
      pop: (u: number) => (u * DURATION >= POP ? 1 : 0) };
    const trunkSize = (u: number) => S * standing(u);
    const wood = { color: 'secondary', color2: 'core', color3: 'accent' } as const;
    // Leave the cut open through the solid. A separate plug fills it until the saw releases it.
    fx.mesh({
      name: 'trunk', size: trunkSize, pos: [0, back, height], color: 'secondary', color2: 'accent', color3: 'core',
      geometry: { kind: 'extrude', depth: thickness, bevel: 0.012, outline: [
        [-HALF, -0.68], [-0.38, -0.72], [0.38, -0.72], [HALF, -0.68], B, C, A,
        [HALF, 0.68], [0.38, 0.72], [-0.38, 0.72], [-HALF, 0.68],
      ] },
      fallback: 'none',
    });
    fx.mesh({
      name: 'trunk', dur: POP, pos: [0, back, height], size: u => trunkSize(u * POP / DURATION),
      geometry: { kind: 'extrude', depth: thickness, outline: [B, C, A] },
      color: 'secondary', color2: 'accent', color3: 'core', fallback: 'none',
    });
    fx.shape(logTrunk, {
      name: 'trunk', size: trunkSize, ...wood, glow: 0.4, facing: 'upright',
      pos: u => [0, height, face * standing(u) - back], p: surface,
    });
    const remaining = (u: number) => (POP + u * (DURATION - POP)) / DURATION;
    fx.shape(logTrunk, {
      name: 'trunk', at: POP, size: u => trunkSize(remaining(u)),
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.4, facing: 'upright',
      pos: u => [0, height, -back - 0.5 * face * standing(remaining(u))],
      p: { apex, rise, floorY: FLOOR_Y, bark, pop: 1, pocketOnly: 1 },
    });

    // The wedge comes free where it sat: up and out along the fall, turning, then sinks away.
    const flightX = 1.25 * popForce * (S / 2);
    const turn = 3.4 * popForce;
    const travel = (w: number) => flightX * (1 - Math.exp(-4.2 * w * FLIGHT)) / (1 - Math.exp(-4.2 * FLIGHT)) * 0.9;
    const wedgeSize = (w: number) => S * (1 - smooth((w - 0.78) / 0.22));
    const mid: Vec2 = [apex + len * 0.62, FLOOR_Y + rise * 0.28];
    const local = ([x, y]: Vec2): Vec2 => [x - mid[0], y - mid[1]];
    const toss = fx.rand.range(0.17, 0.32);
    const flying = { name: 'wedge', at: POP, dur: FLIGHT, loop: false, size: wedgeSize, alpha: fall(0.78, ease.out) };
    fx.mesh({
      ...flying, geometry: { kind: 'extrude', depth: thickness, outline: [local(B), local(C), local(A)] },
      color: 'secondary', color2: 'core', color3: 'accent', pos: [mid[0] * S, back, height + mid[1] * S],
      radius: w => travel(w) / Math.cos(toss), rot: -toss, tilt: w => turn * w * FLIGHT,
      lift: 0.85 * S, gravity: 3.3 * S, fallback: 'none',
    });
    // The textured front matches the turning prism, including its shrinking offset from the pivot.
    fx.shape(logWedge, {
      ...flying, ...wood, glow: 0.4, facing: [-Math.sin(toss), 0, Math.cos(toss)],
      pos: w => {
        const t = w * FLIGHT;
        const inset = face * wedgeSize(w) / S;
        const x = travel(w) + mid[0] * S + fx.look.wind * t * t / 2;
        const y = height + mid[1] * S + (S / 2) * (1.7 * t - 3.3 * fx.look.gravity * t * t);
        const z = travel(w) * Math.tan(toss) - back;
        const dx = mid[0] * wedgeSize(w);
        return [x - dx * Math.cos(toss) - inset * Math.sin(toss), y - mid[1] * wedgeSize(w),
          z - dx * Math.sin(toss) + inset * Math.cos(toss)];
      },
      p: { apex, rise, floorY: FLOOR_Y, bark, turn: w => -turn * w * FLIGHT },
    });

    fx.shape(logSaw, {
      name: 'saw', at: CUT_UP - 0.06, dur: EXIT - CUT_UP + 0.06, loop: false,
      size: (w) => sawHalf * sawScale(CUT_UP - 0.06 + w * (EXIT - CUT_UP + 0.06)),
      facing: 'upright', pos: w => [...sawAt((CUT_UP - 0.06 + w * (EXIT - CUT_UP + 0.06)) / DURATION).c, face - back +0.02 * S],
      rot: (w) => sawAt((CUT_UP - 0.06 + w * (EXIT - CUT_UP + 0.06)) / DURATION).a,
      color: 'primary', color2: 'accent', color3: 'secondary', glow: 0.5, p: { teeth: 14 },
    });

    // Sawdust: thrown from along each cut while the saw bites, falling under the game's gravity.
    const dustAt = (a: Vec2, b: Vec2): { shape: 'line'; from: Vec2; to: Vec2 } => ({ shape: 'line', from: toUnits(a), to: toUnits(along(a, b, 0.85)) });
    fx.sprites({
      name: 'sawdust', at: CUT_UP, sprite: 'mote', depthOffset: p => face - back +(p.r[3] - 0.5) * scatter * p.u, count: sawdust * 0.6 * fx.intensity, emit: CUT_FLAT - CUT_UP - 0.04, life: [0.4, 0.75],
      from: dustAt(A, C), dir: -0.5, spread: 1.1, speed: [0.5, 1.6], gravity: 5, drag: 0.6, size: [0.035, 0.07],
      sizeOver: keys([0, 1], [0.7, 0.9], [1, 0]), color: ['primary', 'core', 'accent'], glow: 0.7,
    });
    fx.sprites({
      name: 'sawdust', at: CUT_FLAT + 0.06, sprite: 'mote', depthOffset: p => face - back +(p.r[3] - 0.5) * scatter * p.u, count: sawdust * 0.4 * fx.intensity, emit: CUT_END - CUT_FLAT - 0.06, life: [0.4, 0.75],
      from: dustAt(B, C), dir: -0.6, spread: 1.1, speed: [0.5, 1.6], gravity: 5, drag: 0.6, size: [0.035, 0.07],
      sizeOver: keys([0, 1], [0.7, 0.9], [1, 0]), color: ['primary', 'core', 'accent'], glow: 0.7,
    });

    // The pocket's middle, in units: where the burst and the glow start.
    const pocket = toUnits([apex + len * 0.55, FLOOR_Y + rise * 0.3]);
    const k = Math.sqrt(fx.intensity);
    fx.sprites({
      name: 'splinters', at: POP, sprite: 'shard', count: splinters * k, emit: 0.03, life: [0.35, 0.6],
      depthOffset: p => -back + (p.r[3] - 0.5) * (thickness * S + scatter * p.u * popForce),
      from: { shape: 'line', from: toUnits([HALF - 0.05, FLOOR_Y]), to: toUnits([HALF - 0.05, FLOOR_Y + rise]) }, dir: 0.2, spread: 1.5,
      speed: [(1.5 * S) / 2 * popForce, (4 * S) / 2 * popForce], gravity: 7, drag: 1.2,
      size: [0.05, 0.1], aspect: [1.4, 2.6], sizeOver: fall(0.3), color: ['secondary', 'primary', 'accent'], glow: 0.5,
    });
    fx.sprites({
      name: 'dust', at: POP, sprite: 'puff', count: 5 * k, emit: 0.05, life: [0.4, 0.65],
      depthOffset: p => -back + (p.r[3] - 0.5) * (thickness * S + scatter * p.u),
      from: { shape: 'line', from: toUnits([HALF, FLOOR_Y]), to: toUnits([HALF, FLOOR_Y + rise]) }, dir: 0.5, spread: 1.2, speed: [0.5, 1.2], drag: 2, gravity: -0.6,
      size: [0.18, 0.3], sizeOver: bump(0.35), alphaOver: flat ? undefined : fade(0.15, 0.7), color: ['core', 'primary'], glow: 0.4,
    });
    if (soft) {
      fx.shape(glow, {
        name: 'pocket', at: POP, dur: 0.45, loop: false, pos: pocket, size: 0.7 * S, color: 'primary', color2: 'core', glow: 1,
        alpha: (w) => 0.6 * bump(0.15)(w), p: { power: 1.4 },
      });
    }
    fx.light({ name: 'light', at: POP, dur: 0.4, pos: pocket, color: 'primary', intensity: keys([0, 0], [0.12, 1], [1, 0]), radius: 2.2 * S });

    fx.sound('sweep', { at: CUT_UP, volume: 0.45 });
    fx.sound('hit', { at: POP, volume: 0.7 });
    fx.feel({ at: POP, shake: 0.14 });
  },
});
