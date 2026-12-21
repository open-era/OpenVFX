import { clamp01, defineEffect, ease, fade, keys, type Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { chalkLetter, chalkPool, chalkRun } from '../../shapes/wet-chalk.ts';

type Param = 'height' | 'spacing' | 'soak' | 'sag' | 'runs' | 'drops' | 'poolSize' | 'dust';

// The whole play, in seconds.
const D = 3.6;
// The floor sits at the effect origin. The word is chalked on the face above it, level with the top of the runs.
const BASE_Y = 0.92;
const POOL_Y = -0.7;
// Widest span a long label may take, in units, before its letters shrink to fit.
const FIT_SPAN = 3.55;
const WRITE_SPAN = 0.4;
const SOAK_AT = 0.46;
const SOAK_SPAN = 1.3;
const RUN_AT = 0.8;
const RUN_SPAN = 1.2;
const RUN_FADE = 2.55;
const RUN_FADE_SPAN = 0.72;
const ERASE_AT = 2.15;
const ERASE_SPAN = 0.85;
const POOL_AT = 1.0;
const POOL_SPREAD = 1.25;
const POOL_FADE = 2.55;
const POOL_FADE_SPAN = 0.6;
const DRIP_AT = 0.68;
const DRIP_EMIT = 1.75;

// One row of a glyph as a bitmask, leftmost pixel in bit 0.
function bits(...rows: string[]): readonly number[] {
  return rows.map((row) => {
    let mask = 0;
    for (let i = 0; i < row.length; i += 1) if (row[i] === '1') mask |= 1 << i;
    return mask;
  });
}

// A 5 by 7 bitmap alphabet for the chalk face. Any other script falls back to the host's own font.
const FONT: Record<string, readonly number[]> = {
  A: bits('01110', '10001', '10001', '11111', '10001', '10001', '10001'),
  B: bits('11110', '10001', '10001', '11110', '10001', '10001', '11110'),
  C: bits('01110', '10001', '10000', '10000', '10000', '10001', '01110'),
  D: bits('11110', '10001', '10001', '10001', '10001', '10001', '11110'),
  E: bits('11111', '10000', '10000', '11110', '10000', '10000', '11111'),
  F: bits('11111', '10000', '10000', '11110', '10000', '10000', '10000'),
  G: bits('01110', '10001', '10000', '10111', '10001', '10001', '01110'),
  H: bits('10001', '10001', '10001', '11111', '10001', '10001', '10001'),
  I: bits('01110', '00100', '00100', '00100', '00100', '00100', '01110'),
  J: bits('00111', '00010', '00010', '00010', '00010', '10010', '01100'),
  K: bits('10001', '10010', '10100', '11000', '10100', '10010', '10001'),
  L: bits('10000', '10000', '10000', '10000', '10000', '10000', '11111'),
  M: bits('10001', '11011', '10101', '10101', '10001', '10001', '10001'),
  N: bits('10001', '11001', '10101', '10011', '10001', '10001', '10001'),
  O: bits('01110', '10001', '10001', '10001', '10001', '10001', '01110'),
  P: bits('11110', '10001', '10001', '11110', '10000', '10000', '10000'),
  Q: bits('01110', '10001', '10001', '10001', '10101', '10010', '01101'),
  R: bits('11110', '10001', '10001', '11110', '10100', '10010', '10001'),
  S: bits('01111', '10000', '10000', '01110', '00001', '00001', '11110'),
  T: bits('11111', '00100', '00100', '00100', '00100', '00100', '00100'),
  U: bits('10001', '10001', '10001', '10001', '10001', '10001', '01110'),
  V: bits('10001', '10001', '10001', '10001', '10001', '01010', '00100'),
  W: bits('10001', '10001', '10001', '10101', '10101', '10101', '01010'),
  X: bits('10001', '10001', '01010', '00100', '01010', '10001', '10001'),
  Y: bits('10001', '10001', '01010', '00100', '00100', '00100', '00100'),
  Z: bits('11111', '00001', '00010', '00100', '01000', '10000', '11111'),
  '0': bits('01110', '10001', '10011', '10101', '11001', '10001', '01110'),
  '1': bits('00100', '01100', '00100', '00100', '00100', '00100', '01110'),
  '2': bits('01110', '10001', '00001', '00010', '00100', '01000', '11111'),
  '3': bits('11110', '00001', '00001', '01110', '00001', '00001', '11110'),
  '4': bits('00010', '00110', '01010', '10010', '11111', '00010', '00010'),
  '5': bits('11111', '10000', '10000', '11110', '00001', '00001', '11110'),
  '6': bits('01110', '10000', '10000', '11110', '10001', '10001', '01110'),
  '7': bits('11111', '00001', '00010', '00100', '01000', '01000', '01000'),
  '8': bits('01110', '10001', '10001', '01110', '10001', '10001', '01110'),
  '9': bits('01110', '10001', '10001', '01111', '00001', '00001', '01110'),
  '+': bits('00000', '00100', '00100', '11111', '00100', '00100', '00000'),
  '-': bits('00000', '00000', '00000', '11111', '00000', '00000', '00000'),
  '!': bits('00100', '00100', '00100', '00100', '00100', '00000', '00100'),
  '?': bits('01110', '10001', '00001', '00010', '00100', '00000', '00100'),
  '.': bits('00000', '00000', '00000', '00000', '00000', '00110', '00110'),
  ':': bits('00000', '00110', '00110', '00000', '00110', '00110', '00000'),
  '/': bits('00001', '00010', '00010', '00100', '01000', '01000', '10000'),
};

function widthOf(ch: string): number {
  if (ch === ' ') return 0.42;
  if (ch in FONT) return 0.72;
  return 0.9;
}

function glyphParams(rows: readonly number[]): Record<string, number> {
  return { r0: rows[0]!, r1: rows[1]!, r2: rows[2]!, r3: rows[3]!, r4: rows[4]!, r5: rows[5]!, r6: rows[6]! };
}

export default defineEffect({
  id: 'text.wet-chalk-letters',
  title: 'Wet chalk letters running down',
  category: 'text',
  use: 'Play on a chalkboard, sign or wall when it is soaked: the chalked word beads up, sags in wet runs and drips onto the floor below.',
  find: {
    en: ['wet chalk letters running down', 'rain soaked chalk writing dripping', 'smudged chalk word melting', 'chalkboard letters dripping wet', 'runny chalk text sagging'],
    zh: ['湿粉笔字流下', '被雨淋湿的粉笔字', '粉笔字融化滴落', '黑板粉笔字流水', '湿粉笔滴落'],
  },
  events: ['ui.confirm'],
  timing: 'once',
  duration: D,
  extent: 1.95,
  extentMax: 2.45,
  center: [0, 0.15],
  elemental: true,
  needs: ['text'],
  kind: 'drops',
  objects: [],
  params: {
    height: { default: 1.15, min: 0.85, max: 1.45, about: 'Cap height of the letters in units; a long label shrinks to fit.' },
    spacing: { default: 0.18, min: 0.06, max: 0.4, about: 'Gap between neighbouring letters, as a share of their height.' },
    soak: { default: 0.92, min: 0.45, max: 1.15, about: 'How far the wetness creeps up the letters: low stays near the bottom, high soaks every stroke.' },
    sag: { default: 0.65, min: 0.15, max: 0.95, about: 'How far the soaked strokes stretch downward under their own weight.' },
    runs: { default: 3, min: 2, max: 5, about: 'Number of wet rivulets running down below each letter, rounded to a whole number.' },
    drops: { default: 26, min: 8, max: 60, about: 'Number of wet chalk drops that fall off the letters.' },
    poolSize: { default: 0.86, min: 0.55, max: 1.45, about: 'Radius of the wet chalk puddle gathered on the floor.' },
    dust: { default: 14, min: 4, max: 30, about: 'Number of chalk powder motes shaken loose as the letters soak.' },
  },
  variants: {
    deluge: {
      about: 'A full soaking: every stroke runs, long rivulets reach the floor and a wide puddle spreads.',
      params: { soak: 1.15, sag: 0.9, runs: 5, drops: 58, poolSize: 1.35, dust: 26 },
      speed: 0.88,
    },
    smudge: {
      about: 'A light damp smear: the letters barely sag, a couple of thin runs and a small puddle on the floor.',
      params: { soak: 0.52, sag: 0.18, runs: 2, drops: 10, poolSize: 0.58, dust: 8 },
      speed: 1.12,
    },
    slate: {
      about: 'A pale cool classroom chalkboard: lighter chalk strokes with deep green-grey wet runs and clear white gloss.',
      colors: ['#f5f1de', '#86a894', '#ffffff'],
      params: { height: 1.05, spacing: 0.22, soak: 0.75, sag: 0.4, runs: 4, poolSize: 0.85, dust: 16 },
    },
    quickRun: {
      about: 'A fast hard wash-off: the strokes stretch far, run together and vanish in a hurry.',
      params: { height: 0.95, spacing: 0.3, soak: 1.05, sag: 0.88, runs: 4, drops: 36, poolSize: 0.72, dust: 10 },
      speed: 1.35,
    },
  },
  build(fx) {
    const p = fx.p as Record<Param, number>;
    const k = Math.sqrt(fx.intensity);
    const raw = Array.from(fx.label.trim() || 'WET');
    const chars = raw.length > 0 ? raw : ['W', 'E', 'T'];
    const n = chars.length;
    const gap = p.spacing;
    const widths = chars.map(widthOf);
    const natural = (hh: number) =>
      widths.reduce((sum, w) => sum + w * hh, 0) + gap * hh * Math.max(0, n - 1);
    const h = Math.min(p.height, FIT_SPAN / Math.max(0.01, natural(1)));
    const total = natural(h);
    const c = h / 7;
    const yc = BASE_Y + 3.6 * c;
    const xs: number[] = [];
    let cursor = -total / 2;
    chars.forEach((_, i) => {
      const w = (widths[i] ?? 0.72) * h;
      xs.push(cursor + w / 2);
      cursor += w + gap * h;
    });
    const runNum = Math.round(p.runs);
    const poolR = p.poolSize * Math.sqrt(k);

    // 1. The puddle of wet chalk slurry spreading on the floor under the word.
    fx.shape(chalkPool, {
      name: 'pool',
      space: 'ground',
      pos: [0, POOL_Y],
      dur: D,
      size: poolR,
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      glow: 0.06,
      alpha: (u) => {
        const t = u * D;
        const inn = clamp01((t - POOL_AT) / 0.12);
        const out = 1 - ease.smooth(clamp01((t - POOL_FADE) / POOL_FADE_SPAN));
        return inn * out;
      },
      p: {
        spread: (u) => ease.outCubic(clamp01((u * D - POOL_AT) / POOL_SPREAD)),
        ripple: (u) => clamp01((u * D - POOL_AT) / (D - POOL_AT)),
        gloss: 0.85,
      },
    });

    // 2. Splash rings where drops strike the puddle.
    const rippleN = Math.max(2, Math.min(6, Math.round(2 + p.drops * 0.1)));
    for (let j = 0; j < rippleN; j += 1) {
      const at = 1.24 + j * 0.29 + fx.rand.range(-0.05, 0.05);
      if (at <= 2.85) {
        const spread = poolR / 0.95;
        const rx = fx.rand.range(-0.34, 0.34) * spread;
        const ry = POOL_Y + fx.rand.range(-0.2, 0.2) * spread;
        const rr = fx.rand.range(0.24, 0.38) * (0.7 + 0.3 * spread);
        fx.shape(ring, {
          name: 'ripples',
          space: 'ground',
          at,
          dur: 0.52,
          pos: [rx, ry],
          size: rr,
          color: 'core',
          color2: 'accent',
          glow: 0.9,
          alpha: (u) => 1 - ease.out(clamp01((u - 0.12) / 0.88)),
          p: {
            radius: (u) => 0.15 + 0.78 * ease.out(u),
            width: (u) => 0.26 * (1 - u) + 0.04,
            bloom: 0.9,
          },
        });
      }
    }

    // 3. Each letter: wet rivulets running down below it, then the chalk letter itself on top.
    for (let i = 0; i < n; i += 1) {
      const ch = chars[i]!;
      const xi = xs[i]!;
      if (ch !== ' ') {
        const writeAt = 0.05 + i * 0.05;
        const eraseAt = ERASE_AT + i * 0.04;
        const runAt = RUN_AT + i * 0.07;
        if (ch in FONT) {
          const rows = FONT[ch]!;
          const runTop = BASE_Y + 0.05 * h;
          const runHalfH = runTop / 2;
          const runHalfW = 3.2 * c;
          fx.shape(chalkRun, {
            name: 'runs',
            dur: D,
            pos: [xi, runHalfH],
            size: [runHalfW, runHalfH],
            color: 'primary',
            color2: 'secondary',
            color3: 'accent',
            glow: 0.1,
            alpha: (u) => {
              const t = u * D;
              const fadeOut = 1 - ease.smooth(clamp01((t - RUN_FADE) / RUN_FADE_SPAN));
              return (t >= runAt ? 1 : 0) * fadeOut;
            },
            p: {
              wide: runHalfW / runHalfH,
              count: runNum,
              grow: (u) => clamp01((u * D - runAt) / RUN_SPAN) * 1.25,
              width: 1,
              shine: 0.85,
              tooth: 0.6,
            },
          });
          fx.shape(chalkLetter, {
            name: 'letters',
            dur: D,
            pos: [xi, yc],
            size: [3.2 * c, 5.2 * c],
            color: 'primary',
            color2: 'secondary',
            color3: 'accent',
            glow: 0.12,
            alpha: (u) => {
              const t = u * D;
              return 1 - ease.smooth(clamp01((t - eraseAt - ERASE_SPAN * 0.55) / (ERASE_SPAN * 0.45)));
            },
            p: {
              ...glyphParams(rows),
              write: (u) => clamp01((u * D - writeAt) / WRITE_SPAN),
              soak: (u) => clamp01((u * D - SOAK_AT) / SOAK_SPAN) * p.soak,
              sag: p.sag,
              erode: (u) => clamp01((u * D - eraseAt) / ERASE_SPAN),
              tooth: 0.7,
            },
          });
        } else {
          // Any script the bitmap alphabet lacks: the host font, growing in and thinning away.
          fx.text({
            name: 'letters',
            dur: D,
            text: ch,
            pos: [xi, yc],
            color: 'primary',
            size: (u) => {
              const t = u * D;
              const inn = ease.out(clamp01((t - writeAt) / WRITE_SPAN));
              const out = 1 - ease.smooth(clamp01((t - eraseAt) / ERASE_SPAN));
              return h * 1.02 * inn * out;
            },
          });
        }
      }
    }

    // 4. Chalk powder shaken loose as the wet soaks into the strokes.
    const dustW = Math.max(0.6, total * 0.9);
    const dustH = h * 0.85;
    const dustY = BASE_Y + h * 0.48;
    fx.field({
      name: 'dust',
      sprite: 'mote',
      at: 0.45,
      emit: 1.15,
      count: Math.max(3, Math.round(p.dust * fx.intensity)),
      life: [0.72, 1.25],
      from: { shape: 'box', w: dustW, h: dustH, at: [0, dustY] },
      from3d: { shape: 'box', w: dustW, h: dustH, d: 0.36, at: [0, dustY, 0.06] },
      dir: Math.PI / 2,
      spread: 2.1,
      speed: [0.06, 0.34],
      gravity: 0.3,
      drag: 1.2,
      size: [0.05, 0.1],
      sizeOver: keys([0, 0.75], [0.14, 1], [0.7, 1], [1, 0]),
      alphaOver: fade(0.12, 0.38),
      flow: { strength: 0.12, scale: 0.8, scroll: 0.6 },
      color: ['core', 'primary', 'accent'],
      glow: 0.5,
    });

    // 5. Wet chalk drops falling off the soaked strokes, landing in the puddle.
    const dripW = Math.max(0.6, total * 0.86);
    const dripH = h * 0.36;
    const dripY = BASE_Y + h * 0.16;
    fx.field({
      name: 'drips',
      sprite: 'mote',
      at: DRIP_AT,
      emit: DRIP_EMIT,
      count: Math.max(5, Math.round(p.drops * fx.intensity)),
      life: [0.56, 0.74],
      from: { shape: 'box', w: dripW, h: dripH, at: [0, dripY] },
      from3d: { shape: 'box', w: dripW, h: dripH, d: 0.4, at: [0, dripY, 0.06] },
      dir: -Math.PI / 2,
      spread: 0.42,
      speed: [0.25, 0.75],
      gravity: 3.4,
      drag: 0.2,
      dragZ: 0.8,
      size: [0.055, 0.105],
      aspect: [1.1, 1.6],
      rot: 'velocity',
      sizeOver: keys([0, 0.72], [0.12, 1], [0.82, 1], [1, 0]),
      alphaOver: fade(0.08, 0.2),
      color: ['core', 'primary', 'secondary'],
      glow: 0.8,
    });

    fx.sound('drip', { at: 0.95, volume: 0.14, pitch: 1.25 });
    fx.sound('splash', { at: POOL_AT + 0.25, volume: 0.12, pitch: 1.35 });
    fx.sound('drip', { at: 1.75, volume: 0.11, pitch: 1.05 });
    fx.sound('drip', { at: 2.45, volume: 0.09, pitch: 0.9 });
  },
});
