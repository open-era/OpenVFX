import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import { slimeWeb } from '../../shapes/slime-web-fade.ts';

type Dial = 'radius' | 'cells' | 'thickness' | 'knots' | 'curl' | 'linger' | 'sheen';

export default defineEffect({
  id: 'light.slime-web-fade',
  title: 'Glowing slime web fading dark',
  category: 'light',
  use: 'Place at the heart of a slime colony when its branching veins lose their light and shrivel away.',
  find: {
    en: ['glowing slime network fading dark', 'bioluminescent slime mold dying', 'wet branching web dimming', 'glowing ooze veins going out'],
    zh: ['发光黏菌网络逐渐变暗', '黏液网熄灭', '荧光黏液脉络消退'],
  },
  events: ['spell.cast'],
  timing: 'once',
  duration: 1.8,
  extent: 2.6,
  extentMax: 3.5,
  kind: 'glow',
  objects: [],
  elemental: true,
  params: {
    radius: { default: 2.6, min: 1.6, max: 3.5, about: 'Half span of the colony in world units.' },
    cells: { default: 2.7, min: 2, max: 3.9, about: 'Number of liquid cells per radius.' },
    thickness: { default: 0.075, min: 0.047, max: 0.11, about: 'Thickness of a strand relative to its cell.' },
    knots: { default: 0.13, min: 0.05, max: 0.22, about: 'Swelling of the slime where three strands meet.' },
    curl: { default: 0.24, min: 0.1, max: 0.36, about: 'Amount of meander along each branch.' },
    linger: { default: 0.18, min: 0.06, max: 0.32, about: 'Fraction of the play before the outer veins go dark.' },
    sheen: { default: 0.5, min: 0.2, max: 0.85, about: 'Breadth of wet reflections along the raised edges.' },
  },
  variants: {
    toxicMat: {
      about: 'Thick acid green slime with swollen knots that stay luminous longer.',
      colors: ['#84e635', '#20532c', '#e7ff64', '#faffdd'], params: { thickness: 0.1, knots: 0.21, linger: 0.31, cells: 2.2 },
    },
    ghostLace: {
      about: 'Fine blue filaments lose their sheen in a slow wave.',
      colors: ['#36a7ce', '#233a86', '#85fff2'], speed: 0.74, params: { thickness: 0.05, cells: 3.7, curl: 0.15, knots: 0.07 },
    },
    clot: {
      about: 'A small tangled red colony clots almost immediately.',
      colors: ['#e64844', '#641b44', '#ffac51'], speed: 1.42, params: { radius: 1.8, curl: 0.34, linger: 0.08, sheen: 0.77 },
    },
  },
  build(fx) {
    const { radius, cells, thickness, knots, curl, linger, sheen } = fx.p as Record<Dial, number>;
    const size = radius * Math.sqrt(fx.intensity);
    const salt = fx.rand.next() * 15;
    const flat = fx.look.solid > 0;
    const drain = (u: number) => -0.56 + 1.24 * clamp01((u - linger) / 0.57);
    const dry = (u: number) => -0.16 + 1.36 * ease.smooth(clamp01((u - 0.45) / 0.5));
    const p = { cells, thickness, knots, curl, salt, drain, dry, sheen };
    const alpha = keys([0, 0.65], [0.085, 1], [0.56, 1], [0.92, 0]);
    // Keep all three fields registered: flat themes shrink a fading quad.
    const shine = flat
      ? keys([0, 1], [linger + 0.57, 1], [linger + 0.61, 0])
      : keys([0, 0.52], [0.075, 1], [linger + 0.11, 1], [linger + 0.53, 0]);
    fx.shape(slimeWeb, {
      name: 'slime', size, color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
      alpha: flat ? keys([0, 1], [0.86, 1], [0.94, 0]) : alpha, p: { ...p, coat: 0 },
    });
    fx.shape(slimeWeb, {
      name: 'veins', size, color: 'primary', color2: 'accent', color3: 'secondary', glow: flat ? 0 : 0.34,
      alpha: shine, p: { ...p, coat: 1 },
    });
    fx.shape(slimeWeb, {
      name: 'sheen', size, color: 'accent', color2: 'core', glow: flat ? 0 : 0.32,
      alpha: shine, p: { ...p, coat: 2 },
    });
    fx.light({ name: 'veins', color: 'primary', radius: size, intensity: u => 0.55 * shine(u) });
    fx.sound('sweep', { at: 1.8 * linger, pitch: 0.58, volume: 0.18 });
  },
});
