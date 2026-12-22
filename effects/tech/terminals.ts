import { defineEffect, keys } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { caretBar, caretRule } from '../../shapes/tech-caret.ts';

/**
 * One round is two seconds: six whole drawings at 3 a second, and a whole number of both stepped frame rates (15 in
 * toon, 12 in pixel) however many blinks it holds, so every loop closes exactly. The `blinks` parameter is how many
 * blinks fit in it, which is the blink period: 2 s, 1 s or two thirds of a second.
 */
const ROUND = 2;
const RELEASE = 0.5;

/**
 * An S-shaped ease of t in 0..1: `k` 1 is a straight line, more holds longer near both ends and turns over faster in
 * the middle, until a very high `k` is a step.
 */
function sigmoid(t: number, k: number): number {
  const a = Math.pow(Math.max(0, Math.min(1, t)), k);
  const b = Math.pow(1 - Math.max(0, Math.min(1, t)), k);
  return a / (a + b);
}

/**
 * How lit the caret is, 0..1, at a point of the round: solid for `hold` of each blink, then fading along the curve
 * over half of what is left, and coming back along the same curve over the other half. `lag` shifts it later in
 * blinks, for the afterimage that trails the bar.
 */
function lit(u: number, blinks: number, hold: number, curve: number, lag: number): number {
  const x = u * blinks - lag;
  const ph = x - Math.floor(x);
  const half = (1 - hold) / 2;
  if (ph < hold) return 1;
  if (ph < hold + half) return 1 - sigmoid((ph - hold) / half, curve);
  return sigmoid((ph - hold - half) / half, curve);
}

export default defineEffect({
  id: 'tech.terminals',
  title: 'Blinking caret',
  category: 'tech',
  kind: 'glow',
  objects: [],
  use: 'A text cursor in a terminal, editor or chat box: play it at the typing position and move it as the text grows. It blinks on a soft fade until stopped.',
  find: {
    en: ['blinking cursor', 'text caret', 'insertion bar', 'terminal cursor', 'typing cursor', 'input caret', 'command prompt', 'blink cadence', 'text field focus'],
    zh: ['闪烁光标', '文本插入符', '终端光标', '输入光标', '命令行', '打字光标'],
  },
  events: ['ui.target', 'objective'],
  timing: 'loop',
  duration: ROUND,
  release: RELEASE,
  attack: 0.05,
  extent: 1.5,
  // The baseline is as wide as it is long and hangs under the bar; the bar fills the top, so the square sits a little low.
  center: [0, -0.2],
  extentMax: 3.1,
  params: {
    blinks: { default: 2, min: 1, max: 3, about: 'Blinks in each two second round: 1 is a slow two second period, 3 a brisk two thirds of a second. Rounded to a whole number so the loop has no jump.' },
    hold: { default: 0.4, min: 0.1, max: 0.7, about: 'How much of each blink the bar stays fully solid before it fades; the rest is fading out and back.' },
    curve: { default: 2, min: 1, max: 4, about: 'Softness of the fade: 1 a straight ramp, 2 a soft curve, 4 lingers at each end and turns over quickly in the middle.' },
    dip: { default: 0, min: 0, max: 0.5, about: 'How lit the bar stays at the bottom of the fade; 0 lets it vanish completely, 0.5 leaves it hanging half translucent.' },
    height: { default: 0.62, min: 0.35, max: 1.1, about: 'Half the bar\'s height in units: 0.62 matches a line of text one unit wide a character.' },
    width: { default: 0.07, min: 0.04, max: 0.4, about: 'Half the bar\'s width in units: 0.07 a thin insertion bar, 0.4 a block cursor.' },
    slant: { default: 0, min: 0, max: 0.2, about: 'How far the top of the bar leans to the right; 0 stands it upright, 0.2 an italic caret.' },
    echo: { default: 0.5, min: 0, max: 1, about: 'Strength of the wider afterimage that lingers behind the bar after it fades; 0 for none.' },
    halo: { default: 1, min: 0, max: 2, about: 'Strength of the soft glow around the bar in glowing styles; 0 for none.' },
    rule: { default: 1.4, min: 0.8, max: 3, about: 'Half the length of the baseline under the bar, in units.' },
    cell: { default: 0.35, min: 0.2, max: 0.8, about: 'Spacing in units of the tick marks along the baseline, one to a character cell.' },
  },
  variants: {
    block: {
      about: 'A terminal block cursor: a wide square-ended bar that blinks hard on and off.',
      params: { width: 0.34, height: 0.5, curve: 4, hold: 0.55, echo: 0.2 },
    },
    phosphor: {
      about: 'An old green phosphor screen: a fat caret that smears a long afterimage and never quite goes dark.',
      colors: ['#37ff6b', '#0f9d3a', '#b8ffcf'], params: { width: 0.16, echo: 1, dip: 0.2, curve: 1.5 },
      parts: { rule: { off: true } },
    },
    hover: {
      about: 'A typist pausing: the bar hangs half translucent in a slow, shallow fade.',
      colors: ['#7ad7ff', '#2b6fd6', '#e8f8ff'], params: { blinks: 1, dip: 0.45, hold: 0.2, curve: 1.2, echo: 0 },
    },
    targetSquare: {
      about: 'A bright green square blinks on and off at the target point.',
      colors: ['#12dc3a', '#009b39', '#62ff86'], glow: 0.25,
      params: { width: 0.4, height: 0.4, curve: 4, hold: 0.2 },
      parts: { rule: { off: true }, echo: { off: true }, halo: { off: true } },
    },
    italic: {
      about: 'An editor\'s slanted caret over a wide ruled baseline, fast and bright.',
      colors: ['#ffb02e', '#ff5a1f', '#fff1b8'], params: { slant: 0.18, blinks: 3, rule: 2.4, cell: 0.25, height: 0.8 },
    },
    violetDissolve: {
      about: 'An idle violet caret: it fades away slowly into a lingering violet afterimage before drifting back in.',
      colors: ['#b366ff', '#8800ff', '#efe0ff'],
      params: { blinks: 1, hold: 0.1, curve: 4, dip: 0, echo: 1, halo: 2, width: 0.11 },
      parts: { rule: { off: true } },
    },
  },
  build(fx) {
    const blinks = Math.round(fx.p.blinks);
    const { hold, curve, dip } = fx.p;
    const H = fx.p.height;
    const W = fx.p.width;
    const soft = fx.look.edge > 0.2;
    // The bar's quad holds the bar with room for its glow edge; wide bars (a block cursor) need a wider quad.
    const S = Math.max(H * 1.25, W * 3);
    const level = (lag: number) => (u: number) => dip + (1 - dip) * lit(u, blinks, hold, curve, lag);
    // The baseline sits just under the bar; its ticks hang below it.
    const base = -(H + 0.08);
    // On leaving, the bar draws in to nothing from where it stands, solid, so flat styles show no ghost.
    const leave = { size: keys([0, 1], [0.6, 1], [1, 0]) };

    // The wide afterimage: phosphor that lingers a little behind the bar, lit as the bar was a moment earlier.
    // `lag` of 0.12 of a blink trails it behind the bar.
    fx.shape(caretBar, {
      name: 'echo', size: S, color: 'accent', color2: 'primary', glow: 0.5,
      alpha: (u) => fx.p.echo * level(0.12)(u),
      p: { width: Math.min(0.9, (W * (soft ? 2.2 : 1.5) + 0.03) / S), height: Math.min(0.95, (H + 0.04) / S), slant: fx.p.slant, heart: 0.2, bloom: 0.4 },
      close: leave,
    });

    // The soft light the bar throws, in glowing styles.
    if (soft) {
      fx.shape(glow, {
        name: 'halo', size: [W * 4 + 0.35, H * 1.5 + 0.2], color: 'secondary', color2: 'primary', glow: 1,
        alpha: (u) => 0.3 * fx.p.halo * level(0)(u), p: { power: 1.7 },
        close: leave,
      });
    }

    // The baseline the bar stands on, with a tick for each character cell. It stays lit through the blink.
    fx.shape(caretRule, {
      name: 'rule', pos: [0, base - 0.1], size: [fx.p.rule + 0.2, 0.3], color: 'secondary', color2: 'accent', glow: 0.4,
      alpha: (u) => 0.7 + 0.3 * level(0.06)(u),
      p: { length: fx.p.rule, width: 0.035 * Math.sqrt(fx.look.chunk), gap: fx.p.cell, tick: 0.16 },
      close: leave,
    });

    // The bar: solid for a breath, fading along the curve and coming back in the same place.
    fx.shape(caretBar, {
      name: 'caret', size: S, color: 'primary', color2: 'core', glow: 1,
      alpha: level(0),
      p: { width: W / S, height: Math.min(0.92, H / S), slant: fx.p.slant, heart: soft ? 0.55 : 0.35, bloom: 1 },
      close: leave,
    });

    fx.sound('pop', { volume: 0.18, pitch: 2.2 });
  },
});
