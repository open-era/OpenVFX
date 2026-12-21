import { clamp01, defineEffect, ease, type Fx } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';
import { silkGlint } from '../../shapes/silk-glint.ts';
import { silkFoldToPalm } from '../../shapes/silk-fold-into-palm.ts';

const CENTER_Y = 1.35;
const BASE_Y = 0.1;
const QUAD = 1.9;

type Params = 'span' | 'drop' | 'billow' | 'sheen' | 'motes' | 'pace' | 'settle';

function make(calm: boolean) {
  return function build(fx: Fx<Params>) {
    const { span, drop, sheen, motes, pace } = fx.p;
    const billow = fx.p.billow * (calm ? 0.4 : 1);
    const settle = fx.p.settle * (calm ? 0.45 : 1);
    const dur = fx.duration;
    const k = Math.sqrt(fx.intensity);
    const rowH = drop / 3;
    // The fold clock runs 0..1 from U 0.06 to 0.06 + 0.60 / pace (mirrors the shape).
    const qAt = (u: number) => clamp01((u - 0.06) * pace / 0.60);
    const uAt = (q: number) => 0.06 + q * 0.60 / pace;
    const landU = uAt(0.89);
    const visible = (u: number) => ease.smooth(clamp01(u / 0.07)) * (1 - ease.smooth(clamp01((u - 0.93) / 0.06)));

    // The folded silk sheet itself: billowing drape, folds and settle.
    fx.shape(silkFoldToPalm, {
      name: 'silk', dur, glow: 0,
      pos: [0, CENTER_Y], size: [QUAD, QUAD],
      color: 'primary', color2: 'secondary', color3: 'accent',
      alpha: u => 1 - ease.smooth(clamp01((u - 0.92) / 0.075)),
      p: { cy: CENTER_Y, base: BASE_Y, span, drop, billow, sheen, pace, settle },
    });

    // Contact shadow on the floor plane under the drape, tightening as it folds.
    const tighten = (u: number) => 1 - (2 / 3) * ease.smooth(clamp01((qAt(u) - 0.02) / 0.74));
    fx.shape(disc, {
      name: 'shadow', space: 'ground', dur,
      pos: [0, 0.03],
      size: [u => span * 0.92 * tighten(u), u => span * 0.34 * tighten(u)],
      color: fx.recoloured('shadow', true) ? 'primary' : 'dark',
      color2: fx.recoloured('shadow', true) ? 'secondary' : 'dark',
      alpha: u => 0.4 * visible(u), glow: 0,
      p: { radius: 0.92, hole: -0.1, bloom: 0 },
    });

    // A soft ripple of light where the folded bundle settles into the palm.
    const ringDur = Math.min(dur * 0.26, 0.5);
    fx.shape(ring, {
      name: 'landing', space: 'ground', at: Math.max(0, landU * dur - 0.02), dur: ringDur,
      pos: [0, 0.04],
      size: u => 0.7 + 0.26 * ease.outCubic(u),
      color: 'accent', color2: 'core', glow: 0.7,
      alpha: u => 1 - ease.smooth(clamp01((u - 0.38) / 0.62)),
      p: { radius: 0.74, width: u => 0.17 * (1 - u) ** 1.35 + 0.001, bloom: 0.8 },
    });

    // Star glints at each crease as it snaps over, and one on the bundle as it lands.
    const glintDur = dur * 0.19;
    const glints: readonly [number, number, number, number][] = [
      [-span / 3, BASE_Y + drop * 0.62, 0.22, 0.24],
      [span / 3, BASE_Y + drop * 0.35, 0.43, 0.24],
      [0, BASE_Y + rowH, 0.60, 0.28],
      [0, BASE_Y + 2 * rowH, 0.77, 0.28],
      [0, BASE_Y + rowH * 0.5, 0.89, 0.38],
    ];
    for (const [gx, gy, gq, peak] of glints) {
      fx.shape(silkGlint, {
        name: 'glints', at: Math.max(0, uAt(gq) * dur - glintDur * 0.4), dur: glintDur,
        pos: [gx, gy], size: u => peak * k * Math.pow(Math.sin(Math.PI * clamp01(u)), 0.72),
        color: 'core', color2: 'accent', glow: 0.9, p: { haze: 1 },
      });
    }

    // Silk flakes and light motes shaken loose in three dimensions as the folds close.
    const count = Math.round(motes * (calm ? 0.5 : 1) * fx.intensity);
    if (count > 0) {
      fx.field({
        name: 'glints', at: 0.08 * dur, emit: 0.40 * dur,
        count, sprite: 'mote',
        from3d: { shape: 'box', at: [0, BASE_Y + drop * 0.55, 0], w: span * 1.5, h: drop * 0.62, d: 0.6 },
        dir: Math.PI / 2, spread: 1.5, tilt: 0.4,
        speed: [0.18 * k, 0.5 * k], gravity: -0.62, gravityZ: -0.15, drag: 1.0,
        life: [dur * 0.16, dur * 0.25],
        size: [0.035, 0.07], sizeOver: u => Math.sin(Math.PI * clamp01(u)),
        alphaOver: u => Math.sin(Math.PI * clamp01(u)),
        color: ['core', 'accent', 'primary'], glow: 0.9,
      });
    }

    fx.sound('whoosh', { at: 0.07 * dur, volume: 0.3, pitch: 1.3 });
    fx.sound('whoosh', { at: uAt(0.32) * dur, volume: 0.24, pitch: 0.95 });
    fx.sound('shimmer', { at: landU * dur, volume: 0.36, pitch: 1.15 });
    fx.sound('sparkle', { at: Math.min(landU * dur + 0.03, dur - 0.08), volume: 0.22, pitch: 1.3 });
  };
}

const build = make(false);

export default defineEffect({
  id: 'ambient.silk-fold-into-palm',
  title: 'Silk cloth folding into palm',
  category: 'ambient',
  use: 'Place at an open palm when a character gathers a floating silk cloth and folds it into a neat bundle in the hand.',
  find: {
    en: ['silk cloth folding into palm', 'cloth folds into hand', 'silk sheet folding to palm', 'folding cloth into cupped hand', 'silk collapsing into palm', 'magic silk fold gesture'],
    zh: ['丝巾折入掌心', '绸布折进手掌', '布料自动折到手心', '丝绸折成方块落入掌心', '收丝巾手势'],
  },
  events: ['spell.cast'],
  timing: 'once',
  duration: 1.9,
  extent: 1.9,
  extentMax: 1.9,
  center: [0, CENTER_Y],
  kind: 'peel',
  objects: [],
  params: {
    span: { default: 1.35, min: 1.05, max: 1.65, about: 'Half width of the spread silk sheet in units.' },
    drop: { default: 1.8, min: 1.45, max: 2.05, about: 'Height of the spread sheet before it folds.' },
    billow: { default: 0.55, min: 0.15, max: 1, about: 'Strength of the silk flutter and ripple as it floats.' },
    sheen: { default: 0.8, min: 0.3, max: 1.3, about: 'Strength of the bright silk gleam along the folds.' },
    motes: { default: 16, min: 0, max: 32, about: 'Number of silk motes shaken loose; 0 for none.' },
    pace: { default: 1, min: 0.8, max: 1.2, about: 'Pace of the folds: higher folds and lands sooner.' },
    settle: { default: 0.5, min: 0.1, max: 1, about: 'How much the folded bundle bounces and squashes in the palm.' },
  },
  variants: {
    gossamer: {
      about: 'A pale, weightless veil that flutters high on the air before folding into a tiny stack.',
      colors: ['#f3ecff', '#8c6bff', '#fff0a8'],
      params: { billow: 0.92, sheen: 1.15, pace: 0.86, motes: 26, settle: 0.35 },
    },
    heavy: {
      about: 'A broad, heavy brocade that folds slowly and lands with a firm bounce in the palm.',
      colors: ['#8a2a3c', '#3a0f1e', '#e8b45a'],
      params: { span: 1.58, drop: 2.0, billow: 0.22, sheen: 0.55, pace: 0.82, settle: 0.95, motes: 8 },
      speed: 0.9,
    },
    quick: {
      about: 'A bright teal scarf snapped closed in a blink and tucked into the palm.',
      colors: ['#35e0c8', '#0d5c72', '#f8ff9c'],
      params: { span: 1.2, drop: 1.6, billow: 0.72, sheen: 1.0, pace: 1.2, settle: 0.68, motes: 20 },
      speed: 1.2,
    },
  },
  build,
  reduced: make(true),
});
