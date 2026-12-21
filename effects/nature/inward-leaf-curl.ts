import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { inwardLeaf } from '../../shapes/inward-leaf-curl.ts';

type Controls = 'size' | 'breadth' | 'curl' | 'curlTime' | 'veins' | 'bend' | 'glints' | 'flutter';

function leafCurl(fx: Fx<Controls>, calm: boolean) {
  const { size, breadth, curl, curlTime, veins, bend, glints, flutter } = fx.p;
  const { duration } = fx;
  const k = Math.sqrt(fx.intensity);
  const scale = size * k;
  const seed = fx.rand.range(0, 1);
  const phase = fx.rand.range(0, 1);
  const lean = fx.rand.range(-0.12, 0.12);
  const drift = fx.rand.range(-0.06, 0.06);
  const rise = fx.rand.range(-0.04, 0.04);

  // The leaf appears open, then both margins roll inward together, tremble
  // when they meet over the midrib, and the whole leaf folds away.
  const life = keys([0, 0], [0.05, 0.74], [0.13, 1], [0.78, 1], [0.86, 0.80], [0.94, 0], [1, 0]);
  const alpha = (u: number) => 1 - ease.smooth(clamp01((u - 0.82) / 0.12));
  const wobble = calm ? 0 : flutter;
  const start = 0.10;
  const curlAt = (u: number) => {
    const t = clamp01((u - start) / curlTime);
    let c = ease.inOut(t);
    const after = Math.max(0, u - (start + curlTime));
    if (after > 0) c += wobble * 0.16 * Math.sin((TAU * 2.6 * after) / 0.28) * Math.exp(-after / 0.12);
    if (!calm) c += 0.012 * Math.sin(TAU * u * 1.1 + phase * TAU) * t;
    return clamp01(curl * c);
  };
  const bendAt = (u: number) => bend + (calm ? 0 : 0.03 * Math.sin(TAU * u * 1.15 + phase * TAU));

  const pos: [number, number] = [drift, rise];
  const pose = {
    dur: duration,
    pos,
    rot: (u: number) => lean + (calm ? 0.015 : 0.04) * Math.sin(TAU * u * 0.9 + phase * TAU),
    size: (u: number) => scale * life(u),
    alpha,
    glow: 0,
  };
  const leafParams = {
    curl: curlAt,
    breadth,
    bend: bendAt,
    veins: Math.round(veins),
    seed,
  };

  fx.shape(inwardLeaf, {
    ...pose, name: 'blade', color: 'primary', color2: 'secondary', color3: 'accent',
    p: { ...leafParams, layer: 0 },
  });
  fx.shape(inwardLeaf, {
    ...pose, name: 'edges', color: 'core', color2: 'accent', color3: 'primary',
    p: { ...leafParams, layer: 1 },
  });

  // Dew glints squeezed up from the seam as the two edges meet, then falling.
  const meet = duration * (start + curlTime * 0.9);
  fx.sprites({
    name: 'glints', sprite: 'flare', count: Math.round(glints * fx.intensity),
    at: meet, emit: 0.12, life: [0.30, 0.55],
    from: { shape: 'line', from: [-0.5 * scale, 0], to: [0.58 * scale, 0] },
    dir: Math.PI / 2, spread: 1.8, speed: [0.5, 2.0 * k], gravity: 2.4, drag: 1.3,
    size: [0.065, 0.135], sizeOver: (u: number) => 1 - u * u,
    alphaOver: (u: number) => 1 - u * u,
    color: ['core', 'primary', 'accent'], glow: 0.75,
  });

  // A few buoyant motes drifting off the leaf throughout the curl.
  fx.sprites({
    name: 'motes', sprite: 'mote', count: Math.round(10 * fx.intensity),
    at: 0.08, emit: duration * 0.36, life: [0.7, 1.2],
    from: { shape: 'box', w: 1.5 * scale, h: 0.9 * scale },
    speed: [0.06, 0.34], gravity: -0.26, drag: 0.9, wobble: { amp: 0.12, freq: 2.1 },
    size: [0.035, 0.07], sizeOver: (u: number) => Math.sin(Math.PI * Math.min(1, u)),
    alphaOver: (u: number) => Math.sin(Math.PI * Math.min(1, u)),
    color: ['primary', 'core', 'accent'], glow: 0.5,
  });

  fx.sound('whoosh', { at: duration * start, volume: 0.18, pitch: 1.35 });
  fx.sound('shimmer', { at: meet, volume: 0.12, pitch: 1.45 });
}

export default defineEffect({
  id: 'nature.inward-leaf-curl',
  title: 'Leaf edges curling inward',
  category: 'nature',
  use: 'Place on a broad leaf when a spell or trap rolls both of its margins inward toward the midrib together.',
  find: {
    en: ['leaf edges curling inward together', 'leaf margins rolling in', 'closing leaf curl', 'leaf folding shut', 'curling leaf edge'],
    zh: ['叶缘向内卷曲', '叶子两边卷起', '叶片卷合', '叶子向内蜷缩'],
  },
  events: ['spell.cast', 'spawn'],
  timing: 'once',
  duration: 2.4,
  extent: 2.1,
  extentMax: 2.5,
  kind: 'peel',
  objects: [],
  elemental: true,
  params: {
    size: { default: 1.55, min: 1.05, max: 1.85, about: 'Half-size of the leaf in effect units.' },
    breadth: { default: 0.62, min: 0.42, max: 0.74, about: 'Leaf half-width relative to its length.' },
    curl: { default: 0.86, min: 0.5, max: 1, about: 'How far both edges roll inward; 1 closes them over the midrib.' },
    curlTime: { default: 0.45, min: 0.28, max: 0.62, about: 'Share of the play the edges take to curl inward.' },
    veins: { default: 7, min: 4, max: 10, about: 'Number of side veins on each half of the blade.' },
    bend: { default: 0.06, min: -0.18, max: 0.18, about: 'How much the midrib arches across the leaf.' },
    glints: { default: 14, min: 6, max: 30, about: 'Number of dew glints squeezed out when the edges meet.' },
    flutter: { default: 0.35, min: 0, max: 1, about: 'Springy tremble of the rolled edges after they close; 0 for a still squeeze.' },
  },
  variants: {
    tightGreen: {
      about: 'A fresh green leaf snaps its edges together quickly and tightly.',
      colors: ['#3fae49', '#124a2c', '#b6e85f', '#f2ffd4'], speed: 1.35,
      params: { curl: 0.98, curlTime: 0.34, flutter: 0.55, glints: 10 },
    },
    autumnSlow: {
      about: 'A broad amber leaf curls slowly over itself as warm glints drift off.',
      colors: ['#e8781c', '#7d2412', '#ffcf55', '#fff3c9'], speed: 0.72,
      params: { curlTime: 0.6, curl: 0.72, breadth: 0.74, glints: 24, veins: 9, flutter: 0.2 },
    },
    frostNeedle: {
      about: 'A slender pale-blue leaf coils shut fast in a cold breath of sparkles.',
      colors: ['#4f9df2', '#1c2f7a', '#7ff2ff', '#f0ffff'], speed: 1.2,
      params: { breadth: 0.44, curl: 1, curlTime: 0.3, veins: 10, glints: 28, bend: -0.12 },
    },
    quiet: {
      about: 'A calm plain leaf rolls its edges in without glints or drifting motes.',
      parts: { glints: { off: true }, motes: { off: true } }, params: { flutter: 0 }, speed: 0.9,
    },
  },
  build(fx) { leafCurl(fx, false); },
  reduced(fx) { leafCurl(fx, true); },
});
