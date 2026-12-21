import { bump, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { bookmarkPattern, bookmarkRibbon, bookmarkWash, openBook } from '../../shapes/bookmark-pattern.ts';

type Params = 'width' | 'height' | 'tail' | 'patternSize' | 'aura' | 'pulseDepth' | 'beats' | 'count' | 'sway' | 'detail';

const DURATION = 3;
// The shape quads are square with half-size S; the book spans most of it, with room above for rising motes
// and below for the hanging bookmark tail.
const S = 2.0;

function clamp01(x: number): number {
  return x < 0 ? 0 : x > 1 ? 1 : x;
}

function smooth(a: number, b: number, x: number): number {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}

/** Shared builder for the normal and reduced-motion versions; `calm` stops the ribbon sway and thins the motes. */
function make(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const pixel = fx.look.theme.pixel > 0;
  const beats = Math.max(1, Math.round(p.beats));
  const detail = clamp01(p.detail);
  const starSeed = fx.rand.next();
  const ribbonPhase = fx.rand.range(0, TAU);
  const pulsePhase = fx.rand.range(0, TAU);

  const bookX = S * p.width;
  const bookY = S * p.height;
  const patX = bookX * p.patternSize;
  const patY = bookY * p.patternSize;

  // ---- The open book: spreads open from the spine, holds while the sigil shines, then folds shut and vanishes.
  const bookDur = 2.92;
  const bookSpread = (u: number): number => {
    const t = u * bookDur;
    const opening = 0.07 + 0.93 * ease.outCubic(clamp01(t / 0.60));
    const closing = 1 - 0.94 * ease.inOut(clamp01((t - 2.26) / 0.54));
    return Math.max(0.03, opening * closing);
  };
  const bookAlpha = (u: number): number => {
    const t = u * bookDur;
    return smooth(0, 0.12, t) * (1 - smooth(2.66, 2.86, t));
  };
  fx.shape(openBook, {
    name: 'book',
    dur: bookDur,
    size: [bookX, bookY],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: 0.28,
    alpha: bookAlpha,
    p: { spread: bookSpread, gilt: 1, rules: Math.round(2 + 2 * detail) },
  });

  // ---- The satin bookmark ribbon: unfurls from the binding down the gutter, hangs out below the book with a
  // gentle sway, then retracts as the book closes.
  const ribAt = 0.12;
  const ribDur = 2.68;
  const swayAmp = calm ? 0 : p.sway;
  const ribEnv = (t: number): number => smooth(0.35, 0.95, t) * (1 - smooth(2.10, 2.55, t));
  const ribDrop = (u: number): number => {
    const t = ribAt + u * ribDur;
    const out = ease.outCubic(clamp01((t - 0.10) / 0.80));
    const back = 1 - ease.inCubic(clamp01((t - 2.24) / 0.48));
    return Math.max(0, out * back) * p.tail;
  };
  const ribSway = (u: number): number => {
    const t = ribAt + u * ribDur;
    return swayAmp * ribEnv(t) * Math.sin(TAU * (0.72 * t + ribbonPhase / TAU));
  };
  const ribWave = (u: number): number => {
    const t = ribAt + u * ribDur;
    return swayAmp * 0.28 * ribEnv(t);
  };
  const ribAlpha = (u: number): number => {
    const t = ribAt + u * ribDur;
    return smooth(0.10, 0.22, t) * (1 - smooth(2.62, 2.78, t));
  };
  const ribGlint = (u: number): number => 0.72 + 0.28 * Math.cos(TAU * beats * u + pulsePhase);
  fx.shape(bookmarkRibbon, {
    name: 'ribbon',
    at: ribAt,
    dur: ribDur,
    size: [bookX, bookY],
    color: 'accent',
    color2: 'secondary',
    color3: 'core',
    glow: 0.38,
    alpha: ribAlpha,
    p: { drop: ribDrop, sway: ribSway, wave: ribWave, phase: ribbonPhase, glint: ribGlint },
  });

  // ---- The glowing bookmark pattern and the light wash it casts: draw outward from the bookmark across the page
  // borders, breathe while held, and wind back into the bookmark before the book closes.
  const patAt = 0.42;
  const patDur = 2.44;
  const patReveal = (u: number): number => {
    const t = patAt + u * patDur;
    const drawIn = ease.outCubic(clamp01((t - 0.44) / 1.08));
    const unwind = 1 - ease.inOut(clamp01((t - 2.14) / 0.56));
    return clamp01(drawIn * unwind);
  };
  const patBreath = (u: number): number => 1 - p.pulseDepth * (0.5 - 0.5 * Math.cos(TAU * beats * u + pulsePhase));
  const patParams = { reveal: patReveal, pulse: patBreath, seed: starSeed, detail };

  fx.shape(bookmarkWash, {
    name: 'wash',
    at: patAt,
    dur: patDur,
    size: [patX, patY],
    color: 'core',
    color2: 'accent',
    color3: 'primary',
    glow: 0.38,
    p: { reveal: patReveal, pulse: patBreath, aura: p.aura, seed: starSeed },
  });
  fx.shape(bookmarkPattern, {
    name: 'pattern',
    at: patAt,
    dur: patDur,
    size: [patX, patY],
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    glow: soft ? 0.55 : 0.35,
    p: patParams,
  });

  // ---- Motes and glints lift off the pages while the sigil shines; every one is gone before the book closes.
  const pageW = 1.46 * p.width * p.patternSize;
  const pageH = 0.82 * p.height * p.patternSize;
  const pageAt: [number, number] = [0, 0.05 * p.height];
  fx.sprites({
    name: 'motes',
    at: 0.80,
    emit: 1.04,
    sprite: 'mote',
    count: Math.max(2, Math.round(p.count * k * (calm ? 0.55 : 1))),
    life: [0.55, 0.98],
    from: { shape: 'box', w: pageW, h: pageH, at: pageAt },
    dir: Math.PI / 2,
    spread: 0.9,
    speed: calm ? [0.10, 0.26] : [0.16, 0.48],
    gravity: -0.08,
    drag: 0.6,
    size: pixel ? [0.055, 0.10] : [0.042, 0.082],
    sizeOver: keys([0, 0.4], [0.25, 1], [1, 0.65]),
    alphaOver: fade(0.12, 0.55),
    color: ['core', 'accent'],
    glow: 1,
  });
  fx.sprites({
    name: 'glints',
    at: 0.92,
    emit: 1.06,
    sprite: 'flare',
    count: Math.max(2, Math.round(p.count * k * (calm ? 0.45 : 0.7))),
    life: [0.28, 0.56],
    from: { shape: 'box', w: pageW, h: pageH, at: pageAt },
    speed: 0,
    gravity: 0,
    size: pixel ? [0.06, 0.10] : [0.055, 0.105],
    sizeOver: bump(0.4),
    alphaOver: bump(0.4),
    spin: calm || pixel ? 0 : [-1.2, 1.2],
    color: ['accent', 'core', 'accent'],
    glow: 1,
  });

  fx.sound('sweep', { at: 0.04, volume: 0.45, pitch: 1.15 });
  fx.sound('shimmer', { at: 0.68, volume: 0.65 });
  fx.sound('sparkle', { at: 1.42, volume: 0.35 });
}

export default defineEffect({
  id: 'arcane.bookmark-pattern',
  title: 'Glowing bookmark pattern',
  category: 'arcane',
  use: 'Play over an open book when its enchanted bookmark lights a glowing bookmark pattern across the pages to reveal a clue or reward.',
  find: {
    en: ['glowing bookmark pattern on book', 'enchanted bookmark sigil', 'open book magic pattern', 'bookmark lights up pages', 'spellbook page sigil'],
    zh: ['书上的发光书签图案', '书签亮起法阵', '打开的书发光符文', '魔法书签光纹', '书中书签图案'],
  },
  events: ['ui.confirm', 'pickup.item'],
  timing: 'once',
  duration: DURATION,
  extent: 2.05,
  extentMax: 2.35,
  kind: 'glyph',
  objects: ['book', 'ribbon'],
  elemental: true,
  params: {
    width: { default: 1, min: 0.78, max: 1.1, about: 'Half-width of the open book spread and the pattern drawn on it.' },
    height: { default: 1, min: 0.84, max: 1.1, about: 'Half-height of the open book and its page spread.' },
    tail: { default: 1, min: 0.35, max: 1.15, about: 'How far the satin bookmark hangs below the bottom edge of the book.' },
    patternSize: { default: 1, min: 0.8, max: 1.08, about: 'Scale of the glowing bookmark pattern over the pages.' },
    aura: { default: 1, min: 0.15, max: 1.6, about: 'Strength and reach of the light radiating from the bookmark pattern.' },
    pulseDepth: { default: 0.35, min: 0, max: 0.7, about: 'How deeply the pattern brightens and dims as it breathes; 0 for a steady glow.' },
    beats: { default: 3, min: 1, max: 6, about: 'Whole breaths of light the pattern takes while it holds.' },
    count: { default: 18, min: 4, max: 40, about: 'Number of rising motes and twinkling glints from the pages.' },
    sway: { default: 0.055, min: 0, max: 0.12, about: 'Sideways sway of the hanging bookmark tail; 0 keeps it still.' },
    detail: { default: 1, min: 0, max: 1, about: 'Amount of page filigree around the sigil; 0 leaves only the bookmark and page border.' },
  },
  variants: {
    gildedTome: {
      about: 'A broad illuminated tome of parchment, oxblood leather and cinnabar ink that breathes a warm halo.',
      colors: ['#efd9a6', '#5f2437', '#c9452f', '#fff4d8'],
      params: { width: 1.06, height: 1.02, aura: 1.25, sway: 0.035 },
      speed: 0.95,
    },
    moonlit: {
      about: 'A slim midnight-blue grimoire whose silver bookmark sways above an icy sigil that breathes four times.',
      colors: ['#36528f', '#171f45', '#7fe8ff', '#f2fdff'],
      params: { width: 0.9, height: 1.07, tail: 1.12, patternSize: 0.96, sway: 0.09, beats: 4, aura: 1.1 },
      speed: 1.05,
    },
    pocketJournal: {
      about: 'A small quick journal with a short pale bookmark and a spare, steady golden pattern.',
      colors: ['#69d9b1', '#2c4a54', '#ffe082', '#f7fff0'],
      params: { width: 0.82, height: 0.86, tail: 0.45, patternSize: 0.86, detail: 0.35, pulseDepth: 0.15, count: 9, sway: 0.025 },
      speed: 1.15,
    },
    emberGrimoire: {
      about: 'A wide fiery grimoire with a long ember ribbon and a bright, strongly pulsing crimson pattern.',
      colors: ['#ffb35c', '#4a1d2b', '#ff4d3d', '#fff3c0'],
      params: { width: 1.09, height: 1.05, tail: 1.08, patternSize: 1.06, aura: 1.55, beats: 4, count: 30, sway: 0.07 },
      speed: 0.92,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
