import { defineEffect, keys } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { daybreak, kilnArch, settlingCoals } from '../../shapes/furnace-at-dawn.ts';

export default defineEffect({
  id: 'light.furnace-at-dawn',
  title: 'Furnace glow fading at sunrise',
  category: 'light',
  use: 'Place at the centre of a firebox when the night shift ends and the first sunlight overtakes the coals.',
  find: {
    en: ['fading furnace glow at sunrise', 'forge cooling at dawn', 'kiln embers going dark', 'dying firebox in morning light'],
    zh: ['日出时渐暗的炉火', '黎明熄灭的锻炉', '窑炉余烬', '晨光下消退的火光'],
  },
  events: ['spawn'],
  timing: 'once', duration: 3.2, extent: 2, extentMax: 2.55,
  kind: 'glow', objects: ['masonry'],
  params: {
    radius: { default: 2, min: 1.35, max: 2.55, about: 'Scale of the furnace and the light around it in scene units.' },
    mouth: { default: 0.4, min: 0.31, max: 0.49, about: 'Width of the firebox relative to the whole scene.' },
    linger: { default: 0.14, min: 0.04, max: 0.36, about: 'Fraction of the play before the fire starts to sink.' },
    sunSize: { default: 0.21, min: 0.14, max: 0.29, about: 'Radius of the rising sun relative to the scene.' },
    rise: { default: 0.39, min: 0.24, max: 0.52, about: 'Height the sun climbs above the horizon.' },
    bars: { default: 5, min: 3, max: 8, about: 'Number of upright teeth across the coal grate.' },
    sparks: { default: 22, min: 6, max: 40, about: 'Number of cinders carried out on the last draught.' },
  },
  variants: {
    lastShift: {
      about: 'A wide steel foundry stays hot longer under a small sun.',
      colors: ['#ff9827', '#553750', '#ff4922', '#ffefac'], params: { mouth: 0.49, linger: 0.36, sparks: 40, sunSize: 0.14 },
    },
    winter: {
      about: 'A pale winter sun overtakes a narrow firebox with just a few sparks.',
      colors: ['#7bceff', '#414179', '#d797ff', '#fff9eb'], params: { sunSize: 0.29, mouth: 0.31, sparks: 6, rise: 0.5 }, speed: 0.75,
    },
    embersOnly: {
      about: 'A quick wash of dying coals for a furnace already drawn in the scene.',
      parts: { masonry: { off: true }, sunrise: { off: true } }, params: { linger: 0.05, bars: 3 }, speed: 1.45,
    },
    coopLamp: {
      about: 'A warm amber lampshade glow dying out as pale soft morning light spreads in, with no brick firebox or coals.',
      colors: ['#ff9a3c', '#2b2140', '#ffbe5c', '#fff4d6'],
      parts: { masonry: { off: true }, coals: { off: true }, cinders: { off: true }, sunrise: { colors: ['#fff1dc'], brightness: 0.82, saturation: 0.7, glow: 1.5 } },
      params: { mouth: 0.49, linger: 0.36, sunSize: 0.16, rise: 0.32 }, speed: 1.1, glow: 1.1,
    },
    cauldronLamps: {
      about: 'Warm lamp light washes over a dark iron cauldron as a golden sunrise breaks, with no furnace coals or cinders.',
      colors: ['#ffad3d', '#3c3a3f', '#ffc35c', '#fff0cf'],
      parts: { coals: { off: true }, cinders: { off: true }, spill: { glow: 0.9 }, masonry: { brightness: 0.9 }, sunrise: { glow: 1.3, brightness: 0.92 } },
      params: { mouth: 0.46, linger: 0.3, sunSize: 0.19, rise: 0.36, bars: 3, sparks: 6 }, glow: 1.12,
    },
  },
  build(fx) {
    const { radius, mouth, linger, sunSize, rise, bars, sparks } = fx.p as Record<
      'radius' | 'mouth' | 'linger' | 'sunSize' | 'rise' | 'bars' | 'sparks', number>;
    const r = radius * Math.sqrt(fx.intensity);
    const phase = fx.rand.range(0, 6);
    const heat = keys([0, 0.91], [linger, 1], [0.55, 0.36], [0.78, 0.09], [0.84, 0]);
    const morning = keys([0, 0], [0.17, 0.08], [0.66, 0.94], [0.8, 1]);
    const size = keys([0, r], [0.79, r], [0.88, r*0.75], [0.97, 0]);
    const alpha = fx.look.solid > 0 ? 1 : keys([0, 1], [0.74, 1], [0.95, 0]);
    const scene = { dur: 3.2, size, alpha };
    fx.shape(daybreak, {
      name: 'sunrise', ...scene, glow: 0.26,
      color: fx.recoloured('sunrise') ? 'primary' : 'gold', color2: 'core', color3: 'accent',
      p: { radius: sunSize, rise: u => (rise + sunSize)*morning(u) - sunSize, light: morning },
    });
    fx.shape(disc, {
      name: 'spill', dur: 3.2, pos: [0, -0.431*r],
      size: [u => r*(mouth+0.44)*Math.sqrt(heat(u)), u => 0.27*r*heat(u)],
      alpha: u => 0.65*heat(u), glow: 0.54, p: { hole: -0.1 },
      color: fx.recoloured('spill') ? 'primary' : 'gold', color2: fx.recoloured('spill') ? 'accent' : 'bad',
    });
    fx.shape(kilnArch, {
      name: 'masonry', ...scene, glow: 0,
      color: 'secondary', color2: fx.recoloured('masonry') ? 'primary' : 'gold',
      color3: fx.recoloured('masonry') ? 'accent' : 'bad', p: { mouth, heat, morning },
    });
    fx.shape(settlingCoals, {
      name: 'coals', ...scene, glow: 0.32,
      color: fx.recoloured('coals') ? 'accent' : 'bad', color2: fx.recoloured('coals') ? 'primary' : 'gold', color3: 'core',
      p: { mouth, heat, phase, bars: Math.round(bars) }, alpha: u => Math.min(1, heat(u)*12),
    });
    fx.light({ name: 'coals', dur: 3.2, color: fx.recoloured('coals') ? 'primary' : 'gold', radius: r, intensity: heat });
    fx.sprites({
      name: 'cinders', sprite: 'spark', count: sparks*fx.intensity, emit: 1.25, life: [0.48, 1.03],
      from: { shape: 'line', from: [-r*mouth*0.79, -0.16*r], to: [r*mouth*0.79, -0.16*r] },
      dir: 1.58, spread: 0.62, speed: [0.12*r, 0.49*r], gravity: -0.84*r, drag: 0.72,
      size: [0.021*r, 0.037*r], aspect: [1.1, 2.1], sizeOver: u => 1-u*u,
      color: fx.recoloured('cinders') ? ['core', 'primary', 'accent'] : ['core', 'gold', 'bad'], glow: 0.65,
    });
    fx.sound('chime', { at: 1.32, volume: 0.13, pitch: 0.72 });
  },
});
