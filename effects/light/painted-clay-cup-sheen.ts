import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { clayCup } from '../../shapes/painted-clay-cup.ts';

const paint = (calm: boolean) => function build(fx: Fx) {
  const { radius, taper, handle, band, repeats, beam, sweep, glint } = fx.p as Record<
    'radius' | 'taper' | 'handle' | 'band' | 'repeats' | 'beam' | 'sweep' | 'glint', number>;
  const phase = (fx.rand.next() - 0.5) * 0.64;
  const scale = radius * Math.sqrt(fx.intensity);
  const appear = keys([0, 0.04], [0.08, 0.81], [0.17, 1], [0.74, 1], [0.83, 0.89], [0.95, 0]);
  const size = (u: number) => scale * appear(u);
  const rot = (u: number) => calm ? 0 : (0.04 + phase * 0.075) * Math.sin((u - 0.44) * 5.7);
  const t = (u: number) => Math.min(1, Math.max(0, (u - 0.44) / sweep + 0.5));
  const travel = (u: number) => calm ? -0.34 + 0.32*t(u) : (t(u)-0.5)*3.72;
  const gleam = (u: number) => glint * Math.sin(Math.PI*t(u)) ** 2 * (calm ? 0.55 : 1);
  const profile = { taper, handle, phase };
  fx.shape(clayCup, {
    name: 'cup', size, rot, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: { ...profile, layer: 0 },
  });
  fx.shape(clayCup, {
    name: 'paint', size, rot, color: 'secondary', color2: 'accent', color3: 'primary', glow: 0,
    p: { ...profile, layer: 1, band, repeats: Math.round(repeats) },
  });
  fx.shape(clayCup, {
    name: 'sheen', size, rot, color: 'core', color2: 'accent', color3: 'primary', glow: 0,
    p: { ...profile, layer: 2, travel, beam },
  });
  fx.shape(clayCup, {
    name: 'rimGlint', size, rot, color: 'primary', color2: 'core', color3: 'accent', glow: 0.42,
    p: { ...profile, layer: 3, travel, gleam },
  });
  fx.sound('hit', { at: 0.22, pitch: 1.6, volume: 0.16 });
};

export default defineEffect({
  id: 'light.painted-clay-cup-sheen',
  title: 'Painted clay cup sheen',
  category: 'light',
  use: 'Center on a pottery pickup to catch a window reflection across the painted glaze and the rolled lip.',
  find: {
    en: ['painted clay cup sheen', 'glazed pottery shine', 'hand painted ceramic mug', 'earthenware cup glint', 'light across a patterned teacup'],
    zh: ['彩绘陶杯光泽', '陶瓷杯釉面反光', '手绘陶杯', '茶杯边缘闪光', '花纹杯扫光'],
  },
  events: ['pickup.item', 'item.drop'],
  timing: 'once',
  duration: 1.65,
  extent: 1.55,
  extentMax: 2,
  kind: 'sweep',
  objects: ['cup', 'paint'],
  params: {
    radius: { default: 1.55, min: 1.05, max: 2, about: 'Sets the size of the cup and its reflection together.' },
    taper: { default: 0.21, min: 0.08, max: 0.32, about: 'Narrows the clay wall towards the foot.' },
    handle: { default: 0.25, min: 0.17, max: 0.34, about: 'Sets the reach of the loop handle.' },
    band: { default: 0.19, min: 0.12, max: 0.27, about: 'Changes the depth of the painted belt around the belly.' },
    repeats: { default: 5, min: 3, max: 8, about: 'Counts the diamond brush motifs around the visible half of the cup.' },
    beam: { default: 0.16, min: 0.075, max: 0.31, about: 'Sets the width of the reflected window in the glaze.' },
    sweep: { default: 0.59, min: 0.34, max: 0.79, about: 'Fraction of the play spent crossing the cup.' },
    glint: { default: 1, min: 0.55, max: 1.55, about: 'Sets the length of the four rays on the lip.' },
  },
  variants: {
    terracotta: { about: 'A squat red earthenware mug with a broad cream slip pattern and a soft reflection.',
      colors: ['#d46f3e', '#763319', '#ffe3a0', '#fff5d9'], stretch: [1, 0.84], params: { band: 0.25, repeats: 4, beam: 0.24, taper: 0.12 } },
    cobalt: { about: 'A slender white cup with fine cobalt diamonds and a quick, sharp glint.',
      colors: ['#e4f3ff', '#203e93', '#6cbef7', '#ffffff'], params: { repeats: 8, band: 0.15, beam: 0.09, sweep: 0.37, handle: 0.18 }, stretch: [0.83, 1] },
    celadon: { about: 'A small jade tea bowl with a slow sheen on a plain translucent-looking glaze.',
      colors: ['#8bcbb0', '#265954', '#99e8ce', '#ffffdf'], params: { taper: 0.315, radius: 1.22, sweep: 0.78, glint: 0.68 }, parts: { paint: { off: true } } },
    warmPorcelain: { about: 'A plain white ceramic mug with a broad warm amber window reflection sliding across its glaze.',
      colors: ['#f8f5ef', '#c4b8a6', '#e07010', '#ffae40'], params: { radius: 1.38, taper: 0.16, handle: 0.28, beam: 0.26, sweep: 0.63, glint: 0.85 }, stretch: [1.04, 0.96], parts: { paint: { off: true } } },
  },
  build: paint(false),
  reduced: paint(true),
});
