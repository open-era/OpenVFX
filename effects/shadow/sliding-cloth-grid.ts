import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { slidingClothGrid } from '../../shapes/sliding-cloth-grid.ts';

const TAU = Math.PI * 2;
const SPAN = 2.6;

type Param = 'cells' | 'panel' | 'travel' | 'sag' | 'fold' | 'thread' | 'line'
  | 'spread' | 'cast' | 'softness' | 'depth' | 'cycles';

function weave(fx: Fx<Param>, calm: boolean): void {
  const p = fx.p;
  const dur = fx.duration;
  const size = SPAN * Math.sqrt(fx.intensity);
  const slidePhase = fx.rand.range(0, TAU);
  const foldPhase = fx.rand.range(0, TAU * 2);
  const passes = Math.round(p.cycles!);
  const passesPerLoop = calm ? 1 : passes;
  const travel = (p.travel! / SPAN) * (calm ? 0.3 : 1);
  const sag = (p.sag! / SPAN) * (calm ? 0.6 : 1);
  const castUv = p.cast! / SPAN;
  const panel = p.panel!;
  const shared: Record<string, number | ((u: number) => number)> = {
    cells: Math.round(p.cells!),
    panelW: 0.58 * panel,
    panelH: 0.62 * panel,
    thread: p.thread! / SPAN,
    line: p.line! / SPAN,
    castX: castUv * 0.73,
    castY: castUv * 0.65,
    sag,
    fold: p.fold!,
    spread: p.spread! / SPAN,
    softness: p.softness! / SPAN,
    depth: p.depth!,
    slide: (u: number) => travel * Math.sin(TAU * passesPerLoop * u + slidePhase),
    phase: (u: number) => foldPhase + TAU * 2 * passesPerLoop * u,
  };
  const close = { size: keys([0, 1], [0.68, 0], [1, 0]) };
  const worldFacing = [0, 0, 1] as const;
  const meshLift = Math.max(0.14, p.cast! * 1.15);
  // Back to front: the lit stage grid, the grid shadow thrown on it, then the sliding mesh cloth.
  fx.shape(slidingClothGrid, {
    name: 'stageGrid', dur, size, glow: 0, close,
    facing: worldFacing, pos: [0, 0, -0.02],
    color: 'primary', color2: 'secondary', color3: 'accent',
    p: { ...shared, pass: 0 },
  });
  fx.shape(slidingClothGrid, {
    name: 'clothShadow', dur, size, glow: 0, close,
    facing: worldFacing, pos: [0, 0, 0.01],
    color: 'primary', color2: 'secondary', color3: 'accent',
    p: { ...shared, pass: 2 },
  });
  fx.shape(slidingClothGrid, {
    name: 'clothMesh', dur, size, glow: 0, close,
    facing: worldFacing, pos: [0, 0, meshLift],
    color: 'core', color2: 'secondary', color3: 'accent',
    p: { ...shared, pass: 1 },
  });
  fx.sound('wind', { loop: true, volume: 0.1 });
}

export default defineEffect({
  id: 'shadow.sliding-cloth-grid',
  title: 'Sliding cloth grid shadow',
  category: 'shadow',
  kind: 'shadow',
  objects: ['stageGrid', 'clothMesh'],
  use: 'Place over a lit stage grid to show a woven cloth mesh sliding across it and casting a moving grid shadow on its cells.',
  find: {
    en: ['sliding cloth grid shadow', 'sliding mesh cloth shadow', 'woven grid shadow on stage grid', 'moving lattice shadow', 'cloth grid shadow'],
    zh: ['滑动布格阴影', '移动网格布影', '舞台格栅上的布影', '滑动的织物格影'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: 2,
  release: 0.5,
  extent: SPAN,
  extentMax: SPAN,
  params: {
    cells: { default: 5, min: 3, max: 8, about: 'Number of grid cells across the lit stage panel and the cloth mesh.' },
    panel: { default: 1, min: 0.72, max: 1.05, about: 'Size of the hanging cloth panel against the lit grid.' },
    travel: { default: 0.4, min: 0.1, max: 0.46, about: 'Distance in units the cloth and its shadow slide to each side.' },
    sag: { default: 0.13, min: 0, max: 0.24, about: 'Depth of the rippling drape in the cloth threads, with 0 for a flat mesh.' },
    fold: { default: 2.4, min: 1.2, max: 4, about: 'Number of drape folds across the cloth.' },
    thread: { default: 0.055, min: 0.035, max: 0.095, about: 'Thickness of the woven cloth threads in units.' },
    line: { default: 0.042, min: 0.03, max: 0.075, about: 'Thickness of the bright grid lines on the lit stage panel.' },
    spread: { default: 0.05, min: 0.01, max: 0.1, about: 'How far the cast shadow lines widen beyond the cloth threads.' },
    cast: { default: 0.42, min: 0.1, max: 0.6, about: 'Distance the shadow is thrown down and right of the cloth.' },
    softness: { default: 0.17, min: 0.04, max: 0.28, about: 'Width of the shadow penumbra in soft light.' },
    depth: { default: 0.7, min: 0.28, max: 0.92, about: 'Darkness of the cast grid shadow.' },
    cycles: { default: 1, min: 1, max: 3, about: 'Number of slide passes each loop.' },
  },
  variants: {
    stageWash: {
      about: 'A broad, soft shadow of a wide mesh drifts across a warm amber stage grid.',
      colors: ['#ffb347', '#c2541c', '#7ce0ff'],
      params: { panel: 1.05, cells: 4, softness: 0.26, depth: 0.5, cast: 0.22, thread: 0.075, travel: 0.3 },
    },
    fineWeave: {
      about: 'A tight, fine cloth lattice slips quickly over a cool blue-green grid.',
      colors: ['#58e6c8', '#1f7a8c', '#ffe066'],
      params: { cells: 8, thread: 0.04, line: 0.032, spread: 0.035, fold: 3.2, cycles: 2 },
    },
    hardSunlight: {
      about: 'A small cloth throws a crisp, dark grid shadow far across a bright sunlit stage.',
      colors: ['#ffb43c', '#d9681c', '#4d7dff'],
      params: { panel: 0.78, cells: 4, cast: 0.58, softness: 0.05, depth: 0.9, spread: 0.06, travel: 0.2 },
    },
    bigDrape: {
      about: 'A large billowing cloth sweeps a wide, deep shadow slowly across the stage.',
      colors: ['#b98cff', '#5c3fbf', '#ff9f6e'],
      params: { panel: 1.05, sag: 0.24, fold: 3.8, travel: 0.46, depth: 0.78, cycles: 1 },
    },
  },
  build(fx) { weave(fx, false); },
  reduced(fx) { weave(fx, true); },
});
