import { clamp01, defineEffect, ease, fade, keys, type Fx } from '../../core/index.ts';
import { gildedLetter, paintedPlaque } from '../../shapes/gold-paint.ts';

type Param = 'boardWidth' | 'letterHeight' | 'spacing' | 'sweep' | 'thin' | 'glints' | 'flakes' | 'grain' | 'polish';

// The whole play, in seconds.
const D = 3.5;
// Seconds before the gloss band starts crossing the plaque.
const SWEEP_AT = 0.34;
// Reach of the gloss band across the plaque in its own diagonal coordinate.
const BAND_SPAN = 1.55;
// The sheen arrives at a letter this long before its paint lifts.
const REVEAL_LEAD = 0.1;
const REVEAL_DUR = 0.62;
// Seconds of the closing fade; the bands and motes have finished by then.
const FADE_OUT = 0.58;

// One row of a glyph as a bitmask, leftmost pixel in bit 0.
function bits(...rows: string[]): readonly number[] {
  return rows.map((row) => {
    let mask = 0;
    for (let i = 0; i < row.length; i += 1) if (row[i] === '1') mask |= 1 << i;
    return mask;
  });
}

// A 5 by 7 bitmap alphabet for the gilded face. Any other script falls back to the host's own font.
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
  if (ch === ' ') return 0.36;
  if (ch in FONT) return 0.72;
  return 1.05;
}

function glyphParams(rows: readonly number[]): Record<string, number> {
  return { r0: rows[0]!, r1: rows[1]!, r2: rows[2]!, r3: rows[3]!, r4: rows[4]!, r5: rows[5]!, r6: rows[6]! };
}

function draw(fx: Fx<Param>, calm: boolean) {
  const p = fx.p as Record<Param, number>;
  const k = Math.sqrt(fx.intensity);
  const Dp = fx.duration;
  const T = (u: number) => u * Dp;
  const raw = Array.from(fx.label.trim() || 'GOLD');
  const chars = raw.length > 0 ? raw : ['G', 'O', 'L', 'D'];
  const n = chars.length;
  const gap = p.spacing;
  const widths = chars.map(widthOf);
  const natural = (hh: number) => widths.reduce((sum, w) => sum + w * hh, 0) + gap * hh * Math.max(0, n - 1);

  // Plaque and word layout, fitted to the board.
  const boardW = p.boardWidth * k;
  const halfW = boardW * 0.5;
  const halfH = boardW * 0.29;
  const fitSpan = boardW - 0.62;
  const h = Math.min(p.letterHeight * k, fitSpan / Math.max(0.01, natural(1)));
  const total = natural(h);
  const c = h / 7;
  // Each play sits a hair off centre and shimmers at its own phase, so no two plays are quite the same picture.
  const yc = fx.rand.range(-0.02, 0.02) * k;
  const phase = fx.rand.range(0, 1);
  const xs: number[] = [];
  let cursor = -total / 2;
  chars.forEach((_, i) => {
    const w = (widths[i] ?? 0.72) * h;
    xs.push(cursor + w / 2);
    cursor += w + gap * h;
  });

  // Timeline.
  const t0 = SWEEP_AT;
  const sweepDur = p.sweep;
  const fadeStart = Dp - FADE_OUT;
  const fadeA = (t: number) => 1 - ease.smooth(clamp01((t - fadeStart) / (FADE_OUT - 0.06)));
  const flat = fx.look.solid > 0;
  const letterFadeStart = flat ? fadeStart - 0.14 : fadeStart - 0.04;
  const letterFadeSpan = flat ? FADE_OUT * 0.56 : FADE_OUT - 0.1;
  const letterFadeA = (t: number) => 1 - ease.smooth(clamp01((t - letterFadeStart) / letterFadeSpan));
  const xNormOf = (i: number) => (n > 1 ? clamp01((xs[i]! + total / 2) / Math.max(0.001, total)) : 0.5);
  const pass2At = t0 + sweepDur + 0.35;
  const drift = calm ? 0.35 : 1;

  // 1. The painted plaque (object part): brushed paint, a raised frame and a gloss band sweeping across it.
  const sweepPos = (u: number) => {
    if (calm) return 4.5;
    return -BAND_SPAN + 2 * BAND_SPAN * clamp01((T(u) - t0) / sweepDur);
  };
  fx.shape(paintedPlaque, {
    name: 'paint',
    dur: Dp,
    pos: [0, 0],
    facing: 'upright',
    size: [halfW + 0.14, halfH + 0.14],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: 0.06,
    alpha: (u) => fadeA(T(u)),
    p: { sweep: sweepPos, gloss: calm ? 0.3 : 1, grain: p.grain },
  });

  // 2. The gilded lettering under the paint: an embossed ridge that opens onto gold as the band passes each letter.
  for (let i = 0; i < n; i += 1) {
    const ch = chars[i]!;
    const xi = xs[i]!;
    if (ch !== ' ') {
      const sc = (xi / halfW) * 0.86;
      const reach = t0 + sweepDur * clamp01((sc + BAND_SPAN) / (2 * BAND_SPAN));
      const lead = REVEAL_LEAD + phase * 0.05;
      const revAt = calm ? t0 + xNormOf(i) * 0.35 : Math.max(0.05, reach - lead);
      const revDur = calm ? 0.9 : REVEAL_DUR;
      const filmAt = (t: number) => 1 - ease.smooth(clamp01((t - revAt) / revDur)) * p.thin;
      if (ch in FONT) {
        const rows = FONT[ch]!;
        fx.shape(gildedLetter, {
          name: 'letters',
          dur: Dp,
          pos: [xi, yc, 0.012],
          facing: 'upright',
          size: [3.1 * c, 4.3 * c],
          color: 'gold',
          color2: 'core',
          color3: 'secondary',
          glow: 0.22,
          alpha: (u) => letterFadeA(T(u)),
          p: {
            ...glyphParams(rows),
            film: (u) => filmAt(T(u)),
            glint: (u) => {
              if (calm) return 0.8;
              const t = T(u);
              const rv = clamp01((t - revAt) / revDur);
              const rv2 = clamp01((t - pass2At - xNormOf(i) * 0.35) / 0.78);
              if (rv2 > 0) return -5 + 10 * ease.smooth(rv2);
              return -5 + 10 * ease.smooth(rv);
            },
            polish: p.polish,
          },
        });
      } else {
        // Any script the bitmap alphabet lacks: the host font, popping in as the paint lifts there.
        const layerDur = Dp - revAt;
        const tAt = (u: number) => revAt + u * layerDur;
        fx.text({
          name: 'letters',
          text: ch,
          at: revAt,
          dur: layerDur,
          pos: [xi, yc, 0.012],
          facing: 'upright',
          size: (u) => h * 1.02 * (0.35 + 0.65 * ease.out(clamp01((tAt(u) - revAt) / 0.32))),
          color: 'gold',
          alpha: (u) => letterFadeA(tAt(u)),
        });
      }
    }
  }

  // 3. Twinkling glints catching the gold as it shows through, drifting just off the plaque in space.
  const glintAt = t0 + 0.12;
  const glintEmit = calm ? 0.85 : Math.min(1.9, sweepDur * 0.8 + 0.9);
  fx.field({
    name: 'glimmers',
    sprite: 'flare',
    at: glintAt,
    emit: glintEmit,
    count: Math.max(2, Math.round(p.glints * fx.intensity * (calm ? 0.85 : 1))),
    life: [0.45, 0.85],
    from3d: { shape: 'box', w: total * 0.96, h: h * 1.04, d: 0.14, at: [0, yc, 0.06] },
    dir: Math.PI / 2,
    spread: 2.6,
    tilt: 0.55,
    speed: [0.06 * drift, 0.32 * drift],
    gravity: -0.24,
    gravityZ: 0.22,
    drag: 1.5,
    dragZ: 0.9,
    size: [0.075 * k, 0.16 * k],
    aspect: [0.8, 1.1],
    rot: [0, Math.PI * 2],
    sizeOver: keys([0, 0], [0.22, 1], [0.5, 0.35], [0.78, 0.9], [1, 0]),
    alphaOver: fade(0.12, 0.32),
    color: ['core', 'gold', 'accent', 'primary'],
    glow: 1,
  });

  // 4. Paint flecks and gold specks shaken loose by the passing sheen, falling in space.
  const flakeAt = t0 + 0.04;
  const flakeEmit = calm ? 0.6 : Math.min(1.4, sweepDur * 0.9 + 0.2);
  fx.field({
    name: 'flakes',
    sprite: 'shard',
    at: flakeAt,
    emit: flakeEmit,
    count: Math.max(2, Math.round(p.flakes * fx.intensity)),
    life: [0.5, 0.88],
    from3d: { shape: 'box', w: total * 0.94, h: h * 0.94, d: 0.1, at: [0, yc, 0.03] },
    dir: Math.PI / 2,
    spread: 2.5,
    tilt: 0.7,
    speed: [0.14 * drift, 0.72 * drift],
    gravity: 1.5,
    gravityZ: 0.3,
    drag: 1.15,
    dragZ: 0.85,
    size: [0.05, 0.1],
    aspect: [1.0, 1.7],
    rot: [0, Math.PI * 2],
    spin: [-4.5, 4.5],
    sizeOver: keys([0, 0.85], [0.14, 1], [0.68, 1], [1, 0]),
    alphaOver: fade(0.06, 0.28),
    color: ['accent', 'primary', 'secondary'],
    glow: 0.3,
  });

  fx.sound('sweep', { at: t0, volume: 0.2, pitch: 1.15 });
  fx.sound('shimmer', { at: t0 + 0.16, volume: 0.22, pitch: 1.1 });
  fx.sound('sparkle', { at: t0 + sweepDur * 0.45, volume: 0.26, pitch: 1.2 });
}

export default defineEffect({
  id: 'text.gold-lettering-through-paint',
  title: 'Gold lettering through paint',
  category: 'text',
  use: 'Play over a painted sign, plaque, vault door or wall when a sheen sweeps the paint coat, thins it and lets the gilded lettering underneath glimmer through.',
  find: {
    en: ['gold lettering glimmers through paint', 'gilded letters shining through paint', 'gold letters under paint glinting', 'painted sign with gold letters gleaming', 'paint hiding gold lettering glimmer'],
    zh: ['油漆下透出金色字', '金漆字透过涂层闪耀', '涂料下金字微光', '涂层下的金色铭文', '彩绘遮住的金字闪光'],
  },
  events: ['ui.confirm'],
  timing: 'once',
  duration: D,
  extent: 2.5,
  extentMax: 2.95,
  kind: 'glyph',
  objects: ['paint'],
  needs: ['text'],
  params: {
    boardWidth: { default: 4.6, min: 3.8, max: 5.4, about: 'Width of the painted plaque in units; the lettering fits inside it.' },
    letterHeight: { default: 1.02, min: 0.75, max: 1.25, about: 'Cap height of the gilded letters in units; a long label shrinks to fit.' },
    spacing: { default: 0.18, min: 0.08, max: 0.4, about: 'Gap between neighbouring letters, as a share of their height.' },
    sweep: { default: 1.15, min: 0.6, max: 1.8, about: 'Seconds the gloss sheen takes to cross the plaque and lift the paint.' },
    thin: { default: 0.74, min: 0.45, max: 1, about: 'How much paint the glimmer lifts off the letters: 1 bares the gold fully, lower leaves a thicker clinging film.' },
    glints: { default: 30, min: 8, max: 60, about: 'Number of twinkling glints catching the gold lettering.' },
    flakes: { default: 24, min: 6, max: 48, about: 'Number of paint flecks and gold specks shaken loose by the sheen.' },
    grain: { default: 1, min: 0.3, max: 1.5, about: 'Strength of the brushed paint texture across the plaque.' },
    polish: { default: 1, min: 0.4, max: 1.4, about: 'Brightness of the metallic sheen and glint on the gold.' },
  },
  variants: {
    vault: {
      about: 'A deep vault plaque: wide dark enamel, tall bold gold letters, a slow sweep and a heavy flake fall.',
      colors: ['#ffe08a', '#2b2f6e', '#7fc8ff', '#fff8e6'],
      speed: 0.95,
      params: { boardWidth: 5, letterHeight: 1.2, sweep: 1.5, thin: 0.9, glints: 34, flakes: 32, grain: 1.2 },
    },
    freshCoat: {
      about: 'A thick fresh coat that barely lets the gold through: few glints, a cautious reveal and heavy flakes.',
      params: { thin: 0.45, sweep: 1.6, glints: 14, flakes: 40, grain: 0.85, polish: 0.8 },
      speed: 0.92,
    },
    quickGleam: {
      about: 'A fast compact gleam: a narrow plaque, a quick sweep and a bright burst of glints.',
      params: { boardWidth: 4, letterHeight: 0.85, sweep: 0.62, thin: 0.88, glints: 40, flakes: 10, polish: 1.25 },
      speed: 1.3,
    },
    roseGold: {
      about: 'Warm rose-gold lettering on plum paint with a soft pink sheen and many glints.',
      colors: ['#ffb37a', '#5b2440', '#ff9ad5', '#fff0e0'],
      params: { thin: 0.92, glints: 42, flakes: 16, polish: 1.1, grain: 1.05 },
    },
  },
  build(fx) { draw(fx, false); },
  reduced(fx) { draw(fx, true); },
});
