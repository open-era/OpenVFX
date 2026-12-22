import { clamp01, defineEffect, ease, fall, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { inkFrame, inkRow } from '../../shapes/ambient-inkbox.ts';

type Param = 'glyphRate' | 'boxWidth' | 'boxHeight' | 'inkSpread' | 'dropSize' | 'speckles' | 'textSize' | 'rounding' | 'borderWidth';

/** The whole play, in seconds: the frame opens, the ink lands and spreads, the line rests, the frame shuts. */
const D = 2.8;
/** Padding the frame's quad keeps round the box, in units, for its glow; the box's own half-size is the parameter. */
const PAD = 0.3;
/** The ink starts landing this long after the frame starts to open. */
const INK_AT = 0.32;
/** The longest the ink takes to cross the line, whatever the rate: slow rates give way to it. */
const CROSS = 1;
/** How long one drop takes to spread, and how long the whole row takes to give way to the sentence. */
const LIFE = 0.42;
const GIVE = 0.4;
/** Width of one glyph in units for a text of cap height 1, for Latin letters and for wide scripts. */
const NARROW = 0.36;
const WIDE = 0.8;

/** A curve that runs 0 to 1 between two moments, in seconds of the play. */
const between = (a: number, b: number, e: (x: number) => number = ease.outCubic) => (u: number): number => e(clamp01((u * D - a) / (b - a)));

/** How wide a text is at cap height 1, in units (a good estimate, for fitting it to the box and laying the ink under it). */
function widthOf(text: string): number {
  let w = 0;
  for (const ch of text) w += (ch.codePointAt(0) ?? 0) >= 0x2e80 ? WIDE : NARROW;
  return w;
}

/**
 * The line. A frame opens from its centre (wide, then tall); drops of ink land one after another along the line, each
 * spreading into a ragged blot; the sentence sinks in as the ink gives way to it; the line rests; the frame shuts.
 * `calm` is the reduced-motion version: no fall, no spatter, a slower, gentler row of blots, the same frame.
 *
 * Colours. The frame's border and glow are `primary`, its body `secondary` (deepened to the theme's ink, or paled on a
 * light backdrop), its hairline and corner marks `accent`; the ink is `primary` with a `secondary` heart and an
 * `accent` fringe; the sentence is `core`, the role the theme keeps readable over its own background.
 */
function line(fx: Fx<Param>, calm: boolean): void {
  const { glyphRate, boxWidth, boxHeight, inkSpread, dropSize, speckles, textSize, rounding, borderWidth } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const inner = boxWidth - PAD - 0.3;
  // With no sentence given the box holds an ellipsis, as a line that has not come yet.
  const label = fx.label === '' ? '\u2026' : fx.label;
  // The sentence is as large as asked, or smaller when it would not fit between the borders.
  const fit = label === '' ? textSize : Math.min(textSize, (2 * inner) / widthOf(label));
  const size = fit;
  // The ink lies under the sentence: as wide as it, and never less than half the box, so a short word still has ink.
  const half = Math.min(inner, Math.max(0.5 * widthOf(label) * size, 0.45 * inner));
  const glyph = 1.3 * size * NARROW;
  const n = Math.max(6, Math.min(40, Math.round((2 * half) / glyph)));
  const rate = Math.max(glyphRate * (calm ? 0.6 : 1), n / CROSS);
  const span = n / rate;
  const life = LIFE * (calm ? 1.5 : 1);
  const settled = INK_AT + span + life;
  const inkDur = settled - INK_AT + GIVE;
  const textAt = INK_AT + 0.3 + 0.35 * span;
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const rowHalf = Math.max(0.4, boxHeight - 0.15);
  const cell = (2 * half) / n;
  // Blots reach about 1.6 half-widths of a drop and the quad has to hold them.
  // Each blot is about as tall as the sentence's letters, and as wide as the drop's spread leaves it.
  const tall = Math.max(1, Math.min(3.5, (1.1 * size) / (cell * 0.5 * Math.max(0.6, inkSpread)), (0.85 * rowHalf) / (cell * 0.8 * inkSpread)));

  // The frame opens from its centre, wide and then tall, and shuts the same way; its glow is part of the frame.
  const w = (u: number): number => (boxWidth + PAD) * between(0, 0.42, ease.outCubic)(u) * (1 - between(2.5, D)(u));
  const h = (u: number): number => (boxHeight + PAD) * between(0.1, 0.55, ease.outCubic)(u) * (1 - between(2.35, 2.62, ease.inOut)(u));
  const frameDepth = 0.14 + fx.rand.range(-0.015, 0.02);
  const frameP = { pad: PAD, round: rounding, border: borderWidth * fx.look.chunk ** 0.5, inset: 0.16, corner: 0.15, body: 0.86, paper: fx.look.backdrop === 'light' ? 1 : 0, bloom: 1 };
  // Border-only rear housing slices sit strictly behind the opaque front border so 2D body alpha and bloom stay untouched.
  for (const [z, insetPad] of [[-0.14 - frameDepth, 0.018], [-0.14 - frameDepth * 0.5, 0.009]] as const) {
    fx.shape(inkFrame, {
      name: 'frame', dur: D, size: [w, h], pos: [0, 0, z], facing: 'upright',
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { ...frameP, pad: PAD + insetPad, inset: 0, corner: 0, body: 0, bloom: 0 },
    });
  }
  fx.shape(inkFrame, {
    name: 'frame', dur: D, size: [w, h], pos: [0, 0, -0.14], facing: 'upright',
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.5,
    p: frameP,
  });

  // The ink: drops landing one after another, each a ragged blot that spreads, then gives way to the sentence.
  fx.shape(inkRow, {
    name: 'ink', at: INK_AT, dur: inkDur, size: [half + 2 * cell, rowHalf], pos: [0, 0, -0.04], facing: 'upright',
    color: 'primary', color2: 'secondary', color3: 'accent',
    alpha: keys([0, 1], [(settled - INK_AT) / inkDur, 1], [1, 0]), glow: 0.5,
    p: {
      n: n + 4, pad: 2, rate, spread: inkSpread, drop: dropSize * Math.sqrt(fx.look.chunk), ink: keys([0, 1], [(settled - INK_AT) / inkDur, 1], [1, 0.0]),
      life, wob: pixel ? 0.15 : 0.28, tall, fall: calm ? 0.001 : 0.14, lift: calm ? 0 : 0.5,
    },
  });

  // The sentence sinks into the frame as the ink spreads, rests, and leaves by shrinking (flat) or fading.
  {
    const rise = between(textAt, textAt + 0.45, ease.out);
    const gone = (u: number): number => 1 - between(2.1, 2.45, ease.in)(u);
    fx.text({
      name: 'text', dur: D, size: (u) => size * (0.9 + 0.1 * rise(u)) * (flat ? gone(u) : 1), color: 'core',
      pos: (u) => [0, calm ? 0 : -0.14 * (1 - rise(u))], alpha: (u) => rise(u) * (flat ? 1 : gone(u)),
    });
  }

  // Spatter: fine ink flung up from the landing drops, falling back.
  if (!calm && speckles >= 1) {
    fx.sprites({
      name: 'speckles', sprite: 'mote', at: INK_AT + 0.1, count: speckles * k, emit: span, life: [0.35, 0.6],
      from: { shape: 'line', from: [-half, -0.1], to: [half, -0.1] }, dir: Math.PI / 2, spread: 2.6, speed: [1, 3], drag: 1.5,
      gravity: 7, size: [0.045, 0.09], sizeOver: fall(0.3), color: ['accent', 'primary', 'secondary', 'accent'], glow: 0.9,
      alphaOver: flat ? undefined : fall(0.3),
      depthOffset: (p) => (p.r[3] - 0.5) * 0.7 * (0.25 + p.u) + 0.06,
    });
  }

  fx.sound('sweep', { volume: 0.35 });
  for (let i = 0; i < 4; i += 1) fx.sound('pop', { at: INK_AT + (span * i) / 3, volume: 0.25, pitch: 1.1 + 0.12 * i });
}

export default defineEffect({
  id: 'ambient.visual-novels',
  title: 'Ink under the box',
  category: 'ambient',
  use: 'A line of dialogue arrives in a visual novel: a frame opens from its centre, ink drops land and spread along it, and the sentence (the play\'s text) sinks in. Play it on the text box; pass the line as text.',
  find: {
    en: ['dialogue box', 'text box reveal', 'visual novel', 'ink drops', 'dating sim', 'speech frame', 'typewriter ink', 'subtitle reveal'],
    zh: ['对话框', '文字框', '视觉小说', '墨滴', '文字显现', '恋爱模拟'],
  },
  events: ['ui.confirm'],
  timing: 'once',
  duration: D,
  extent: 4.3,
  // At a box 6 units half wide the frame and its glow reach 6.3 + 0.35 and a half height of 1.6 + 0.3 stays inside.
  extentMax: 7.2,
  needs: ['text'],
  params: {
    glyphRate: { default: 30, min: 14, max: 60, about: 'How many ink drops land a second, one under each letter: low is a slow hand, high a quick spill. The row never takes longer than a second to cross.' },
    boxWidth: { default: 3.6, min: 2, max: 6, about: 'Half the width of the frame in units: 3.6 is a box 7.2 units wide. A longer sentence is shrunk to fit between its borders.' },
    boxHeight: { default: 0.95, min: 0.6, max: 1.6, about: 'Half the height of the frame in units: a tall frame has room for the ink to spread.' },
    inkSpread: { default: 1.1, min: 0.6, max: 2.2, about: 'How far each drop spreads: small stays a dot under its letter, large bleeds into the letters beside it.' },
    dropSize: { default: 1, min: 0.5, max: 2, about: 'Size of the drop as it lands, before it spreads; 2 is a heavy blob.' },
    speckles: { default: 14, min: 0, max: 40, about: 'How many fine specks of ink are flung up where the drops land; 0 for none.' },
    textSize: { default: 0.5, min: 0.3, max: 0.9, about: 'Height of the sentence\'s capital letters in units; a sentence too long for the box is made smaller.' },
    rounding: { default: 0.4, min: 0, max: 0.9, about: 'How round the frame\'s corners are, in units; 0 for square corners.' },
    borderWidth: { default: 0.07, min: 0.03, max: 0.16, about: 'Thickness of the frame\'s border in units.' },
  },
  variants: {
    sakura: {
      about: 'A soft pink dialogue box for a romance scene, with a wide gentle bleed and a few petals of ink.',
      colors: ['#ff8fb8', '#8a2a5e', '#ffd0e4', '#fff4f8'], params: { inkSpread: 1.6, dropSize: 1.2, speckles: 22, rounding: 0.9 },
    },
    noir: {
      about: 'A crisp, cold monochrome box: small precise drops that land fast and barely spread.',
      colors: ['#c9d3e0', '#1a2230', '#7f8ea6', '#f4f7fb'], params: { glyphRate: 54, inkSpread: 0.7, dropSize: 0.6, speckles: 4, rounding: 0, borderWidth: 0.04 },
    },
    splash: {
      about: 'A messy spill for a shock or a confession: big heavy drops that flood the box and fling spatter.',
      colors: ['#ff4a5e', '#5a0f2a', '#ffb24a', '#fff2e0'], params: { inkSpread: 2.1, dropSize: 1.8, speckles: 38, glyphRate: 40, boxHeight: 1.3 },
    },
    quill: {
      about: 'A slow, careful hand: one drop at a time, spreading wide and calm, with no spatter.',
      speed: 0.7, params: { glyphRate: 16, inkSpread: 1.3, speckles: 0, textSize: 0.6 },
    },
    pocket: {
      about: 'A small, narrow box for a short thought or a whispered aside.',
      colors: ['#2a6df0', '#0b1f55', '#ff7a3d', '#f3f6ff'], scale: 0.8, params: { boxWidth: 2.6, boxHeight: 0.75, textSize: 0.4, speckles: 8 },
    },
  },
  source: 'visual-novels/ink-under-the-box',
  build(fx) {
    line(fx, false);
  },
  reduced(fx) {
    line(fx, true);
  },
});
