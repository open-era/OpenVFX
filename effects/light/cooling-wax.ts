import { defineEffect, ease, keys } from '../../core/index.ts';
import { waxFlower, waxHeat, waxPool } from '../../shapes/cooling-wax.ts';

export default defineEffect({
  id: 'light.cooling-wax',
  title: 'Glowing wax imprint cooling down',
  category: 'light',
  use: 'Place over a letter or pact as the stamp lifts, leaving a hot flower impression that cools from the rim inward.',
  find: {
    en: ['glowing wax imprint cooling down', 'hot wax seal', 'sealing wax setting', 'pressed flower stamp', 'molten wax hardening', 'letter sealed'],
    zh: ['发光的蜡印逐渐冷却', '火漆印章', '封蜡凝固', '花纹蜡封', '信封封印'],
  },
  events: ['hit.heavy'],
  timing: 'once',
  duration: 1.8,
  extent: 1.36,
  extentMax: 1.74,
  elemental: true,
  kind: 'glow',
  objects: ['wax', 'imprint'],
  params: {
    radius: { default: 1.08, min: 0.72, max: 1.34, about: 'Half-width of the poured seal including its lip.' },
    spill: { default: 1, min: 0.4, max: 1.24, about: 'How far the soft wax bulges beyond the round die.' },
    die: { default: 0.53, min: 0.43, max: 0.59, about: 'Radius of the sunken stamp relative to the wax.' },
    petals: { default: 6, min: 4, max: 8, about: 'Number of leaves cut into the flower stamp.' },
    cut: { default: 0.19, min: 0.13, max: 0.23, about: 'Breadth of each carved petal and its central vein.' },
    cooling: { default: 0.68, min: 0.36, max: 0.88, about: 'Fraction of the play before the last heat leaves the centre.' },
    bloom: { default: 1.42, min: 1.2, max: 1.63, about: 'Reach of the light cast around the wet rim.' },
  },
  variants: {
    scarlet: { about: 'A deep red five-petal seal for a sealed letter.', colors: ['#e73328', '#690e23', '#ff9947', '#ffedbb'], params: { petals: 5, spill: 1.2, die: 0.5 } },
    frost: { about: 'A crisp eight-point blue impression that sets almost at once.', colors: ['#52ceff', '#183764', '#a0f7fb'], params: { petals: 8, cut: 0.135, cooling: 0.38, spill: 0.45 }, speed: 1.2 },
    royal: { about: 'A wide violet and gold quatrefoil that stays molten for a long beat.', colors: ['#ac54db', '#411650', '#ffbc43'], params: { petals: 4, die: 0.58, cooling: 0.86, cut: 0.225 }, scale: 1.15, speed: 0.8 },
  },
  build(fx) {
    const { radius, spill, die, petals, cut, cooling, bloom } = fx.p as Record<
      'radius' | 'spill' | 'die' | 'petals' | 'cut' | 'cooling' | 'bloom', number>;
    const R = radius * Math.sqrt(fx.intensity);
    const duration = 1.8;
    const press = (u: number) => ease.outCubic(Math.min(1, u / 0.12));
    const heat = (u: number) => Math.max(0, 1 - u / cooling);
    const close = keys([0, 1], [0.72, 1], [0.8, 0.91], [0.91, 0.13], [0.935, 0]);
    const size = (u: number) => R * (0.67 + 0.33 * press(u)) * close(u);
    fx.shape(waxHeat, {
      name: 'heat', dur: duration * cooling, space: 'ground', pos: [0, 0, 0.01],
      size: u => size(u * cooling) * bloom * (1 - 0.32 * u),
      color: 'primary', color2: 'accent', glow: 0.86, alpha: u => 0.66 * (1 - u) ** 1.4,
      p: { spill, radius: u => 0.58 - 0.26 * u },
    });
    fx.shape(waxPool, {
      name: 'wax', dur: duration, space: 'ground', pos: [0, 0, 0.04],
      size, color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
      p: { spill, bed: die, heat, press },
    });
    fx.shape(waxFlower, {
      name: 'imprint', dur: duration, space: 'ground', pos: [0, 0, 0.09],
      size: u => size(u) * die * (0.74 + 0.26 * press(u)),
      color: 'accent', color2: 'secondary', color3: 'core', glow: 0.12,
      p: { petals: Math.round(petals), cut, heat, turn: Math.PI / 2 },
    });
    fx.sound('hit');
  },
});
