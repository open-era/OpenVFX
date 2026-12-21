import { defineEffect, fade, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { barkTrunk, sunDapple } from '../../shapes/sun-dapples-on-bark.ts';

type Controls = 'span' | 'height' | 'count' | 'patchSize' | 'flicker' | 'flickerRate' | 'drift' | 'grain' | 'halo' | 'motes';

/** The closing curves, over the release: hold, then shrink and dim shut before it ends. */
const shut = {
  size: keys([0, 1], [0.34, 1], [0.68, 0], [1, 0]),
  alpha: keys([0, 1], [0.34, 1], [0.72, 0], [1, 0]),
};

function paint(fx: Fx<Controls>, calm: boolean): void {
  const { span, height, count, patchSize, flicker, flickerRate, drift, grain, halo, motes } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const phase = fx.rand.next();
  const g = Math.max(3, Math.round(grain));
  const flat = fx.look.solid > 0 ? 1 : 0;

  fx.shape(barkTrunk, {
    name: 'bark', size: [span, height],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: { grain: g, phase, flat }, close: shut,
  });

  // Up to eight patches in one shape layer, so the count can reach sixteen while the effect stays a few draw items.
  const total = Math.max(1, Math.round(count * fx.intensity));
  const layers = Math.ceil(total / 8);
  const cycles = Math.max(1, Math.round(flickerRate));
  const depth = calm ? flicker * 0.25 : flicker;
  const sway = calm ? drift * 0.22 : drift;
  const driftX = sway / Math.max(0.2, span);
  const driftY = sway * 0.35 / Math.max(0.2, span);
  const qSize = patchSize / Math.max(0.2, span);
  const baseOX = fx.rand.next();
  const baseOY = fx.rand.next();
  for (let l = 0; l < layers; l += 1) {
    const n = Math.min(8, total - l * 8);
    fx.shape(sunDapple, {
      name: 'dapples', size: [span, height],
      color: 'core', color2: 'primary', color3: 'secondary', glow: 0.86,
      p: {
        count: n,
        offsetX: (baseOX + l * 0.381966) % 1,
        offsetY: (baseOY + l * 0.618034) % 1,
        size: qSize * k, flicker: depth, cycles: calm ? 1 : cycles,
        driftX, driftY, phase, halo, shift: l * 7 + 1,
      },
      close: shut,
    });
  }

  fx.sprites({
    name: 'motes', sprite: 'mote',
    rate: Math.max(0, motes) * fx.intensity,
    life: [0.75, 1.5],
    from: { shape: 'box', w: span * 1.45, h: height * 1.45 },
    speed: [0.03, 0.1], gravity: 0.06, drag: 0.9,
    wobble: { amp: 0.05, freq: 1.3 },
    size: [0.03 * k, 0.062 * k],
    sizeOver: fade(0.22, 0.42), alphaOver: fade(0.18, 0.36),
    color: ['core', 'primary'], glow: 0.8,
    close: { size: keys([0, 1], [0.3, 1], [0.66, 0], [1, 0]) },
  });

  fx.sound('wind', { loop: true, volume: 0.1, pitch: 0.9 });
}

export default defineEffect({
  id: 'nature.sun-dapples-on-bark',
  title: 'Sun dapples flickering on bark',
  category: 'nature',
  kind: 'lightcast',
  objects: ['bark'],
  use: 'Place over a sunlit tree trunk in a forest or garden as shifting canopy leaves throw flickering patches of sunlight across the bark.',
  find: {
    en: ['flickering sun dapples on bark', 'dappled sunlight on a tree trunk', 'sunlight patches flickering on bark', 'leaves casting dancing light on wood', 'shimmering sun spots on a trunk'],
    zh: ['树皮上闪烁的斑驳阳光', '阳光斑点在树干上闪烁', '树叶间洒在树皮上的光斑', '斑驳树影晃动'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: 3,
  release: 0.6,
  extent: 2,
  extentMax: 2.3,
  params: {
    span: { default: 1.16, min: 0.9, max: 1.45, about: 'Half-width of the tree trunk in game units.' },
    height: { default: 1.92, min: 1.5, max: 2.15, about: 'Half-height of the stretch of bark shown.' },
    count: { default: 8, min: 4, max: 16, about: 'Number of sun patches scattered across the bark.' },
    patchSize: { default: 0.38, min: 0.22, max: 0.50, about: 'Approximate radius of each patch of sunlight in units.' },
    flicker: { default: 0.72, min: 0, max: 1, about: 'How deeply the patches dim and shrink as leaves pass; 0 for steady sunlight.' },
    flickerRate: { default: 2, min: 1, max: 4, about: 'Whole up-and-down flickers each patch gives per loop, rounded to whole flickers.' },
    drift: { default: 0.22, min: 0, max: 0.32, about: 'Sideways sway of the patches across the bark in units; 0 for still dapples.' },
    grain: { default: 6, min: 4, max: 9, about: 'Number of bark furrows running up the trunk, rounded to whole furrows.' },
    halo: { default: 1, min: 0.3, max: 1.6, about: 'Reach and strength of the soft halo around each sun patch.' },
    motes: { default: 9, min: 0, max: 18, about: 'Dust motes drifting through the sunlight each second; 0 for none.' },
  },
  variants: {
    goldenHour: {
      about: 'Honey-gold patches stretch long and lazy over warm bark in late afternoon sun.',
      colors: ['#ffd27a', '#a95c1e', '#7d9a4e', '#fff7d8'],
      params: { patchSize: 0.47, flicker: 0.5, flickerRate: 1, drift: 0.14, count: 7, halo: 1.25, motes: 6 },
      speed: 0.8,
    },
    moonlit: {
      about: 'Sparse silver-blue moonlight patches drift softly across a dark trunk at night.',
      colors: ['#9fc4ff', '#3b4b94', '#5d8f86', '#f0f6ff'],
      params: { count: 5, patchSize: 0.30, flicker: 0.42, flickerRate: 1, drift: 0.1, halo: 1.15, motes: 4 },
      speed: 0.7,
    },
    breezy: {
      about: 'Small quick green-gold dapples dance and wink rapidly over the bark in a gusty breeze.',
      colors: ['#c4f06a', '#2e8b4a', '#f7c24a', '#f8ffe2'],
      params: { count: 16, patchSize: 0.24, flicker: 1, flickerRate: 4, drift: 0.32, halo: 0.75, motes: 18, grain: 8 },
    },
    stillGlow: {
      about: 'Steady wide patches of sunlight rest on the bark without flicker or drift for a calm scene.',
      params: { flicker: 0, drift: 0, patchSize: 0.44, count: 8, motes: 12 },
    },
  },
  build(fx) { paint(fx, false); },
  reduced(fx) { paint(fx, true); },
});
