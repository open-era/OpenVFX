import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import {
  diagramEdge,
  diagramFrame,
  diagramGrid,
  diagramLabels,
  diagramLinks,
  diagramNodes,
} from '../../shapes/diagram-wipe.ts';

type Params = 'width' | 'nodes' | 'cells' | 'line' | 'feather' | 'tempo' | 'pop' | 'dash';

const DURATION = 2;
// Timeline in normalized layer time: the wipe starts just inside the play and sweeps to the far edge, the diagram holds,
// then the whole panel shrinks away cleanly before the end (flat themes shrink shapes by size, never by a ghostly fade).
const WIPE_START = 0.06;
const WIPE_FULL = 1.08;
const HOLD_END = 0.8;
const CLEAR_END = 0.9;

/**
 * Shared builder for the full and reduced-motion builds. A left-to-right wipe edge reveals a drafting schematic: faint
 * grid, panel frame, connector arrows, flow nodes, caption bars and the scan bar itself. Each layer shares the same panel
 * coordinates and the same wipe curve, so the reveal is cut exactly on the edge.
 */
function make(fx: Fx<Params>, calm: boolean): void {
  const { width, nodes, cells, line, feather, tempo, pop, dash } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const half = width * k;
  const count = Math.max(2, Math.round(nodes));
  const gridCells = Math.max(2, Math.round(cells));
  // Seeded variation: a slightly staggered flow line and a shifted grid phase, so every play is drawn a little differently.
  const stagger = fx.rand.range(-1, 1);
  const shift = fx.rand.next();
  const dur = fx.duration;

  // Wipe front position in panel coordinates (-WIPE_FULL off the left edge to +WIPE_FULL off the right edge).
  const wipeAt = (u: number): number => {
    if (calm) return 1.12;
    const pr = clamp01((u - WIPE_START) / Math.max(tempo, 0.05));
    const eased = 0.82 * pr + 0.18 * ease.smooth(pr);
    return -WIPE_FULL + 2 * WIPE_FULL * eased;
  };
  const shrink = (u: number): number => {
    if (u <= HOLD_END) return 1;
    if (u >= CLEAR_END) return 0;
    return 1 - ease.smooth((u - HOLD_END) / (CLEAR_END - HOLD_END));
  };
  // Reduced motion: no sweeping edge, the finished panel simply opens up from its centre.
  const grow = (u: number): number => (calm ? ease.outCubic(clamp01(u / 0.16)) : 1);
  const size = (u: number): number => half * shrink(u) * grow(u);

  fx.shape(diagramGrid, {
    name: 'grid', dur, size, color: 'secondary', color2: 'accent', glow: 0.1,
    p: { wipe: wipeAt, feather, cells: gridCells, line, shift },
  });
  fx.shape(diagramFrame, {
    name: 'frame', dur, size, color: 'secondary', color2: 'accent', color3: 'primary', glow: 0.24,
    p: { wipe: wipeAt, feather, line },
  });
  fx.shape(diagramLinks, {
    name: 'links', dur, size, color: 'primary', color2: 'accent', color3: 'core', glow: 0.32,
    p: { wipe: wipeAt, feather, nodes: count, line, dash, stagger, shift },
  });
  fx.shape(diagramNodes, {
    name: 'nodes', dur, size, color: 'primary', color2: 'secondary', color3: 'core', glow: 0.3,
    p: { wipe: wipeAt, feather, nodes: count, line, pop, stagger },
  });
  fx.shape(diagramLabels, {
    name: 'labels', dur, size, color: 'accent', color2: 'primary', glow: 0.2,
    p: { wipe: wipeAt, feather, nodes: count, stagger },
  });
  fx.shape(diagramEdge, {
    name: 'edge', dur, size, color: 'core', color2: 'accent', color3: 'primary', glow: 0.42,
    p: { wipe: wipeAt, feather, line },
  });

  const revealAt = calm ? 0.16 : Math.min(WIPE_START + tempo, HOLD_END);
  fx.signal('revealed', dur * revealAt);
  fx.sound('sweep', { at: dur * (calm ? 0.02 : WIPE_START), volume: 0.62, pitch: 1.02 });
  fx.sound('tick', { at: dur * revealAt, volume: 0.45, pitch: 1.12 });
}

export default defineEffect({
  id: 'ui.diagram-wipe',
  title: 'Diagram wipe',
  category: 'ui',
  use: 'Place centred on an info panel or HUD when a schematic opens: a bright scan edge sweeps from the left and draws a flow diagram behind it.',
  find: {
    en: ['diagram wiping in from left', 'diagram wipe-in', 'left to right schematic reveal', 'blueprint wipe reveal', 'flow diagram sweep', 'technical chart wipe'],
    zh: ['图表从左擦入', '示意图擦除显示', '从左到右擦入', '蓝图扫入显示', '流程图擦除出现'],
  },
  events: ['ui.confirm', 'ui.ready'],
  timing: 'once',
  duration: DURATION,
  extent: 3,
  extentMax: 4,
  kind: 'hud',
  objects: [],
  params: {
    width: { default: 3, min: 2.2, max: 4, about: 'Half-width of the schematic panel in units; the whole diagram scales with it.' },
    nodes: { default: 3, min: 2, max: 4, about: 'Number of flow nodes in the chain from left to right, from 2 to 4.' },
    cells: { default: 8, min: 4, max: 12, about: 'Number of drafting grid cells across the panel, from a coarse 4 to a fine 12.' },
    line: { default: 0.032, min: 0.02, max: 0.05, about: 'Weight of the outlines, connectors and frame lines: 0.02 fine to 0.05 bold.' },
    feather: { default: 0.12, min: 0.02, max: 0.3, about: 'Width of the soft reveal edge in smooth themes: 0.02 a crisp scan line, 0.3 a wide fading sweep.' },
    tempo: { default: 0.48, min: 0.24, max: 0.68, about: 'Share of the play the wipe takes to cross the panel, from a quick 0.24 to a slow 0.68.' },
    pop: { default: 0.45, min: 0, max: 1, about: 'How much each node swells as the wipe crosses it; 0 draws every node flat with no swell.' },
    dash: { default: 0.55, min: 0, max: 1, about: 'Density of dashes on the return loop; 0 draws it as a solid line and 1 the tightest dashes.' },
  },
  variants: {
    blueprint: {
      about: 'A cool blue technical drawing with a fine grid and a solid return loop.',
      colors: ['#2f8cff', '#16357e', '#7fe8ff', '#eaf8ff'],
      params: { cells: 10, line: 0.026, dash: 0, pop: 0.2 },
    },
    compact: {
      about: 'A small two-node panel for tight HUD corners with a coarse grid.',
      params: { width: 2.3, nodes: 2, cells: 6, line: 0.028, feather: 0.1 },
    },
    slowScan: {
      about: 'A slow, wide-feathered sweep with strongly popping nodes and tight dashes.',
      params: { tempo: 0.68, feather: 0.28, pop: 0.95, dash: 1 },
      speed: 0.75,
    },
    bold: {
      about: 'Heavy lines and a chunky five-cell grid in bright warm colours.',
      colors: ['#ffb21e', '#ff4d7a', '#35c8ff', '#fff6cf'],
      params: { line: 0.05, cells: 5, pop: 0.85, feather: 0.06 },
    },
  },
  build: (fx) => make(fx, false),
  reduced: (fx) => make(fx, true),
});
