import { defineEffect, ease } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { barrelRibs } from '../../shapes/swelling-cactus-ribs.ts';

function rise(a: number, b: number, u: number) {
  return ease.smooth(Math.max(0, Math.min(1, (u - a) / (b - a))));
}

export default defineEffect({
  id: 'nature.swelling-cactus-ribs',
  title: 'Swelling cactus ribs',
  category: 'nature',
  use: 'Place at soil level when a barrel cactus absorbs water and its ribs swell from root to crown.',
  find: {
    en: ['swelling cactus ribs', 'barrel cactus plumping up', 'succulent absorbing water', 'desert plant expanding after rain', 'cactus spines spreading apart'],
    zh: ['仙人球棱脊膨胀', '仙人掌吸水鼓起', '多肉植物吸水', '雨后仙人球膨大'],
  },
  events: ['hit.light'],
  timing: 'once', duration: 2.6, kind: 'deform', objects: ['soil'],
  center: [0, 1.25], extent: 1.86, extentMax: 2.28,
  params: {
    radius: { default: 1.55, min: 1.2, max: 1.85, about: 'Horizontal scale of the cactus and its root bed.' },
    height: { default: 1.48, min: 1.15, max: 1.72, about: 'Half-height of the stem including room for the spines.' },
    swell: { default: 0.38, min: 0.21, max: 0.425, about: 'Extra girth added as each rib fills with water.' },
    ribs: { default: 7, min: 5, max: 8, about: 'Number of flutes visible across the front of the plant.' },
    needles: { default: 0.125, min: 0.075, max: 0.16, about: 'Length of each fan of spines relative to the barrel.' },
    fillTime: { default: 0.59, min: 0.43, max: 0.67, about: 'Fraction of the play when moisture reaches the crown.' },
    drops: { default: 13, min: 5, max: 24, about: 'Number of dew beads shaken from the crown at full stretch.' },
  },
  variants: {
    pincushion: { about: 'A squat wide barrel with close ribs and long golden spines fills quickly.',
      colors: ['#60c184','#174946','#ffc856','#fff2bc'], params: { height: 1.15, radius: 1.83, ribs: 8, needles: 0.16, fillTime: 0.45 } },
    column: { about: 'A tall narrow cactus slowly unfolds five broad flutes.',
      speed: 0.8, params: { height: 1.72, radius: 1.22, ribs: 5, needles: 0.09, fillTime: 0.66 } },
    downpour: { about: 'A rain-soaked blue succulent swells suddenly and sheds an extra shower of dew.',
      colors: ['#23bfa7','#204894','#80e7fb','#f5feff'], speed: 1.16, params: { drops: 24, swell: 0.425, fillTime: 0.43, ribs: 6 } },
  },
  build(fx) {
    const { radius, height, swell, ribs, needles, fillTime, drops } = fx.p as Record<
      'radius' | 'height' | 'swell' | 'ribs' | 'needles' | 'fillTime' | 'drops', number>;
    const phase = fx.rand.range(-0.14, 0.14);
    const k = Math.sqrt(fx.intensity);
    const scale = (u: number) => k * rise(0, 0.13, u) * (1 - rise(0.79, 0.97, u));
    const absorb = (u: number) => rise(0.13, fillTime + 0.06, u);
    const width = (u: number) => radius * scale(u);
    const tall = (u: number) => height * scale(u) * (0.93 + 0.07 * absorb(u));
    const surface = {
      ribs: Math.round(ribs), phase, needles, swell: swell * (fx.reduced ? 0.57 : 1),
      front: (u: number) => -1.16 + 2.39 * absorb(u),
    };
    const bed = (u: number) => 1.25 * width(u) * (0.61 + swell * rise(0.08, fillTime, u));
    fx.shape(disc, { name: 'soil', space: 'ground', size: [bed, u => bed(u) * 0.24],
      color: 'secondary', color2: 'accent', glow: 0, p: { radius: 0.72, hole: -0.1, bloom: 0 } });
    fx.shape(barrelRibs, { name: 'ribs', size: [width, tall], pos: u => [0, 0.8 * tall(u)],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0, p: surface });
    fx.shape(barrelRibs, { name: 'spines', size: [width, tall], pos: u => [0, 0.8 * tall(u)],
      color: 'core', color2: 'secondary', color3: 'accent', glow: 0, p: { ...surface, thorns: 1 } });
    fx.field({ name: 'dew', at: fillTime * fx.duration, count: Math.round(drops * fx.intensity), emit: 0.09,
      from3d: { shape: 'box', w: radius * 0.64 * k, h: 0.08 * k, d: 0.48 * k, at: [0, 1.63 * height * k, 0] },
      sprite: 'mote', dir: Math.PI / 2, spread: 2.6, speed: fx.reduced ? [0.35, 0.85] : [1.32, 2.48],
      life: [0.38, 0.6], gravity: 6.4, drag: 0.65, size: [0.047, 0.078], sizeOver: u => 1 - u * u,
      color: ['core', 'accent', 'primary'], glow: 0.25 });
    fx.sound('whoosh', { at: 0.16 * fx.duration, volume: 0.1, pitch: 0.73 });
  },
});
