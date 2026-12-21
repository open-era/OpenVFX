import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { clayBrick, clayPad } from '../../shapes/wet-clay-brick.ts';

type P = 'length' | 'height' | 'depth' | 'edge' | 'lumps' | 'gloss' | 'spread' | 'clods' | 'flecks' | 'burst';

const DUR = 2.6;

// A heap of wet clay settles, is pressed flat and squares off into a rectangular brick: excess clay
// squeezes out as a glossy apron on the ground and as wet clods and flecks that fall around the base.
function mould(fx: Fx<P>, calm: boolean): void {
  const { length: len, height, depth, edge, lumps, gloss, spread, clods, flecks, burst } = fx.p as Record<P, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const tOf = (u: number): number => u * DUR;
  const seg = (t: number, a: number, b: number): number => clamp01((t - a) / Math.max(1e-3, b - a));

  const pressAt = (u: number): number => {
    const t = tOf(u);
    if (calm) return ease.inOut(seg(t, 0.25, 1.85));
    const down = ease.inOut(seg(t, 0.32, 1.3));
    const rebound = 0.03 * Math.sin(Math.PI * seg(t, 1.3, 1.8)) * (1 - seg(t, 1.55, 1.95));
    return clamp01(down - rebound);
  };
  const growAt = (u: number): number => {
    const t = tOf(u);
    return 0.18 + 0.82 * ease.outCubic(seg(t, calm ? 0.45 : 0.38, calm ? 1.9 : 1.5));
  };
  const side = fx.rand.range(-0.055, 0.055);
  const phase = fx.rand.next();
  const S = 1.75 * k;

  // Contact shadow on the ground; it widens a little as the apron squeezes out.
  const shK = (u: number): number => 0.66 + 0.34 * spread * (0.45 + 0.55 * growAt(u));
  fx.shape(disc, {
    name: 'shadow',
    space: 'ground',
    dur: DUR,
    pos: [0, 0],
    size: [(u: number): number => 1.42 * k * shK(u), (u: number): number => 0.86 * k * shK(u)],
    color: fx.recoloured('shadow') ? 'secondary' : 'dark',
    alpha: keys([0, 0.2], [0.1, 0.55], [0.78, 0.5], [0.94, 0], [1, 0]),
    glow: 0,
    p: { radius: 0.9, hole: -0.1, bloom: 0 },
  });

  // Wet clay squeezed out around the brick foot, lying on the ground.
  const R = 1.95 * k * (0.55 + 0.45 * spread);
  fx.shape(clayPad, {
    name: 'pad',
    space: 'ground',
    dur: DUR,
    pos: [0, 0],
    size: R,
    rot: side,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: keys([0, 0], [0.17, 1], [0.8, 1], [0.94, 0], [1, 0]),
    glow: soft ? 0.05 : 0,
    p: { grow: growAt, gloss, lumps, phase },
  });

  // The mass itself: a rounded heap flattened into a rectangular brick, upright on the ground.
  fx.shape(clayBrick, {
    name: 'clay',
    dur: DUR,
    pos: [0, 0.31 * S],
    size: S,
    rot: side,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: keys([0, 1], [0.8, 1], [0.94, 0], [1, 0]),
    glow: soft ? 0.08 : 0.02,
    p: { press: pressAt, tall: height, span: len, deep: depth, edge, lump: lumps, gloss, phase },
  });

  // Tumbling wet clods squeezed out of the base, landing around it.
  fx.mesh({
    name: 'clods',
    geometry: 'chunks',
    at: 0.46,
    dur: 1.05,
    count: calm ? 0 : Math.max(0, Math.round(clods * fx.intensity)),
    size: (u: number): number => 0.125 * k * (1 - 0.5 * u * u),
    pos: [0, 0, 0.055 * k],
    radius: 0.72 * k * (0.7 + 0.3 * len),
    speed: 1.9 * burst,
    lift: 2.3 * burst,
    gravity: 7.5,
    drag: 0.55,
    spin: 7,
    variation: 0.5,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    rim: 0.5,
    emissive: soft ? 0.1 : 0.02,
    alpha: keys([0, 1], [0.5, 1], [0.8, 0], [1, 0]),
    fallback: {
      shape: disc,
      spec: {
        name: 'clods',
        dur: 0.85,
        size: (u: number): number => 0.11 * k * (1 - 0.55 * u * u),
        color: 'primary',
        color2: 'secondary',
        alpha: keys([0, 1], [0.55, 1], [0.85, 0], [1, 0]),
        glow: soft ? 0.1 : 0.02,
        p: { radius: 0.85, hole: -0.1, bloom: 0 },
      },
    },
  });

  // Fine wet flecks flung out from every side of the squeezed base in 3D.
  fx.field({
    name: 'flecks',
    sprite: 'mote',
    at: 0.42,
    emit: 0.4,
    count: calm ? 0 : Math.max(0, Math.round(flecks * fx.intensity)),
    life: [0.32, 0.7],
    from3d: { shape: 'box', w: 1.9 * k * (0.7 + 0.3 * len), h: 0.22 * k, d: 0.82 * k * (0.7 + 0.3 * depth), at: [0, 0.14 * k, 0] },
    speed: [0.9 * burst, 2.5 * burst],
    gravity: 4.6,
    drag: 1,
    size: [0.042 * k, 0.1 * k],
    aspect: [1, 1.4],
    spin: [-4, 4],
    sizeOver: keys([0, 0.75], [0.22, 1], [0.8, 0.78], [1, 0]),
    alphaOver: keys([0, 0], [0.1, 1], [0.62, 1], [1, 0]),
    color: ['core', 'primary', 'secondary'],
    glow: soft ? 0.25 : 0.02,
  });

  fx.sound('hit', { at: 0.28, volume: 0.4, pitch: 0.55 });
  fx.sound('splash', { at: 0.32, volume: 0.5, pitch: 0.72 });
  fx.sound('bubble', { at: 0.72, volume: 0.22, pitch: 0.6 });
  fx.sound('drip', { at: 1.55, volume: 0.26, pitch: 0.8 });
  if (!calm) fx.feel({ at: 0.3, shake: 0.11, zoom: 0.025 });
}

export default defineEffect({
  id: 'earth.wet-clay-brick',
  title: 'Wet clay pressed into a brick',
  category: 'earth',
  use: 'Play on the ground where a heap of wet clay is pressed flat and moulded into a rectangular brick, squeezing a wet clay apron and clods out around its foot.',
  find: {
    en: ['wet clay forming a brick', 'clay pressed into a brick', 'moulding a clay brick', 'wet mud squashed into a brick', 'clay brick press', 'forming a mud brick'],
    zh: ['湿黏土压成砖', '黏土压砖', '湿泥成型砖块', '泥料压制成砖', '捏泥成砖'],
  },
  events: ['spawn', 'hit.heavy'],
  timing: 'once',
  duration: DUR,
  extent: 2.4,
  extentMax: 4.2,
  center: [0, 0.45],
  kind: 'deform',
  objects: [],
  elemental: true,
  params: {
    length: { default: 1, min: 0.78, max: 1.28, about: 'Length of the finished brick along the ground.' },
    height: { default: 1, min: 0.72, max: 1.3, about: 'Height of the finished brick.' },
    depth: { default: 1, min: 0.75, max: 1.28, about: 'Width of the brick from front to back.' },
    edge: { default: 0.36, min: 0.02, max: 0.95, about: 'How rounded the brick corners and arrises stay: low is a crisp moulded brick, high a soft pillowy one.' },
    lumps: { default: 0.48, min: 0, max: 1, about: 'Hand-pressed lumps and unevenness in the wet clay surface; 0 for a perfectly smooth surface.' },
    gloss: { default: 0.9, min: 0.15, max: 1.35, about: 'Strength of the wet sheen and glints on the clay.' },
    spread: { default: 1, min: 0.45, max: 1.65, about: 'How far the squeezed-out wet clay apron spreads around the brick on the ground.' },
    clods: { default: 9, min: 0, max: 20, about: 'Wet clay clods tumbling out from the base; 0 for none.' },
    flecks: { default: 20, min: 0, max: 44, about: 'Small wet flecks flung from the base; 0 for none.' },
    burst: { default: 1, min: 0.45, max: 1.75, about: 'How hard the squeezed-out clods and flecks are thrown.' },
  },
  variants: {
    terracotta: {
      about: 'Warm red pottery clay pressed into a crisp brick with a strong wet sheen and a modest apron.',
      colors: ['#c1623a', '#73351f', '#f6b077', '#ffe8c4'],
      params: { edge: 0.18, gloss: 1.15, lumps: 0.3, spread: 0.8, clods: 6, flecks: 14 },
    },
    muddy: {
      about: 'Dark slurried mud squashes into a soft rounded brick with plenty of wet clods oozing out.',
      colors: ['#7b6450', '#3c2f24', '#b39b78', '#e6d8be'],
      params: { edge: 0.72, gloss: 1.25, lumps: 0.8, spread: 1.35, clods: 16, flecks: 36 },
      speed: 0.9,
    },
    crispPress: {
      about: 'A fast, firm press with sharp square brick edges and only a little clay squeezed out.',
      params: { edge: 0.04, lumps: 0.12, gloss: 0.9, spread: 0.62, clods: 3, flecks: 7, burst: 0.8 },
      speed: 1.35,
    },
    palePorcelain: {
      about: 'Smooth pale porcelain clay pressed into a glossy brick with a thin apron and few clods.',
      colors: ['#efe6d8', '#b2a48f', '#fff7e8', '#ffffff'],
      params: { edge: 0.45, lumps: 0.08, gloss: 1.3, spread: 0.7, clods: 4, flecks: 9 },
    },
    chunky: {
      about: 'A big, thick chunky brick from a heavy press that squeezes out a wide apron and many clods.',
      params: { length: 1.22, height: 1.24, depth: 1.2, spread: 1.55, clods: 18, flecks: 40, burst: 1.5, gloss: 0.7 },
    },
  },
  build(fx) {
    mould(fx, false);
  },
  reduced(fx) {
    mould(fx, true);
  },
});
