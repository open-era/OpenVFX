import { defineEffect } from '../../core/index.ts';
import { weldPitting } from '../../shapes/weld-pitting.ts';

export default defineEffect({
  id: 'destruction.weld-pitting',
  title: 'Dark pits forming along weld',
  category: 'destruction',
  use: 'Centre on a metal joint to show pinholes eating along the weld bead from left to right.',
  find: {
    en: ['dark pits forming along weld', 'weld pitting', 'pinholes opening in a weld bead', 'seam corrosion', 'weld porosity', 'rust eating a metal joint'],
    zh: ['焊缝逐渐出现黑色蚀坑', '焊道点蚀', '焊缝针孔', '金属接缝腐蚀', '焊接气孔'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 2.6,
  extent: 2.4, extentMax: 3.3,
  kind: 'creep', objects: ['bead'],
  params: {
    radius: { default: 2.4, min: 1.6, max: 3.3, about: 'Half span of the weld area in world units.' },
    breadth: { default: 0.15, min: 0.1, max: 0.19, about: 'Half width of the deposited metal relative to the span.' },
    ripples: { default: 16, min: 8, max: 25, about: 'Number of overlapping frozen pools in the weld.' },
    count: { default: 9, min: 4, max: 13, about: 'Number of main pits along the joint.' },
    bore: { default: 0.052, min: 0.031, max: 0.075, about: 'Pinholes grow to this fraction of the span, limited by their spacing.' },
    scatter: { default: 0.4, min: 0.1, max: 0.6, about: 'How far the holes wander from the weld centre in bead half widths.' },
    crust: { default: 1.5, min: 1.15, max: 2.15, about: 'Width of the oxide bloom in pit radii.' },
    spreadTime: { default: 0.57, min: 0.32, max: 0.65, about: 'Fraction of the play before corrosion reaches the last pool.' },
  },
  variants: {
    porous: { about: 'Many fine pinholes emerge along a thin, tightly rippled weld.',
      params: { breadth: 0.105, count: 13, ripples: 24, bore: 0.034, scatter: 0.23, crust: 1.25 } },
    rusted: { about: 'Wide orange oxide blooms eat into a weathered steel joint.',
      colors: ['#a5b9c6', '#44516a', '#f0dfc3'], parts: { oxide: { colors: ['#e27832', '#742e1a', '#ffc276'] } },
      params: { breadth: 0.18, crust: 2.1, count: 7, bore: 0.067, spreadTime: 0.64 } },
    blowholes: { about: 'A short heavy weld rapidly develops a handful of deep gas pockets.',
      params: { radius: 1.9, breadth: 0.19, ripples: 9, count: 5, bore: 0.075, scatter: 0.51, spreadTime: 0.35 }, speed: 1.25 },
  },
  build(fx) {
    const { radius, breadth, ripples, count, bore, scatter, crust, spreadTime } = fx.p as
      Record<'radius' | 'breadth' | 'ripples' | 'count' | 'bore' | 'scatter' | 'crust' | 'spreadTime', number>;
    const salt = fx.rand.range(1, 25);
    const span = radius * Math.sqrt(fx.intensity);
    const size = (u: number) => span * Math.min(1, Math.max(0, (0.95 - u) / 0.15));
    const open = (u: number) => Math.max(0, Math.min(1, u / 0.07, (0.95 - u) / 0.15));
    const front = (u: number) => (u - 0.055) / spreadTime;
    const p = { salt, breadth, ripples, count: Math.round(count), bore, scatter, crust, front, open };
    const layer = { space: 'ground', size, glow: 0, color: 'primary', color2: 'secondary', color3: 'accent' } as const;
    fx.shape(weldPitting, { ...layer, name: 'bead', pos: [0, 0, 0.01], p: { ...p, coat: 0 } });
    fx.shape(weldPitting, { ...layer, name: 'oxide', pos: [0, 0, 0.025], color: 'accent', color3: 'primary', p: { ...p, coat: 1 } });
    fx.shape(weldPitting, { ...layer, name: 'pits', pos: [0, 0, 0.04], color3: 'core', p: { ...p, coat: 2 } });
    fx.sound('hit', { at: 0.2, volume: 0.16, pitch: 1.32 });
  },
});
