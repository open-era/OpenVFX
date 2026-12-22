import { defineEffect, keys } from '../../core/index.ts';
import type { Fx, RngLike, Vec2 } from '../../core/index.ts';
import { combTeeth, tipGlints, toothFlash } from '../../shapes/ambient-music-box-comb.ts';

// Match the 30-degree virtual camera elevation used for fx.mesh silhouettes in flat 2D hosts.
const TAN15 = 0.2679491924311227;

type Param = 'teeth' | 'span' | 'height' | 'slender' | 'tune' | 'notes' | 'uneven' | 'flash' | 'glow' | 'glint';

/** The phrase lasts this long: a short lead-in, the uneven notes, then the comb closes away. */
const DURATION = 2.8;
/** Seconds before the first note of the phrase can land (after the comb has come in). */
const LEAD = 0.32;
/** Seconds of the phrase left for note spacing, on top of what the flash length takes. */
const WINDOW = 2.2;
/** Thickness of the comb's base bar, in units. Must match the shape's `baseH` default. */
const BASE_H = 0.26;
/** Share of the comb quad's half-size the comb actually fills (a margin keeps the outline off the quad edge). */
const MARGIN = 0.94;

function gcd(a: number, b: number): number {
  let x = a;
  let y = b;
  while (y > 0) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x;
}

/** A stride across the teeth for the melody: jumps around the row, never a step to a neighbour. */
function strideFor(teeth: number, rng: RngLike): number {
  const options: number[] = [];
  for (let s = 2; s <= teeth - 2; s += 1) if (gcd(s, teeth) === 1) options.push(s);
  if (options.length === 0) return 2;
  return options[rng.int(options.length)] ?? 2;
}

/** One tooth's place and trimmed length; the same formula as in combTeeth and tipGlints. */
function toothAt(i: number, teeth: number, span: number, height: number, tune: number, phase: number) {
  const cw = (2 * span) / teeth;
  const f = teeth > 1 ? i / (teeth - 1) : 0.5;
  const wob = 0.14 * tune * Math.sin(i * 2.399 + phase * 6.2831853 * 3);
  const frac = Math.max(0.42, Math.min(1, 1 - 0.38 * tune * f + wob));
  return { x: -span + (i + 0.5) * cw, frac, len: height * frac, cw };
}

function combHalfOutline(
  from: number,
  to: number,
  teeth: number,
  span: number,
  height: number,
  slender: number,
  tune: number,
  phase: number,
): Vec2[] {
  const totalH = BASE_H + height;
  const yBot = -totalH / 2;
  const yBaseTop = yBot + BASE_H;
  const cw = (2 * span) / teeth;
  const xStart = -span + from * cw;
  const xEnd = -span + to * cw;
  const out: Vec2[] = [
    [xStart, yBot],
    [xEnd, yBot],
    [xEnd, yBaseTop],
  ];
  for (let i = to - 1; i >= from; i -= 1) {
    const tooth = toothAt(i, teeth, span, height, tune, phase);
    const tw = (tooth.cw / 2) * slender;
    const tip = yBaseTop + tooth.len;
    out.push([tooth.x + tw, yBaseTop], [tooth.x + tw, tip], [tooth.x - tw, tip], [tooth.x - tw, yBaseTop]);
  }
  out.push([xStart, yBaseTop]);
  return out;
}

function make(fx: Fx<Param>): void {
  const teeth = Math.max(3, Math.round(fx.p.teeth));
  const notes = Math.max(1, Math.min(8, Math.round(fx.p.notes)));
  const span = fx.p.span;
  const height = fx.p.height;
  const slender = fx.p.slender;
  const tune = fx.p.tune;
  const uneven = fx.p.uneven;
  const flash = fx.p.flash;
  const glow = fx.p.glow;
  const glint = fx.p.glint;

  const totalH = BASE_H + height;
  const stand = totalH / 2;
  const baseTop = -totalH / 2 + BASE_H;
  const cw = (2 * span) / teeth;
  const tw = (span / teeth) * slender;
  const zMid = -stand * TAN15;
  const flat = fx.look.solid > 0;
  const combEnv = keys([0, 0], [0.06, 1], [0.91, 1], [0.985, 0], [1, 0]);
  const combAlpha = flat ? 1 : combEnv;
  const combSize = flat ? combEnv : 1;

  // Seeded choices: the trim of the teeth, the first tooth struck and the jump between struck teeth.
  const phase = fx.rand.next();
  const offset = fx.rand.int(teeth);
  const stride = strideFor(teeth, fx.rand);

  // The metal comb: two-tone extruded bass/treble spring blades clamped into a thicker mounting bedplate block.
  const teethBevel = Math.min(0.018, 0.22 * tw, 0.2 * (cw / 2 - tw));
  const mid = Math.floor(teeth / 2);
  const baseOutline: Vec2[] = [
    [-span, -totalH / 2],
    [span, -totalH / 2],
    [span, baseTop],
    [-span, baseTop],
  ];
  fx.mesh({
    name: 'comb',
    geometry: { kind: 'extrude', outline: combHalfOutline(0, mid, teeth, span, height, slender, tune, phase), depth: 0.16, bevel: teethBevel },
    pos: [0, stand * TAN15, stand],
    size: combSize,
    alpha: combAlpha,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    emissive: 0.3,
    rim: 0.72,
    fallback: {
      shape: combTeeth,
      spec: {
        pos: [0, stand],
        size: [span / MARGIN, (totalH / 2) / MARGIN],
        color: 'primary',
        color2: 'secondary',
        color3: 'accent',
        glow: 0.1,
        alpha: combEnv,
        p: { teeth, hfrac: height / totalH, bfrac: BASE_H / totalH, tune, phase, slender },
      },
    },
  });
  fx.mesh({
    name: 'comb',
    geometry: { kind: 'extrude', outline: combHalfOutline(mid, teeth, teeth, span, height, slender, tune, phase), depth: 0.16, bevel: teethBevel },
    pos: [0, stand * TAN15, stand],
    size: combSize,
    alpha: combAlpha,
    color: 'accent',
    color2: 'primary',
    color3: 'secondary',
    emissive: 0.3,
    rim: 0.72,
    fallback: 'none',
  });
  fx.mesh({
    name: 'comb',
    geometry: { kind: 'extrude', outline: baseOutline, depth: 0.5, bevel: Math.min(0.025, BASE_H * 0.14) },
    pos: [0, stand * TAN15, stand],
    size: combSize,
    alpha: combAlpha,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    emissive: 0.34,
    rim: 0.78,
    fallback: 'none',
  });

  // The phrase: each note strikes one tooth at its own uneven time, lights that tooth and chimes at its pitch.
  const noteSpan = WINDOW - flash;
  for (let j = 0; j < notes; j += 1) {
    const jit = 0.42 * uneven * Math.sin((j + 1) * 2.17 + phase * 6.2831853 * 2);
    const at = LEAD + (noteSpan * (j + 0.5 + jit)) / notes;
    const k = (offset + j * stride) % teeth;
    const tooth = toothAt(k, teeth, span, height, tune, phase);
    const haloR = (0.09 + 0.55 * tw) * glow;
    const hwq = tw + haloR + 0.03;
    const hhq = tooth.len / 2 + haloR + 0.03;
    fx.shape(toothFlash, {
      name: 'litTeeth',
      at,
      dur: flash,
      loop: false,
      pos: [tooth.x, stand + baseTop + tooth.len / 2, zMid],
      facing: 'upright',
      size: [hwq, hhq],
      color: 'core',
      color2: 'accent',
      glow: 0.75,
      alpha: keys([0, 0], [0.10, 1], [0.35, 0.72], [0.72, 0.28], [1, 0]),
      p: {
        bw: tw / hwq,
        bh: (tooth.len / 2) / hhq,
        round: 0.55,
        heat: keys([0, 0.4], [0.12, 1], [0.55, 0.7], [1, 0.25]),
      },
    });
    const pitch = 0.7 + 0.9 * (1 - tooth.frac);
    fx.sound('chime', { at, pitch, volume: 0.45 });
  }

  // Star glints pop at the tips of struck teeth, in step with their flashes (one quad holds all of them).
  const gx = span + 0.3 + 0.16 * glint;
  const gy = totalH / 2 + 0.04 + 0.39 * glint;
  fx.shape(tipGlints, {
    name: 'glints',
    pos: [0, stand, zMid],
    facing: 'upright',
    size: [gx, gy],
    color: 'core',
    color2: 'accent',
    glow: 0.9,
    alpha: keys([0, 0], [0.08, 1], [0.91, 1], [0.985, 0], [1, 0]),
    p: { teeth, notes, uneven, phase, stride, offset, span, height, baseH: BASE_H, tune, flash, glint },
  });
}

export default defineEffect({
  id: 'ambient.music-box-comb',
  title: 'Music box comb',
  category: 'ambient',
  use: 'Place where a music box comb sits when a short melody plays: its metal teeth flash one at a time at staggered, uneven note times rather than in a left-to-right sweep.',
  find: {
    en: [
      'music box teeth flashing unevenly',
      'music box comb',
      'uneven comb teeth flash',
      'staggered note flashes',
      'music box melody sparkle',
      'comb teeth lighting out of order',
    ],
    zh: ['八音盒音齿不均匀闪烁', '八音盒音梳', '音齿错落闪光', '音乐盒弹片亮起', '不均匀音符闪光'],
  },
  events: ['pickup.item', 'chest.open'],
  timing: 'once',
  duration: DURATION,
  extent: 2.05,
  center: [0, 0.63],
  extentMax: 2.95,
  kind: 'lamprow',
  objects: ['comb'],
  params: {
    teeth: { default: 12, min: 7, max: 16, about: 'Number of metal comb teeth in the row.' },
    span: { default: 1.55, min: 1.1, max: 2.35, about: 'Half-width of the comb row in units.' },
    height: { default: 1, min: 0.65, max: 1.35, about: 'Length of the longest tooth in units.' },
    slender: { default: 0.64, min: 0.42, max: 0.76, about: 'Tooth width as a share of its slot along the comb.' },
    tune: { default: 0.6, min: 0, max: 1, about: 'How unevenly the teeth are trimmed in length; 0 gives equal teeth.' },
    notes: { default: 8, min: 4, max: 8, about: 'How many notes (tooth flashes) play in the phrase.' },
    uneven: { default: 0.65, min: 0, max: 1, about: 'How unevenly the notes are spaced in time; 0 spaces them evenly.' },
    flash: { default: 0.36, min: 0.18, max: 0.62, about: 'How long each struck tooth stays lit, in seconds.' },
    glow: { default: 1, min: 0.55, max: 1.6, about: 'Size of the bright halo around a struck tooth.' },
    glint: { default: 1, min: 0.6, max: 1.6, about: 'Size of the star glint that pops at a struck tooth tip.' },
  },
  variants: {
    lullaby: {
      about: 'A slow, sparse phrase in cool moonlit blues with long soft flashes.',
      colors: ['#8fc7ff', '#4a59b8', '#ffe3a3', '#fffdf5'],
      speed: 0.85,
      params: { notes: 5, uneven: 0.45, flash: 0.55, height: 0.95, tune: 0.45, glow: 1.2 },
    },
    clockwork: {
      about: 'A fast, busy mechanical run in warm brass with tiny tight flashes.',
      colors: ['#ffcf5c', '#a8562b', '#d9f3ff', '#fffdf4'],
      speed: 1.3,
      params: { notes: 8, uneven: 0.85, flash: 0.22, tune: 0.9, slender: 0.72, glow: 0.8, glint: 0.9 },
    },
    jewelBox: {
      about: 'A wide many-toothed jewellery box in pink and teal with big sparkling glints.',
      colors: ['#ff8ad6', '#7b45d8', '#9dfff0', '#fffaf2'],
      params: { teeth: 16, span: 2.05, height: 1.22, glint: 1.45, glow: 1.25, notes: 7, uneven: 0.35, tune: 0.4 },
    },
  },
  build(fx) { make(fx); },
});
