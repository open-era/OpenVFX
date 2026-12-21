import { bump, clamp01, defineEffect, ease, fall, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { playingCard } from '../../shapes/arcane-card.ts';

type Param = 'fanSpread' | 'flipRate' | 'edgeGleam' | 'cardCount' | 'cardSize' | 'arcTrail' | 'glitter';

/** Seconds the whole play lasts. */
const DUR = 2.1;
/** Seconds the deck takes to fan out. */
const OPEN = 0.4;
/** Seconds the first card waits before it turns. */
const FIRST = 0.28;
/** Seconds the fan holds before it folds up (the flips are over before it, down to a flip rate of 0.7). */
const FOLD_AT = 1.5;
/** Seconds the fan takes to fold into the stack. */
const FOLD = 0.35;
/** Seconds the stack takes to vanish at the end. */
const GONE = 0.2;

/**
 * One builder for both versions. `calm` is the reduced-motion one: the fan opens without overshoot, the cards do not
 * pop out as they turn and the glitter holds still.
 */
function make(fx: Fx<Param>, calm: boolean): void {
  const n = Math.max(2, Math.round(fx.p.cardCount));
  const cs = fx.p.cardSize;
  const rate = fx.p.flipRate;
  const spread = fx.p.fanSpread;
  const gleam = fx.p.edgeGleam;
  const k = Math.sqrt(fx.intensity);
  const chunk = fx.look.chunk;

  // Card size in units, as half-width and half-height; a card stands on the fan's pivot at its foot.
  const H = 0.42 * cs;
  const W = 0.25 * cs;
  const PIVOT = -0.5 * cs;
  // The wave of turning cards runs left to right over a fixed share of the flip rate; each turn takes 0.3 / rate.
  const wave = 0.55 / rate;
  const turnDur = 0.3 / rate;

  const openAmt = (t: number): number => (calm ? ease.out(clamp01(t / OPEN)) : ease.outBack(clamp01(t / OPEN)));
  const folded = (t: number): number => 1 - ease.inOut(clamp01((t - FOLD_AT) / FOLD));
  // The deck pops in, and at the end the stack shrinks away.
  const size = (t: number): number => (0.55 + 0.45 * ease.out(clamp01(t / 0.12))) * (1 - ease.in(clamp01((t - (DUR - GONE)) / (GONE * 0.75))));

  for (let i = 0; i < n; i += 1) {
    const base = spread * (i / (n - 1) - 0.5);
    const t0 = FIRST + (i / (n - 1)) * wave;
    const flipped = (t: number): number => Math.PI * ease.inOut(clamp01((t - t0) / turnDur));
    const lean = (t: number): number => base * openAmt(t) * folded(t);
    // A turning card pops out along its own length a little.
    const reach = (t: number): number => H * (1 + (calm ? 0 : 0.14) * Math.sin(flipped(t)));
    fx.shape(playingCard, {
      name: 'cards', dur: DUR, loop: false,
      size: [
        (u) => Math.max(0.06, Math.abs(Math.cos(flipped(u * DUR)))) * W * size(u * DUR),
        (u) => H * size(u * DUR),
      ],
      pos: (u) => {
        const t = u * DUR;
        const a = lean(t);
        const r = reach(t) * size(t);
        return [r * Math.sin(a), PIVOT + r * Math.cos(a)];
      },
      rot: (u) => -lean(u * DUR),
      color: i % 2 === 0 ? 'primary' : 'secondary', color2: 'core', color3: 'accent', glow: 0.15,
      p: {
        face: (u) => (flipped(u * DUR) > Math.PI / 2 ? 1 : 0),
        gleam: (u) => {
          const te = t0 + turnDur;
          const s = (u * DUR - te) / 0.45;
          return s < 0 ? -1 : s > 1 ? 2 : s;
        },
        edge: gleam * (0.7 + 0.2 * chunk),
        turn: (u) => Math.sin(flipped(u * DUR)) ** 4,
        bloom: Math.min(1.5, gleam),
      },
    });
  }

  // ---- A trail of light follows the tips as the deck fans open, and runs back as it folds.
  const rr = 2 * H * 0.98;
  const sweep = (back: boolean) => (s: number): [number, number] => {
    const a = spread * 0.52 * (back ? 1 - 2 * s : 2 * s - 1);
    return [rr * Math.sin(a), PIVOT + rr * Math.cos(a)];
  };
  const trailW = 0.09 * fx.p.arcTrail * (0.8 + 0.2 * chunk);
  fx.ribbon({
    name: 'arc', at: 0.04, dur: 0.5, loop: false, path: sweep(false), head: ramp(0, 1, ease.outCubic),
    tail: (u) => clamp01((u - 0.3) / 0.7), width: (u) => trailW * (1 - 0.4 * u), color: ['core', 'primary', 'secondary'],
    alpha: fall(0.4), glow: 0.9,
  });
  fx.ribbon({
    name: 'arc', at: FOLD_AT, dur: FOLD + 0.05, loop: false, path: sweep(true), head: ramp(0, 1, ease.inOut),
    tail: (u) => clamp01((u - 0.3) / 0.7), width: (u) => trailW * 0.8 * (1 - 0.4 * u), color: ['core', 'primary', 'secondary'],
    alpha: fall(0.4), glow: 0.9,
  });

  // ---- Light catching on the cards as they turn: sparkles along the fan's tips, while the wave runs.
  const sparks = Math.round(gleam * n * 1.4 * k);
  if (sparks >= 1) {
    fx.sprites({
      name: 'gleam', at: FIRST, sprite: 'flare', count: sparks, emit: wave + turnDur, life: [0.25, 0.5],
      from: { shape: 'arc', r: 2 * H * 0.92, a0: Math.PI / 2 - spread / 2, a1: Math.PI / 2 + spread / 2, at: [0, PIVOT] },
      speed: [0.1, 0.5], drag: 2, size: [0.06 * cs, 0.12 * cs], sizeOver: bump(0.3), spin: calm ? 0 : [-4, 4],
      color: ['core', 'accent', 'core'], glow: 1,
    });
  }

  // ---- Glitter that floats up from the fan, in colours that follow the roles.
  const dust = Math.round(fx.p.glitter * k);
  if (dust >= 1) {
    fx.sprites({
      name: 'glitter', at: FIRST, sprite: 'mote', count: dust, emit: 1.0, life: [0.6, 1.0],
      from: { shape: 'disc', r: 0.55 * cs, at: [0, PIVOT + H * 1.1] }, speed: [0.1, 0.5], drag: 1.5, gravity: -0.5,
      size: [0.024 * cs, 0.048 * cs], sizeOver: bump(0.3), alphaOver: bump(0.35), wobble: calm ? undefined : { amp: 0.05, freq: 2 },
      color: ['accent', 'secondary', 'core'], glow: 1,
    });
  }

  // ---- A soft light behind the deck for the themes that have one, and a light for the hosts that do.
  if (fx.look.edge > 0.2) {
    fx.shape(glow, {
      name: 'glow', dur: DUR, loop: false, size: (u) => 1.5 * cs * size(u * DUR), pos: [0, PIVOT + H * 1.1], color: 'secondary', color2: 'primary',
      alpha: (u) => 0.4 * fx.look.edge * openAmt(u * DUR) * folded(u * DUR) * (0.6 + 0.4 * bump(0.5)(u)), glow: 1, p: { power: 1.8 },
    });
  }
  fx.light({ name: 'glow', dur: DUR, color: 'accent', radius: 4 * cs, intensity: bump(0.4) });

  fx.sound('sweep', { volume: 0.5, pitch: 1.3 });
  fx.sound('sparkle', { at: FIRST, volume: 0.5 });
  fx.sound('whoosh', { at: FOLD_AT, volume: 0.4, pitch: 1.4 });
  fx.sound('pop', { at: FOLD_AT + FOLD, volume: 0.35, pitch: 1.6 });
}

export default defineEffect({
  id: 'arcane.stage-magic',
  title: 'Fan of cards',
  category: 'arcane',
  kind: 'peel',
  objects: ['cards'],
  use: 'A magician or a card game shows a deck: it fans open, each card flips face up and catches the light, then the deck folds closed. Play it at the hand holding the deck.',
  find: {
    en: ['fan of cards', 'card fan', 'card trick', 'playing cards', 'deck of cards', 'magic trick', 'card flip', 'stage magic', 'shuffle', 'card spread', 'conjuring'],
    zh: ['扑克牌', '扇形牌', '魔术', '翻牌', '纸牌', '洗牌', '变牌', '发牌'],
  },
  events: ['chest.open', 'spawn', 'ui.confirm'],
  timing: 'once',
  duration: DUR,
  extent: 1.9,
  center: [0, 0.1],
  extentMax: 3.2,
  params: {
    fanSpread: { default: 1.9, min: 0.8, max: 3, about: 'How wide the deck fans open, in radians: 0.8 a tight handful, 3 almost a half circle.' },
    flipRate: { default: 1, min: 0.7, max: 2, about: 'How fast the cards flip face up: 0.7 a slow, showy wave, 2 a quick ripple.' },
    edgeGleam: { default: 1, min: 0, max: 2, about: 'How brightly the card edges catch the light and how many sparkles fly off the fan; 0 for none.' },
    cardCount: { default: 9, min: 5, max: 13, about: 'How many cards are in the fan, rounded to a whole number.' },
    cardSize: { default: 1.3, min: 0.7, max: 1.8, about: 'Size of the cards and the fan in units: 0.7 a pocket deck, 1.8 a giant stage deck.' },
    arcTrail: { default: 1, min: 0.3, max: 2.5, about: 'Thickness of the light that follows the card tips as the deck opens and closes.' },
    glitter: { default: 12, min: 0, max: 30, about: 'How much glitter floats up from the fan; 0 for none.' },
  },
  variants: {
    royal: {
      about: 'A full, wide fan of gold and crimson cards that gleams brightly, for a grand reveal.',
      colors: ['#c8142f', '#f2b705', '#fff1c4'], params: { cardCount: 13, fanSpread: 2.6, edgeGleam: 1.7 },
    },
    ghost: {
      about: 'A slow, pale-blue fan wreathed in drifting glitter, for a spectral or dream card trick.',
      colors: ['#8fe8ff', '#4a6dff', '#eaffff'], params: { flipRate: 0.75, glitter: 28, arcTrail: 1.8, edgeGleam: 1.4 },
    },
    pocket: {
      about: 'A small quick handful of cards, a flick of the wrist at close range.',
      params: { cardSize: 0.8, cardCount: 5, fanSpread: 1.2, flipRate: 1.8, glitter: 4 },
    },
    showman: {
      about: 'A huge, almost half-circle fan flipped in a slow showy wave with a thick trail of light.',
      colors: ['#7a2cff', '#ff2d95', '#fff36b'], params: { fanSpread: 3, cardSize: 1.7, cardCount: 13, flipRate: 0.7, arcTrail: 2.2 },
    },
    plain: {
      about: 'Just the cards: no trail, no sparkle and no glitter, for a table game that should stay calm.',
      params: { edgeGleam: 0.3, glitter: 0 }, parts: { arc: { off: true }, gleam: { off: true }, glow: { off: true } }, volume: 0.5,
    },
    edgeGlow: {
      about: 'Dark fanned playing cards with bright glowing edges and no extra trail or glitter.',
      colors: ['#161c33', '#211938', '#2a3f66', '#66f4ff'], glow: 2,
      params: { cardCount: 7, fanSpread: 2.2, cardSize: 1.5, flipRate: 2, edgeGleam: 2, glitter: 0 },
      parts: { arc: { off: true }, gleam: { off: true }, glow: { off: true } },
    },
    parted: {
      about: 'A wide, open fan of fewer smaller cards with clear gaps between neighbours, so a new card can be slipped into the space.',
      colors: ['#0f7a63', '#f4ecd6', '#f0b33c'],
      params: { cardCount: 5, fanSpread: 3, cardSize: 1.55, flipRate: 0.85, edgeGleam: 1.1, arcTrail: 1.2, glitter: 4 },
      parts: { cards: { size: 0.5 } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
