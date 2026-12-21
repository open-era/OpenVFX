import { clamp01, defineEffect, ease, fade, keys, lerp } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params = 'strokes' | 'field' | 'grain' | 'reach' | 'thickness' | 'span' | 'sinkHeight' | 'scatter' | 'sinkGlow';

// One pass of the current. 3 s is a whole number of drawings at 12 fps (pixel) and 15 fps (toon), and the grain's
// longest life (1.5 s) divides it, so a stream of grain closes exactly.
const PERIOD = 3;
const RELEASE = 0.5;
// Half-width and half-height of the comb at span 1, in units.
const HALF_W = 2.6;
const HALF_H = 1.5;
// The pulling field's deepest bend, as a share of each stroke's distance to the sink.
const MAX_PULL = 0.85;

/** Both versions share one builder; `calm` is the reduced-motion one: a gentler bend, no grain. */
function make(fx: Fx<Params>, calm: boolean): void {
  const {
    strokes,
    field,
    grain,
    reach,
    thickness,
    span,
    sinkHeight,
    scatter,
    sinkGlow,
  } = fx.p as Record<Params, number>;
  const n = fx.intensity;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const count = Math.round(strokes);
  const W = HALF_W * span;
  const H = HALF_H * Math.sqrt(span);
  const sinkX = 0.12 * W;
  const sinkY = sinkHeight * 0.55 * H;
  // How far the sink's pull reaches along a stroke, and how hard it bends it.
  const sigma = 0.55 * reach * Math.sqrt(span) + 0.25;
  const pull = Math.min(MAX_PULL, 0.42 * field * (calm ? 0.6 : 1));
  // The bend grows from straight to its deepest at the middle of the period and straightens again: the loop closes.
  const env = (u: number): number => Math.sin(Math.PI * clamp01(u)) ** 2;
  // Thin strokes: flat themes enlarge marks, pixel art needs at least two art pixels.
  const width = Math.max(0.07 * thickness * Math.sqrt(chunk) * (1 + 0.5 * fx.look.edge), pix ? 0.1 : 0);

  const own = (part: string, role: Role, plain: Role): Role => (fx.recoloured(part) ? role : plain);
  // A stroke is pale at its head and deeper behind it. Three kinds of stroke take turns, so a list of colours shows
  // in all its colours: the main colour, the second and the third behind a pale head.
  const kinds: readonly (readonly Role[])[] = [
    ['primary', 'primary', 'core'],
    ['secondary', 'secondary', 'core'],
    ['accent', 'accent', 'core'],
  ];
  // Vary the 3D curtain wave subtly per play so seeds differ even with grain turned off.
  const phase = fx.rand.range(-0.35, 0.35);

  // ---- the comb: one thin stroke per tooth, each fanning across depth and bending toward the 3D sink while the current carries it across.
  for (let i = 0; i < count; i += 1) {
    const t = count === 1 ? 0 : lerp(-1, 1, i / (count - 1));
    const y0 = count === 1 ? 0 : lerp(-H, H, i / (count - 1));
    const z0 = Math.sin(t * 2.1 + phase) * H * 0.72 + (i % 2 === 0 ? 1 : -1) * H * 0.24;
    // A small, fixed stagger, so the strokes do not all move as one board.
    const delay = 0.2 * scatter * ((i * 0.618034) % 1);
    const weight = (x: number, u: number): number => pull * env(u) * Math.exp(-((x - sinkX) ** 2) / (2 * sigma * sigma));
    const dy = (x: number, u: number): number => (sinkY - y0) * weight(x, u);
    const dz = (x: number, u: number): number => -z0 * weight(x, u);
    const sway = (x: number, u: number): number => Math.sin((x / W) * Math.PI + phase + i * 0.5) * H * 0.14 * env(u) * (calm ? 0.5 : 1);
    fx.ribbon({
      name: 'strokes',
      path: (s, u) => {
        const x = lerp(-W, W, s);
        return [x, y0 + dy(x, u), z0 + dz(x, u) + sway(x, u)];
      },
      head: (u) => ease.smooth(clamp01((u - delay) / (0.5 - 0.3 * delay))),
      tail: (u) => ease.smooth(clamp01((u - delay - 0.35) / (0.65 - delay))),
      width, color: kinds[i % 3] as readonly Role[], alpha: 1, glow: 0.8, segments: 36,
    });
  }

  // ---- the hidden sink: it shows only as a faint hoop tilted in the flow that opens while the strokes bend round it.
  if (sinkGlow > 0) {
    if (flat) {
      fx.shape(solidRing, {
        name: 'sink', pos: [sinkX, sinkY, 0], facing: [0.78, 0.14, 0.61], size: 1, color: own('sink', 'accent', 'accent'), color2: 'core', glow: 0,
        p: { radius: (u) => 0.25 + 0.45 * env(u), width: (u) => 0.1 * sinkGlow * env(u) ** 2 },
      });
    } else {
      fx.shape(ring, {
        name: 'sink', pos: [sinkX, sinkY, 0], facing: [0.78, 0.14, 0.61], size: 1, color: 'accent', color2: 'core', glow: 0.8,
        alpha: (u) => 0.55 * sinkGlow * env(u), p: { radius: (u) => 0.25 + 0.45 * env(u), width: 0.06, bloom: 1 },
      });
    }
  }

  // ---- grain: fine specks carried along on the same current through the full 3D depth of the comb.
  if (!calm || grain > 0) {
    fx.sprites({
      name: 'grain', sprite: 'mote', rate: grain * n * (calm ? 0.5 : 1), life: [0.9, 1.5],
      from: { shape: 'box', w: 1.9 * W, h: 2 * H },
      depthOffset: (p) => (p.r[3] - 0.5) * H * 1.9,
      dir: 0, spread: 0.25, speed: [0.5, 1.1], drag: 0.2,
      size: [0.04, 0.075], sizeOver: pix ? keys([0, 0.7], [0.6, 1], [1, 0]) : keys([0, 0.5], [0.3, 1], [1, 0.3]),
      alphaOver: pix ? undefined : fade(0.2, 0.4), wobble: { amp: 0.12, freq: 0.9 }, color: ['core', 'primary', 'secondary'], glow: 1,
      close: { size: keys([0, 1], [0.4, 0]) },
    });
  }

  fx.sound('sweep', { volume: 0.2 });
}

export default defineEffect({
  id: 'ambient.generative',
  title: 'Current comb',
  kind: 'trail',
  category: 'ambient',
  objects: [],
  use: 'An abstract moving picture for a menu, a pause screen or a quiet scene: a comb of thin strokes drawn across the view by an unseen current, each bending around a hidden centre. Play it behind the interface and stop it to close.',
  find: {
    en: ['flow field', 'current', 'comb', 'generative', 'abstract lines', 'strokes', 'menu background', 'screensaver', 'streamlines', 'ambient motion'],
    zh: ['流场', '气流', '抽象线条', '生成艺术', '菜单背景', '动态背景', '流线'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.4,
  extent: 3,
  extentMax: 4.8,
  params: {
    strokes: { default: 9, min: 3, max: 13, about: 'Number of strokes in the comb. Rounded to a whole number.' },
    field: { default: 1, min: 0.2, max: 2, about: 'Strength of the current\'s pull toward the sink: 0.2 a slight lean, 2 strokes squeezed almost into the sink.' },
    grain: { default: 14, min: 0, max: 40, about: 'Fine grains carried along the current each second; 0 for none.' },
    reach: { default: 1, min: 0.5, max: 2, about: 'How wide the bend is along each stroke: 0.5 a sharp kink at the sink, 2 a long, gentle curve.' },
    thickness: { default: 1, min: 0.5, max: 2, about: 'Thickness of the strokes: 0.5 hairlines, 2 bold lines.' },
    span: { default: 1, min: 0.6, max: 1.6, about: 'Size of the whole comb: 0.6 a small panel, 1.6 a wide screen.' },
    sinkHeight: { default: 0, min: -1, max: 1, about: 'Where the hidden sink sits: 0 in the middle of the comb, -1 low, 1 high.' },
    scatter: { default: 0.6, min: 0, max: 1, about: 'How unevenly the strokes start across the period: 0 all together, 1 a ragged wave. 0 holds them in step.' },
    sinkGlow: { default: 0.6, min: 0, max: 1.5, about: 'How visible the sink is, as a faint ring that opens as the strokes bend: 0 for none, so it stays hidden.' },
  },
  variants: {
    dense: {
      about: 'A fine, dense comb of hairline strokes with plenty of grain, like combed hair.',
      params: { strokes: 13, thickness: 0.5, grain: 30, field: 0.8 },
    },
    whirl: {
      about: 'A tight, hot whirl: strokes pulled hard into a high sink in pink and amber, with a bright sink ring.',
      colors: ['#ff5fa8', '#ffb347', '#ff2f6d', '#fff1c9'], params: { field: 2, reach: 0.6, sinkHeight: 0.6, sinkGlow: 1.2 },
    },
    calm: {
      about: 'A slow, barely bent current with a little grain, for a quiet background.',
      speed: 0.6, params: { field: 0.35, grain: 5, thickness: 0.7, sinkGlow: 0 },
    },
    ink: {
      about: 'A few bold cold-blue brush strokes with no grain, bending in a long gentle curve.',
      colors: ['#3a7bff', '#9fe0ff', '#1f3fbf', '#eaf7ff'], params: { strokes: 7, thickness: 2, grain: 0, reach: 1.8, field: 1.3 },
    },
    oceanCurrent: {
      about: 'Many teal and sea-blue current lines sweeping across the view and bending in around a glowing hub, like water streaming past a turbine.',
      colors: ['#1fb5c9', '#4f9cff', '#0f6f9e', '#e3fbff'], speed: 0.8,
      params: { strokes: 11, field: 1.5, reach: 1.3, thickness: 0.8, grain: 10, sinkGlow: 1 },
    },
    panel: {
      about: 'A small panel of the comb with a low sink, for a card or a tooltip.',
      params: { span: 0.6, strokes: 8, sinkHeight: -0.7, grain: 6 },
    },
  },
  source: 'generative/current-comb',
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
