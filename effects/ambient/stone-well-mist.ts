import { defineEffect, fade, keys } from '../../core/index.ts';
import { mistCurb, wellVeil } from '../../shapes/stone-well-mist.ts';

export default defineEffect({
  id: 'ambient.stone-well-mist', title: 'Mist rising from a stone well', category: 'ambient',
  use: 'Place at the centre of a well opening to let cold fog curl up from the shaft between the capstones.',
  find: {
    en: ['mist rising from stone well', 'fog curling out of a well', 'cold vapour above a masonry well', 'wisps drifting from a well mouth'],
    zh: ['石井里升起薄雾', '井口冒白气', '古井寒雾', '从水井中飘出的雾气'],
  },
  events: ['weather.fog'], kind: 'vapour', objects: ['well'], elemental: true,
  timing: 'loop', duration: 4, release: 0.92, center: [0, 0.58], extent: 1.86, extentMax: 2.4,
  params: {
    radius: { default: 1.56, min: 1.18, max: 1.9, about: 'Half width of the circular stone curb in units.' },
    blocks: { default: 14, min: 9, max: 20, about: 'Number of wedge stones around each course.' },
    mouth: { default: 0.64, min: 0.52, max: 0.73, about: 'Opening radius as a share of the masonry width scale.' },
    height: { default: 2.38, min: 1.56, max: 2.95, about: 'Reach of the tallest fold of fog above the well.' },
    width: { default: 0.78, min: 0.54, max: 1, about: 'Width scale of each unfolding mist curtain.' },
    curl: { default: 1, min: 0.32, max: 1.42, about: 'Sideways bend of the rising vapour.' },
    rate: { default: 19, min: 8, max: 34, about: 'Loose puffs lifting off the water each second.' },
    buoyancy: { default: 3.8, min: 1.6, max: 5, about: 'Upward acceleration of the drifting puffs.' },
  },
  variants: {
    dawn: { about: 'Low pearl fog spreads over a wide limestone well at first light.',
      colors: ['#87bdcf', '#405476', '#ffd3a0', '#fff3dc'], speed: 0.72,
      params: { radius: 1.86, blocks: 18, height: 1.6, width: 0.97, curl: 0.46, buoyancy: 1.8 } },
    haunted: { about: 'Thin green tendrils twist high above a narrow abandoned shaft.',
      colors: ['#4cc6aa', '#23324f', '#c2fc85', '#edfff0'],
      params: { radius: 1.24, mouth: 0.55, blocks: 10, height: 2.9, width: 0.56, curl: 1.4, rate: 9 } },
    hotSpring: { about: 'Fast, dense steam billows from a broad opening in dark basalt.', speed: 1.34,
      colors: ['#6bccff', '#394465', '#c6c9ff', '#fbffff'], parts: { well: { brightness: 0.68 } },
      params: { mouth: 0.72, rate: 33, width: 0.98, buoyancy: 4.9, blocks: 11 } },
  },
  build(fx) {
    const { radius, blocks, mouth, height, width, curl, rate, buoyancy } = fx.p as Record<
      'radius' | 'blocks' | 'mouth' | 'height' | 'width' | 'curl' | 'rate' | 'buoyancy', number>;
    const calm = fx.reduced;
    const k = Math.sqrt(fx.intensity);
    const span = radius / 0.91;
    const opening = span * mouth;
    const thin = keys([0, 1], [0.34, 0.38], [0.68, 0]);
    fx.shape(mistCurb, {
      name: 'well', size: [span, span * 0.77], color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { blocks: Math.round(blocks), mouth, offset: fx.rand.next() },
      close: { size: keys([0, 1], [0.22, 1], [0.58, 0.55], [0.86, 0]) },
    });
    fx.sprites({
      name: 'tufts', sprite: 'puff', rate: rate * fx.intensity, life: [0.74, 1],
      from: { shape: 'line', from: [-opening * 0.65, -0.04], to: [opening * 0.65, -0.04] },
      gravity: -buoyancy * (calm ? 0.34 : 1), dir: 0, spread: 0, speed: [-0.28 * curl, 0.32 * curl],
      size: [0.16 * width * k, 0.37 * width * k], aspect: [1.2, 1.84], rot: [-0.38, 0.38], spin: [-0.6, 0.6],
      sizeOver: keys([0, 0.16], [0.26, 0.7], [0.7, 1.18], [1, 0]), alphaOver: fade(0.32, 0.45),
      color: ['primary', 'accent', 'core'], material: 'steam', alpha: fx.look.solid > 0 ? 0.32 : 0.52, glow: 0,
      close: { size: keys([0, 1], [0.38, 0]) },
    });
    // Keep the three roots inside the ellipse, but let their crowns drift apart.
    for (const [side, reach, breadth] of [[-0.49, 0.78, 0.85], [0.48, 0.67, 0.9], [0.02, 1, 1]] as const) {
      const phase = fx.rand.next();
      const tall = height * reach * (calm ? 0.84 : 1);
      const wide = width * breadth * k;
      fx.shape(wellVeil, {
        name: 'mist', size: [wide, tall * 0.5], pos: [opening * side, tall * 0.48 - 0.1 * opening * (1 - 2 * side * side)],
        color: 'core', color2: 'accent', color3: reach === 1 ? 'primary' : 'secondary', material: 'steam', glow: 0,
        p: { phase, curl: curl * (calm ? 0.38 : 1), cycles: calm ? 0 : 2, lean: side * 0.36, weight: 1 },
        close: { p: { weight: thin }, alpha: thin },
      });
    }
    fx.sound('whoosh', { loop: true, volume: 0.075 });
  },
});
