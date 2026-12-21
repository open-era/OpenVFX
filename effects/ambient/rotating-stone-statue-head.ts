import { defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { stonePortrait, stonePlinth } from '../../shapes/rotating-stone-statue-head.ts';

type Controls = 'radius' | 'breadth' | 'relief' | 'flutes' | 'grain' | 'pedestal' | 'pace' | 'dust';

function build(fx: Fx<Controls>) {
  const { radius, breadth, relief, flutes, grain, pedestal, pace, dust } = fx.p as Record<Controls, number>;
  const size = radius * Math.sqrt(fx.intensity);
  const start = (fx.rand.next() - 0.5) * 0.55;
  const vein = fx.rand.next() * 0.48;
  // Slow down at the portrait view and carry the extra speed around the back.
  const yaw = (u: number) => start + (fx.reduced ? 0.17 * Math.sin(TAU * u) : TAU * u - pace * Math.sin(TAU * u));
  const close = { size: (u: number) => 1 - ease.smooth(Math.min(1, u * 1.25)) };
  fx.shape(stonePlinth, {
    name: 'plinth', size, close, color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
    p: { spread: pedestal, yaw, grain, mineral: fx.recoloured('plinth') ? 0 : 1 },
  });
  fx.shape(stonePortrait, {
    name: 'head', size, close, color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
    p: { yaw, breadth, relief, grain, cuts: Math.round(flutes), vein, mineral: fx.recoloured('head') ? 0 : 1 },
  });
  fx.shape(stonePortrait, {
    name: 'crown', size, close, color: 'accent', color2: 'accent', color3: 'core', glow: 0,
    p: { yaw, breadth, relief, grain, cuts: Math.round(flutes), vein, mineral: fx.recoloured('crown') ? 0 : 1, crown: 1 },
  });
  fx.sprites({
    name: 'dust', sprite: 'mote', rate: dust * fx.intensity, life: [0.55, 1],
    from: { shape: 'box', w: 1.48 * size, h: 1.12 * size, at: [0, 0.18 * size] },
    speed: [0.012 * size, 0.085 * size], gravity: 0.28 * size, size: [0.009 * size, 0.022 * size],
    sizeOver: keys([0, 0], [0.24, 1], [0.65, 0.71], [1, 0]), color: ['core', 'accent', 'secondary'],
    close: { size: keys([0, 1], [0.32, 0], [1, 0]) }, glow: 0.18,
  });
  fx.sound('hit', { volume: 0.18, pitch: 0.58 });
}

export default defineEffect({
  id: 'ambient.rotating-stone-statue-head',
  title: 'Rotating stone statue head',
  category: 'ambient',
  use: 'Center on an ancient relic in an inspection view to turn its carved face through a full circle on a stone plinth.',
  find: {
    en: ['rotating stone statue head', 'spinning marble bust', 'carved idol turntable', 'turning stone face', 'sculpture inspection'],
    zh: ['旋转石雕头像', '转动的石像', '大理石半身像', '古代雕像展示'],
  },
  events: ['spawn', 'reward.big'],
  timing: 'loop', duration: 6, release: 0.55,
  extent: 1.65, extentMax: 2.1,
  kind: 'figure', objects: ['head', 'plinth', 'crown'],
  params: {
    radius: { default: 1.6, min: 1.08, max: 2.04, about: 'Half-height of the entire sculpture in world units.' },
    breadth: { default: 1, min: 0.83, max: 1.18, about: 'Width of the jaw, skull and temples.' },
    relief: { default: 1, min: 0.62, max: 1.34, about: 'Projection of the carved nose, brow, lips and chin.' },
    flutes: { default: 16, min: 8, max: 26, about: 'Number of channels cut around the headdress.' },
    grain: { default: 0.68, min: 0.08, max: 1.2, about: 'Depth of mineral veins and stone pitting.' },
    pedestal: { default: 1, min: 0.76, max: 1.27, about: 'Spread of the stepped foot under the neck.' },
    pace: { default: 0.52, min: 0.04, max: 0.88, about: 'How much the turn slows as the face comes into view.' },
    dust: { default: 14, min: 3, max: 32, about: 'Stone dust flecks shed per second.' },
  },
  variants: {
    alabaster: { about: 'A slender polished portrait for a quiet gallery display.', colors: ['#ece2ce', '#70676f', '#c7b695', '#fffaf0'], params: { breadth: 0.85, grain: 0.1, flutes: 24, dust: 4 }, speed: 0.73 },
    basalt: { about: 'A weathered volcanic guardian with a broad jaw and deep grooves.', colors: ['#6c7380', '#272434', '#bd8553', '#d6d9da'], params: { breadth: 1.17, relief: 1.28, grain: 1.17, pedestal: 1.23, flutes: 9, dust: 28 } },
    jade: { about: 'A small green votive carving turning backwards on a narrow stand.', colors: ['#4ebd96', '#123d42', '#efbd68', '#e4ffe0'], reverse: true, params: { radius: 1.18, pedestal: 0.8, flutes: 12, pace: 0.15 } },
  },
  build, reduced: build,
});
