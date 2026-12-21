import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { inkDotTrace, inkRippleTrace } from '../../shapes/ink-dot-blinking-trace.ts';

type Params = 'dots' | 'length' | 'curve' | 'dotSize' | 'layTime' | 'blinkPeriod' | 'wobble' | 'splatter';

/** Two and eight tenths of a second: lay the dotted line, blink down it, then let the ink sink away. */
const DURATION = 2.8;
/** When the first dot touches down and the window of the closing shrink. */
const LAY_START = 0.05;
const CLOSE_START = 2.34;
const CLOSE_END = 2.62;
/** Quad half-size for the whole-trace shapes: covers every parameter at its largest. */
const TRACE_ROOM = 2.9;
/** Ripple quad room in dot radii, matching inkRippleTrace's `room`. */
const RING_ROOM = 2.2;
/** Share of each blink wave that stays lit (the rest is the dark ink pause between blinks). */
const LIT_SHARE = 0.42;

/** Shared builder for full motion and the calm reduced-motion version (`calm`). */
function make(fx: Fx<Params>, calm: boolean): void {
  const { dots, length, curve, dotSize, layTime, blinkPeriod: periodWanted, wobble, splatter } =
    fx.p as Record<Params, number>;
  const nDots = Math.max(2, Math.round(dots));
  const layDur = calm ? 0.3 : layTime;
  const splatterPer = Math.round(splatter);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const k = Math.sqrt(fx.intensity);
  // Per-play blot shapes, sizes and side wobbles: one seed number reaches every dot through the shape's hash.
  const seed = fx.rand.range(0, 1);

  // Blink schedule: waves of light run from the first dot to the last, filling the time before the closing shrink.
  const blinkStart = calm ? 0.5 : LAY_START + layDur + 0.05;
  const avail = Math.max(0.4, CLOSE_START - blinkStart);
  const chase = calm ? 0 : avail * 0.22;
  const waves = calm ? 1 : Math.max(1, Math.min(4, Math.round(avail / periodWanted)));
  const period = Math.max(0.24, (avail - chase) / waves);
  const litShare = calm ? 0.62 : LIT_SHARE;
  const layEnd = LAY_START + layDur;
  const appearTime = calm ? 0.38 : 0.28;
  // The shader finishes its own shrink by CLOSE_END; the layer's alpha envelope closes just after, so the frame
  // measurement sees nothing left at the very end in every theme.
  const alphaK = keys([0, 1], [(CLOSE_END + 0.02) / DURATION, 1], [(CLOSE_END + 0.14) / DURATION, 0]);

  // 1. Ink dots: every dot of the trace in one quad, stamped flat on the floor along the S-curve and blinking in a wave.
  fx.shape(inkDotTrace, {
    name: 'dots',
    space: 'ground',
    pos: [0, 0, 0.006],
    at: 0,
    dur: DURATION,
    size: TRACE_ROOM,
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    alpha: alphaK,
    glow: soft ? 0.85 : 0,
    p: {
      span: length,
      curve,
      dotSize,
      count: nDots,
      layStart: LAY_START,
      layTime: layDur,
      appearTime,
      blinkStart,
      period,
      waves,
      chase,
      litShare,
      closeStart: CLOSE_START,
      closeEnd: CLOSE_END,
      wobble: wobble * 0.8,
      seed,
    },
  });

  // 2. Ink ripples: every dot's stamp ripple ring lying just above the dots on the floor.
  fx.shape(inkRippleTrace, {
    name: 'ripples',
    space: 'ground',
    pos: [0, 0, 0.014],
    at: 0,
    dur: DURATION,
    size: TRACE_ROOM,
    color: 'accent',
    color2: 'primary',
    alpha: alphaK,
    glow: soft ? 0.6 : 0,
    p: {
      span: length,
      curve,
      dotSize,
      count: nDots,
      layStart: LAY_START,
      layTime: layDur,
      ringDur: calm ? 0.7 : 0.48,
      wobble: wobble * 0.6,
      seed,
      room: RING_ROOM,
    },
  });

  // 3. Splatter: ink droplets pop off the whole trace as the last dot lands and fall under the game's gravity.
  if (splatterPer > 0) {
    const drops = Math.max(1, Math.round(splatterPer * nDots * (calm ? 0.5 : 1) * fx.intensity));
    fx.sprites({
      name: 'splatter',
      at: layEnd,
      sprite: 'drop',
      count: drops,
      emit: 0.05,
      life: [0.24, 0.44],
      from: { shape: 'box', w: length * 0.9, h: Math.max(0.05, curve * 0.66), at: [0, 0.08] },
      depthOffset: (p) => (p.r[3]! - 0.5) * Math.max(0.32, curve * 1.15),
      dir: Math.PI / 2,
      spread: 2.5,
      speed: calm ? [0.35, 0.9] : [0.6, 1.8],
      gravity: 3.4,
      drag: 3.0,
      size: [0.05 * k, 0.095 * k],
      aspect: [1.0, 1.5],
      rot: 'velocity',
      sizeOver: keys([0, 0.5], [0.18, 1], [0.72, 0.72], [1, 0]),
      alphaOver: flat ? undefined : keys([0, 0.9], [0.72, 1], [1, 0]),
      color: ['primary', 'accent', 'secondary'],
      glow: soft ? 0.35 : 0,
    });
  }

  // Ink sounds and a very light tap of camera feel when the first dot lands.
  fx.sound('drip', { at: calm ? 0.08 : LAY_START, volume: 0.5, pitch: 1.15 });
  fx.sound('sweep', { at: LAY_START, volume: 0.34, pitch: 1.3 });
  for (let w = 0; w < waves; w += 1) {
    fx.sound('tick', { at: blinkStart + w * period + chase * 0.5, volume: 0.3, pitch: 1.2 + w * 0.05 });
  }
  if (!calm) fx.feel({ at: 0.02, shake: 0.035 });
}

export default defineEffect({
  id: 'ambient.ink-dot-blinking-trace',
  title: 'Blinking dotted ink trace',
  category: 'ambient',
  kind: 'trace',
  objects: [],
  use: 'Play at a spot on a page, path or floor to stamp a dotted trace of wet ink dots that blink alight in a wave from the first dot to the last.',
  find: {
    en: ['ink dot', 'blinking dotted trace', 'ink dotted line', 'blinking ink trace', 'dotted ink path', 'blinking dot trail', 'ink signal trace'],
    zh: ['墨点闪烁轨迹', '闪烁墨点', '虚线墨迹', '水墨点线', '墨点轨迹'],
  },
  events: ['checkpoint', 'ui.ready', 'spawn'],
  timing: 'once',
  duration: DURATION,
  extent: 2.3,
  extentMax: 3.0,
  elemental: true,
  params: {
    dots: { default: 7, min: 3, max: 8, about: 'Number of ink dots stamped along the trace; rounded to a whole number.' },
    length: { default: 3.6, min: 3.4, max: 4.8, about: 'Length of the dotted ink trace in units.' },
    curve: { default: 0.8, min: 0, max: 1.4, about: 'How strongly the trace snakes in a soft S-curve; 0 draws a straight dotted line.' },
    dotSize: { default: 0.14, min: 0.08, max: 0.19, about: 'Radius of each ink dot in units.' },
    layTime: { default: 0.75, min: 0.4, max: 1.05, about: 'Seconds the dots take to appear one after another along the trace.' },
    blinkPeriod: { default: 0.5, min: 0.36, max: 0.75, about: 'Seconds each blink pulse takes to run down the dotted trace; shorter blinks faster.' },
    wobble: { default: 0.55, min: 0, max: 0.8, about: 'How irregular and blotchy each ink dot edge is; 0 gives clean round drops.' },
    splatter: { default: 8, min: 0, max: 20, about: 'Ink droplets flicked off the trace as the last dot lands; 0 for none.' },
  },
  variants: {
    sumiInk: {
      about: 'Charcoal sumi ink: large blotchy dots, slow gentle blinks and no ripple rings.',
      colors: ['#4a5160', '#10141c', '#d6e0f0'],
      params: { wobble: 0.8, dotSize: 0.19, curve: 1.15, blinkPeriod: 0.72, layTime: 0.95, splatter: 4 },
      parts: { ripples: { off: true } },
    },
    vermilionSeal: {
      about: 'Bold cinnabar seal ink: fat red dots along a nearly straight line with quick blinks and heavy splatter.',
      colors: ['#e63a2a', '#7a1212', '#ffcf6e'],
      params: { dotSize: 0.19, curve: 0.3, blinkPeriod: 0.38, layTime: 0.9, splatter: 16, wobble: 0.4 },
    },
    fineNib: {
      about: 'A fine quick pen: small clean dots in a straight fast line with no ripples or splatter.',
      colors: ['#1c7ed6', '#0b3d6b', '#e8fbff'],
      params: { dots: 8, length: 4.0, dotSize: 0.13, curve: 0.15, layTime: 0.5, blinkPeriod: 0.42, wobble: 0.2, splatter: 0 },
      parts: { ripples: { off: true }, splatter: { off: true } },
    },
    slowBeacon: {
      about: 'A big slow beacon: a few wide blue dots that hold long, lazy blinks down the line.',
      colors: ['#3c7dff', '#122a66', '#bfe9ff'],
      speed: 0.8,
      params: { dots: 5, dotSize: 0.19, blinkPeriod: 0.75, layTime: 1.0, curve: 0.65, wobble: 0.3, splatter: 5 },
    },
    splatBlot: {
      about: 'Splashed moss-green ink: a few huge ragged dots bursting with droplets along a snaking line.',
      colors: ['#7cff6b', '#145014', '#f2ffe0'],
      params: { dots: 5, dotSize: 0.19, curve: 1.35, wobble: 0.8, splatter: 20, blinkPeriod: 0.45, layTime: 0.6 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
