import { defineEffect, fall, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { flapBoard, flapRow } from '../../shapes/cosmic-flap.ts';

type Params =
  | 'digits' | 'flipSpeed' | 'plateGap' | 'plateSize' | 'stagger' | 'firstStop' | 'bold' | 'light' | 'clacks' | 'board';

const DURATION = 3.2;
const START = 0.15;

/** Both versions share one builder; `calm` is the reduced-motion one: the board lays its digits slowly, no specks. */
function make(fx: Fx<Params>, calm: boolean): void {
  const n = Math.round(fx.p.digits);
  const pw = fx.p.plateSize;
  const ph = pw * 1.35;
  const gap = fx.p.plateGap;
  const rate = calm ? Math.min(fx.p.flipSpeed, 7) : fx.p.flipSpeed;
  const first = fx.p.firstStop;
  const step = fx.p.stagger;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const rowW = n * pw + (n - 1) * gap;
  const pad = fx.p.board * 0.16 * pw + 0.02;
  const halfW = rowW / 2 + pad;
  const halfH = ph / 2 + pad;
  // The effect ends by fading in soft themes and by shrinking shut in flat ones, which have no see-through paint.
  const end = (u: number): number => (u < 0.88 ? 1 : Math.max(0, 1 - (u - 0.88) / 0.1));
  const fadeOut = flat ? undefined : end;
  const size: [(u: number) => number, (u: number) => number] | [number, number] = flat
    ? [(u) => halfW * end(u), (u) => halfH * end(u)]
    : [halfW, halfH];

  const rawSpan = first + (n - 1) * step;
  const maxSpan = DURATION - START - 0.22;
  const timeScale = rawSpan > maxSpan ? maxSpan / rawSpan : 1;
  const effFirst = first * timeScale;
  const effStep = step * timeScale;
  const rowP = { n, pw, ph, gap, rate, first: effFirst, step: effStep, t0: START, bold: fx.p.bold };
  const lastStop = Math.min(DURATION - 0.05, START + Math.round(rate * (effFirst + (n - 1) * effStep)) / rate);
  const uStop = Math.min(0.84, lastStop / DURATION);
  const uPeak = Math.min(0.87, Math.max(uStop + 0.02, (lastStop + 0.25) / DURATION));

  // Warm studio light: a pool behind the row that swells as the last plate lands and then holds.
  if (fx.p.light > 0) {
    if (flat) {
      // A warm slab showing round the board: flat themes have no light to spill.
      fx.shape(flapBoard, {
        name: 'light', size: [(u: number) => (halfW + 0.12 * fx.p.light) * end(u), (u: number) => (halfH + 0.12 * fx.p.light) * end(u)],
        color: 'accent', color2: 'accent', glow: 0, p: { round: 0.2 * pw, rim: 0.001 },
      });
    } else {
      const rise = keys([0, 0.35], [uStop, 0.5], [uPeak, 1], [0.88, 1], [1, 0]);
      fx.shape(glow, {
        name: 'light', size: [halfW + 0.7, halfH + 0.7], color: 'accent', color2: 'core', glow: 1,
        alpha: (u: number) => Math.min(1, 0.5 * fx.p.light) * rise(u), p: { radius: 1, power: 1.6 },
      });
    }
    fx.light({ name: 'light', color: 'accent', intensity: keys([0, 0.3], [uStop, 0.5], [uPeak, 1], [1, 0.8]), radius: halfW * 2 + 1.5 });
  }

  if (fx.p.board > 0) {
    fx.shape(flapBoard, {
      name: 'board', size, color: 'primary', color2: 'accent', glow: 0, ...(fadeOut ? { alpha: (u: number) => 0.85 * fadeOut(u) } : {}),
      p: { round: 0.14 * pw, rim: 0.035 * pw },
    });
  }
  fx.shape(flapRow, {
    name: 'plates', size, color: 'secondary', color2: 'secondary', glow: 0, ...(fadeOut ? { alpha: fadeOut } : {}),
    p: { ...rowP, part: 0 },
  });
  fx.shape(flapRow, {
    name: 'digits', size, color: 'core', color2: 'secondary', glow: flat ? 0 : 0.35, ...(fadeOut ? { alpha: fadeOut } : {}),
    p: { ...rowP, part: 1 },
  });

  // Each plate lands on its last flap with a puff of specks off its lower edge.
  if (!calm && fx.p.clacks > 0) {
    for (let c = 0; c < n; c++) {
      const stop = Math.min(DURATION - 0.05, START + Math.round(rate * (effFirst + c * effStep)) / rate);
      const x = -rowW / 2 + pw / 2 + c * (pw + gap);
      fx.sprites({
        name: 'clacks', at: stop, loop: false, sprite: 'spark', count: fx.p.clacks * k, life: [0.12, 0.26],
        from: { shape: 'line', from: [x - pw * 0.4, -ph * 0.5], to: [x + pw * 0.4, -ph * 0.5] }, dir: -Math.PI / 2, spread: 1.4,
        speed: [0.8 * pw / 0.46, 1.8 * pw / 0.46], drag: 4, size: [0.025, 0.05], aspect: [1.5, 2.5], sizeOver: fall(0.3),
        color: ['accent', 'core'], glow: 1,
      });
    }
  }

  fx.sound('hit', { volume: 0.25, pitch: 1.6 });
  fx.sound('pop', { at: lastStop, volume: 0.5, pitch: 0.8 });
  if (!calm) fx.feel({ at: lastStop, shake: 0.03 });
}

export default defineEffect({
  id: 'cosmic.space-race',
  title: 'Flip-board digits',
  category: 'cosmic',
  kind: 'hud',
  objects: ['board'],
  use: 'A split-flap board clacks through a row of digits and stops on zero, one plate after another, then holds under warm light. Place it at the centre of the board.',
  find: {
    en: ['flip board', 'split flap', 'countdown', 'flip clock', 'departure board', 'digits', 'scoreboard', 'odometer', 'ticker', 'number counter'],
    zh: ['翻板', '翻页时钟', '倒计时', '数字翻牌', '分翻显示牌', '计分牌', '数字滚动'],
  },
  events: ['level.start', 'score.gain'],
  timing: 'once',
  duration: DURATION,
  extent: 1.7,
  // The widest row the parameters allow, with the board's margin and the light's pool round it.
  extentMax: 4.5,
  source: 'space-race/flip-board-digits',
  params: {
    digits: { default: 5, min: 2, max: 8, about: 'Number of plates in the row (rounded to a whole number).' },
    flipSpeed: { default: 11, min: 6, max: 16, about: 'Flaps per second while a plate is turning; 6 is a slow clack, 16 a blur.' },
    plateGap: { default: 0.06, min: 0.02, max: 0.2, about: 'Gap between plates in units.' },
    plateSize: { default: 0.46, min: 0.3, max: 0.7, about: 'Width of one plate in units; its height is 1.35 times that.' },
    stagger: { default: 0.22, min: 0.1, max: 0.4, about: 'Seconds between one plate stopping and the next stopping, left to right.' },
    firstStop: { default: 0.9, min: 0.5, max: 1.4, about: 'Seconds the first plate keeps flipping before it stops on zero.' },
    bold: { default: 1, min: 0.5, max: 2, about: 'Weight of the digits: 0.5 thin strokes, 2 heavy ones.' },
    light: { default: 1, min: 0, max: 2, about: 'Strength of the warm studio light round the board; 0 for none.' },
    clacks: { default: 4, min: 0, max: 10, about: 'Specks thrown off each plate as it lands on zero; 0 for none.' },
    board: { default: 1, min: 0, max: 2, about: 'How much board shows round the plates: 2 a thick frame, 0 for none.' },
  },
  variants: {
    quick: {
      about: 'A fast flip with a tight row, for a snappy score or timer.',
      params: { flipSpeed: 16, firstStop: 0.5, stagger: 0.12, plateGap: 0.03 }, speed: 1.2,
    },
    heavy: {
      about: 'Big plates with bold digits and a wide board frame, like a stadium scoreboard.',
      params: { plateSize: 0.7, bold: 1.7, digits: 3, board: 1.6, plateGap: 0.12 }, shake: 2,
    },
    amber: {
      about: 'Black plates with amber digits and a strong warm glow, an airport departure board.',
      colors: ['#ffb000', '#2a2118', '#ff7a1a', '#ffe9b0'], params: { light: 1.6, clacks: 7 },
    },
    slow: {
      about: 'A slow, deliberate clack with wide gaps, one plate at a time.',
      params: { flipSpeed: 7, stagger: 0.4, firstStop: 1.2, plateGap: 0.14 }, pitch: 0.85,
    },
    scoreChase: {
      about: 'Bright cyan scoreboard digits flip to zero from left to right with a flash of gold sparks under each one.',
      colors: ['#102944', '#06121e', '#ffba32', '#65faff'], glow: 1.5,
      parts: { clacks: { size: 2 } },
      params: { digits: 6, plateSize: 0.5, plateGap: 0.045, bold: 1.45, flipSpeed: 15, firstStop: 0.5, stagger: 0.27, light: 0.4, clacks: 10, board: 1.3 },
    },
    bare: {
      about: 'Just the plates and digits, with no board, light or specks, to lay over a panel you already have.',
      params: { board: 0, light: 0, clacks: 0 }, volume: 0.6,
    },
    debuffTimer: {
      about: 'A compact violet status badge whose two acid-green digits clack down to zero like a debuff timer.',
      colors: { primary: '#341a4e', secondary: '#1c0f2b', accent: '#a35bff', core: '#c6ff4a' }, glow: 1.1, pitch: 1.25, volume: 0.7, shake: 0.5, speed: 0.95,
      params: { digits: 2, plateSize: 0.48, plateGap: 0.04, bold: 1.4, flipSpeed: 9, firstStop: 0.7, stagger: 0.3, light: 0.7, clacks: 3, board: 1.7 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
