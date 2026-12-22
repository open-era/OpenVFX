import { clamp01, defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import {
  flipCountdownBar,
  flipCountdownCard,
  flipCountdownFlash,
  flipCountdownHalo,
  flipCountdownHousing,
} from '../../shapes/ui-flip-countdown-bar.ts';

type Params = 'startSec' | 'cardScale' | 'flipTime' | 'segments' | 'barHeight' | 'gloss' | 'tickGlow' | 'sparks';

const DURATION = 3.4;
const OPEN = 0.14;
const EXIT = 0.30;
const EXIT_START = DURATION - EXIT;
const ZERO_AT = 2.55;
const ZERO_DUR = 0.5;
const BOUNCE = 0.10;
const FLASH_SPREAD = 0.28;

const digitAt = (v: number, i: number): number => (i === 0 ? Math.floor(v / 10) % 10 : v % 10);

/** Shared builder for the normal play and its calm (reduced-motion) version. */
function make(fx: Fx<Params>, calm: boolean): void {
  const startSec = Math.max(3, Math.min(30, Math.round(fx.p.startSec)));
  const S = fx.p.cardScale;
  const segs = Math.max(4, Math.min(16, Math.round(fx.p.segments)));
  const barH = fx.p.barHeight;
  const gloss = fx.p.gloss;
  const tickGlow = fx.p.tickGlow;
  const sparkCount = Math.max(0, Math.round(fx.p.sparks));
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const phase0 = fx.rand.next();

  // Countdown timing: the last tick flips to 00 exactly as the alarm fires at ZERO_AT.
  const rawTick = (ZERO_AT - OPEN) / startSec;
  const flipDur = calm ? 0 : Math.min(fx.p.flipTime, rawTick * 0.92);
  const tickLen = (ZERO_AT - OPEN - flipDur) / startSec;
  const landAt = (n: number): number => OPEN + n * tickLen + flipDur;

  // Board layout in effect units, scaled by the card size and the bar height.
  const cardW = 0.72 * S;
  const cardH = 1.02 * S;
  const gap = 0.10 * S;
  const rowW = 2 * cardW + gap;
  const cardX = (cardW + gap) / 2;
  const cardY = 0.195 * S;
  const bh = barH * S;
  const barY = -0.465 * S - bh / 2;
  const innerHalfW = rowW / 2 + 0.17 * S;
  const innerTop = 0.835 * S;
  const innerBottom = -0.625 * S - bh;
  const yc = (innerTop + innerBottom) / 2;
  const rim = 0.10 * S;
  const outerHalfW = innerHalfW + rim;
  const outerHalfH = (innerTop - innerBottom) / 2 + rim;

  const housingHalfH = outerHalfH / 0.92;
  const housingHalfW = outerHalfW / 0.92;
  const cardHalfH = (cardH / 2) / 0.92;
  const cardHalfW = (cardW / 2) / 0.92;
  const barHalfH = (bh / 2) / 0.92;
  const barHalfW = (rowW / 2) / 0.92;
  const haloHalfH = outerHalfH + 0.52 * S;
  const haloHalfW = outerHalfW + 0.52 * S;
  const flashHalfH = outerHalfH * (1 + FLASH_SPREAD) / 0.92;
  const flashHalfW = outerHalfW * (1 + FLASH_SPREAD) / 0.92;

  // Housing trough coordinates in the housing shape's normalized space.
  const troughY = (barY - yc) / housingHalfH;
  const troughH = (bh / 2) / housingHalfH;
  const troughW = (rowW / 2) / housingHalfH;
  // Halo board box and flash board box in their own normalized spaces.
  const haloHx = outerHalfW / haloHalfH;
  const haloHy = outerHalfH / haloHalfH;
  const flashAspect = outerHalfW / outerHalfH;
  const flashHx = 0.92 * flashAspect / (1 + FLASH_SPREAD);
  const flashHy = 0.92 / (1 + FLASH_SPREAD);

  const snapFlat = (s: number): number => (flat && s < 0.07 ? 0 : s);
  const envAt = (t: number): number => {
    const open = calm ? 0.86 + 0.14 * ease.outCubic(clamp01(t / 0.24)) : 0.66 + 0.34 * ease.outCubic(clamp01(t / OPEN));
    const shut = 1 - ease.inCubic(clamp01((t - (EXIT_START + 0.04)) / (EXIT - 0.07)));
    return open * snapFlat(shut);
  };

  // Current value, tick index and per-card flap state.
  const valueAt = (t: number): number => {
    if (t <= OPEN) return startSec;
    if (t >= ZERO_AT) return 0;
    return Math.max(0, Math.min(startSec, Math.ceil(startSec * (ZERO_AT - t) / (ZERO_AT - OPEN) - 1e-9)));
  };

  const stateAt = (i: number, t: number): [number, number, number] => {
    const start = digitAt(startSec, i);
    if (calm) {
      const d = digitAt(valueAt(t), i);
      return [d, d, 0];
    }
    if (t <= OPEN) return [start, start, 0];
    if (t >= ZERO_AT) {
      const z = digitAt(0, i);
      return [z, z, 0];
    }
    const n = Math.min(startSec, Math.floor((t - OPEN) / tickLen + 1e-9));
    if (n <= 0) return [start, start, 0];
    const pd = digitAt(startSec - (n - 1), i);
    const nd = digitAt(startSec - n, i);
    if (pd === nd) return [nd, nd, 0];
    const since = t - (OPEN + n * tickLen);
    if (since >= flipDur) return [nd, nd, 0];
    return [pd, nd, clamp01(since / flipDur)];
  };

  // Mild bounce of a card when its digit change lands.
  const bounceY = (i: number, t: number): number => {
    if (calm || t <= OPEN || t >= ZERO_AT) return 0;
    const n = Math.min(startSec, Math.floor((t - OPEN) / tickLen + 1e-9));
    if (n <= 0) return 0;
    if (digitAt(startSec - (n - 1), i) === digitAt(startSec - n, i)) return 0;
    const x = (t - landAt(n)) / BOUNCE;
    if (x <= 0 || x >= 1) return 0;
    return -0.024 * S * Math.sin(Math.PI * x) * (1 - 0.3 * x);
  };

  // Per-card landing flash plus the shared zero pulse on both cards.
  const cardFlashAt = (i: number, t: number): number => {
    if (calm || t <= OPEN) return 0;
    let f = 0;
    const nMax = Math.min(startSec, Math.floor((t - OPEN) / tickLen + 1e-9));
    for (let n = Math.max(1, nMax - 1); n <= nMax; n += 1) {
      const changed = digitAt(startSec - (n - 1), i) !== digitAt(startSec - n, i);
      const dt = t - landAt(n);
      if (changed && dt >= 0) f = Math.max(f, Math.exp(-dt / 0.075));
    }
    const dz = t - ZERO_AT;
    if (dz >= 0) f = Math.max(f, 0.85 * Math.exp(-dz / 0.11));
    return tickGlow * f;
  };

  // Shared pulse for halo, housing trim and bar (tick landings and a bigger one at zero).
  const pulseAt = (t: number): number => {
    if (calm) return t >= ZERO_AT ? 0.35 * Math.exp(-(t - ZERO_AT) / 0.22) : 0;
    let v = 0;
    const nMax = Math.min(startSec, Math.max(0, Math.floor((t - OPEN) / tickLen + 1e-9)));
    for (let n = Math.max(1, nMax - 1); n <= nMax; n += 1) {
      const dt = t - landAt(n);
      if (dt >= 0) v = Math.max(v, Math.exp(-dt / 0.09));
    }
    const dz = t - ZERO_AT;
    if (dz >= 0) v = Math.max(v, 1.35 * Math.exp(-dz / 0.13));
    return tickGlow * v;
  };

  // Progress bar remaining fraction, draining smoothly with the countdown.
  const fillAt = (t: number): number => {
    if (t <= OPEN) return 1;
    if (t >= ZERO_AT) return 0;
    return clamp01((ZERO_AT - t) / (ZERO_AT - OPEN));
  };

  // ---- 1. Backlight halo / flat accent rim behind the board.
  fx.shape(flipCountdownHalo, {
    name: 'halo',
    pos: (u) => [0, yc * envAt(u * DURATION)] as [number, number],
    size: [(u) => haloHalfW * envAt(u * DURATION), (u) => haloHalfH * envAt(u * DURATION)],
    color: 'primary',
    color2: 'accent',
    glow: soft ? 0.75 : 0.04,
    p: { hx: haloHx, hy: haloHy, strength: (u) => 0.8 + 0.35 * pulseAt(u * DURATION) },
  });

  // ---- 2. Board housing with the segmented bar trough.
  fx.shape(flipCountdownHousing, {
    name: 'housing',
    pos: (u) => [0, yc * envAt(u * DURATION)] as [number, number],
    size: [(u) => housingHalfW * envAt(u * DURATION), (u) => housingHalfH * envAt(u * DURATION)],
    color: 'secondary',
    color2: 'accent',
    color3: 'core',
    glow: soft ? 0.28 : 0.04,
    p: {
      troughY,
      troughH,
      troughW,
      gloss,
      phase: phase0,
      pulse: (u) => 0.8 * pulseAt(u * DURATION),
    },
  });

  // ---- 3. The two split-flap digit cards, tens and units.
  for (let i = 0; i < 2; i += 1) {
    const sx = i === 0 ? -cardX : cardX;
    fx.shape(flipCountdownCard, {
      name: 'flaps',
      pos: (u) => {
        const t = u * DURATION;
        const env = envAt(t);
        return [sx * env, (cardY * env + bounceY(i, t)) * 1] as [number, number];
      },
      size: [(u) => cardHalfW * envAt(u * DURATION), (u) => cardHalfH * envAt(u * DURATION)],
      color: 'secondary',
      color2: 'accent',
      color3: 'core',
      glow: soft ? 0.30 : 0.05,
      p: {
        fromDigit: (u) => stateAt(i, u * DURATION)[0],
        toDigit: (u) => stateAt(i, u * DURATION)[1],
        flap: (u) => stateAt(i, u * DURATION)[2],
        gloss,
        flash: (u) => cardFlashAt(i, u * DURATION),
        weight: 1.05,
        phase: (phase0 + i * 0.271) % 1,
      },
    });
  }

  // ---- 4. Draining segmented progress bar below the cards.
  fx.shape(flipCountdownBar, {
    name: 'bar',
    pos: (u) => [0, barY * envAt(u * DURATION)] as [number, number],
    size: [(u) => barHalfW * envAt(u * DURATION), (u) => barHalfH * envAt(u * DURATION)],
    color: 'primary',
    color2: 'accent',
    color3: 'core',
    glow: soft ? 0.55 : 0.08,
    p: {
      fill: (u) => fillAt(u * DURATION),
      segments: segs,
      gloss,
      flash: (u) => 0.7 * pulseAt(u * DURATION),
      phase: phase0,
    },
  });

  // ---- 5. Tiny sparks fizzing off the card seam during the count and popping at zero.
  const sparkSize = Math.sqrt(S);
  fx.sprites({
    name: 'sparks',
    sprite: 'spark',
    at: OPEN,
    emit: Math.max(0.05, ZERO_AT - OPEN - 0.04),
    count: sparkCount > 0 && !calm ? Math.round(sparkCount * 1.2 * fx.intensity) : 0,
    life: [0.18, 0.34],
    from: { shape: 'box', w: rowW * 0.88, h: 0.05 * S, at: [0, -0.315 * S] },
    dir: Math.PI * 0.5,
    spread: 1.5,
    speed: [0.5, 1.8],
    gravity: 4.2,
    drag: 2.2,
    size: [0.052 * sparkSize, 0.08 * sparkSize],
    aspect: [1.6, 2.6],
    sizeOver: keys([0, 0.35], [0.2, 1], [1, 0]),
    alphaOver: fade(0.05, 0.4),
    color: ['core', 'accent'],
    glow: soft ? 0.95 : 0.3,
  });
  fx.sprites({
    name: 'sparks',
    sprite: 'spark',
    at: ZERO_AT,
    emit: 0.02,
    count: sparkCount > 0 && !calm ? Math.round(sparkCount * 2 * fx.intensity) : 0,
    life: [0.3, 0.52],
    from: { shape: 'box', w: rowW * 0.9, h: 0.06 * S, at: [0, -0.315 * S] },
    dir: Math.PI * 0.5,
    spread: 2.0,
    speed: [1.0, 2.9],
    gravity: 4.5,
    drag: 2.4,
    size: [0.055 * sparkSize, 0.09 * sparkSize],
    aspect: [1.7, 3.0],
    sizeOver: keys([0, 0.35], [0.2, 1], [1, 0]),
    alphaOver: fade(0.04, 0.45),
    color: ['core', 'accent'],
    glow: soft ? 1 : 0.32,
  });

  // ---- 6. Zero alarm ring expanding from the board when the countdown empties.
  fx.shape(flipCountdownFlash, {
    name: 'zeroFlash',
    at: ZERO_AT,
    dur: ZERO_DUR,
    pos: (u) => [0, yc * envAt(ZERO_AT + u * ZERO_DUR)] as [number, number],
    size: [(u) => flashHalfW * envAt(ZERO_AT + u * ZERO_DUR), (u) => flashHalfH * envAt(ZERO_AT + u * ZERO_DUR)],
    color: 'core',
    color2: 'accent',
    alpha: (u) => (calm ? 0.72 : 1) * (1 - u) * (1 - u),
    glow: soft ? 0.7 : 0.1,
    p: {
      hx: flashHx,
      hy: flashHy,
      spread: calm ? ramp(0.01, 0.06, ease.out) : ramp(0.02, FLASH_SPREAD, ease.outCubic),
      width: ramp(1, 0.35),
    },
  });

  // ---- Timing, sounds, feel and the zero signal.
  if (calm) {
    fx.sound('click', { at: 0.08, volume: 0.32, pitch: 1.0 });
    fx.sound('tick', { at: ZERO_AT, volume: 0.24, pitch: 0.92 });
    fx.sound('chime', { at: ZERO_AT, volume: 0.3, pitch: 0.95 });
  } else {
    fx.sound('click', { at: OPEN, volume: 0.34, pitch: 1.02 });
    for (let n = 1; n <= startSec; n += 1) {
      fx.sound('tick', { at: landAt(n), volume: 0.16, pitch: 0.9 + (n % 2) * 0.05 });
    }
    fx.sound('chime', { at: ZERO_AT, volume: 0.42, pitch: 0.9 });
    fx.feel({ at: ZERO_AT, shake: 0.05, zoom: 0.015 });
  }
  fx.signal('zero', ZERO_AT);
}

export default defineEffect({
  id: 'ui.flip-countdown-bar',
  title: 'Flip countdown bar',
  category: 'ui',
  use: 'Play on a game screen to run a split-flap countdown timer whose segmented progress bar drains in step with the flipping digits.',
  find: {
    en: [
      'flipping countdown with progress bar',
      'split-flap countdown',
      'flip timer bar',
      'flip clock countdown',
      'countdown progress bar',
      'departure board timer',
      'timer flipping digits',
      'time limit countdown',
    ],
    zh: ['翻牌倒计时', '翻页计时器', '倒计时进度条', '翻牌倒计时进度条', '限时翻牌钟'],
  },
  events: ['ui.select', 'ui.confirm', 'level.start'],
  timing: 'once',
  duration: DURATION,
  extent: 1.60,
  extentMax: 2.20,
  kind: 'hud',
  objects: ['housing'],
  params: {
    startSec: {
      default: 8,
      min: 3,
      max: 30,
      about: 'Starting number of seconds on the board; it counts down to zero.',
    },
    cardScale: {
      default: 1,
      min: 0.7,
      max: 1.35,
      about: 'Overall size of the flap cards, housing and progress bar.',
    },
    flipTime: {
      default: 0.18,
      min: 0.07,
      max: 0.30,
      about: 'Seconds one flap takes to fall, clipped to fit between ticks.',
    },
    segments: {
      default: 10,
      min: 4,
      max: 16,
      about: 'Number of segments dividing the progress bar.',
    },
    barHeight: {
      default: 0.2,
      min: 0.1,
      max: 0.34,
      about: 'Height of the progress bar in effect units, growing its trough.',
    },
    gloss: {
      default: 0.65,
      min: 0.1,
      max: 1.3,
      about: 'Strength of the card and housing gloss, bevel and hinge highlight.',
    },
    tickGlow: {
      default: 1,
      min: 0.2,
      max: 1.8,
      about: 'Brightness of the landing flash on each card and the halo pulse.',
    },
    sparks: {
      default: 7,
      min: 0,
      max: 20,
      about: 'Small sparks fizzing from the card seam while counting and popping at zero; 0 for none.',
    },
  },
  variants: {
    urgent: {
      about: 'A fast red alert countdown with quick snaps, a taller bar and extra sparks.',
      colors: ['#ff5340', '#471410', '#ffd166', '#fff2e8'],
      params: { flipTime: 0.11, barHeight: 0.27, segments: 14, tickGlow: 1.45, sparks: 12 },
    },
    mini: {
      about: 'A small quiet counter with a low bar, no halo and no sparks.',
      colors: ['#7ef0d0', '#123c3a', '#e6fff8', '#ffffff'],
      parts: { halo: { off: true } },
      params: { cardScale: 0.78, barHeight: 0.13, sparks: 0, gloss: 0.45, tickGlow: 0.75 },
    },
    mega: {
      about: 'A big bright display board with a tall bar, heavy gloss and a shower of sparks.',
      colors: ['#ffd166', '#3b2a12', '#ff8a3d', '#fff6dd'],
      params: { cardScale: 1.28, barHeight: 0.31, segments: 16, tickGlow: 1.6, sparks: 16, gloss: 0.95 },
    },
    tension: {
      about: 'A longer violet ten-second count with slow heavy flaps and a thicker bar.',
      colors: ['#c58bff', '#241238', '#ff7ad9', '#fdf3ff'],
      params: { startSec: 10, flipTime: 0.29, barHeight: 0.25, segments: 12, tickGlow: 1.2 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
