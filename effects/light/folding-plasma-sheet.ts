import { defineEffect, keys } from '../../core/index.ts';
import type { Vec3 } from '../../core/index.ts';
import { plasmaFold } from '../../shapes/folding-plasma-sheet.ts';

/** The folding sheet stands upright in the scene, facing the viewer slightly from its left and leaning back. */
const SHEET_FACING: Vec3 = [-0.2, 0.32, 1];
/** Depth of the three passes through the sheet, in sheet half-spans: membrane behind, field lines mid, rims front. */
const PASS_Z = [-0.055, 0, 0.05] as const;

function pass3d(pass: number, size: number) {
  return {
    facing: [SHEET_FACING[0]! + pass * 0.03, SHEET_FACING[1]! + pass * 0.015, SHEET_FACING[2]!] as Vec3,
    // Every pass keeps its own plane in space and breathes through it as the fold passes.
    pos: (u: number): Vec3 => [0, 0, size * (PASS_Z[pass]! + 0.04 * Math.sin(Math.PI * 2 * u + pass * 0.9))],
  };
}

function layers(span: number, depth: number, bend: number, turns: number, lines: number,
  weight: number, surge: number, seed: number, strength: number, calm: boolean) {
  const size = span * Math.sqrt(strength);
  const phase = (u: number) => seed * Math.PI * 2 + (calm ? 0.065 * Math.sin(u * Math.PI * 2)
    : Math.PI * 2 * u + surge * Math.sin(u * Math.PI * 2));
  const common = { size, close: { size: keys([0, 1], [0.14, 0.93], [0.7, 0]) } };
  const p = { phase, bend, turns, lines, weight, depth };
  return [
    { ...common, ...pass3d(0, size), name: 'membrane', color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.21, p: { ...p, pass: 0 } },
    { ...common, ...pass3d(1, size), name: 'fieldLines', color: 'accent', color2: 'primary', color3: 'core', glow: 0.78, p: { ...p, pass: 1 } },
    { ...common, ...pass3d(2, size), name: 'rims', color: 'accent', color2: 'secondary', color3: 'core', glow: 0.68, p: { ...p, pass: 2 } },
  ] as const;
}

export default defineEffect({
  id: 'light.folding-plasma-sheet',
  title: 'Folding plasma sheet',
  category: 'light',
  use: 'Centre this folding sheet of luminous field lines across a live energy barrier or magnetic rift.',
  find: {
    en: ['folding plasma sheet with lines', 'twisting plasma membrane', 'magnetic field lines', 'rippling energy curtain', 'folded light ribbon'],
    zh: ['带有磁力线的折叠等离子体薄片', '扭动的等离子光幕', '磁场线', '能量屏障', '翻卷光带'],
  },
  events: ['shield.on'],
  elemental: true,
  timing: 'loop',
  duration: 4,
  release: 0.6,
  extent: 2.6,
  extentMax: 3.5,
  kind: 'deform',
  objects: [],
  params: {
    span: { default: 2.6, min: 1.6, max: 3.5, about: 'Set the half-span of the entire energy field in units.' },
    depth: { default: 0.38, min: 0.23, max: 0.44, about: 'Spread the two rims apart on the open faces.' },
    bend: { default: 0.27, min: 0.12, max: 0.33, about: 'Lift the crests of the travelling wave.' },
    turns: { default: 1.25, min: 0.6, max: 2.1, about: 'Twist the surface through this many full turns.' },
    lines: { default: 6, min: 3, max: 10, about: 'How many magnetic lines thread the sheet.' },
    weight: { default: 1, min: 0.65, max: 1.6, about: 'Thicken the field lines and luminous edges together.' },
    surge: { default: 0.35, min: 0.05, max: 0.85, about: 'Speed up the passing folds and slow their return within each cycle.' },
  },
  variants: {
    solarFlare: { about: 'A broad copper flare turns slowly along a solar limb.', colors: ['#ff832e', '#a12348', '#ffd152'], speed: 0.68, params: { turns: 0.7, depth: 0.44, lines: 4 } },
    fluxRope: { about: 'Fine electric strands coil tightly inside a narrow magnetic rope.', params: { depth: 0.24, turns: 2, lines: 8, bend: 0.15 }, speed: 1.27, colors: ['#28ccff', '#4346bc', '#91ffe7'] },
    openCircuit: { about: 'Bare field lines trace an exposed current without the plasma between them.', parts: { membrane: { off: true } }, params: { weight: 1.5, lines: 5, bend: 0.32 } },
    poleFlip: { about: 'The magnetic arcs and their plasma fold sweep backwards, as if the field poles have just swapped.', reverse: true, colors: ['#58e6ff', '#1d2ea8', '#ff5fa2'], params: { surge: 0.7, turns: 1.6, bend: 0.3 }, speed: 1.15 },
  },
  build(fx) {
    const { span, depth, bend, turns, lines, weight, surge } = fx.p;
    for (const spec of layers(span, depth, bend, turns, lines, weight, surge, fx.rand.next(), fx.intensity, false)) {
      fx.shape(plasmaFold, spec);
    }
    fx.sound('shield', { volume: 0.35 });
    fx.sound('whoosh', { when: 'stop', volume: 0.24 });
  },
  reduced(fx) {
    const { span, depth, bend, turns, lines, weight, surge } = fx.p;
    for (const spec of layers(span, depth, bend, turns, lines, weight, surge, fx.rand.next(), fx.intensity, true)) {
      fx.shape(plasmaFold, spec);
    }
    fx.sound('shield', { volume: 0.35 });
    fx.sound('whoosh', { when: 'stop', volume: 0.24 });
  },
});
