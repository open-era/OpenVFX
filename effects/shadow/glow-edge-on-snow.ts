import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Closing, Fx, Role } from '../../core/index.ts';
import { litShadowEdge } from '../../shapes/lit-shadow-edge.ts';

type Params = 'length' | 'spread' | 'thickness' | 'halo' | 'pulse' | 'sway' | 'flakes' | 'glints';

/** Four seconds: a whole number of drawings in both stepped themes, and every particle life divides it. */
const PERIOD = 4;

function build(fx: Fx<Params>): void {
  const { length, spread, thickness, halo, pulse, sway, flakes, glints } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const phase = fx.rand.angle();
  const calm = fx.reduced ? 0.35 : 1;
  // The ground shadow is a square quad on the snow, its silhouette stretched lengthwise along the cast direction.
  const S = 2.5 * k * length;
  // Wind sway of the shadow tip in quad units, damped in reduced motion.
  const swayUv = 0.075 * sway * calm;
  const body: Role = fx.recoloured('shadow') ? 'secondary' : 'dark';
  const close: Closing = { size: keys([0, 1], [0.55, 0.9], [0.82, 0.45], [1, 0]) };
  const stroke = { mode: 0, spread, thickness, halo, sway: swayUv, phase, pulse, sheen: 0.62 };

  // 1. The cast shadow lies flat on the snow: a dark pine silhouette whose edge warms toward its rim.
  fx.shape(litShadowEdge, {
    name: 'shadow', space: 'ground', size: S, close,
    color: body, color2: 'accent', color3: 'primary',
    p: stroke,
  });
  // 2. The luminous edge traces the same silhouette: crisp layered bands and a breathing halo.
  fx.shape(litShadowEdge, {
    name: 'rim', space: 'ground', pos: [0, 0, 0.012], size: S, close, glow: 0.85,
    color: 'primary', color2: 'accent', color3: 'core',
    p: { ...stroke, mode: 1 },
  });

  // 3. Snowflakes drift through the air in three dimensions above the shadow.
  fx.field({
    name: 'snow', sprite: 'mote', rate: flakes * fx.intensity * k, life: [1, 2],
    from3d: { shape: 'box', at: [0, 1.05, 0], w: 2.8, h: 1.5, d: 2.0 },
    speed: [0.02, 0.16], gravity: 0.42, drag: 1.5,
    flow: { strength: 0.18, z: 0.14, scale: 0.9, scroll: 0.7 },
    size: [0.032, 0.075], sizeOver: keys([0, 0.55], [0.22, 1], [0.8, 0.95], [1, 0.7]),
    color: ['core', 'primary', 'secondary'], glow: 0.55,
    alphaOver: keys([0, 0], [0.14, 0.95], [0.72, 0.85], [1, 0]),
    close: { size: keys([0, 1], [0.18, 0.72], [0.4, 0]), alpha: keys([0, 1], [0.35, 0.85], [1, 0]) },
  });

  // 4. Frost glints rise slowly out of the shadow, lifting off the snow as they age.
  fx.sprites({
    name: 'glints', sprite: 'spark', space: 'ground',
    rate: glints * fx.intensity * k, life: [1, 2],
    from: { shape: 'box', w: 2.5, h: 1.15 },
    dir: Math.PI / 2, spread: 0.9, speed: [0.03, 0.18], drag: 1.4,
    size: [0.026, 0.062], sizeOver: keys([0, 0.45], [0.25, 1], [0.75, 0.8], [1, 0.2]),
    aspect: [0.9, 1.4], rot: [0, TAU],
    color: ['core', 'primary', 'accent'], glow: 0.9,
    alphaOver: keys([0, 0], [0.2, 1], [0.65, 0.9], [1, 0]),
    depthOffset: (p) => 0.04 + p.u * 0.55 + p.r[3] * 0.18,
    close: { size: keys([0, 1], [0.2, 0.65], [0.4, 0]), alpha: keys([0, 1], [0.35, 0.85], [1, 0]) },
  });

  fx.sound('shimmer', { loop: true, volume: 0.16, pitch: 0.82 });
  fx.sound('wind', { loop: true, volume: 0.1, pitch: 0.7 });
}

export default defineEffect({
  id: 'shadow.glow-edge-on-snow',
  title: 'Glowing shadow edge on snow',
  category: 'shadow',
  kind: 'shadow',
  objects: [],
  use: 'Place on a snowy floor where a pine casts its shadow so a luminous rim traces the shadow boundary in the snow.',
  find: {
    en: ['glowing shadow edge on snow', 'luminous outline of pine shadow', 'lit shadow border on snow', 'frozen shadow with glowing edge', 'backlit shadow on snowfield'],
    zh: ['雪地上发光的树影边缘', '松树影子发光边', '雪地光影轮廓', '发光阴影边界'],
  },
  events: ['weather.snow'],
  timing: 'loop',
  duration: PERIOD,
  attack: 0.35,
  release: 0.75,
  extent: 2.55,
  extentMax: 3.45,
  params: {
    length: { default: 1, min: 0.72, max: 1.35, about: 'Length and overall scale of the cast shadow across the snow.' },
    spread: { default: 0.95, min: 0.62, max: 1.25, about: 'Breadth of the pine boughs from trunk to tip.' },
    thickness: { default: 0.075, min: 0.03, max: 0.16, about: 'Full width of the luminous rim line in effect units.' },
    halo: { default: 0.34, min: 0.08, max: 0.65, about: 'Reach of the soft glow around the rim.' },
    pulse: { default: 0.45, min: 0, max: 1, about: 'How deeply the rim breathes in width and glow, 0 for a steady edge.' },
    sway: { default: 0.55, min: 0, max: 1, about: 'How far the wind bends the shadow tip, 0 for a still shadow.' },
    flakes: { default: 20, min: 0, max: 48, about: 'Snowflakes drifting through the air per second, 0 for none.' },
    glints: { default: 12, min: 0, max: 36, about: 'Frost sparkles rising off the shadow per second, 0 for none.' },
  },
  variants: {
    sunrise: {
      about: 'A warm golden rim and orange underglow around a deep blue shadow at first light.',
      colors: ['#ffcf6b', '#1c2b52', '#ff7a3d', '#fff6dc'],
      params: { thickness: 0.1, halo: 0.45, pulse: 0.3, flakes: 12, glints: 16 },
    },
    blizzard: {
      about: 'A wide swaying shadow swept by heavy snowfall with a bright thick rim.',
      colors: ['#bfe9ff', '#16224a', '#7fd6ff', '#f5fdff'],
      speed: 1.2,
      params: { length: 1.28, spread: 1.16, thickness: 0.11, halo: 0.5, pulse: 0.2, sway: 1, flakes: 48, glints: 8 },
    },
    still: {
      about: 'A calm deep-night shadow with a steady silver rim and many rising frost glints.',
      colors: ['#d9f2ff', '#141d3d', '#9fdcff', '#ffffff'],
      params: { sway: 0, pulse: 0, flakes: 6, glints: 30, halo: 0.55, thickness: 0.1, spread: 1.05 },
    },
    mini: {
      about: 'A small compact shadow edge for a single shrub in a tight scene.',
      scale: 0.58,
      params: { length: 0.82, spread: 0.78, flakes: 10, glints: 6, thickness: 0.11, halo: 0.5 },
    },
  },
  build,
});
