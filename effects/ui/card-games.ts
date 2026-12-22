import { bump, defineEffect, ease, fall, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { cardStack } from '../../shapes/ui-cards.ts';

type Params =
  | 'riffleSpeed' | 'gapWidth' | 'settleTime' | 'cards' | 'cardSize' | 'bend' | 'jog' | 'tilt' | 'dust';

const DURATION = 1.9;
/** Seconds the two halves take to come up and bend before the first card lets go. */
const RAISE = 0.18;
/** Seconds a card is in the air, and so how far the stack's growth lags behind the halves' emptying. */
const FALL = 0.28;
const LAG = 0.2;
/** Seconds the finished stack takes to shrink away at the end. */
const EXIT = 0.18;
/** Half-size of the quad each stack is drawn in, in units. */
const QUAD = 0.9;
/** The stack stands on the quad this far below its middle, as a share of its half-size. */
const FOOT = 0.8;
// Heights in units: where the stack stands, how tall a half is and how tall the whole deck is when squared up.
const BASE = -1.1;
const HALF = 0.95;
const DECK = 0.85;
// The corner of each half that lets the cards go, at this height.
const HOLD = -0.1;

const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);

/** Both versions share one builder; `calm` is the reduced-motion one: a tidy deck, no jog, no shake. */
function make(fx: Fx<Params>, calm: boolean): void {
  const n = Math.round(fx.p.cards);
  const w = 0.45 * fx.p.cardSize;
  const gap = fx.p.gapWidth;
  const riffle = 0.8 / fx.p.riffleSpeed;
  const settle = fx.p.settleTime;
  const tilt = fx.p.tilt;
  const k = Math.sqrt(fx.intensity);
  const chunk = fx.look.chunk;
  const unit = 1 / QUAD;
  const landed = RAISE + LAG + riffle;
  const done = landed + settle;
  const glintAt = landed + 0.3 * settle;
  const pitchHalf = HALF / n;
  // Each card standing in the middle is the two that fell on it, so the stack's edges stay thick enough to read.
  const pitchDeck = DECK / n;
  const jogMax = calm ? 0 : 0.12 * fx.p.jog;
  const bendMax = fx.p.bend;

  // How much of the deck has left the halves, and how many cards stand in the middle (the stack lags the halves by
  // the time a card takes to fall).
  const sent = (t: number): number => clamp01((t - RAISE) / riffle);
  const stacked = (t: number): number => n * clamp01((t - RAISE - LAG) / riffle);
  const top = (t: number): number => BASE + pitchDeck * stacked(t);
  // The stack and the halves come up fast, and go away over the last EXIT seconds.
  const exiting = (t: number): number => 1 - ease.inOut(clamp01((t - (DURATION - EXIT)) / EXIT));
  const rise = (t: number): number => 0.2 + 0.8 * ease.outBack(clamp01(t / RAISE));
  // The halves splay wide as they are lifted, settle, then close up a little as they empty. Each leans out from the gap.
  const theta = (t: number): number => tilt + 0.35 * (1 - ease.outCubic(clamp01(t / RAISE))) - 0.35 * tilt * sent(t);

  // ---- The two halves: held up in a V, bent, losing a card at a time from their inner corners.
  for (const side of [-1, 1] as const) {
    const size = (u: number): number => QUAD * rise(u * DURATION) * exiting(u * DURATION);
    fx.shape(cardStack, {
      name: 'halves', size, color: 'primary', color2: 'core', color3: 'secondary', glow: 0.35,
      rot: (u) => -side * theta(u * DURATION),
      // The pivot is the middle of the stack's foot; its inner corner stays where the cards leave it.
      pos: (u) => {
        const a = theta(u * DURATION);
        const s = size(u);
        return [side * (gap / 2 + w * Math.cos(a) + FOOT * s * Math.sin(a)), HOLD - w * Math.sin(a) + FOOT * s * Math.cos(a)];
      },
      p: {
        w: w / QUAD, pitch: pitchHalf / QUAD, unit: unit * Math.sqrt(chunk),
        count: (u) => n * (1 - sent(u * DURATION)),
        bend: (u) => (bendMax / QUAD) * ease.out(clamp01((u * DURATION) / RAISE)) * (1 - 0.5 * sent(u * DURATION)),
      },
    });
  }

  // ---- The waterfall: cards peel off the two halves in turn and drop into the middle, bars seen edge on. A card
  // vanishes as it reaches the top of the stack, which is rising to meet it.
  for (const side of [-1, 1] as const) {
    const at = RAISE + (side > 0 ? riffle / (2 * n) : 0);
    const emit = riffle * (1 - 1 / (2 * n));
    const across = gap / 2 / FALL;
    fx.sprites({
      name: 'cards', sprite: 'square', at, count: n, emit, life: [0.9 * FALL, FALL],
      from: { shape: 'point', at: [-side * gap / 2, HOLD] }, dir: side < 0 ? 0 : Math.PI, spread: 0.05,
      speed: [0.9 * across, 1.1 * across], gravity: 25,
      size: [0.04, 0.05], aspect: [9 * fx.p.cardSize, 11 * fx.p.cardSize], rot: [-0.35, 0.35],
      sizeOver: fall(0.8), color: ['accent', 'secondary', 'core'], glow: 0.3,
      each: (p) => {
        const born = at + (emit * (p.i + 0.5)) / p.n;
        const above = (p.y - top(born + p.age) - 0.03) / 0.12;
        p.size *= clamp01(above);
      },
    });
  }

  // ---- The stack: the cards land one on another, a little out of true, then it taps square and its light passes up
  // the bright edges.
  const squared = (t: number): number => 1 - ease.outCubic(clamp01((t - landed) / settle));
  fx.shape(cardStack, {
    name: 'stack', pos: (u) => [0, BASE + FOOT * QUAD * exiting(u * DURATION)],
    size: (u) => QUAD * exiting(u * DURATION),
    color: 'primary', color2: 'core', color3: 'accent', glow: 0.35,
    p: {
      w: w / QUAD, pitch: pitchDeck / QUAD, unit: unit * Math.sqrt(chunk),
      count: (u) => stacked(u * DURATION),
      bend: (u) => ((0.4 * bendMax) / QUAD) * squared(u * DURATION),
      jog: (u) => (jogMax / QUAD) * squared(u * DURATION),
      glint: (u) => {
        const g = (u * DURATION - glintAt) / 0.35;
        return g < 0 || g > 1 ? -1 : g;
      },
    },
  });

  // ---- Light slides along the bright top edge of the squared stack, and a star twinkles at its end.
  const topY = BASE + DECK + 0.02;
  const sweep = (a: number) => (u: number): number => clamp01((u * DURATION - glintAt - a) / 0.3);
  fx.ribbon({
    name: 'shine', color: ['core', 'accent'], glow: 0.9, segments: 10,
    path: (s) => [-w + 2 * w * s, topY], head: (u) => ease.out(sweep(0)(u)), tail: (u) => ease.inOut(sweep(0.12)(u)),
    width: 0.09 * Math.sqrt(chunk), taper: (s) => 0.3 + 0.7 * s,
  });
  fx.sprites({
    name: 'shine', sprite: 'flare', at: Math.min(glintAt + 0.25, DURATION - 0.45), count: 3 * k, emit: 0.08, life: [0.2, 0.3],
    from: { shape: 'point', at: [w, topY] }, speed: [0.2, 0.9], drag: 2, size: [0.1, 0.17], sizeOver: bump(0.35),
    color: ['core', 'accent'], glow: 1,
  });

  // ---- The tap: a puff off the table as the stack squares up.
  fx.sprites({
    name: 'dust', sprite: 'mote', at: landed, count: fx.p.dust * k, emit: 0.06, life: [0.25, 0.45],
    from: { shape: 'line', from: [-w, BASE], to: [w, BASE] }, dir: Math.PI / 2, spread: Math.PI * 0.9, speed: [0.6, 1.8], gravity: 4, drag: 1,
    size: [0.05, 0.09], sizeOver: fall(0.3), color: ['core', 'secondary'], glow: 0.8,
  });

  // ---- The chatter of the cards, the light and the tap.
  fx.sound('sweep', { at: RAISE, volume: 0.5 });
  for (let i = 0; i < 6; i += 1) fx.sound('pop', { at: RAISE + (riffle * (i + 0.5)) / 6, volume: 0.3 });
  fx.sound('hit', { at: landed, volume: 0.4 });
  fx.sound('sparkle', { at: Math.min(glintAt, DURATION - 0.6), volume: 0.35 });
  if (!calm) fx.feel({ at: landed, shake: 0.04 });
  void done;
}

export default defineEffect({
  id: 'ui.card-games',
  title: 'Card riffle',
  category: 'ui',
  kind: 'debris',
  objects: ['halves', 'stack'],
  use: 'A deck is shuffled or a hand is dealt: two halves of a deck riffle together into one neat column. Play it where the cards sit, on a shuffle, a draw or a new hand.',
  find: {
    en: ['card', 'cards', 'shuffle', 'riffle', 'deck', 'deal', 'card game', 'poker', 'casino', 'draw a card', 'collectible card'],
    zh: ['洗牌', '纸牌', '发牌', '牌组', '卡牌', '赌场', '抽卡'],
  },
  events: ['ui.confirm'],
  timing: 'once',
  duration: DURATION,
  extent: 1.9,
  center: [0, -0.1],
  extentMax: 2.9,
  params: {
    riffleSpeed: { default: 1.4, min: 1, max: 2.5, about: 'How fast the cards peel off the two halves; 2.5 is a flick of the thumbs, 1 a slow shuffle.' },
    gapWidth: { default: 0.5, min: 0.2, max: 1.2, about: 'Distance between the two halves where the cards fall, in units; wider gives a longer drop.' },
    settleTime: { default: 0.3, min: 0.1, max: 0.45, about: 'Seconds the stack takes to tap square after the last card lands.' },
    cards: { default: 8, min: 5, max: 12, about: 'Cards drawn in each half, and falling from it; rounded to a whole number.' },
    cardSize: { default: 1, min: 0.6, max: 1.5, about: 'Width of the cards; 1 is about a character wide.' },
    bend: { default: 0.12, min: 0, max: 0.35, about: 'How far the halves arch while the cards are bent; 0 keeps them flat.' },
    jog: { default: 1, min: 0, max: 1.5, about: 'How far cards slide sideways out of line while they land; 0 stacks them dead square.' },
    tilt: { default: 0.5, min: 0.25, max: 0.85, about: 'How steeply the two halves lean into a V, in radians.' },
    dust: { default: 10, min: 0, max: 24, about: 'Specks of dust puffed off the table as the stack taps square; 0 for none.' },
  },
  variants: {
    casino: {
      about: 'A gold-edged deck on black with a red flick of backs, bigger and slower, for a casino table.',
      colors: ['#1c1c24', '#6b1218', '#d8a21c', '#fff3c4'], params: { cards: 12, cardSize: 1.2, riffleSpeed: 1.1, settleTime: 0.4 },
    },
    sloppy: {
      about: 'A careless shuffle: cards arch wide, slide out of line and take a long time to be knocked straight.',
      params: { jog: 1.5, bend: 0.3, settleTime: 0.45, tilt: 0.7 },
    },
    quick: {
      about: 'A fast cut with few cards, no dust and barely a tap, for a small interface sound.',
      params: { riffleSpeed: 2.5, settleTime: 0.1, cards: 5, dust: 0, jog: 0.4 }, volume: 0.7, shake: 0,
    },
    grand: {
      about: 'A wide, full deck dropped a long way into a heavy tap and a cloud of dust, for a big reveal.',
      params: { cards: 12, cardSize: 1.4, gapWidth: 1, dust: 24, riffleSpeed: 1.2 }, shake: 2, pitch: 0.8,
    },
    frost: {
      about: 'An icy pale-blue deck that shuffles flat and square, with a clean bright edge.',
      colors: ['#7fd0f5', '#2a6fb0', '#e6fbff', '#b7ecff'], params: { bend: 0.05, jog: 0.3, dust: 4 },
    },
    squareUp: {
      about: 'Flat loose cards fall out of line and slide together into a neat stack with a long, quiet square-up.',
      params: { bend: 0, tilt: 0.25, gapWidth: 0.9, jog: 1.5, settleTime: 0.45, cards: 10, riffleSpeed: 1.2 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
