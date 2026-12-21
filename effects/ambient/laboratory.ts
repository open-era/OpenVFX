import { bump, defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { focusCells, focusHaze, focusKnob } from '../../shapes/ambient-laboratory.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params =
  | 'turns' | 'turnArc' | 'hazeDepth' | 'cells' | 'cellSize' | 'lensGap' | 'radius' | 'knobSize' | 'wander' | 'ridges' | 'wisps';

/** One held breath. 2 s is a whole number of drawings at 12 and at 15 a second, so stepped themes loop exactly. */
const PERIOD = 2;
// Seconds the lens takes to grow open. The rim, glow and light start there.
const GROW = 0.3;
// Seconds the knob takes to bring the field from a smear into focus, from the play's start. The held state begins here.
const OPEN = 1.8;
// Seconds the ending takes after stop().
const RELEASE = 0.5;
// The cells' own radius inside their quad, and the rim's room: rings that reach the lens edge get a bigger quad so
// their glow is never cut into a square.
const LENS = 0.9;
const ROOM = 1.25;
// The share of each turn's time the knob spends turning; the rest it rests, while the haze comes away.
const TURNING = 0.55;
// Share of the focus the held state gives up and wins back, once a period, at a wander of 1.
const HUNT = 0.22;

/** How a standing part draws in over the release (e is 0 at the stop, 1 at its end): a small swell, then in to nothing. */
function closeIn(e: number): number {
  if (e < 0.12) return 1 + 0.05 * ease.out(e / 0.12);
  return 1.05 * (1 - ease.in(Math.min(1, (e - 0.12) / 0.7)));
}

/** Both versions share one builder; `calm` is the reduced-motion one: the field does not smear, the focus does not hunt. */
function make(fx: Fx<Params>, calm: boolean): void {
  const params = fx.p as Record<Params, number>;
  const R = params.radius;
  const center = R + 0.5 * params.knobSize;
  const glass = fx.rand.range(0.08, 0.13) * R;
  const rimPlane = { facing: 'upright', pos: [0, center, 0] } as const;
  const cellPlane = { facing: 'upright', pos: [0, center, -glass] } as const;
  const hazePlane = { facing: 'upright', pos: [0, center, glass] } as const;
  const n = Math.max(1, Math.round(fx.p.turns));
  const arc = fx.p.turnArc;
  const layers = Math.round(fx.p.hazeDepth);
  const wander = calm ? 0 : fx.p.wander;
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const k = Math.sqrt(fx.intensity);

  // The field is drawn in a quad a little bigger than the lens, so the lens edge and its glow have room.
  const quad = R / LENS;
  const inner = LENS * (1 - fx.p.lensGap);
  const knobR = 0.5 * fx.p.knobSize;
  const kc = (R + 0.55 * knobR) * Math.SQRT1_2;
  const knobAt: [number, number, number] = [kc, center - kc, 0.44 * knobR];
  const knobQuad = knobR / 0.8;
  // Flat styles draw bigger marks: fewer, bolder ridges on the knob, and thicker cell walls.
  const ridges = flat ? Math.max(6, Math.round(fx.p.ridges * 0.6)) : Math.round(fx.p.ridges);
  const wall = (soft ? 0.06 : 0.055 * chunk) * (R > 1 ? 1 : 1.2);
  const cellsP = { radius: inner, cells: Math.round(fx.p.cells), size: 0.4 * fx.p.cellSize, slide: calm ? 0 : 1, line: wall };
  const knobP = { bloom: 0.5, ridges, depth: (flat ? 0.05 : 0.06) * chunk, face: 0.62, pointer: flat ? 1.3 : 1 };
  const hazeP = { radius: inner, layers, width: 0.07 * Math.sqrt(chunk), sway: 0.1 };

  // ---- the opening: the knob turns n times, each one a little step, and with each the field comes further into focus
  // and a layer of haze is peeled away.
  /** How many steps the knob has made at the opening's age u, a whole number once a step is done. */
  const stepsAt = (u: number): number => {
    const s = Math.min(n, Math.max(0, ((u * OPEN - GROW) / (OPEN - GROW)) * n));
    if (s >= n) return n;
    const whole = Math.floor(s);
    return whole + ease.outCubic(Math.min(1, (s - whole) / TURNING));
  };
  const endAngle = -n * arc * TAU;
  const openAngle = (u: number): number => -stepsAt(u) * arc * TAU;
  const openFocus = (u: number): number => stepsAt(u) / n;
  const openPeel = (u: number): number => (layers * stepsAt(u)) / n;
  const grown = (u: number): number => {
    const t = u * OPEN;
    return t < GROW ? 0.3 + 0.7 * ease.outBack(t / GROW) : 1;
  };

  // ---- held, once a period: the knob rocks a touch and the focus hunts, a thin sheet of haze creeping back and peeling
  // away again. It is back where it began at the end of the period, so the loop closes.
  const dip = (u: number): number => 0.5 - 0.5 * Math.cos(TAU * u);
  const heldAngle = (u: number): number => endAngle - 0.5 * arc * TAU * Math.min(1, wander) * dip(u);
  const heldFocus = (u: number): number => 1 - HUNT * wander * dip(u);
  const heldPeel = (u: number): number => layers - Math.min(1, 0.6 * wander) * dip(u);

  // The lens rim: a brass ring, solid in the flat themes (thinning, never fading), a glowing one in soft ones.
  const rimWidth = Math.max(0.07 * chunk, pix ? 0.1 / (1.2 * R) : 0);
  const rim = (loop: boolean): void => {
    const timing = loop ? { at: GROW } : { loop: false, dur: GROW };
    const open = (u: number): number => (loop ? 1 : 0.3 + 0.7 * ease.outBack(u));
    if (flat) {
      fx.shape(solidRing, {
        name: 'rim', ...rimPlane, ...timing, size: (u) => quad * ROOM * open(u), color: 'gold', color2: 'secondary', glow: 0,
        p: { radius: LENS / ROOM, width: rimWidth * 1.3 },
        close: { size: closeIn },
      });
    } else {
      fx.shape(ring, {
        name: 'rim', ...rimPlane, ...timing, size: (u) => quad * ROOM * open(u), color: 'gold', color2: 'accent', glow: 0.8,
        p: { radius: LENS / ROOM, width: rimWidth * 0.8, bloom: 0.8 },
        close: { size: closeIn },
      });
    }
  };
  rim(false);
  rim(true);

  // The field of cells.
  fx.shape(focusCells, {
    name: 'cells', ...cellPlane, loop: false, dur: OPEN, size: (u) => quad * grown(u), color: 'primary', color2: 'accent', color3: 'secondary', glow: 0.5,
    p: { ...cellsP, focus: openFocus },
  });
  fx.shape(focusCells, {
    name: 'cells', ...cellPlane, at: OPEN, size: quad, color: 'primary', color2: 'accent', color3: 'secondary', glow: 0.5,
    p: { ...cellsP, focus: heldFocus }, close: { size: closeIn },
  });

  // The haze over the lens: sheets that peel away, each turn one.
  fx.shape(focusHaze, {
    name: 'haze', ...hazePlane, loop: false, dur: OPEN, size: (u) => quad * grown(u), color: 'secondary', color2: 'accent', glow: 0.4,
    p: { ...hazeP, peel: openPeel },
  });
  fx.shape(focusHaze, {
    name: 'haze', ...hazePlane, at: OPEN, size: quad, color: 'secondary', color2: 'accent', glow: 0.4,
    p: { ...hazeP, peel: heldPeel }, close: { size: closeIn },
  });

  // The dial sits on the front cap of a bevelled circular housing.
  const outline = Array.from({ length: 24 }, (_, i): [number, number] =>
    [0.89 * Math.cos(i * TAU / 24), 0.89 * Math.sin(i * TAU / 24)]);
  for (const held of [false, true]) {
    fx.mesh({ name: 'knob', ...(held ? { at: OPEN } : { loop: false, dur: OPEN }),
      geometry: { kind: 'extrude', outline, depth: 0.44, bevel: 0.055 },
      pos: [kc, -0.22 * knobR, center - kc],
      size: u => knobR * (held ? 1 : grown(u)), color: 'gold', color2: 'accent', color3: 'core',
      fallback: 'none', close: { size: closeIn } });
  }
  // The knob: it grows in, turns by steps, then rocks to and fro by a half step.
  fx.shape(focusKnob, {
    name: 'knob', loop: false, dur: OPEN, pos: knobAt, facing: 'upright', size: (u) => knobQuad * grown(u), rot: 0, color: 'gold', color2: 'core', color3: 'accent', glow: 0.15,
    p: { ...knobP, angle: openAngle },
  });
  fx.shape(focusKnob, {
    name: 'knob', at: OPEN, pos: knobAt, facing: 'upright', size: knobQuad, color: 'gold', color2: 'core', color3: 'accent', glow: 0.15,
    p: { ...knobP, angle: heldAngle },
    close: { size: closeIn, p: { angle: (e) => 1 - 0.4 * ease.out(e) } },
  });

  // A soft pool of light under the lens, breathing once a period; flat styles have no see-through paint to draw it with.
  if (soft) {
    fx.shape(glow, {
      name: 'bloom', ...cellPlane, at: GROW, size: quad * 1.3, color: 'primary', color2: 'accent', glow: 1,
      alpha: (u) => 0.16 + 0.12 * Math.sin(Math.PI * u), p: { power: 1.7 },
      close: { alpha: fall(0, ease.out) },
    });
  }

  // Haze coming away: wisps leave the lens while the knob turns, a few more each period, and a last handful at the end.
  const wispSize = keys([0, 0.4], [0.3, 1], [1, pix ? 0.1 : 0.3]);
  const wisp = {
    depthOffset: (p: { r: readonly number[]; u: number }) => glass + R * (p.r[3]! - 0.35) * p.u,
    sprite: 'puff', from: { shape: 'ring', r: R * 0.75, at: [0, center] }, size: [0.1, 0.2] as [number, number], sizeOver: wispSize, color: ['core', 'accent'] as const,
    glow: 0.5, aspect: [1, 1.6] as [number, number],
  } as const;
  fx.sprites({
    ...wisp, name: 'wisps', loop: false, at: GROW, dur: OPEN - GROW, rate: fx.p.wisps * k, life: [0.5, 0.9], speed: [0.4 * R, 0.9 * R], drag: 1.2,
    alphaOver: pix ? undefined : fade(0.15, 0.5), wobble: { amp: 0.06, freq: 1.1 },
  });
  fx.sprites({
    ...wisp, name: 'wisps', at: OPEN, rate: 0.35 * fx.p.wisps * wander * k, life: [0.6, 1], speed: [0.3 * R, 0.7 * R], drag: 1.2,
    alphaOver: pix ? undefined : fade(0.15, 0.5), wobble: { amp: 0.06, freq: 1.1 },
    close: { size: keys([0, 1], [0.35, 0]) },
  });
  fx.sprites({
    ...wisp, name: 'wisps', when: 'stop', count: 0.6 * fx.p.wisps * k, emit: 0.1, life: [0.22, 0.3], speed: [0.9 * R, 1.6 * R], drag: 2,
    sizeOver: keys([0, 1], [0.6, 0.8], [1, 0]),
  });

  // Glints on the cells as they snap into focus: at the opening's end, and now and then while it holds.
  fx.sprites({
    name: 'glints', loop: false, at: OPEN - 0.15, count: 7 * k, emit: 0.15, life: [0.25, 0.4], sprite: 'flare', from: { shape: 'disc', r: R * 0.8, at: [0, center] }, depthOffset: p => glass * (p.r[3] - 1),
    speed: [0, 0.3], size: [0.07, 0.13], sizeOver: bump(0.3), alphaOver: pix ? undefined : bump(0.3), spin: [-2, 2], color: ['core', 'primary'], glow: 1,
  });
  fx.sprites({
    name: 'glints', at: OPEN, rate: 1.5 * k, life: [0.3, 0.5], sprite: 'flare', from: { shape: 'disc', r: R * 0.8, at: [0, center] }, depthOffset: p => glass * (p.r[3] - 1), speed: 0, size: [0.06, 0.11],
    sizeOver: bump(0.4), alphaOver: pix ? undefined : bump(0.4), spin: [-2, 2], color: ['core', 'secondary'], glow: 1, close: { size: keys([0, 1], [0.4, 0]) },
  });

  fx.light({ name: 'light', pos: [0, center], at: GROW, color: 'primary', intensity: (u) => 0.35 + 0.25 * Math.sin(Math.PI * u), radius: 2.5 * R + 1 });

  fx.sound('sweep', { volume: 0.5 });
  fx.sound('sparkle', { at: OPEN - 0.1, volume: 0.45 });
  fx.sound('pop', { when: 'stop', volume: 0.5 });
}

export default defineEffect({
  id: 'ambient.laboratory',
  title: 'Slow focus knob',
  category: 'ambient',
  kind: 'orbit', objects: ['knob'],
  use: 'A microscope or lab bench scene: a brass focus knob turns step by step while a smear of pale cells sharpens into crisp outlines and a veil of haze peels off. Play it on the lens or the bench and stop it when the player leaves.',
  find: {
    en: ['focus knob', 'microscope', 'laboratory', 'lab bench', 'cells', 'blur to sharp', 'rack focus', 'petri dish', 'slide', 'lens', 'science'],
    zh: ['对焦旋钮', '显微镜', '实验室', '细胞', '模糊变清晰', '调焦', '培养皿', '科学'],
  },
  events: ['objective', 'ui.target'],
  source: 'laboratory/slow-focus-knob',
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: GROW,
  extent: 1.9,
  center: [0.2, 1.5],
  extentMax: 3.1,
  params: {
    turns: { default: 4, min: 2, max: 8, about: 'Steps the knob turns to bring the cells into focus; more steps is slower and gentler. Rounded to a whole number.' },
    turnArc: { default: 0.12, min: 0.05, max: 0.4, about: 'Part of a full turn the knob makes in each step: 0.05 a nudge, 0.4 a wide twist.' },
    hazeDepth: { default: 3, min: 0, max: 6, about: 'Layers of haze over the lens that the turns peel away; 0 for none. Rounded to a whole number.' },
    cells: { default: 4, min: 3, max: 7, about: 'Cells across the lens: 3 a few big ones, 7 a crowd of small ones. Rounded to a whole number.' },
    cellSize: { default: 1, min: 0.6, max: 1.4, about: 'Size of each cell, as a share of its space: 0.6 small and apart, 1.4 crowded.' },
    lensGap: { default: 0.1, min: 0, max: 0.3, about: 'Gap between the brass rim of the lens and the cells; 0 puts the cells right up to the rim.' },
    radius: { default: 1.2, min: 0.7, max: 1.9, about: 'Radius of the lens in units; 1.2 is a lens two characters wide.' },
    knobSize: { default: 1, min: 0.5, max: 1.6, about: 'Size of the brass focus knob, as a share of its usual size.' },
    wander: { default: 1, min: 0, max: 1.6, about: 'How far the focus drifts and is won back each period once sharp, with the knob rocking; 0 holds it still.' },
    ridges: { default: 14, min: 8, max: 24, about: 'Knurled ridges round the knob. Rounded to a whole number.' },
    wisps: { default: 10, min: 0, max: 30, about: 'Wisps of haze per second leaving the lens while the knob turns; 0 for none.' },
  },
  variants: {
    stained: {
      about: 'A stained slide: violet cells with pink nuclei under a lilac haze, packed close.',
      colors: ['#a64dff', '#ff5fb0', '#ffd0f0', '#7a3cff'], params: { cells: 6, cellSize: 1.2, hazeDepth: 2 },
    },
    algae: {
      about: 'A green pond sample: many small cells, a thin haze and a lively focus.',
      colors: ['#5ed44a', '#2f9e44', '#eaffb0', '#c7f542'], params: { cells: 7, cellSize: 0.8, hazeDepth: 1, wander: 1.4 },
    },
    mini: {
      about: 'A pocket loupe: a small lens with a small knob that focuses in two quick nudges.',
      params: { radius: 0.8, knobSize: 0.6, turns: 2, cells: 3, hazeDepth: 1, wisps: 4 }, volume: 0.7,
    },
    slow: {
      about: 'A patient old scope: eight tiny turns, five sheets of haze, a long unhurried focus.',
      params: { turns: 8, turnArc: 0.07, hazeDepth: 5, wisps: 18 }, speed: 0.75,
    },
    clear: {
      about: 'A clean lens with no haze at all, one wide twist and a held, steady focus.',
      params: { turns: 2, turnArc: 0.3, hazeDepth: 0, wisps: 0, wander: 0 }, parts: { haze: { off: true }, wisps: { off: true } },
    },
    depthDrift: {
      about: 'A bare microscope field with no knob: deep haze and a wide focus that keeps drifting blurry and sharp again.',
      params: { turns: 6, turnArc: 0.05, hazeDepth: 6, wander: 1.6, radius: 1.6, cells: 5, wisps: 22 }, parts: { knob: { off: true } }, speed: 0.8,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
