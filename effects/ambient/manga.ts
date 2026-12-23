import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { dusk, duskBand, duskEdge, toneSky } from '../../shapes/ambient-halftone.ts';

type Param = 'cell' | 'angle' | 'ink' | 'gradient' | 'screen' | 'lead' | 'sweepAt' | 'sweep' | 'hold' | 'sunSize' | 'sunX' | 'lag';

/** Half the width and half the height of the sky panel, in units. */
const W = 2.7;
const H = 1.7;
/** The quad's margin round the panel, so the sun is cut by the panel's own edge inside its quad, not by the quad's. */
const M = 0.3;
/** The share of the time the tone clears in, and the share kept clear at the very end, when the panel is switched off. */
const CLEAR = 0.14;
const LAST = 0.965;
const RAD = Math.PI / 180;

/**
 * The dusk. A sky of fine dots grows denser toward the horizon while a sun sinks into it; then a line sweeps from the
 * horizon up the sky: ahead of it the dots swell, behind it they are fused into a solid band that goes on to cover
 * the whole panel; after a held beat a second sweep follows the same road and shrinks the ink away, so nothing stays.
 *
 * Everything is placed along `g`, 0 at the far side of the sky and 1 at the horizon (shapes/ambient-halftone.ts), and
 * the lines that sweep are values of g over time, so a turned `angle` turns the whole dusk with the same timing.
 *
 * Colours: the dots and the leading edge of the solid ink are `primary`, the solid band `secondary`, the sun `core` with an `accent` rim and the dots near the horizon turning `accent`, and the thin edge lines `core`.
 */
function dusky(fx: Fx<Param>): void {
  const q = fx.p;
  const angle = q.angle * RAD;
  const lead = q.lead;
  const lag = q.lag;
  const dur = fx.duration;
  // The ink strength follows the play's intensity a little.
  const ink = Math.min(0.95, q.ink * Math.sqrt(fx.intensity));
  const reach = Math.abs(Math.sin(angle)) * W + Math.abs(Math.cos(angle)) * H;
  // The timeline, as shares of the duration. The sweeps always fit inside LAST, whatever the parameters.
  const s0 = q.sweepAt;
  const s1 = s0 + q.sweep;
  const c0 = s1 + q.hold;
  const c1 = Math.min(LAST - 0.01, c0 + CLEAR);
  // The lines run from beyond the horizon to beyond the far side, wider than the swell they carry.
  const f0 = 1 + lead + 0.04;
  const f1 = -lag - 0.04;
  const sweepOf = (a: number, b: number) => (u: number): number => ease.smooth(clamp01((u - a) / (b - a)));
  const front = (u: number): number => f0 + (f1 - f0) * sweepOf(s0, s1)(u);
  const clear = (u: number): number => 1.4 + (-0.25 - 1.4) * sweepOf(c0, c1)(u);
  const grow = (u: number): number => ease.outCubic(clamp01(u / 0.12));
  // The panel is switched off in the last moments, when it has been empty for a while already.
  const alpha = (u: number): number => (u < LAST ? 1 : Math.max(0, 1 - (u - LAST) / (1 - LAST)));
  // The sun sinks from high in the sky to past the horizon by the time the band has swept over it.
  const sunR = q.sunSize;
  const sunEnd = 1 + sunR / (2 * reach) + 0.04;
  const gs = (u: number): number => 0.3 + (sunEnd - 0.3) * ease.inOut(clamp01((u - 0.04) / Math.max(0.1, s1 - 0.04)));
  const rs = (u: number): number => sunR * ease.out(clamp01((u - 0.02) / 0.1));
  const size = [W + M, H + M] as const;
  const panel = { pw: W, ph: H, angle };

  fx.shape(toneSky, {
    name: 'sky', size, color: 'primary', color3: 'accent', alpha,
    p: { ...panel, tone: q.screen * RAD, cell: q.cell, ink, grad: q.gradient, front, clr: clear, lead, grow },
  });
  fx.shape(dusk, { name: 'sun', size, color: 'core', color2: 'accent', alpha, p: { ...panel, gs, rs, side: q.sunX, front } });
  fx.shape(duskBand, { name: 'band', size, color: 'secondary', alpha, p: { ...panel, edge: (u) => front(u) + lag, clr: clear } });
  fx.shape(duskEdge, {
    name: 'edge', size, color: 'core', alpha,
    p: { ...panel, e1: (u) => front(u) + lag, e2: clear, w: 0.02 * fx.look.chunk },
  });
  fx.signal('dark', dur * s1);
  fx.sound('sweep', { at: dur * s0 });
  fx.sound('whoosh', { at: dur * c0, pitch: 1.4 });
}

export default defineEffect({
  id: 'ambient.manga',
  title: 'Halftone dusk',
  category: 'ambient',
  kind: 'sky',
  objects: ['sky'],
  use: 'A manga-style sunset over a sky panel: a sky of fine ink dots, denser toward the horizon, goes solid dark as the sun sinks. Place it over the sky or backdrop of a scene as night falls, then it clears away.',
  find: {
    en: ['halftone dusk', 'screentone sky', 'manga sunset', 'dot sky', 'comic dusk', 'ink dots', 'night falls', 'halftone gradient'],
    zh: ['网点黄昏', '漫画日落', '网点天空', '半调', '夜幕降临', '漫画网点'],
  },
  events: ['checkpoint', 'level.complete'],
  timing: 'once',
  duration: 4,
  extent: W + M,
  params: {
    cell: { default: 0.26, min: 0.16, max: 0.5, about: 'Distance between the dots, in units: 0.16 a fine screen, 0.5 a coarse one.' },
    angle: { default: 0, min: -90, max: 90, about: 'Which way the horizon lies, in degrees: 0 at the bottom of the panel, 90 at its right, -90 at its left. The dots, the sun and the sweeps all turn with it.' },
    ink: { default: 0.65, min: 0.3, max: 0.9, about: 'How dark the sky is at the horizon before the dusk, as a share of ink: 0.3 airy dots, 0.9 dots nearly touching.' },
    gradient: { default: 1.6, min: 0.6, max: 3.5, about: 'How fast the dots thin toward the far side of the sky: low keeps them dense far up, high keeps the ink near the horizon.' },
    screen: { default: 45, min: 0, max: 45, about: 'The turn of the dot grid in degrees: 45 is the classic screen, 0 a plain square grid.' },
    lead: { default: 0.3, min: 0.12, max: 0.5, about: 'How far ahead of the sweep the dots start to swell, as a share of the sky: a short lead is a crisp edge, a long one a slow gradual dusk.' },
    sweepAt: { default: 0.38, min: 0.25, max: 0.45, about: 'When the sweep starts, as a share of the duration: the time the sun has to sink first.' },
    sweep: { default: 0.22, min: 0.14, max: 0.26, about: 'How long the sweep takes to go dark, as a share of the duration.' },
    hold: { default: 0.06, min: 0.02, max: 0.1, about: 'How long the panel stays dark before it clears, as a share of the duration.' },
    sunSize: { default: 0.45, min: 0.25, max: 0.8, about: 'Radius of the sun, in units.' },
    sunX: { default: -0.4, min: -1, max: 1, about: 'Where the sun sits across the sky: -1 far to one side, 0 in the middle, 1 far to the other.' },
    lag: { default: 0.08, min: 0, max: 0.2, about: 'How far the solid band trails behind the leading fused ink, as a share of the sky: 0 for no leading strip, the band meets the fused dots.' },
  },
  variants: {
    moon: {
      about: 'A silver-blue night: a fine, dense screen of pale dots under a small moon-white sun.',
      colors: ['#bcc8ff', '#4a58b8', '#8fa0ff', '#ffffff'], params: { cell: 0.2, ink: 0.85, sunSize: 0.3, lead: 0.2 },
    },
    ember: {
      about: 'A red dusk: coarse warm dots that swell slowly into a deep crimson band under a big low sun.',
      colors: ['#ff6a2b', '#7a0f1f', '#ffb347', '#fff1c2'], params: { cell: 0.36, sunSize: 0.7, lead: 0.45, gradient: 1 },
    },
    vertical: {
      about: 'The dusk comes in from the side: the horizon turned to the right of the panel with a fine screen.',
      params: { angle: 90, cell: 0.2, sunX: 0.2 },
    },
    quick: {
      about: 'A brisk dusk at twice the speed, for a short beat of nightfall.', speed: 2, params: { sweepAt: 0.3 },
    },
    plain: {
      about: 'Just the dots and the dark: no sun, no bright edge.', parts: { sun: { off: true }, edge: { off: true } },
    },
  },
  source: 'manga/halftone-dusk',
  build(fx) {
    dusky(fx);
  },
});
