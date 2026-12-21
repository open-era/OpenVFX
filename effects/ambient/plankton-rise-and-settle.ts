import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc, glow, ring } from '../../shapes/basic.ts';

type Param = 'count' | 'radius' | 'rise' | 'sink' | 'size' | 'flash' | 'hold' | 'sway';

const DURATION = 3.7;
const BASE_Y = 0.92;
const RISE_DRAG = 1.25;
const SETTLE_DRAG = 1.8;

function bloom(fx: Fx<Param>, calm: boolean): void {
  const { count, radius, rise, sink, size, flash, hold, sway } = fx.p;
  const movement = calm ? 0.5 : 1;
  const flicker = calm ? 0.35 : 1;
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const cellK = pixel ? 0.5 : flat ? 0.62 : 1;
  const flashK = (pixel ? 0.42 : flat ? 0.47 : 1) * (calm ? 0.6 : 1);
  const density = count * fx.intensity;
  const cells = Math.round(density);
  const R0 = radius;
  // How far the buoyant cloud climbs before it folds over and starts to settle.
  const riseEff = rise * movement;
  const tunnel = riseEff / RISE_DRAG;
  const riseH = tunnel * 1.12 + (0.45 * movement - tunnel) * 0.603;
  const apexY = BASE_Y + riseH;
  const topR = R0 * 1.16;
  const drift = sway * movement;
  const flashU = (hold + 0.14) / DURATION;
  const landAt = Math.min(hold + 1.55, DURATION - 0.85);

  // Bioluminescent pool on the sea floor beneath the bloom, brightest as the cloud flashes.
  const poolSize = (u: number) => R0 * (1.6 + 0.14 * ease.out(clamp01(u / 0.32)) - 0.26 * clamp01((u - 0.55) / 0.45));
  const poolAlpha = keys([0, 0.12], [flashU * 0.7, 0.34], [flashU, 0.78], [Math.min(0.9, flashU + 0.24), 0.38], [0.84, 0.15], [1, 0]);
  if (flat) {
    // Flat themes have no see-through paint: a solid disc that swells and shrinks instead of a soft gradient.
    fx.shape(disc, {
      name: 'bed', space: 'ground', dur: DURATION, size: poolSize,
      color: 'secondary', color2: 'accent', color3: 'core', alpha: poolAlpha, glow: 0.3,
      p: { radius: 0.84, hole: 0, bloom: 0.25 },
    });
  } else {
    fx.shape(glow, {
      name: 'bed', space: 'ground', dur: DURATION, size: poolSize,
      color: 'secondary', color2: 'accent', color3: 'core', alpha: poolAlpha, glow: 0.85,
      p: { radius: 0.92, power: 1.8 },
    });
  }
  // A ring spreads across the floor as the cloud lifts, and a fainter one as it settles back.
  fx.shape(ring, {
    name: 'bed', space: 'ground', at: 0.02, dur: 1.0,
    size: (u) => R0 * (0.5 + 1.3 * ease.outCubic(u)),
    color: 'accent', color2: 'primary',
    alpha: (u) => (1 - u) * (1 - u) * 0.62, glow: 0.55,
    p: { radius: 0.84, width: (u) => 0.12 * (1 - 0.75 * u) },
  });
  fx.shape(ring, {
    name: 'bed', space: 'ground', at: landAt, dur: Math.min(0.95, DURATION - landAt),
    size: (u) => R0 * (0.62 + 1.0 * ease.outCubic(u)),
    color: 'primary', color2: 'secondary',
    alpha: (u) => (1 - u) * (1 - u) * 0.5, glow: 0.5,
    p: { radius: 0.84, width: (u) => 0.1 * (1 - 0.75 * u) },
  });

  // Rising phase: the bloom lifts off the floor on buoyant negative gravity.
  fx.sprites({
    name: 'haze', sprite: 'mote', count: Math.max(5, Math.round(cells * (flat ? 0.3 : 0.36))),
    life: [1.0, 1.3], emit: 0.32,
    from: { shape: 'disc', at: [0, BASE_Y], r: R0 },
    flight: { from3d: { shape: 'sphere', at: [0, BASE_Y, 0], r: R0 }, dragZ: 1.4, flowZ: 0.07 },
    dir: Math.PI / 2, spread: 0.7, speed: [0.22 * movement, 0.86 * movement],
    gravity: -riseEff, drag: RISE_DRAG, wobble: { amp: drift * 0.7, freq: 1.2 },
    size: flat ? [size * 0.85, size * 1.5] : [size * 2.8, size * 5.4],
    sizeOver: keys([0, 0.4], [0.22, 1], [1, 0.78]),
    color: 'accent', alpha: flat ? 0.5 : 0.36, alphaOver: fade(0.2, 0.42), glow: flat ? 0.2 : 0.55,
    each(p) {
      const dim = 0.72 + 0.28 * p.r[1];
      p.rgb[0] *= dim; p.rgb[1] *= dim; p.rgb[2] *= dim;
    },
  });
  fx.sprites({
    name: 'plankton', sprite: 'mote', count: cells,
    life: [1.05, 1.35], emit: 0.3,
    from: { shape: 'disc', at: [0, BASE_Y], r: R0 },
    flight: { from3d: { shape: 'sphere', at: [0, BASE_Y, 0], r: R0 }, dragZ: 1.4, flowZ: 0.07 },
    dir: Math.PI / 2, spread: 0.7, speed: [0.2 * movement, 0.85 * movement],
    gravity: -riseEff, drag: RISE_DRAG, wobble: { amp: drift * 0.55, freq: 1.3 },
    size: [size * 0.75 * cellK, size * 1.15 * cellK], aspect: [1, 1.4], rot: [0, TAU], spin: [-0.6, 0.6],
    sizeOver: keys([0, 0.4], [0.16, 1], [0.7, 0.92], [1, 0.7]),
    color: ['primary', 'secondary'], alphaOver: fade(0.12, 0.32), glow: 0.92,
    each(p) {
      const beat = Math.sin(Math.PI * (p.r[0] + p.u * (calm ? 1.1 : 2.6)));
      p.size *= 0.76 + 0.38 * flicker * beat * beat;
    },
  });
  fx.sprites({
    name: 'sparkle', sprite: 'flare', count: Math.max(4, Math.round(cells * 0.42)),
    life: [1.0, 1.3], emit: 0.3,
    from: { shape: 'disc', at: [0, BASE_Y], r: R0 * 0.96 },
    flight: { from3d: { shape: 'sphere', at: [0, BASE_Y, 0], r: R0 * 0.96 }, dragZ: 1.5, flowZ: 0.06 },
    dir: Math.PI / 2, spread: 0.7, speed: [0.2 * movement, 0.85 * movement],
    gravity: -riseEff, drag: RISE_DRAG, wobble: { amp: drift * 0.6, freq: 1.4 },
    size: [size * (flat ? 0.75 : 1.0), size * (flat ? 1.5 : 2.0)], sizeOver: keys([0, 0.5], [0.18, 1], [1, 0.72]),
    color: ['core', 'primary'], alphaOver: fade(0.1, 0.3), glow: 1,
    each(p) {
      const pulse = Math.sin(Math.PI * (p.r[0] + p.u * (calm ? 1.2 : 2.4)));
      p.size *= calm ? 0.6 : 0.2 + Math.exp(-7 * pulse * pulse);
    },
  });

  // Flash at the top of the climb, lighting up the cloud as it turns over.
  fx.sprites({
    name: 'flash', sprite: 'mote', at: hold + 0.06, emit: 0.24,
    life: [0.45, 0.78], count: Math.round((flat ? 16 : 32) * fx.intensity),
    from: { shape: 'disc', at: [0, apexY], r: R0 * 0.9 },
    flight: { from3d: { shape: 'sphere', at: [0, apexY, 0], r: R0 * 0.9 }, dragZ: 1.7, flowZ: 0.05 },
    dir: Math.PI / 2, spread: 2.2, speed: [0.05, 0.5 * movement],
    gravity: -riseEff * 0.25, drag: 1.7,
    size: [size * 2.1 * flash * flashK, size * 4.2 * flash * flashK],
    sizeOver: keys([0, 0.2], [0.2, 1], [0.55, 0.72], [1, 0.12]),
    alphaOver: fade(0.08, 0.55), color: ['core', 'primary', 'secondary'], glow: 1,
    each(p) {
      const beat = Math.sin(Math.PI * (0.12 + 0.76 * p.r[0] + (calm ? 0.2 : 0.5) * p.u));
      p.size *= 0.72 + 0.36 * beat * beat;
    },
  });
  fx.light({
    name: 'flash', color: 'primary', at: hold + 0.08, dur: 0.85,
    pos: [0, apexY], radius: R0 * 2.8,
    intensity: keys([0, 0], [0.14, 1.5 * flash * (calm ? 0.55 : 1)], [0.5, 0.5 * flash * (calm ? 0.55 : 1)], [1, 0]),
  });

  // Settling phase: the glowing cloud sinks after the flash and comes to rest above the bed.
  fx.sprites({
    name: 'haze', sprite: 'mote', count: Math.max(5, Math.round(cells * (flat ? 0.3 : 0.36))),
    at: hold, emit: 0.42, life: [1.72, 2.18],
    from: { shape: 'disc', at: [0, apexY], r: topR },
    flight: { from3d: { shape: 'sphere', at: [0, apexY, 0], r: topR }, dragZ: 1.7, flowZ: 0.08 },
    dir: -Math.PI / 2, spread: 0.75, speed: [0.04 * movement, 0.5 * movement],
    gravity: sink * movement, drag: SETTLE_DRAG, wobble: { amp: drift, freq: 1.1 },
    size: flat ? [size * 0.85, size * 1.5] : [size * 2.8, size * 5.4],
    sizeOver: keys([0, 0.3], [0.16, 1], [0.75, 0.93], [1, 0.6]),
    color: 'accent', alpha: flat ? 0.46 : 0.32, alphaOver: fade(0.12, 0.4), glow: flat ? 0.2 : 0.55,
    each(p) {
      const dim = 0.72 + 0.28 * p.r[1];
      p.rgb[0] *= dim; p.rgb[1] *= dim; p.rgb[2] *= dim;
    },
  });
  fx.sprites({
    name: 'plankton', sprite: 'mote', count: cells,
    at: hold, emit: 0.4, life: [1.75, 2.2],
    from: { shape: 'disc', at: [0, apexY], r: topR },
    flight: { from3d: { shape: 'sphere', at: [0, apexY, 0], r: topR }, dragZ: 1.7, flowZ: 0.08 },
    dir: -Math.PI / 2, spread: 0.75, speed: [0.05 * movement, 0.42 * movement],
    gravity: sink * movement, drag: SETTLE_DRAG, wobble: { amp: drift, freq: 1.1 },
    size: [size * 0.75 * cellK, size * 1.15 * cellK], aspect: [1, 1.4], rot: [0, TAU], spin: [-0.5, 0.5],
    sizeOver: keys([0, 0.42], [0.16, 1], [0.7, 0.92], [1, 0.7]),
    color: ['primary', 'secondary'], alphaOver: fade(0.14, 0.36), glow: 0.9,
    each(p) {
      const beat = Math.sin(Math.PI * (p.r[0] + p.u * (calm ? 1.0 : 2.2)));
      p.size *= 0.76 + 0.38 * flicker * beat * beat;
    },
  });
  fx.sprites({
    name: 'sparkle', sprite: 'flare', count: Math.max(4, Math.round(cells * 0.42)),
    at: hold, emit: 0.4, life: [1.72, 2.18],
    from: { shape: 'disc', at: [0, apexY], r: topR * 0.96 },
    flight: { from3d: { shape: 'sphere', at: [0, apexY, 0], r: topR * 0.96 }, dragZ: 1.8, flowZ: 0.07 },
    dir: -Math.PI / 2, spread: 0.75, speed: [0.05 * movement, 0.42 * movement],
    gravity: sink * movement, drag: SETTLE_DRAG, wobble: { amp: drift * 1.05, freq: 1.25 },
    size: [size * (flat ? 0.75 : 1.0), size * (flat ? 1.5 : 2.0)], sizeOver: keys([0, 0.5], [0.16, 1], [1, 0.7]),
    color: ['core', 'primary'], alphaOver: fade(0.12, 0.32), glow: 1,
    each(p) {
      const pulse = Math.sin(Math.PI * (p.r[0] + p.u * (calm ? 1.4 : 2.8)));
      p.size *= calm ? 0.6 : 0.18 + Math.exp(-7 * pulse * pulse);
    },
  });

  fx.sound('bubble', { volume: 0.3, pitch: 0.72 });
  fx.sound('shimmer', { at: hold + 0.06, volume: 0.34, pitch: 0.95 });
  fx.sound('bubble', { at: hold + 1.55, volume: 0.16, pitch: 0.55 });
}

export default defineEffect({
  id: 'ambient.plankton-rise-and-settle',
  title: 'Plankton cloud rise and settle',
  category: 'ambient',
  kind: 'motes',
  objects: [],
  use: 'Play over dark water or a seabed when a glowing plankton bloom lifts off, flashes, and settles gently back down.',
  find: {
    en: ['plankton cloud rising and sinking', 'glowing plankton bloom', 'bioluminescent plankton cloud', 'plankton lift then settle', 'underwater glowing cloud'],
    zh: ['浮游生物云上升又下沉', '发光浮游生物', '浮游生物群起落', '海洋发光浮游生物'],
  },
  events: ['water.splash'],
  timing: 'once',
  duration: DURATION,
  extent: 2.5,
  center: [0, 1.05],
  extentMax: 3.4,
  params: {
    count: { default: 78, min: 36, max: 120, about: 'Number of glowing plankton cells in the cloud.' },
    radius: { default: 1.05, min: 0.75, max: 1.35, about: 'Half width of the cloud at lift-off.' },
    rise: { default: 1.6, min: 0.9, max: 2.3, about: 'Upward buoyancy lifting the bloom off the bed.' },
    sink: { default: 1.4, min: 0.85, max: 1.9, about: 'Downward acceleration of the cloud as it settles back.' },
    size: { default: 0.115, min: 0.08, max: 0.15, about: 'Radius of each glowing cell.' },
    flash: { default: 1, min: 0.45, max: 1.35, about: 'Size of the bright pulse as the cloud turns over.' },
    hold: { default: 0.82, min: 0.55, max: 1, about: 'Seconds the bloom climbs before it folds over and starts to sink.' },
    sway: { default: 0.16, min: 0.04, max: 0.32, about: 'Sideways wander of the cells in the current.' },
  },
  variants: {
    turquoiseBloom: {
      about: 'A dense turquoise bloom lifts high and flashes brightly before settling slowly.',
      colors: ['#35ffe0', '#136fb0', '#a8fff4', '#eafffb'],
      params: { count: 112, size: 0.096, rise: 1.95, sink: 1.1, flash: 1.25, hold: 0.75 },
    },
    redTide: {
      about: 'An amber-red tide swells wide and sinks heavily back toward the bed.',
      colors: ['#ff6a3d', '#9e1f3d', '#ffd27a', '#fff1cf'],
      params: { count: 64, radius: 1.3, rise: 1.85, sink: 1.62, sway: 0.24, size: 0.123, hold: 0.92 },
    },
    deepCurrent: {
      about: 'Sparse cold-blue plankton hangs in a tall slow swell with a small flash.',
      colors: ['#4f8cff', '#223b8a', '#9fe8ff', '#eef7ff'],
      speed: 0.82,
      params: { count: 44, radius: 0.86, rise: 2.15, sink: 1.05, size: 0.13, flash: 0.62, hold: 0.96, sway: 0.24 },
    },
    quickPuff: {
      about: 'A small low puff lifts, flashes fast and settles almost at once.',
      colors: ['#b8ff5c', '#2f8f3a', '#f0ffb0', '#fbffe9'],
      speed: 1.28,
      params: { count: 52, radius: 0.8, size: 0.092, rise: 1.15, sink: 1.72, flash: 0.8, hold: 0.58, sway: 0.08 },
      parts: { sparkle: { off: true }, haze: { size: 1.15 } },
    },
  },
  build(fx) { bloom(fx, false); },
  reduced(fx) { bloom(fx, true); },
});
