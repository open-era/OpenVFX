import { defineEffect, keys } from '../../core/index.ts';
import { curledTabby, hearthTongues, hearthWash } from '../../shapes/fireside-cat.ts';

export default defineEffect({
  id: 'light.fireside-cat', title: 'Sleeping cat in firelight', category: 'light',
  use: 'Place at the centre of a quiet hearth scene for a sleeping tabby breathing beside a flickering fire.',
  find: {
    en: ['sleeping cat breathing in firelight', 'curled tabby by the hearth', 'kitten asleep by a fire', 'sleeping pet idle', 'cat nap'],
    zh: ['炉火旁熟睡的猫', '小猫睡觉呼吸起伏', '火光中的睡猫', '蜷着打盹的猫咪'],
  },
  events: ['fire.burn'], timing: 'loop', duration: 4, release: 0.55,
  extent: 2, extentMax: 2.4, kind: 'glow', objects: ['cat'], elemental: true,
  params: {
    radius: { default: 2, min: 1.45, max: 2.4, about: 'Half width of the hearth scene.' },
    depth: { default: 0.12, min: 0.045, max: 0.18, about: 'How far the rib cage rises on each breath.' },
    inhale: { default: 0.4, min: 0.26, max: 0.63, about: 'Fraction of the breath spent drawing air in.' },
    ears: { default: 0.235, min: 0.17, max: 0.29, about: 'Height of the pointed ears above the cheeks.' },
    stripes: { default: 1, min: 0.45, max: 1.5, about: 'Breadth of the dark markings on the back.' },
    flame: { default: 1, min: 0.6, max: 1.3, about: 'Height of the tallest tongue of fire.' },
    flicker: { default: 0.75, min: 0.1, max: 1, about: 'Variation in the light on the face and the bend of the flames.' },
    pool: { default: 1, min: 0.7, max: 1.45, about: 'Depth of the pool of reflected firelight.' },
  },
  variants: {
    kitten: { about: 'A little big-eared kitten takes quick breaths beside a low flame.', scale: 0.78, speed: 1.34, params: { ears: 0.29, flame: 0.7, depth: 0.15 } },
    banked: { about: 'The last coals burn low as a dark tabby settles into deep sleep.', colors: ['#ce7240', '#402134', '#ffb456', '#fff4ba'], speed: 0.78, params: { flicker: 0.23, flame: 0.62, stripes: 1.45, pool: 0.8 } },
    winter: { about: 'Pale fur catches the light of a tall blue winter fire.', colors: ['#a1cdf5', '#37326f', '#4afeea', '#fffdf9'], params: { flame: 1.28, stripes: 0.55, pool: 1.35 } },
  },
  build(fx) {
    const { radius, depth, inhale, ears, stripes, flame, flicker, pool } = fx.p as Record<
      'radius' | 'depth' | 'inhale' | 'ears' | 'stripes' | 'flame' | 'flicker' | 'pool', number>;
    const size = radius * Math.sqrt(fx.intensity);
    const close = { size: keys([0, 1], [0.2, 0.9], [0.72, 0], [1, 0]) };
    const phase = fx.rand.range(0, Math.PI * 2);
    const swing = fx.rand.range(0.75, 1.15);
    const tau = Math.PI * 2;
    const movement = fx.reduced ? 0.24 : 1;
    const dance = (u: number) => 0.54 * Math.sin(5 * tau * u + phase)
      + 0.29 * Math.sin(9 * tau * u - phase) + 0.17 * Math.sin(14 * tau * u + phase);
    const heat = (u: number) => 0.68 + 0.31 * movement * flicker * dance(u);
    const breath = (u: number) => {
      const t = u < inhale ? u / inhale : (1 - u) / (1 - inhale);
      return depth * (0.5 + movement * (t * t * (3 - 2 * t) - 0.5));
    };
    fx.shape(hearthWash, { name: 'reflection', size, close, color: 'secondary', color2: fx.recoloured('reflection') ? 'primary' : 'gold', color3: 'accent',
      p: { pool, heat }, glow: 0 });
    fx.shape(hearthTongues, { name: 'flames', size, close, color: 'accent', color2: fx.recoloured('flames') ? 'secondary' : 'gold', color3: fx.recoloured('flames') ? 'primary' : 'core',
      p: { height: flame, heat, tint: fx.recoloured('flames') ? 1 : 0, sway: u => swing * movement * flicker * 0.067 * dance(u + 0.062) }, glow: 0.32 });
    fx.shape(curledTabby, { name: 'cat', size, close, color: 'primary', color2: 'secondary', color3: fx.recoloured('cat') ? 'accent' : 'gold', glow: 0,
      p: { breath, ear: ears, stripe: stripes, heat, tip: u => movement * 0.038 * swing * Math.sin(tau * u + phase) } });
    fx.sound('fire', { loop: true, volume: 0.13 });
  },
});
