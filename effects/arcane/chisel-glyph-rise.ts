import { clamp01, defineEffect, ease, fall, fade, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { chiselCut, chiselGlyph } from '../../shapes/chisel-glyph.ts';

type Params =
  | 'strikes'
  | 'glyphSize'
  | 'glyphStroke'
  | 'rise'
  | 'spread'
  | 'chips'
  | 'chipSpeed'
  | 'dust'
  | 'sparks'
  | 'strikeGap';

const DURATION = 2.2;
const GLYPH_LIFE = 0.9;
const CUT_LIFE = 0.26;
const RING_LIFE = 0.28;
const CHIP_LIFE: [number, number] = [0.38, 0.62];
const DUST_LIFE: [number, number] = [0.45, 0.78];
const SPARK_LIFE: [number, number] = [0.22, 0.48];
const SYMBOLS = 6;

/** Shared builder for the full and reduced-motion plays. `calm` keeps the glyphs close to their cuts and slows the grit. */
function draw(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const n = Math.max(1, Math.round(p.strikes));
  const travel = p.rise * (calm ? 0.16 : 1);
  const symbolStart = fx.rand.int(SYMBOLS);

  // Flat themes have no see-through paint: glyphs and cuts emerge and leave by size, soft themes fade them by alpha.
  const glyphAlpha = flat ? 1 : keys([0, 0], [0.1, 1], [0.56, 1], [1, 0]);
  const glyphScale = flat
    ? keys([0, 0], [0.07, 0.5], [0.16, 1], [0.68, 1], [1, 0])
    : keys([0, 0], [0.08, 0.55], [0.18, 1], [1, 1]);
  const cutSize = flat
    ? keys([0, 0], [0.12, 0.8], [0.24, 1], [1, 0])
    : keys([0, 0.35], [0.16, 1], [1, 0.62]);
  const cutAlpha = flat ? 1 : fall(0.1, ease.out);
  const ringAlpha = flat ? 1 : keys([0, 1], [0.35, 0.7], [1, 0]);

  for (let i = 0; i < n; i++) {
    const at = i * p.strikeGap;
    const lane = n > 1 ? (i / (n - 1)) * 2 - 1 : 0;
    const x = lane * p.spread + (fx.rand.next() - 0.5) * 0.12;
    const y = 0.15 + (fx.rand.next() - 0.5) * 0.1;
    // Chisel bites alternate their diagonal, like crosshatched cuts along a slab.
    const angle = (i % 2 === 0 ? 1 : -1) * (0.62 + (fx.rand.next() - 0.5) * 0.24);
    const tilt = (fx.rand.next() - 0.5) * 0.16;
    const sway = (fx.rand.next() - 0.5) * 0.22;
    const symbol = (symbolStart + i) % SYMBOLS;

    // Carvings: a glyph lifts out of each cut, straightens and floats up, glowing along its groove.
    fx.shape(chiselGlyph, {
      name: 'glyphs', at, dur: GLYPH_LIFE,
      pos: u => [x + sway * Math.sin(Math.PI * clamp01(u)), y + travel * ease.outCubic(clamp01(u))],
      rot: u => angle * (1 - ease.outCubic(clamp01(u))) + tilt,
      size: u => p.glyphSize * k * glyphScale(u),
      color: 'primary', color2: 'core', color3: 'accent',
      alpha: glyphAlpha, glow: 0.85,
      p: { symbol, stroke: p.glyphStroke },
    });

    // The bite: a bright lozenge notch at the chisel point and a quick shock ring on the struck face.
    fx.shape(chiselCut, {
      name: 'strikeCuts', at, dur: CUT_LIFE,
      pos: [x, y], rot: angle,
      size: u => 0.7 * k * cutSize(u),
      color: 'accent', color2: 'core', color3: 'primary',
      alpha: cutAlpha, glow: 0.95,
      p: { reach: 0.8, mouth: 0.24 },
    });
    fx.shape(ring, {
      name: 'strikeCuts', at, dur: RING_LIFE,
      pos: [x, y],
      size: u => (0.42 + 0.34 * ease.outCubic(clamp01(u))) * k,
      color: 'secondary', color2: 'primary',
      alpha: ringAlpha, glow: 0.65,
      p: { radius: ramp(0.3, 0.86, ease.outCubic), width: ramp(0.18, 0) },
    });

    // Stone chips knocked loose: tumbling shards that arc out and drop under gravity.
    const chipTop = p.chipSpeed * (calm ? 0.45 : 1);
    fx.sprites({
      name: 'chips', sprite: 'shard', at,
      count: Math.max(1, Math.round(p.chips * fx.intensity)),
      life: CHIP_LIFE,
      from: { shape: 'disc', r: 0.07, at: [x, y] },
      dir: Math.PI / 2 + angle * 0.18, spread: 2.5,
      speed: [chipTop * 0.45, chipTop],
      gravity: 8.5, drag: 4,
      size: [0.075 * k, 0.135 * k],
      aspect: [1.3, 2.2], rot: [0, Math.PI * 2], spin: [-9, 9],
      sizeOver: keys([0, 0.7], [0.15, 1], [1, 0.85]),
      alphaOver: fade(0.04, 0.3),
      color: ['core', 'secondary', 'primary'], glow: 0.25,
    });

    // Dust puffs lifted off the cut, drifting outward and settling.
    const dustPace = calm ? 0.55 : 1;
    fx.sprites({
      name: 'dust', sprite: 'puff', at,
      count: Math.max(1, Math.round(p.dust * fx.intensity)),
      life: DUST_LIFE,
      from: { shape: 'disc', r: 0.12, at: [x, y] },
      dir: Math.PI / 2, spread: 2.6,
      speed: [0.4 * dustPace, 1.35 * dustPace],
      gravity: 0.8, drag: 2.3,
      size: [0.15 * k, 0.27 * k],
      sizeOver: keys([0, 0.5], [0.15, 1], [1, 1.8]),
      alphaOver: fade(0.07, 0.42),
      color: ['accent', 'secondary', 'primary'], glow: 0.8,
    });

    // Bright glints of freed glyph light snapping off the chisel edge.
    const sparkPace = calm ? 0.5 : 1;
    fx.sprites({
      name: 'sparks', sprite: 'mote', at,
      count: Math.max(1, Math.round(p.sparks * fx.intensity)),
      life: SPARK_LIFE,
      from: { shape: 'disc', r: 0.08, at: [x, y] },
      dir: Math.PI / 2 + angle * 0.25, spread: 1.7,
      speed: [1.1 * sparkPace, 3.4 * sparkPace],
      gravity: 5, drag: 3.2,
      size: [0.055 * k, 0.1 * k],
      alphaOver: fade(0.05, 0.35),
      color: ['core', 'accent', 'primary'], glow: 1,
    });

    if (!calm) fx.feel({ at, shake: 0.05 });
    fx.sound('tick', { at, pitch: 0.92 + i * 0.06, volume: 0.38 });
    fx.sound('shimmer', { at: at + 0.03, pitch: 0.95 + i * 0.05, volume: 0.22 });
  }
}

export default defineEffect({
  id: 'arcane.chisel-glyph-rise',
  title: 'Chisel glyph rise',
  category: 'arcane',
  use: 'Play when a chisel or carving blow strikes a stone slab, freeing glowing carved glyphs that float upward with each cut.',
  find: {
    en: ['glyphs rising with chisel strikes', 'chisel carving glyphs', 'carved symbols float up', 'stone chisel glyph', 'rune carving strike'],
    zh: ['凿刻符文升起', '凿子刻出浮空文字', '石刻符文飘起', '石匠凿击'],
  },
  events: ['hit.light', 'hit.heavy', 'spell.cast'],
  timing: 'once',
  duration: DURATION,
  extent: 2.4,
  extentMax: 2.85,
  center: [0, 1.45],
  elemental: true,
  kind: 'glyph',
  objects: [],
  params: {
    strikes: { default: 4, min: 2, max: 6, about: 'Number of chisel strikes, each freeing one carved glyph.' },
    glyphSize: { default: 0.68, min: 0.52, max: 0.95, about: 'Half-size of each glyph in units.' },
    glyphStroke: { default: 0.105, min: 0.08, max: 0.15, about: 'Thickness of the carved glyph strokes.' },
    rise: { default: 2, min: 1, max: 3, about: 'Height each glyph floats up in units.' },
    spread: { default: 1.15, min: 0.7, max: 1.5, about: 'Half-width of the row of cuts in units.' },
    chips: { default: 16, min: 4, max: 28, about: 'Stone chips knocked off per strike.' },
    chipSpeed: { default: 3.9, min: 2.4, max: 4.5, about: 'Top speed of the stone chips in units per second.' },
    dust: { default: 9, min: 2, max: 14, about: 'Dust puffs raised per strike.' },
    sparks: { default: 7, min: 2, max: 12, about: 'Glowing sparks thrown per strike.' },
    strikeGap: { default: 0.22, min: 0.14, max: 0.25, about: 'Seconds between successive strikes.' },
  },
  variants: {
    heavyHand: {
      about: 'Deep heavy blows: six thick glyphs torn loose in a dense shower of stone chips and dust.',
      params: { strikes: 6, glyphSize: 0.88, glyphStroke: 0.14, rise: 2.5, spread: 1.3, chips: 22, chipSpeed: 4.4, dust: 12, sparks: 8, strikeGap: 0.24 },
      colors: ['#ffcf6a', '#c2571d', '#fff3c4', '#ffffff'],
    },
    quickTicks: {
      about: 'Rapid light ticks: a tight row of small glyphs whipping upward with only a pinch of grit.',
      params: { strikes: 6, glyphSize: 0.54, glyphStroke: 0.08, rise: 1.4, spread: 1.5, chips: 5, chipSpeed: 2.4, dust: 2, sparks: 2, strikeGap: 0.14 },
      colors: ['#8ef0ff', '#2f7ca8', '#eaffff'],
    },
    spiritScript: {
      about: 'Ethereal scripture: a few large pale glyphs drifting high while the stone chips are left out.',
      params: { strikes: 3, glyphSize: 0.9, glyphStroke: 0.1, rise: 3, spread: 0.85, chips: 6, chipSpeed: 2.4, dust: 10, sparks: 8, strikeGap: 0.25 },
      colors: ['#8fffd6', '#2a8f86', '#f0fffa'],
      parts: { chips: { off: true } },
    },
  },
  build(fx) { draw(fx, false); },
  reduced(fx) { draw(fx, true); },
});
