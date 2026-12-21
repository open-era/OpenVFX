import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { wetSand } from '../../shapes/wet-sand-sparkles.ts';

type Params = 'radius' | 'depth' | 'rings' | 'grain' | 'gloss' | 'drift' | 'glints' | 'glintSize' | 'stars' | 'starSize';

const PERIOD = 3;
const RELEASE = 0.5;

// One clean wink per life: dark at birth, brightest mid-life, gone at death.
const wink = (power: number) => (u: number) => Math.pow(Math.max(0, Math.sin(Math.PI * u)), power);

function sandSparkles(fx: Fx<Params>, calm: boolean): void {
  const { radius, depth, rings, grain, gloss, drift, glints, glintSize, stars, starSize } = fx.p;
  const span = radius * Math.sqrt(fx.intensity);
  const slide = calm ? drift * 0.18 : drift;
  const patchClose = { size: keys([0, 1], [0.45, 0.9], [0.85, 0.25], [1, 0]) };
  const sparkClose = { size: keys([0, 1], [0.25, 0.45], [0.4, 0], [1, 0]), alpha: keys([0, 1], [0.35, 0], [1, 0]) };
  const patch = { depth, rings, grain, gloss, drift: slide };
  const footW = 1.12 * span;
  const footH = 1.12 * span * depth;
  const lit = fx.look.backdrop === 'light';
  const glintTint = lit ? ['primary', 'accent', 'primary'] as const : ['primary', 'core', 'accent'] as const;
  const starTint = lit ? ['secondary', 'accent', 'primary'] as const : ['accent', 'core', 'primary'] as const;

  // 0. The wet sand bed with its drying ring crests, lying on the ground in 3D.
  fx.shape(wetSand, {
    name: 'sand', space: 'ground', dur: PERIOD, size: span, close: patchClose,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: { ...patch, pass: 0 },
  });

  // 1. The glossy film of water and the reflected sunlight sliding across it.
  fx.shape(wetSand, {
    name: 'sheen', space: 'ground', dur: PERIOD, size: span, close: patchClose,
    color: 'primary', color2: 'accent', color3: 'core', glow: 0.25,
    p: { ...patch, pass: 1 },
  });

  // 2. Many fine sparkles twinkling across the wet film, filled in 3D across the patch footprint.
  fx.field({
    name: 'glints', sprite: 'mote', space: 'ground',
    rate: (glints * fx.intensity) / 0.75,
    life: [0.5, 1],
    from: { shape: 'box', w: footW, h: footH },
    depth: 0.03,
    size: [glintSize * 0.72, glintSize * 1.32],
    sizeOver: (u) => 0.5 + 0.7 * Math.sin(Math.PI * u),
    alphaOver: wink(4),
    color: glintTint,
    glow: 0.9,
    close: sparkClose,
  });

  // 3. Brighter sun stars flaring on individual wet grains.
  fx.field({
    name: 'stars', sprite: 'flare', space: 'ground',
    rate: (stars * fx.intensity) / 0.75,
    life: [0.5, 1],
    from: { shape: 'box', w: footW, h: footH },
    depth: 0.035,
    size: [starSize * 0.7, starSize * 1.35],
    aspect: [0.9, 1.15],
    rot: [0, Math.PI],
    sizeOver: (u) => 0.55 + 0.65 * Math.sin(Math.PI * u),
    alphaOver: wink(3),
    color: starTint,
    glow: 0.78,
    close: sparkClose,
  });

  fx.sound('shimmer', { loop: true, volume: 0.28, pitch: 1.05 });
}

export default defineEffect({
  id: 'light.wet-sand-sparkles',
  title: 'Sunlight sparkles across wet sand',
  category: 'light',
  use: 'Place on a damp beach or shoreline patch where low sunlight glints off wet sand as the surface dries in rings.',
  find: {
    en: ['sunlight sparkles across wet sand', 'sparkling wet sand', 'sun glints on wet beach sand', 'shimmering damp sand', 'sunlit wet sand glints'],
    zh: ['阳光洒在湿沙上闪烁', '湿沙上的阳光斑点', '海滩湿沙反光', '潮湿沙滩闪光', '阳光下湿沙闪耀'],
  },
  events: ['ambient.fireflies', 'weather.rain'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  extent: 2.5,
  extentMax: 3.2,
  kind: 'glints',
  objects: ['sand'],
  params: {
    radius: { default: 2.5, min: 1.6, max: 3.2, about: 'Half-size of the wet sand patch in world units.' },
    depth: { default: 0.68, min: 0.45, max: 1, about: 'Front-to-back depth of the patch relative to its width.' },
    rings: { default: 4, min: 2, max: 7, about: 'Number of drying rings left in the sand.' },
    grain: { default: 46, min: 24, max: 80, about: 'Sand grains across one radius, from coarse to fine.' },
    gloss: { default: 1, min: 0.4, max: 1.7, about: 'Breadth and strength of the wet sheen streaks.' },
    drift: { default: 1, min: 0.3, max: 2.2, about: 'How far the reflected sunlight slides across the film each pass.' },
    glints: { default: 280, min: 90, max: 560, about: 'Fine sunlight sparkles twinkling on the wet film.' },
    glintSize: { default: 0.052, min: 0.035, max: 0.085, about: 'Size of each fine sparkle.' },
    stars: { default: 12, min: 4, max: 24, about: 'Brighter sun stars flaring on individual grains.' },
    starSize: { default: 0.16, min: 0.1, max: 0.25, about: 'Size of each sun star.' },
  },
  variants: {
    goldenHour: {
      about: 'Warm amber light turns the wet sand gold with broad glossy streaks and dense sparkle.',
      colors: ['#b9824c', '#5a3b26', '#ffb95e', '#fff4d6'],
      params: { gloss: 1.5, glints: 480, stars: 18, starSize: 0.2, drift: 1.5, rings: 3 },
    },
    moonlitTide: {
      about: 'Pale silver moonlight glints on dark wet sand with few wide stars.',
      colors: ['#58799e', '#1b2b47', '#bcdfff', '#f4fbff'],
      params: { gloss: 1.3, glints: 190, glintSize: 0.055, stars: 5, starSize: 0.14, drift: 0.55, rings: 5 },
    },
    firstLight: {
      about: 'Soft rose-gold dawn glints in sparse stars on a shallow damp patch with few rings.',
      colors: ['#c28f74', '#5d3f3a', '#ffd0a8', '#fff6ea'], speed: 0.8,
      params: { rings: 2, grain: 64, gloss: 0.75, glints: 150, glintSize: 0.042, stars: 22, starSize: 0.23, drift: 0.7 },
    },
    tidePool: {
      about: 'Cool turquoise film mirrors the sky across a broad wet hollow with fine glitter only.',
      colors: ['#6d9c98', '#2d4547', '#a5e6e0', '#f2fffb'],
      parts: { stars: { off: true } },
      params: { rings: 6, gloss: 1.65, glints: 540, glintSize: 0.062, depth: 0.9, drift: 2.0 },
    },
  },
  build(fx) { sandSparkles(fx, false); },
  reduced(fx) { sandSparkles(fx, true); },
});
