import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Curve, Fx, Vec2 } from '../../core/index.ts';
import { flipBoard, flipCard, flipDigit, zeroSweep } from '../../shapes/scoreboard-digit-wobble.ts';

type Param =
  | 'plates'
  | 'plateSize'
  | 'plateWidth'
  | 'gap'
  | 'spin'
  | 'wobble'
  | 'rocks'
  | 'wobbleAt'
  | 'seam'
  | 'segWeight'
  | 'sparks';

const DURATION = 2.2;
/** When the plates start rolling down toward zero. */
const ROLL_START = 0.10;
/** Extra start delay per plate, left to right. */
const STAGGER = 0.05;
/** Seeded start-time jitter so two plays of the same command roll differently. */
const JITTER = 0.06;
/** Each plate flips 4 to 7 digits down to zero; its seeded count sets its starting digit. */
const FLIP_LOW = 4;
const FLIP_SPAN = 4;
/** Halves of the plate sliding apart in the shader, in quad units at full wobble. */
const HALF_SLIDE = 0.10;
/** Remove factor for the plate tilt when motion is reduced. */
const CALM_WOBBLE = 0.62;
/** Slight pop-in time and the window the board clears itself in at the end. */
const POP_IN = 0.11;
const VANISH_START = DURATION - 0.32;
const VANISH_END = DURATION - 0.05;
/** Length of the settle sweep that confirms the zeros. */
const SWEEP_DUR = 0.36;
/** Card half-height in its own quad coordinates; quad half-height in units is plateSize / CARD_H. */
const CARD_H = 0.85;
/** Board outer edge as a share of its quad half-size. */
const BOARD_SPAN = 0.88;

function make(fx: Fx<Param>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const N = Math.max(2, Math.min(5, Math.round(fx.p.plates)));
  const S = fx.p.plateSize * k;
  const ratio = fx.p.plateWidth;
  const G = fx.p.gap * k;
  const spin = fx.p.spin;
  const fd = 1 / spin;
  const wobbleAmp = fx.p.wobble * (calm ? CALM_WOBBLE : 1);
  const rocks = Math.max(1, Math.min(5, Math.round(fx.p.rocks)));
  const seam = fx.p.seam;
  const seg = fx.p.segWeight;
  const sparks = Math.max(0, fx.p.sparks);

  // Seeded roll: each plate's flip count, start jitter and the direction its loose plate rocks.
  const sign = fx.rand.sign();
  const jit: number[] = [];
  const flips: number[] = [];
  for (let i = 0; i < N; i += 1) {
    jit.push(fx.rand.range(0, JITTER));
    flips.push(FLIP_LOW + fx.rand.int(FLIP_SPAN));
  }
  const wobIdx = Math.max(0, Math.min(N - 1, Math.round(fx.p.wobbleAt * (N - 1))));
  const startOf = (i: number): number => ROLL_START + i * STAGGER + (jit[i] ?? 0);
  const landOf = (i: number): number => startOf(i) + (flips[i] ?? 0) * fd;
  const landAll = Math.max(...Array.from({ length: N }, (_, i) => landOf(i)));

  // Layout in units. Every plate is a square quad of half-size plateSize / CARD_H; the card fills CARD_H of it.
  const plateHalfW = S * ratio;
  const plateQuad = S / CARD_H;
  const pitch = 2 * plateHalfW + G;
  const xOf = (i: number): number => (i - (N - 1) / 2) * pitch;
  const rowHalf = (N * 2 * plateHalfW + (N - 1) * G) / 2;
  const boardHalfW = rowHalf + 0.26 * k;
  const boardHalfH = S + 0.34 * k;
  const boardQuadW = boardHalfW / BOARD_SPAN;
  const boardQuadH = boardHalfH / BOARD_SPAN;

  const popScale = (t: number): number => 0.90 + 0.10 * ease.outCubic(clamp01(t / POP_IN));
  const vanish = (t: number): number => {
    if (t <= VANISH_START) return 1;
    if (t >= VANISH_END) return 0;
    const x = clamp01((t - VANISH_START) / (VANISH_END - VANISH_START));
    return 1 - ease.in(x);
  };
  const sweepPhase = (t: number): number => {
    if (t < landAll || t >= landAll + SWEEP_DUR) return -1;
    return ease.inOut(clamp01((t - landAll) / SWEEP_DUR));
  };

  interface PlateState {
    digit: number;
    prev: number;
    flip: number;
    flash: number;
  }
  const stateOf = (i: number, t: number): PlateState => {
    const F = flips[i] ?? 0;
    const start = startOf(i);
    const land = landOf(i);
    const settle = t >= landAll ? 0.45 * Math.exp(-(t - landAll) / 0.12) : 0;
    if (t <= start) return { digit: F, prev: F, flip: 1, flash: settle };
    if (t >= land) {
      const dt = t - land;
      const flash = 0.85 * Math.exp(-dt / 0.15) + settle;
      return { digit: 0, prev: 0, flip: 1, flash: Math.min(1, flash) };
    }
    const x = (t - start) / fd;
    const j = Math.min(F - 1, Math.max(0, Math.floor(x)));
    const lp = clamp01(x - j);
    const prev = F - j;
    const flash = 0.30 * Math.sin(Math.PI * lp) + settle;
    return { digit: prev - 1, prev, flip: lp, flash: Math.min(1, flash) };
  };

  // The loose plate rocks back and forth through each of its flips, reaching its widest tilt mid-flip, then rings
  // down after it lands.
  const rockOf = (i: number, t: number): number => {
    if (i !== wobIdx) return 0;
    const F = flips[i] ?? 0;
    const start = startOf(i);
    const land = landOf(i);
    if (t >= start && t < land) {
      const x = (t - start) / fd;
      const j = Math.min(F - 1, Math.max(0, Math.floor(x)));
      const lp = clamp01(x - j);
      const env = Math.pow(Math.sin(Math.PI * lp), 0.8);
      return sign * wobbleAmp * env * Math.cos(2 * Math.PI * (rocks + 0.5) * (lp - 0.5));
    }
    if (t >= land) {
      const dt = t - land;
      if (dt < 0.34) {
        const env = Math.exp(-dt / 0.09) * Math.min(1, dt / 0.014);
        return sign * wobbleAmp * 0.9 * env * Math.sin((2 * Math.PI * dt) / 0.17);
      }
    }
    return 0;
  };
  const wobNormOf = (i: number, t: number): number => Math.max(-1.5, Math.min(1.5, rockOf(i, t) / 0.24));

  // A shape layer's curves all run over the full effect; absolute time is u * DURATION.
  const plateCurves = (i: number): { pos: (u: number) => Vec2; size: (u: number) => number; rot: (u: number) => number } => ({
    pos: (u: number): Vec2 => {
      const t = u * DURATION;
      const v = vanish(t);
      const r = rockOf(i, t);
      const lift = Math.abs(r) * 0.10 * (t >= landOf(i) ? 0.55 : 1);
      return [(xOf(i) + 0.30 * r) * v, lift * v];
    },
    size: (u: number): number => plateQuad * popScale(u * DURATION) * vanish(u * DURATION),
    rot: (u: number): number => rockOf(i, u * DURATION),
  });

  // ---- Scoreboard housing behind the plates.
  const boardW: Curve = (u: number) => boardQuadW * popScale(u * DURATION) * vanish(u * DURATION);
  const boardH: Curve = (u: number) => boardQuadH * popScale(u * DURATION) * vanish(u * DURATION);
  fx.shape(flipBoard, {
    name: 'board',
    dur: DURATION,
    size: [boardW, boardH],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: 0.22,
    p: {
      sweep: (u: number) => sweepPhase(u * DURATION),
      plates: N,
      pitch: pitch / boardQuadH,
      slotW: (plateHalfW * 1.12) / boardQuadH,
      slotH: (S * 1.10) / boardQuadH,
    },
  });

  // ---- Flip plates (cards), all drawn before their digits.
  for (let i = 0; i < N; i += 1) {
    const c = plateCurves(i);
    fx.shape(flipCard, {
      name: 'plates',
      dur: DURATION,
      pos: c.pos,
      size: c.size,
      rot: c.rot,
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      glow: 0.26,
      p: {
        flip: (u: number) => stateOf(i, u * DURATION).flip,
        wobble: (u: number) => wobNormOf(i, u * DURATION),
        wRatio: ratio,
        seam,
        glint: (u: number) => {
          const t = u * DURATION;
          const st = stateOf(i, t);
          return clamp01(Math.abs(wobNormOf(i, t)) * 0.9 + 0.35 * Math.sin(Math.PI * st.flip));
        },
      },
    });
  }

  // ---- Seven-segment digits on the plates, turning and sliding with them.
  for (let i = 0; i < N; i += 1) {
    const c = plateCurves(i);
    fx.shape(flipDigit, {
      name: 'digits',
      dur: DURATION,
      pos: c.pos,
      size: c.size,
      rot: c.rot,
      color: 'accent',
      color2: 'core',
      color3: 'secondary',
      glow: 0.55,
      p: {
        digit: (u: number) => stateOf(i, u * DURATION).digit,
        prev: (u: number) => stateOf(i, u * DURATION).prev,
        flip: (u: number) => stateOf(i, u * DURATION).flip,
        wobble: (u: number) => wobNormOf(i, u * DURATION),
        wRatio: ratio,
        seg,
        flash: (u: number) => stateOf(i, u * DURATION).flash,
      },
    });
  }

  // ---- Settlement sweep across the board when every plate has landed on zero.
  fx.shape(zeroSweep, {
    name: 'settle',
    at: landAll,
    dur: SWEEP_DUR,
    size: [
      (u: number) => boardQuadW * vanish(landAll + u * SWEEP_DUR),
      (u: number) => boardQuadH * vanish(landAll + u * SWEEP_DUR),
    ],
    color: 'core',
    color2: 'accent',
    color3: 'primary',
    glow: 0.9,
    p: {
      phase: (u: number) => clamp01(u),
      band: (0.20 * S) / boardQuadH,
    },
  });

  // ---- Sparks shaken off the loose plate on each flip and when it lands.
  if (sparks > 0) {
    const Fw = flips[wobIdx] ?? 0;
    const bursts: { at: number; weight: number }[] = [];
    for (let j = 0; j < Fw; j += 1) bursts.push({ at: startOf(wobIdx) + (j + 0.5) * fd, weight: 0.7 });
    bursts.push({ at: landOf(wobIdx), weight: 1.5 });
    const totalWeight = bursts.reduce((sum, b) => sum + b.weight, 0);
    const xw = xOf(wobIdx);
    for (const b of bursts) {
      const count = b.at > VANISH_START - 0.06 ? 0 : Math.round((sparks * fx.intensity * b.weight) / totalWeight);
      if (count >= 1) {
        const maxLife = Math.max(0.10, Math.min(0.28, DURATION - 0.10 - b.at));
        fx.sprites({
          name: 'sparks',
          sprite: 'spark',
          at: b.at,
          count,
          emit: 0.04,
          life: [maxLife * 0.55, maxLife],
          from: { shape: 'box', w: plateHalfW * 1.5, h: S * 1.1, at: [xw, 0] },
          dir: Math.PI / 2,
          spread: 1.9,
          speed: [1.1 * k, 2.6 * k],
          gravity: 5.2,
          drag: 2.6,
          size: [0.055 * k, 0.10 * k],
          aspect: [1.7, 3.2],
          sizeOver: keys([0, 0.7], [0.2, 1], [1, 0.1]),
          color: ['core', 'accent', 'primary'],
          glow: 0.85,
        });
      }
    }
  }

  // ---- A soft flare at the loose plate while it rocks.
  fx.light({
    name: 'flare',
    dur: DURATION,
    pos: [xOf(wobIdx), 0],
    color: 'accent',
    radius: 1.7 * S + 0.4 * k,
    intensity: (u: number) => {
      const t = u * DURATION;
      const r = Math.abs(wobNormOf(wobIdx, t));
      const settle = t >= landAll ? 0.6 * Math.exp(-(t - landAll) / 0.16) : 0;
      return (calm ? 0.35 : 0.5) * r + settle + 0.12;
    },
  });

  // ---- Mechanical ticks as the loose plate turns, a clack for each plate landing, a chime on zero.
  for (let j = 0; j < (flips[wobIdx] ?? 0); j += 1) {
    fx.sound('tick', { at: startOf(wobIdx) + (j + 0.5) * fd, pitch: 1.05 + 0.04 * j, volume: 0.14 });
  }
  for (let i = 0; i < N; i += 1) {
    fx.sound('click', { at: landOf(i), pitch: 0.92 + 0.06 * i, volume: 0.34 });
  }
  fx.sound('sparkle', { at: landAll, pitch: 1.1, volume: 0.42 });
  fx.sound('sweep', { at: landAll, volume: 0.28 });
  if (!calm) {
    fx.feel({ at: landAll, shake: 0.06, zoom: 0.012 });
  }
  fx.signal('zero', landAll);
}

export default defineEffect({
  id: 'ui.scoreboard-digit-wobble',
  title: 'Scoreboard flips to zero',
  category: 'ui',
  use: 'Place over a HUD scoreboard to roll its digit plates down to zero, with one loose plate wobbling mid-flip as the tally resets.',
  find: {
    en: [
      'scoreboard digit wobbles mid flip',
      'scoreboard flip digits to zero',
      'split flap scoreboard reset',
      'flip plate counter reset',
      'rolling score digits zero',
      'scoreboard wobble plate',
    ],
    zh: ['记分牌数字翻转到零', '翻牌记分板晃动', '比分牌归零翻转', '记分数字滚动归零'],
  },
  events: ['score.gain', 'combo', 'level.complete'],
  timing: 'once',
  duration: DURATION,
  extent: 2.55,
  extentMax: 4.9,
  kind: 'hud',
  objects: ['board'],
  params: {
    plates: { default: 4, min: 2, max: 5, about: 'How many digit plates sit in the row, rounded to a whole number.' },
    plateSize: { default: 0.62, min: 0.44, max: 0.82, about: 'Half-height of each digit plate in units.' },
    plateWidth: { default: 0.68, min: 0.5, max: 0.82, about: 'Width of a plate as a share of its height.' },
    gap: { default: 0.14, min: 0.04, max: 0.3, about: 'Space between neighbouring plates in units.' },
    spin: { default: 7.5, min: 5, max: 10, about: 'How many digits each plate flips through per second while rolling down.' },
    wobble: { default: 0.24, min: 0.08, max: 0.42, about: 'How far the loose plate tilts and rocks, in radians.' },
    rocks: { default: 3, min: 1, max: 5, about: 'How many times the loose plate rocks during each flip, rounded to a whole number.' },
    wobbleAt: { default: 0.5, min: 0, max: 1, about: 'Which plate wobbles: 0 for the leftmost, 1 for the rightmost, 0.5 for the middle, rounded to a plate.' },
    seam: { default: 0.06, min: 0.03, max: 0.10, about: 'Thickness of the split seam across each plate, as a share of the quad.' },
    segWeight: { default: 0.078, min: 0.05, max: 0.105, about: 'Thickness of the seven-segment digit strokes.' },
    sparks: { default: 14, min: 0, max: 30, about: 'Sparks shaken off the loose plate as it flips; 0 for none.' },
  },
  variants: {
    arcadeReset: {
      about: 'A bright magenta and cyan arcade board that rolls faster with a wilder wobble and a bigger burst of sparks.',
      colors: ['#ff2d95', '#6d28d9', '#3cf0ff', '#fff6d8'],
      glow: 1.15,
      params: { spin: 9.5, wobble: 0.34, rocks: 4, sparks: 24 },
    },
    quietReset: {
      about: 'A calm three-plate roll with a gentle single rock and no sparks, for a quiet HUD tally reset.',
      colors: ['#6fd3ff', '#243f6e', '#ffe08a', '#fffdf2'],
      volume: 0.7,
      params: { plates: 3, spin: 6, wobble: 0.13, rocks: 1, sparks: 0 },
      parts: { sparks: { off: true } },
    },
    miniDigits: {
      about: 'A compact two-digit counter with bold thick digits and a wide gap for a small corner score.',
      scale: 0.72,
      params: { plates: 2, gap: 0.26, plateWidth: 0.78, segWeight: 0.1, wobble: 0.3, wobbleAt: 1 },
    },
    heavyBoard: {
      about: 'A wide five-plate stadium board with heavy seams, a big slow rocking plate and a full burst of sparks.',
      colors: ['#ffb020', '#4a1f3d', '#ffe36e', '#fffbe8'],
      params: { plates: 5, plateSize: 0.76, plateWidth: 0.72, gap: 0.16, seam: 0.095, segWeight: 0.095, wobble: 0.4, rocks: 2, spin: 6.2, sparks: 30 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
