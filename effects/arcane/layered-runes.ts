import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { runeBand, runeCore, sealPool } from '../../shapes/layered-runes.ts';

type Params = 'radius' | 'runes' | 'glyphSize' | 'spin' | 'lineWidth' | 'tail' | 'sides' | 'motes' | 'rise' | 'halo';

// Outer rim radius inside the band quad; leaves room for the soft glow halo so it never clips at the quad edge.
const RIM = 0.86;

/**
 * Shared builder for the normal and reduced-motion versions. The outer band sits on the floor, the middle band
 * and the inner sigil float a step above it so the layers read as stacked in the scene, and a ground pool marks
 * the seal's contact with the floor.
 */
function make(fx: Fx<Params>, calm: boolean): void {
  const { radius, runes, glyphSize, spin, lineWidth, tail, sides, motes, rise, halo } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const R = radius * k;
  const quad = R / RIM;
  const turns = calm ? 0 : Math.round(spin);
  const ringRunes = Math.max(3, Math.round(runes));
  const midRunes = Math.max(3, Math.round(runes * 0.72));
  const width = 0.020 * lineWidth;
  const base = 0.72;
  const peak = 1.12;
  const hot = 0.85;

  // The sequence unfolds across the 3 s cycle: outer band, then middle band, then the inner sigil ignites the gem.
  // Every layer halves its envelope to zero at u = 0 and u = 1, and turns by a whole number of turns, so the loop seam is exact.
  const seqOuter = keys([0, 0], [0.017, 0], [0.45, 1], [1, 1]);
  const envOuter = keys([0, 0], [0.04, 1], [0.80, 1], [0.94, 0], [1, 0]);
  const seqMid = keys([0, 0], [0.233, 0], [0.667, 1], [1, 1]);
  const envMid = keys([0, 0], [0.08, 0], [0.30, 1], [0.84, 1], [0.96, 0], [1, 0]);
  const seqInner = keys([0, 0], [0.483, 0], [0.717, 1], [1, 1]);
  const envInner = keys([0, 0], [0.30, 0], [0.50, 1], [0.86, 1], [0.97, 0], [1, 0]);
  const poolStrength = keys([0, 0], [0.40, 0.8], [0.70, 1.25], [0.88, 0.65], [1, 0]);
  const lightI = keys([0, 0], [0.45, 0.16], [0.71, 1.15], [0.85, 0.55], [1, 0]);

  const shared = {
    width,
    tail,
    base,
    peak,
    hot,
    head: 1,
    bloom: halo,
  };

  // ---- contact pool on the floor under the whole seal
  fx.shape(sealPool, {
    name: 'sealPool',
    space: 'ground',
    size: quad * 1.05,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: 0.3,
    p: {
      radius: 0.26,
      ring: 0.80,
      mid: 0.52,
      strength: (u: number) => poolStrength(u) * halo,
      bloom: halo,
    },
  });

  // ---- outer rune band, resting on the floor
  fx.shape(runeBand, {
    name: 'outerBand',
    space: 'ground',
    size: quad,
    color: 'primary',
    color2: 'accent',
    color3: 'core',
    glow: 0.55,
    p: {
      ...shared,
      radius: RIM,
      inner: 0.52,
      runes: ringRunes,
      glyph: glyphSize,
      band: 0,
      turn: (u: number) => turns * u,
      seq: seqOuter,
      env: envOuter,
    },
  });

  // ---- middle rune band, lifted a step above the floor and turning the other way
  fx.shape(runeBand, {
    name: 'middleBand',
    space: 'ground',
    pos: [0, 0, 0.16 * R],
    size: quad,
    color: 'secondary',
    color2: 'accent',
    color3: 'core',
    glow: 0.55,
    p: {
      ...shared,
      radius: 0.50,
      inner: 0.31,
      runes: midRunes,
      glyph: glyphSize * 0.86,
      band: 1,
      turn: (u: number) => -turns * u,
      seq: seqMid,
      env: envMid,
    },
  });

  // ---- inner sigil medallion, lifted above the middle band
  fx.shape(runeCore, {
    name: 'innerSigil',
    space: 'ground',
    pos: [0, 0, 0.32 * R],
    size: quad,
    color: 'accent',
    color2: 'primary',
    color3: 'core',
    glow: 0.6,
    p: {
      radius: 0.28,
      width,
      sides,
      turn: (u: number) => turns * u,
      seq: seqInner,
      env: envInner,
      base,
      peak,
      hot,
      gem: 1,
      bloom: halo,
    },
  });

  // Point light over the seal when the gem ignites (hosts with lighting only).
  fx.light({
    name: 'innerSigil',
    color: 'accent',
    intensity: (u: number) => lightI(u) * halo,
    radius: 2.1 * R,
    pos: [0, 0.35 * R, 0],
  });

  // ---- rising motes spaced through the seal's volume
  const motesAlive = Math.max(1, Math.round(motes * fx.intensity));
  fx.field({
    name: 'motes',
    sprite: 'mote',
    space: 'ground',
    rate: motesAlive * 1.6,
    life: [0.5, 0.75],
    from: { shape: 'disc', r: 0.82 * R },
    from3d: { shape: 'box', at: [0, 0, 0.06], w: 1.7 * R, h: 1.7 * R, d: 0.10 },
    tilt: 1.28,
    speed: [0.6 * rise * (calm ? 0.55 : 1), 1.8 * rise * (calm ? 0.55 : 1)],
    drag: 1.5,
    size: [0.035, 0.085],
    sizeOver: keys([0, 0], [0.12, 0.9], [0.26, 1], [0.70, 0.8], [1, 0]),
    alphaOver: keys([0, 0], [0.14, 1], [0.65, 0.75], [1, 0]),
    spin: [-2, 2],
    color: ['core', 'accent', 'primary'],
    glow: 0.85,
  });

  fx.sound('hum', { loop: true, volume: 0.2, pitch: 0.72 });
  fx.sound('chime', { at: 2.0, volume: 0.3, pitch: 1.05 });
}

export default defineEffect({
  id: 'arcane.layered-runes',
  title: 'Layered runes glowing in sequence',
  category: 'arcane',
  use: 'Place at the centre of a floor seal or trap when its concentric rune layers should light up one after another.',
  find: {
    en: ['layered runes glow in sequence', 'runes lighting in layers', 'sequential magic circle', 'concentric rune sequence', 'floor seal runes lighting up'],
    zh: ['符文分层依次亮起', '魔法阵逐层点亮', '地面符文顺序发光', '层层符文'],
  },
  events: ['charge.gather'],
  timing: 'loop',
  duration: 3,
  release: 0.5,
  extent: 1.35,
  extentMax: 2.0,
  kind: 'glyph',
  objects: [],
  elemental: true,
  params: {
    radius: { default: 1, min: 0.65, max: 1.5, about: 'Radius of the outermost rune band in units.' },
    runes: { default: 10, min: 4, max: 18, about: 'Runes around the outer band; the middle band scales down from it.' },
    glyphSize: { default: 1, min: 0.55, max: 1.4, about: 'Size of each rune glyph inside its band.' },
    spin: { default: 1, min: 0, max: 2, about: 'Whole turns each band makes per cycle; 0 holds the bands still.' },
    lineWidth: { default: 1, min: 0.5, max: 1.6, about: 'Thickness of the rims and rune strokes.' },
    tail: { default: 0.28, min: 0.14, max: 0.45, about: 'Share of the ring that a rune keeps glowing behind the head.' },
    sides: { default: 6, min: 3, max: 8, about: 'Sides of the two interlocked polygons in the inner sigil.' },
    motes: { default: 18, min: 4, max: 48, about: 'Motes of light drifting up above the seal.' },
    rise: { default: 1, min: 0.4, max: 2, about: 'How high the motes lift off the floor.' },
    halo: { default: 1, min: 0.35, max: 1.7, about: 'Strength of the glow around the lit runes, pool and light.' },
  },
  variants: {
    emberRush: {
      about: 'A fast, compact ember seal whose rings ignite in quick succession for a burning trap.',
      colors: ['#ff9a3c', '#c8371a', '#ffd66b', '#fff3c4'],
      speed: 1.5,
      params: { radius: 0.85, runes: 8, spin: 2, glyphSize: 0.92, tail: 0.2, lineWidth: 1.15 },
    },
    grandCircle: {
      about: 'A broad, slow violet seal with many fine runes for a grand ritual circle.',
      colors: ['#8f6bff', '#3a1d8c', '#c9a6ff', '#f3e9ff'],
      speed: 0.72,
      params: { radius: 1.42, runes: 18, glyphSize: 1.1, tail: 0.4, spin: 1, motes: 40, rise: 1.3, halo: 1.25 },
    },
    hush: {
      about: 'A still pale-gold seal with almost no motion, for a quiet altar marker.',
      colors: ['#ffe08a', '#8a6a2a', '#ffc04d', '#fff7d6'],
      speed: 0.6,
      params: { spin: 0, tail: 0.42, motes: 8, rise: 0.45, halo: 0.7, glyphSize: 0.9 },
    },
    singleBand: {
      about: 'Only the outer rune band and the core remain, a light single-ring floor marker.',
      parts: { middleBand: { off: true }, sealPool: { off: true } },
      params: { runes: 16, glyphSize: 1.2, halo: 0.85 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
