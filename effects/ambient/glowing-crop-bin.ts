import { defineEffect, keys, type Fx } from '../../core/index.ts';
import { cropBin, cropHeap, underSpill, upGlow } from '../../shapes/glowing-crop-bin.ts';

type Param = 'width' | 'heap' | 'reach' | 'heat' | 'rays' | 'pool' | 'motes' | 'speck' | 'drift' | 'pulse';

const TAU = Math.PI * 2;

function illuminate(fx: Fx, calm: boolean) {
  const { width, heap, reach, heat, rays, pool, motes, speck, drift, pulse } = fx.p as Record<Param, number>;
  const k = Math.sqrt(fx.intensity);
  const w = width * k;
  const h = heap;
  const r = reach;
  const seed = fx.rand.range(0, TAU);
  const seed2 = fx.rand.range(0, TAU);
  const cycles = calm ? 1 : 2;
  const phase = (u: number) => seed + cycles * TAU * u;
  const breath = (u: number) => {
    const swell = 0.62 * Math.sin(TAU * u + seed) + 0.24 * Math.sin(2 * TAU * u - seed2);
    return 1 + pulse * swell * (calm ? 0.55 : 1);
  };
  const heatAt = (u: number) => heat * breath(u);
  const sway = drift * (calm ? 0.55 : 1);
  const close = { size: keys([0, 1], [0.55, 0.96], [0.86, 0], [1, 0]) };
  const closeMote = { size: keys([0, 1], [0.4, 0.55], [0.85, 0], [1, 0]) };

  // Light leaking out across the ground around the base of the crate.
  fx.shape(underSpill, {
    name: 'spill', space: 'ground', pos: [0, 0.02 * k], size: [1.42 * pool * k, 0.92 * pool * k],
    color: 'primary', color2: 'accent', color3: 'core', glow: 0.6, close,
    p: { heat: heatAt, phase: (u: number) => seed2 - cycles * TAU * u, streaks: Math.round(rays) + 2, sway },
  });

  // The warm fan of light escaping upward between the crops, brightest at the mouth.
  fx.shape(upGlow, {
    name: 'glow', pos: [0, (1.04 + 0.82 * r) * k], size: [1.10 * w, 0.82 * r * k],
    color: 'core', color2: 'primary', color3: 'accent', glow: 0.9, close,
    p: { heat: heatAt, phase, rays: Math.round(rays), sway },
  });
  fx.light({
    name: 'glow', color: 'primary', radius: 1.7 * w, pos: [0, 1.02 * k],
    intensity: (u: number) => fx.intensity * heat * breath(u) * 1.25,
  });

  // The crops sit at the mouth behind the crate's front wall, so the rim frames them.
  fx.shape(cropHeap, {
    name: 'crops', pos: [0, (0.78 + 0.66 * h) * k], size: [1.03 * w, 0.66 * h * k],
    color: 'primary', color2: 'secondary', color3: 'core', glow: 0.22, close,
    p: { heat: (u: number) => 0.65 + 0.55 * heatAt(u), phase, sway },
  });
  fx.shape(cropBin, {
    name: 'bin', pos: [0, 0.62 * k], size: [0.95 * w, 0.62 * k],
    color: 'secondary', color2: 'primary', color3: 'core', glow: 0, close,
    p: { planks: 5, lit: (u: number) => 0.35 + 0.55 * heatAt(u) },
  });

  // Pollen and glints of light rising off the heap.
  fx.sprites({
    name: 'motes', sprite: 'mote', rate: motes * fx.intensity, life: [0.5, 1],
    from: { shape: 'box', w: 1.45 * w, h: 0.5 * k, at: [0, (1.22 + 0.25 * h) * k] },
    dir: Math.PI / 2, spread: 0.55, speed: [0.15 * k, 0.42 * k],
    gravity: -(calm ? 0.42 : 0.62) * k, drag: 0.7,
    wobble: { amp: 0.07 * sway * k, freq: 2.1 },
    size: [0.055 * speck * k, 0.095 * speck * k],
    sizeOver: keys([0, 0], [0.18, 1], [0.62, 0.82], [1, 0]),
    color: ['core', 'primary', 'accent'], glow: 0.9, close: closeMote,
  });

  fx.sound('hum', { loop: true, volume: 0.1, pitch: 0.85 });
}

export default defineEffect({
  id: 'ambient.glowing-crop-bin',
  title: 'Glowing crop bin',
  category: 'ambient',
  use: 'Place on a full crate or bin of harvested crops to cast a warm light upward from beneath the produce.',
  find: {
    en: ['crop bin glowing from below', 'harvest crate lit from underneath', 'wheat bin with warm uplight', 'glowing produce bin', 'crops glowing from beneath'],
    zh: ['粮箱从下方发光', '收获的作物在箱中透光', '谷物筐底部发光', '从下往上照亮的农作物箱'],
  },
  events: ['ambient.fireflies', 'ambient.dust'],
  timing: 'loop', duration: 3, attack: 0.2, release: 0.5,
  kind: 'glow', objects: ['bin', 'crops'], elemental: true, needs: ['light'],
  center: [0, 0.9], extent: 1.8, extentMax: 2.25,
  params: {
    width: { default: 1, min: 0.8, max: 1.3, about: 'Half-width of the bin, crop heap and light fan.' },
    heap: { default: 1, min: 0.6, max: 1.4, about: 'Height of the crop pile standing above the rim.' },
    reach: { default: 1, min: 0.6, max: 1.25, about: 'Height the shafts of light reach above the bin.' },
    heat: { default: 0.9, min: 0.35, max: 1.4, about: 'Strength of the glow rising from beneath the crops.' },
    rays: { default: 5, min: 3, max: 8, about: 'Number of shafts of light fanning up through the crops.' },
    pool: { default: 0.9, min: 0.5, max: 1.5, about: 'Spread of the light pool on the ground under the bin.' },
    motes: { default: 16, min: 4, max: 34, about: 'Glowing motes rising off the heap each second.' },
    speck: { default: 1, min: 0.75, max: 1.5, about: 'Size of the rising motes.' },
    drift: { default: 0.6, min: 0.2, max: 1.1, about: 'Sideways sway of the light shafts and motes.' },
    pulse: { default: 0.35, min: 0.1, max: 0.65, about: 'Depth of the slow breathing in the glow.' },
  },
  variants: {
    festival: {
      about: 'A broad red-gold festival glow over a tall heap with extra shafts and sparks.',
      colors: ['#ffb236', '#a3261c', '#ff8a3d', '#fff6c9'],
      params: { heat: 1.28, heap: 1.32, rays: 8, reach: 1.25, motes: 30, pool: 1.34, pulse: 0.48 }, speed: 1.12,
    },
    moonlit: {
      about: 'A cool silver-blue glimmer lit by a few slow shafts for a quiet night harvest.',
      colors: ['#8fc9ff', '#2a3f78', '#b9e6ff', '#f3fbff'],
      params: { heat: 0.58, heap: 0.82, rays: 3, reach: 1.08, motes: 8, speck: 1.2, pool: 0.72, pulse: 0.5, drift: 0.35 },
      speed: 0.66,
    },
    emberBed: {
      about: 'Red-orange coals under the bin throw a low fierce glow and a dense shower of embers.',
      colors: ['#ff7a2a', '#571812', '#ff5e2a', '#ffe9a8'],
      params: { heat: 1.36, rays: 4, reach: 0.78, motes: 32, pool: 0.62, pulse: 0.6, drift: 0.95 }, speed: 1.25,
    },
    bareGlow: {
      about: 'Only the shafts, ground pool and motes with no bin or crops, to lay over your own crate art.',
      params: { heat: 1.1, rays: 6, motes: 20, reach: 1.15 },
      parts: { bin: { off: true }, crops: { off: true } },
    },
  },
  build(fx) { illuminate(fx, false); },
  reduced(fx) { illuminate(fx, true); },
});
