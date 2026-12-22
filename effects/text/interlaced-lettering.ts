import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { interlaceLetters, interlaceRollBar, interlaceScanlines, packLabel } from '../../shapes/interlace-lettering.ts';

type Params = 'jitter' | 'scanlines' | 'gap' | 'wave' | 'swell' | 'step' | 'size' | 'bleed' | 'sparks' | 'rolls';

/** Whole play, in seconds. */
const DURATION = 1.9;
/** All drawing has collapsed by here, a little before the end, so stepped themes hold no final scrap. */
const T_END = 1.76;
/** Seconds the scanline rows take to open from nothing at the start. */
const OPEN_IN = 0.11;
/** Seconds the rows take to thin away to nothing at the end. */
const OPEN_OUT = 0.3;
/** Cap height of the lettering at size 1 and intensity 1. */
const BASE_CAP = 1.0;
/** The label is fitted to this width in glyph units (a little wider up to MAX_W_WIDE for long labels). */
const MAX_W = 2.57;
const MAX_W_WIDE = 3.0;
/** Advance of one glyph cell per cap-height unit: six cells across, seven tall. */
const UNIT_ADV = 6 / 7;
/** The letter shape lays seven glyph rows into 7.4 cell rows, leaving a small margin above and below. */
const ROW_ASPECT = 7.4;
/** Largest jitter envelope of a full-motion play, and of the calm reduced-motion version. */
const A_NORMAL = 1.55;
const A_CALM = 0.45;
/** Width of the rolling band's extra jitter kick in glyph rows. */
const ROLL_W = 0.82;

/** Shared builder for the full and calm plays so the two cannot drift apart. */
function make(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const size = p.size * k;
  const flat = fx.look.solid > 0;
  const softGlow = flat ? 0 : 1;
  const raw = fx.label.trim() || '+25';
  const packed = packLabel(raw);
  const custom = packed !== null;
  const chars = Array.from(raw);

  // Fit the label into a constant width so long words and short readouts share one frame; longer labels are
  // allowed a little more width, up to MAX_W_WIDE, so their letters stay readable rather than shrinking away.
  const target = Math.min(MAX_W_WIDE, MAX_W + Math.max(0, chars.length - 3) * 0.11);
  let capH: number;
  let wordW: number;
  let fitRatio = 1;
  if (custom && packed) {
    fitRatio = Math.min(1, target / Math.max(1, chars.length * UNIT_ADV));
    capH = BASE_CAP * size * fitRatio;
    wordW = chars.length * 6 * (capH / 7);
  } else {
    let units = 0;
    for (const ch of chars) {
      const code = ch.codePointAt(0) ?? 32;
      units += ch === ' ' ? 0.45 : code > 0x2e80 ? 1.12 : 0.68;
    }
    fitRatio = Math.min(1, target / Math.max(1, units));
    capH = BASE_CAP * size * fitRatio;
    wordW = units * capH;
  }
  const cell = capH / 7;
  const wordHalf = wordW / 2;
  const halfH = (cell * ROW_ASPECT) / 2;

  // Scanline rows open on arrival and thin back to nothing before the end; flat themes need no alpha fade.
  const openAt = (u: number): number => {
    const t = u * DURATION;
    if (t >= T_END) return 0;
    const a = ease.outCubic(clamp01(t / OPEN_IN));
    const b = 1 - ease.in(clamp01((t - (T_END - OPEN_OUT)) / OPEN_OUT));
    return a * b;
  };
  // Jitter envelope: a hard arrival tear, a lively hold with a second sync kick, then a settle.
  const ampAt = (u: number): number => {
    if (calm) return A_CALM * (0.55 + 0.45 * openAt(u));
    return keys([0, 1.55], [0.07, 1.0], [0.28, 0.86], [0.52, 0.92], [0.64, 0.72], [0.7, 1.32], [0.82, 0.98], [0.93, 0.5], [1, 0.25])(u);
  };
  // Layer alpha drops to nothing once the rows have fully collapsed, so the last frame holds no quad either.
  const vanish = (u: number): number => (u * DURATION >= T_END ? 0 : 1);
  const ampCurve = (u: number): number => p.jitter * ampAt(u);
  const maxAmp = p.jitter * (calm ? A_CALM : A_NORMAL);
  const margin = cell * 1.25 * maxAmp + 0.1;
  const reach = wordHalf + p.bleed * size;
  const halfWLetters = wordHalf + margin;
  const halfWScan = Math.max(halfWLetters, reach + 0.22 + cell * 0.6 * maxAmp);

  // Long labels shrink to fit; thin the scanline rows with them so each row stays legible.
  const scan = Math.max(4, Math.round(p.scanlines * Math.min(1, Math.max(0.5, fitRatio))));
  const waveAt = (u: number): number => (calm ? 0.22 * p.wave : p.wave);
  const rateAt = (u: number): number => (calm ? 0 : p.step);

  // The rolling sync bar sweeps down from above the lettering to below it, `rolls` times over the hold.
  const rollCount = calm ? 1 : Math.max(1, Math.round(p.rolls));
  const rollT0 = 0.12;
  const rollT1 = T_END - 0.14;
  const rollPhase = (u: number): number => {
    const t = u * DURATION;
    const x = ((t - rollT0) / (rollT1 - rollT0)) * rollCount;
    return x - Math.floor(x);
  };
  const rollAt = (u: number): number => {
    const t = u * DURATION;
    if (t <= rollT0 || t >= rollT1) return -4;
    return -1.6 + 10.2 * rollPhase(u);
  };
  const barY = (u: number): number => (3.7 - rollAt(u)) * cell;
  const barOpen = (u: number): number => {
    const t = u * DURATION;
    if (t <= rollT0 || t >= rollT1) return 0;
    const edge = clamp01((t - rollT0) / 0.08) * clamp01((rollT1 - t) / 0.1);
    return edge * Math.sin(Math.PI * rollPhase(u)) * (0.45 + 0.55 * openAt(u));
  };

  // 1. The lettering: block letters cut into interlace scanline rows, or the host font for unsupported scripts.
  if (custom && packed) {
    const [wordA, wordB] = packed;
    fx.shape(interlaceLetters, {
      name: 'letters', dur: DURATION, size: [halfWLetters, halfH], alpha: vanish,
      color: 'primary', color2: 'secondary', color3: 'core', glow: 0.32 * softGlow,
      p: {
        wordA, wordB, count: chars.length, scan, gap: p.gap, amp: ampCurve,
        wave: waveAt, swell: p.swell, rate: rateAt, open: openAt, roll: rollAt, rollW: ROLL_W,
      },
    });
  } else {
    fx.text({
      name: 'letters', text: raw, dur: DURATION, pos: [0, 0], color: 'primary',
      size: (u: number) => capH * openAt(u),
      alpha: (u: number) => (openAt(u) > 0.02 && u * DURATION < T_END ? 1 : 0),
    });
  }

  // 2. The thin scanline tracks between the rows, carrying the same jitter and bleeding past both ends.
  fx.shape(interlaceScanlines, {
    name: 'scanlines', dur: DURATION, size: [halfWScan, halfH], alpha: vanish,
    color: 'accent', color2: 'core', color3: 'secondary', glow: 0.22 * softGlow,
    p: {
      count: chars.length, scan, amp: ampCurve, wave: waveAt, swell: p.swell, rate: rateAt,
      open: openAt, roll: rollAt, rollW: ROLL_W, reach, line: 0.22,
    },
  });

  // 3. The bright sync bar rolling down across the lettering.
  const barHalfH = cell * 0.65;
  const barHalfW = reach + 0.2;
  fx.shape(interlaceRollBar, {
    name: 'rollBar', dur: DURATION, size: [barHalfW, barHalfH], alpha: vanish,
    pos: (u: number): [number, number] => [0, barY(u)],
    color: 'accent', color2: 'core', color3: 'primary', glow: 0.3 * softGlow,
    p: { jag: 0.34, open: barOpen },
  });

  // 4. Pixel sparks snapping off the jittering rows.
  const sparkCount = Math.round(p.sparks * fx.intensity);
  if (sparkCount > 0) {
    fx.sprites({
      name: 'sparks', sprite: 'spark', count: sparkCount, at: 0.08, emit: 0.62, life: [0.22, 0.44],
      from: { shape: 'box', w: wordW * 0.95, h: capH * 0.86 },
      dir: 0, spread: Math.PI * 2, speed: [0.5 * size, 2.1 * size], drag: 3.4, gravity: 1.5,
      size: [0.042 * size, 0.088 * size], aspect: [1.4, 2.6], rot: [0, Math.PI], spin: [-5, 5],
      sizeOver: keys([0, 0.45], [0.16, 1], [0.62, 1], [1, 0]),
      color: ['core', 'accent', 'primary', 'secondary'], glow: 0.85 * softGlow,
    });
  }

  fx.sound('zap', { at: 0.02, volume: 0.42, pitch: 1.35 });
  fx.sound('hiss', { at: 0.08, volume: 0.32 });
  fx.sound('click', { at: T_END - 0.18, volume: 0.34 });
}

export default defineEffect({
  id: 'text.interlaced-lettering',
  title: 'Interlaced lettering',
  category: 'text',
  use: 'A word or score stands as bold scanline lettering whose alternating fine rows jitter sideways in an interlace wave, while thin scanline tracks and a sync bar roll down it. Play it over a monitor or HUD readout and pass the text.',
  find: {
    en: ['interlaced scanlines jitter across lettering', 'scanline text jitter', 'interlace text', 'CRT lettering', 'scanline glitch letters', 'interlaced lettering', 'monitor scanline text'],
    zh: ['隔行扫描文字抖动', '扫描线文字', '交错扫描字', '行抖动文字', 'CRT文字故障', '隔行文字'],
  },
  events: ['ui.error', 'level.start', 'level.complete'],
  timing: 'once',
  duration: DURATION,
  extent: 2.15,
  extentMax: 3.45,
  kind: 'glyph',
  objects: [],
  needs: ['text'],
  params: {
    jitter: { default: 1.0, min: 0, max: 2.4, about: 'Sideways displacement of each scanline row in glyph cells; 0 keeps the rows straight while the scanlines still run.' },
    scanlines: { default: 9, min: 5, max: 25, about: 'Number of horizontal scanline rows cut across the letter height, thinned automatically for long labels; rounded to a whole number.' },
    gap: { default: 0.28, min: 0.08, max: 0.6, about: 'Share of each scanline row left dark between the letter rows; 0.6 makes very thin bright rows.' },
    wave: { default: 3.6, min: 0, max: 9, about: 'Speed of the interlace wave travelling across the word in radians per second; 0 stops the wave.' },
    swell: { default: 0.85, min: 0.1, max: 2.2, about: 'How tightly the jitter wave packs across the lettering; bigger values make more crests per letter.' },
    step: { default: 11, min: 2, max: 24, about: 'Times per second the rows snap to fresh random offsets; lower values hold each tear longer.' },
    size: { default: 1, min: 0.7, max: 1.35, about: 'Scale of the lettering and its scanline tracks.' },
    bleed: { default: 0.15, min: 0, max: 0.65, about: 'How far the thin scanline tracks run past the ends of the lettering, in units; 0 keeps them within the word.' },
    sparks: { default: 16, min: 0, max: 34, about: 'Pixel sparks snapping off the jittering rows over the hold; 0 for none.' },
    rolls: { default: 2, min: 1, max: 4, about: 'Number of times the bright sync bar rolls down across the lettering; rounded to a whole number.' },
  },
  variants: {
    phosphor: {
      about: 'A green CRT monitor with fine dense scanlines, a gentle slow wave and only a few stray sparks.',
      colors: ['#7dffb0', '#1f7a4d', '#d8ffe9', '#b6ffd0'],
      params: { scanlines: 17, gap: 0.4, jitter: 0.55, wave: 1.3, swell: 0.5, step: 6, rolls: 2, sparks: 6, bleed: 0.35 },
      glow: 1.5,
    },
    hardSync: {
      about: 'A violent sync tear with coarse rows, fast snapping jitter, heavy sparks and deep magenta and cyan colours.',
      colors: ['#ff2d95', '#7a00ff', '#fff36b', '#ffffff'],
      params: { jitter: 1.6, scanlines: 11, gap: 0.26, wave: 7.5, swell: 1.5, step: 18, rolls: 3, sparks: 30, size: 1.05 },
    },
    lowfi: {
      about: 'A chunky amber low-resolution readout with very coarse scanlines, warm colours and a single slow roll.',
      colors: ['#ffb347', '#7a4a1a', '#ffe8a3', '#fff4cd'],
      params: { scanlines: 8, gap: 0.2, jitter: 0.75, wave: 2.0, swell: 0.6, step: 7, size: 1.1, bleed: 0.1, sparks: 12, rolls: 1 },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
