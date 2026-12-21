import { defineEffect, fade, keys } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { settledSnow } from '../../shapes/settled-snow.ts';

type Params = 'radius' | 'depth' | 'flakes' | 'flakeSize' | 'pace' | 'crust' | 'rounding';

function snowfall(fx: Fx<Params>, calm: boolean) {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const span = p.radius * k;
  const depth = p.depth * k;
  const drop = (calm ? 1.95 : 2.95) * k;
  const flakes = p.flakes * fx.intensity;
  const build = keys([0, 0], [0.09, 0.12], [0.44, 0.66], [0.73, 1], [0.82, 1], [0.915, 0.25], [0.955, 0]);
  const lean = fx.rand.range(-0.25, 0.25);

  // Far grains sink behind the bank. Larger flakes catch the light on their way down.
  for (const near of [false, true]) {
    const life = near ? 1.05 : 1.22;
    const size = p.flakeSize * (near ? 1.15 : 0.7) * (1 + 0.85 * fx.look.edge);
    fx.sprites({
      name: near ? 'flakes' : 'powder', sprite: near ? 'flare' : 'mote',
      count: flakes * (near ? 0.32 : 0.68), emit: 2.92 - life, life,
      from: { shape: 'box', w: span * 1.55, h: 0.76 * k, at: [0, drop] },
      gravity: 2 * (drop - 0.31*k) / (life * life), speed: 0,
      size: [0.55 * size, size], alphaOver: fade(0.13, 0.095),
      rot: [0, 3.14], spin: calm ? 0 : [-1.6, 1.6],
      color: near ? ['primary', 'core', 'core'] : ['primary', 'core', 'primary'],
      wobble: { amp: calm ? 0 : 0.085, freq: 1.1 },
      glow: 0.22,
      // Spread the shower through real depth around the mound; flat hosts skip the callback and keep the 2D sheet.
      depthOffset: (particle) => (near ? 0.08 : -0.06) * span
        + (particle.r[3] - 0.5) * span * (near ? 0.9 : 1.1) * (0.35 + 0.65 * particle.u),
      each(particle) {
        particle.alpha *= Math.min(1, Math.max(0, particle.y / (0.19 * k)));
      },
    });
  }

  // Each new shelf grows from the same ground line, even during the thaw.
  function shelf(name: string, x: number, width: number, height: number, delay: number) {
    const rise = (u: number) => build(u < 0.76 ? 0.76 * Math.pow(u / 0.76, p.pace + delay) : u);
    const half = (u: number) => height * depth * 0.57 * rise(u);
    const frame = (u: number) => half(u) / 0.68 + 0.22 * k;
    // The painted bank stands upright in space at the effect origin; the flanking drifts sit on their own depth
    // lanes in front and turn slightly outward, so the pile separates as the camera moves while flat hosts keep
    // the exact camera-facing layout.
    const yaw = x === 0 ? 0 : x < 0 ? -0.2 : 0.24;
    const facing: Vec3 = [Math.sin(yaw), 0, Math.cos(yaw)];
    const z = x === 0 ? 0 : (x < 0 ? 0.03 : 0.08) * span;
    fx.shape(settledSnow, {
      name, at: delay, dur: 3.6 - delay, facing,
      pos: (u: number): Vec3 => [x * span, 0.8 * half(u), z],
      size: [u => span * width * Math.pow(rise(u), 0.42) / 0.86, frame],
      color: 'primary', color2: 'secondary', color3: 'core',
      p: { lean: x === 0 ? lean : -x * 0.36, crust: p.crust, rounding: p.rounding, height: u => half(u) / frame(u) },
    });
  }
  shelf('snowbank', 0, 1, 1, 0.14);
  shelf('drifts', -0.42, 0.57, 0.46, 0.44);
  shelf('drifts', 0.38, 0.62, 0.34, 0.68);
  fx.sound('whoosh', { volume: 0.16 });
  fx.sound('sparkle', { at: 2.45, volume: 0.24 });
}

export default defineEffect({
  id: 'ice.accumulating-snow-pile',
  title: 'Accumulating snow pile',
  category: 'ice',
  use: 'Place on the ground where falling snow should build a layered snowbank before it melts away.',
  find: {
    en: ['accumulating snow pile base', 'snow building up on the ground', 'growing snowdrift', 'snowfall settling in layers'],
    zh: ['地面积雪', '雪堆越积越高', '落雪堆积', '积雪融化'],
  },
  events: ['spell.cast'],
  timing: 'once', duration: 3.6, extent: 2.15, extentMax: 2.75, center: [0, 1.36],
  elemental: true, kind: 'grains', objects: [],
  params: {
    radius: { default: 2, min: 1.25, max: 2.6, about: 'Half the spread of the snow along the ground.' },
    depth: { default: 1.45, min: 0.75, max: 2.1, about: 'Height of the central mound.' },
    pace: { default: 0.82, min: 0.44, max: 1.42, about: 'Higher values delay the deepest accumulation.' },
    crust: { default: 0.38, min: 0.18, max: 0.56, about: 'Fraction of fresh snow capping each layer.' },
    rounding: { default: 0.52, min: 0.1, max: 0.95, about: 'Prominence of smaller humps in the snow.' },
    flakes: { default: 125, min: 55, max: 210, about: 'Number of flakes in the shower.' },
    flakeSize: { default: 0.105, min: 0.065, max: 0.16, about: 'Radius of the largest falling flakes.' },
  },
  variants: {
    dusting: { about: 'A light fall leaves a broad shallow layer.', params: { radius: 2.5, depth: 0.8, flakes: 62, crust: 0.22 } },
    deep: { about: 'Heavy flakes bury a narrow spot in deep snow.', params: { radius: 1.42, depth: 2, flakes: 185, flakeSize: 0.13 } },
    frost: { about: 'A short glittering shower leaves a smooth frozen bank.', speed: 1.6, params: { rounding: 0.12, crust: 0.52 }, parts: { drifts: { off: true } } },
    slush: {
      about: 'Round snow pellets fall into a low, wet grey slush bank that melts away.',
      colors: ['#697d8e', '#344452', '#9fb3c2'],
      glow: 0.08,
      speed: 1.25,
      params: { radius: 2.4, depth: 0.78, pace: 0.48, crust: 0.18, rounding: 0.85, flakes: 205, flakeSize: 0.16 },
      parts: {
        flakes: { off: true },
        powder: { colors: ['#e8f2fa', '#a8bfd1', '#ffffff'] },
      },
    },
    ashOnSnow: {
      about: 'Fine grey ash falls onto a growing snowbank and coats its crest in charcoal dust.',
      colors: ['#d3d6da', '#979fa8', '#68696c'],
      glow: 0,
      speed: 0.82,
      params: { radius: 2.08, depth: 1.32, pace: 0.58, crust: 0.26, rounding: 0.62, flakes: 205, flakeSize: 0.12 },
      parts: {
        flakes: { off: true },
        powder: { size: 1.14, colors: ['#858381', '#525153', '#bab9b7'] },
        drifts: { colors: ['#e3e6ea', '#a7b0ba', '#f5f6f8'] },
      },
    },
    dirtPile: {
      about: 'Falling earth grains and dust build a lumpy brown dirt pile with flanking ridges.',
      colors: ['#7d5b3d', '#3e2b1b', '#b2906d'],
      glow: 0,
      params: { radius: 1.85, depth: 1.5, pace: 0.72, crust: 0.24, rounding: 0.76, flakes: 165, flakeSize: 0.115 },
      parts: {
        flakes: { off: true },
        powder: { colors: ['#a8825c', '#63462b', '#d4b38e'] },
      },
    },
    greySediment: {
      about: 'Fine grey sediment settles in layers as a mound rises from the ground.',
      colors: ['#888782', '#555551', '#aaa9a4'],
      glow: 0,
      params: { radius: 1.95, depth: 1.72, pace: 0.86, crust: 0.21, rounding: 0.34, flakes: 160, flakeSize: 0.068 },
      parts: {
        flakes: { off: true },
        powder: { stretch: [0.68, 1], colors: ['#777672', '#53534f', '#999893'] },
        drifts: { colors: ['#72716e', '#484845', '#92918d'] },
      },
    },
    frostCrystals: {
      about: 'Blue-white frost crystals sparkle across a deep bank of snow.',
      colors: ['#6ba8d8', '#416caa', '#daefff'],
      glow: 0.88,
      params: { radius: 1.96, depth: 2.08, pace: 0.44, crust: 0.24, rounding: 0.38, flakes: 135, flakeSize: 0.16 },
      parts: {
        flakes: {
          delay: 1.12, speed: 1.28, stretch: [0.61, 0.38], size: 1.95,
          blend: 'add', colors: ['#edffff', '#79bcff', '#ffffff'],
        },
        powder: { off: true },
      },
    },
    springThaw: {
      about: 'Two low snowdrifts shrink away to reveal a strip of green ground.',
      colors: ['#e1f2ff', '#92bbd6', '#ffffff'],
      glow: 0,
      speed: 0.72,
      params: { radius: 2.12, depth: 1.55, pace: 0.44, rounding: 0.65, crust: 0.32, flakes: 78 },
      parts: {
        flakes: { speed: 1.55 },
        powder: { off: true },
        snowbank: { stretch: [1, 0.28], colors: ['#5caa38', '#357129', '#a0d654'] },
        drifts: { speed: 1.48, stretch: [1.08, 1.25] },
      },
    },
    sparklingMelt: {
      about: 'Delicate sparkling snowflakes drift down and melt into shimmering water droplets before reaching the ground.',
      colors: ['#ddf4ff', '#6ec0f5', '#ffffff'],
      glow: 0.95,
      speed: 0.85,
      params: { radius: 2.15, flakes: 190, flakeSize: 0.118 },
      parts: {
        snowbank: { off: true },
        drifts: { off: true },
        flakes: { size: 1.24, colors: ['#e8f7ff', '#9cd6ff', '#ffffff'] },
        powder: { delay: 0.16, offset: [0, -0.22], size: 0.92, colors: ['#9edfff', '#4ca6e8', '#e8f9ff'] },
      },
    },
    lanternMelt: {
      about: 'Snowflakes drift past two glowing amber lantern caps and melt into warm beads on their crowns.',
      colors: ['#ffb347', '#9a3510', '#fff0c4'],
      glow: 0.85,
      speed: 0.82,
      params: { radius: 1.52, depth: 1.85, pace: 0.58, crust: 0.36, rounding: 0.34, flakes: 180, flakeSize: 0.125 },
      parts: {
        snowbank: { off: true },
        drifts: { colors: ['#ffb347', '#9a3510', '#fff0c4'], glow: 1, stretch: [0.7, 1.1] },
        flakes: { colors: ['#f2fbff', '#bfe6ff', '#ffffff'], size: 1.15, speed: 1.15 },
        powder: { colors: ['#ffe6a0', '#ff9d3c', '#fff8dd'], size: 1.05, offset: [0, -0.08], delay: 0.12 },
      },
    },
    rampEdge: {
      about: 'Snow settles into two long raised ridges along the inclined edges of a ramp while only a thin dusting gathers between them.',
      colors: ['#e6f0fa', '#9fb6cc', '#ffffff'],
      glow: 0.3,
      params: { radius: 2.2, depth: 1.72, pace: 0.68, crust: 0.44, rounding: 0.48, flakes: 120, flakeSize: 0.095 },
      parts: {
        snowbank: { off: true },
        drifts: { stretch: [1, 0.8], rotation: 0.2 },
      },
    },
  },
  build(fx) { snowfall(fx, false); },
  reduced(fx) { snowfall(fx, true); },
});
