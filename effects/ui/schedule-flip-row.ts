import { clamp01, defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { flapCard, flipBackGlow, flipHousing } from '../../shapes/ui-schedule-flip-row.ts';

type Params = 'digits' | 'value' | 'cardScale' | 'flips' | 'flipTime' | 'stagger' | 'gloss' | 'catchGlow' | 'sparks' | 'weight';

const DURATION = 2.15;
const OPEN = 0.12;
const EXIT = 0.28;
const BOUNCE = 0.09;
const HOLD = 0.16;
const EXIT_START = DURATION - EXIT;
const WINDOW = EXIT_START - OPEN - BOUNCE - HOLD;

/** The digits the row settles on, left to right: shorter numbers pad with zeros, extra high digits drop off. */
function targetDigits(value: number, count: number): number[] {
  const text = String(Math.max(0, Math.round(value))).padStart(count, '0').slice(-count);
  return Array.from(text, (ch) => Number(ch));
}

/** Shared builder for normal and calm (reduced-motion) plays. Calm shows the settled row with no flapping. */
function make(fx: Fx<Params>, calm: boolean): void {
  const n = Math.max(3, Math.min(7, Math.round(fx.p.digits)));
  const S = fx.p.cardScale;
  const flips = Math.max(2, Math.min(8, Math.round(fx.p.flips)));
  const rawFlip = fx.p.flipTime;
  const rawStagger = fx.p.stagger;
  // Shrink the whole sequence evenly if a take asks for more flips than the timeline holds, so it always lands before exit.
  const rawTotal = (n - 1) * rawStagger + flips * rawFlip;
  const tempo = rawTotal > WINDOW ? WINDOW / rawTotal : 1;
  const flipDur = rawFlip * tempo;
  const stagger = rawStagger * tempo;

  const gloss = fx.p.gloss;
  const catchGlow = fx.p.catchGlow;
  const weight = fx.p.weight;
  const sparks = fx.p.sparks;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const phase0 = fx.rand.next();

  const cardW = 0.80 * S;
  const cardH = 1.10 * S;
  const gap = 0.09 * S;
  const pitch = cardW + gap;
  const rowW = n * cardW + (n - 1) * gap;
  const sidePad = 0.16 * S;
  const vertPad = 0.12 * S;
  const outerW = rowW + 2 * sidePad;
  const outerH = cardH + 2 * vertPad;
  const pad = 0.30 * S;
  const glowQuadW = outerW / 2 + pad;
  const glowQuadH = outerH / 2 + pad;

  const housingHalfW = outerW / (2 * 0.90);
  const housingHalfH = outerH / (2 * 0.86);
  const cardHalfW = cardW / (2 * 0.86);
  const cardHalfH = cardH / (2 * 0.88);
  const backHx = (outerW / 2) / glowQuadH;
  const backHy = (outerH / 2) / glowQuadH;

  const targets = targetDigits(fx.p.value, n);
  const lastLand = calm ? 0.28 : OPEN + (n - 1) * stagger + flips * flipDur;

  const snapFlat = (s: number): number => (flat && s < 0.07 ? 0 : s);
  const rowEnv = (u: number): number => {
    const t = u * DURATION;
    const open = calm
      ? 0.82 + 0.18 * ease.outCubic(clamp01(t / 0.24))
      : 0.64 + 0.36 * ease.outCubic(clamp01(t / OPEN));
    const shut = 1 - ease.inCubic(clamp01((t - EXIT_START) / (EXIT - 0.045)));
    return open * snapFlat(shut);
  };

  const bounceY = (i: number, t: number): number => {
    if (calm) return 0;
    const land = OPEN + i * stagger + flips * flipDur;
    const x = (t - land) / BOUNCE;
    if (x <= 0 || x >= 1) return 0;
    return -0.03 * S * Math.sin(Math.PI * x) * (1 - 0.3 * x);
  };

  const stateAt = (i: number, t: number): [number, number, number] => {
    const target = targets[i] ?? 0;
    if (calm) return [target, target, 0];
    const startDigit = ((target - flips) % 10 + 10) % 10;
    const local = t - (OPEN + i * stagger);
    if (local <= 0) return [startDigit, (startDigit + 1) % 10, 0];
    const total = flips * flipDur;
    if (local >= total) return [target, target, 0];
    const k = Math.min(flips - 1, Math.floor(local / flipDur));
    const f = clamp01((local - k * flipDur) / flipDur);
    const a = (startDigit + k) % 10;
    return [a, (a + 1) % 10, f];
  };

  const flashAt = (i: number, t: number): number => {
    if (calm) return 0;
    const land = OPEN + i * stagger + flips * flipDur;
    if (t < land) return 0;
    return catchGlow * Math.exp(-(t - land) / 0.075);
  };

  // ---- 1. Backlight halo (or accent rim in flat themes) behind the rail.
  fx.shape(flipBackGlow, {
    name: 'backGlow',
    size: [(u) => glowQuadW * rowEnv(u), (u) => glowQuadH * rowEnv(u)],
    color: 'accent',
    color2: 'primary',
    glow: soft ? 0.75 : 0.04,
    p: { hx: backHx, hy: backHy, strength: catchGlow },
  });

  // ---- 2. Rail housing the flap cards sit in.
  fx.shape(flipHousing, {
    name: 'housing',
    size: [(u) => housingHalfW * rowEnv(u), (u) => housingHalfH * rowEnv(u)],
    color: 'primary',
    color2: 'accent',
    color3: 'core',
    glow: soft ? 0.3 : 0.05,
    p: { gloss, phase: phase0 },
  });

  // ---- 3. Row of split-flap cards, each turning its flaps in sequence and landing on its digit.
  for (let i = 0; i < n; i += 1) {
    const x = (i - (n - 1) / 2) * pitch;
    const cardPhase = (phase0 + i * 0.271) % 1;
    fx.shape(flapCard, {
      name: 'flaps',
      pos: (u) => [x, bounceY(i, u * DURATION)],
      size: [(u) => cardHalfW * rowEnv(u), (u) => cardHalfH * rowEnv(u)],
      color: 'secondary',
      color2: 'accent',
      color3: 'core',
      glow: soft ? 0.32 : 0.06,
      p: {
        fromDigit: (u) => stateAt(i, u * DURATION)[0],
        toDigit: (u) => stateAt(i, u * DURATION)[1],
        flap: (u) => stateAt(i, u * DURATION)[2],
        gloss,
        flash: (u) => flashAt(i, u * DURATION),
        weight,
        phase: cardPhase,
      },
    });
  }

  // ---- 4. Tiny sparks popping off each card as it catches its new digit.
  const perCard = sparks <= 0 ? 0 : Math.max(1, Math.round((sparks * fx.intensity) / n));
  for (let i = 0; i < n; i += 1) {
    const x = (i - (n - 1) / 2) * pitch;
    const land = OPEN + i * stagger + flips * flipDur;
    fx.sprites({
      name: 'sparks',
      sprite: 'spark',
      at: calm ? 0.1 + i * 0.04 : land,
      count: calm ? 0 : perCard,
      life: [0.22, 0.42],
      from: { shape: 'box', w: cardW * 0.7, h: 0.05 * S, at: [x, -cardH * 0.42] },
      dir: Math.PI * 0.5,
      spread: 1.85,
      speed: calm ? [0.5, 1.2] : [1.3, 3.0],
      gravity: 4.4,
      drag: 2.6,
      size: [0.05 * Math.sqrt(S), 0.085 * Math.sqrt(S)],
      aspect: [1.8, 3.2],
      sizeOver: keys([0, 0.3], [0.22, 1], [1, 0]),
      alphaOver: fade(0.05, 0.4),
      color: ['core', 'accent'],
      glow: soft ? 1 : 0.32,
    });
  }

  // ---- Timing, sound and the settled signal.
  if (calm) {
    fx.sound('click', { at: 0.06, volume: 0.34, pitch: 1.0 });
    fx.sound('tick', { at: 0.16, volume: 0.18, pitch: 1.04 });
  } else {
    for (let i = 0; i < n; i += 1) {
      const land = OPEN + i * stagger + flips * flipDur;
      fx.sound('tick', { at: land, volume: 0.25, pitch: 0.94 + i * 0.045 });
    }
    fx.sound('click', { at: lastLand, volume: 0.42, pitch: 1.0 });
    fx.feel({ at: lastLand, shake: 0.045 });
  }
  fx.signal('settled', calm ? 0.28 : lastLand);
}

export default defineEffect({
  id: 'ui.schedule-flip-row',
  title: 'Schedule flip row',
  category: 'ui',
  use: 'Play on a timetable, departure board or score readout to flip one horizontal row of digit cards in sequence to a new value.',
  find: {
    en: [
      'schedule rows flipping in sequence',
      'schedule row flip',
      'split-flap digits',
      'flipboard row',
      'departure board digits',
      'digits flip in sequence',
      'flip clock row',
      'timetable row update',
    ],
    zh: ['时刻表翻牌', '一行数字依次翻转', '翻页钟数字', '航班牌一行翻转', '日程牌翻动'],
  },
  events: ['ui.confirm', 'ui.select', 'level.start'],
  timing: 'once',
  duration: DURATION,
  extent: 2.8,
  extentMax: 4.85,
  kind: 'hud',
  objects: ['housing'],
  params: {
    digits: {
      default: 5,
      min: 3,
      max: 7,
      about: 'Number of flip cards along the row.',
    },
    value: {
      default: 12345,
      min: 0,
      max: 9999999,
      about: 'Target number the row settles on; shorter numbers pad with leading zeros and extra high digits are dropped.',
    },
    cardScale: {
      default: 1,
      min: 0.7,
      max: 1.35,
      about: 'Overall size of the cards and housing.',
    },
    flips: {
      default: 4,
      min: 2,
      max: 8,
      about: 'How many flaps each card turns before it lands on its digit.',
    },
    flipTime: {
      default: 0.14,
      min: 0.08,
      max: 0.18,
      about: 'Seconds one flap takes to fall.',
    },
    stagger: {
      default: 0.14,
      min: 0.05,
      max: 0.2,
      about: 'Seconds between neighbouring cards starting to flip.',
    },
    gloss: {
      default: 0.65,
      min: 0.15,
      max: 1.3,
      about: 'Strength of the card gloss, edge bevel and hinge highlight.',
    },
    catchGlow: {
      default: 1,
      min: 0.2,
      max: 1.6,
      about: 'Brightness of the landing flash on each card and of the halo behind the row.',
    },
    sparks: {
      default: 10,
      min: 0,
      max: 24,
      about: 'Tiny sparks popping off the cards as they land; 0 for none.',
    },
    weight: {
      default: 1,
      min: 0.8,
      max: 1.25,
      about: 'Thickness of the digit strokes on each flap.',
    },
  },
  variants: {
    departure: {
      about: 'A fast, chattering amber departure board with six quick flaps per card.',
      colors: ['#ffb347', '#5c2b1a', '#ffe9b0', '#fff8e8'],
      params: { flips: 6, flipTime: 0.11, stagger: 0.11, cardScale: 1.04, gloss: 0.8, catchGlow: 1.2 },
    },
    compact: {
      about: 'A small floating green phosphor row with four cards and no housing or halo.',
      colors: ['#67f2b0', '#16523c', '#d9ffe9', '#ffffff'],
      parts: { housing: { off: true }, backGlow: { off: true } },
      params: { digits: 4, value: 1245, flips: 3, stagger: 0.12, cardScale: 0.82, sparks: 6 },
    },
    heavy: {
      about: 'A big slow mechanical board with five large cards, long heavy flaps and extra sparks.',
      colors: ['#b8b3ff', '#2b2450', '#ffd166', '#fff4e0'],
      params: { value: 40735, flips: 2, flipTime: 0.18, stagger: 0.2, cardScale: 1.05, gloss: 1.05, catchGlow: 1.3, sparks: 18 },
    },
    busSign: {
      about: 'A wide amber bus rollsign row of seven chunky dark cards whose flaps stutter forward in quick left-to-right jerks.',
      colors: ['#ffb000', '#221f1a', '#f7edd4', '#fffdf0'],
      params: { digits: 7, value: 1280465, flips: 6, flipTime: 0.08, stagger: 0.2, cardScale: 0.82, gloss: 0.55, catchGlow: 1.05, sparks: 12, weight: 1.25 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
