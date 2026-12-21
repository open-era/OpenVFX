import { defineEffect, keys, pulse } from '../../core/index.ts';
import { silkSac } from '../../shapes/silk-sac.ts';

export default defineEffect({
  id: 'light.silk-sac-slit',
  title: 'Glowing slit in a silk sac',
  category: 'light',
  use: 'Place at the centre of a hanging cocoon while something inside gathers strength to hatch.',
  find: {
    en: ['glowing slit in silk sac', 'light leaking through a cocoon', 'pulsing egg sac', 'luminous tear in spider silk', 'hatching chrysalis'],
    zh: ['丝囊上的发光裂口', '蚕茧透光', '脉动的卵囊', '蛛丝茧裂缝', '虫蛹孵化'],
  },
  events: ['charge.gather'],
  timing: 'sustained', duration: 2, release: 0.54,
  extent: 1.52, extentMax: 2.04,
  kind: 'glow', objects: ['cocoon'], elemental: true,
  params: {
    radius: { default: 1.46, min: 0.95, max: 1.95, about: 'Half-height of the silk bundle including its tuft.' },
    fullness: { default: 0.81, min: 0.58, max: 1, about: 'Width of the suspended sac relative to its height.' },
    gap: { default: 0.095, min: 0.046, max: 0.165, about: 'Half-width of the opening at the brightest pulse.' },
    reach: { default: 0.53, min: 0.31, max: 0.63, about: 'How far the tear extends towards each end of the sac.' },
    slant: { default: 0.25, min: -0.32, max: 0.42, about: 'Sideways lean of the cut through the silk.' },
    turns: { default: 9, min: 4, max: 14, about: 'Density of overlapping silk windings.' },
    spill: { default: 0.2, min: 0.08, max: 0.32, about: 'Width of light spilling across the torn edges.' },
    swell: { default: 0.56, min: 0.16, max: 0.8, about: 'How deeply the seam contracts between pulses.' },
  },
  variants: {
    emberEgg: { about: 'A broad ember-red egg about to split wide open.', colors: ['#fe874b', '#55203e', '#ffda76', '#fff7d4'], params: { fullness: 1, gap: 0.16, reach: 0.6, turns: 5 } },
    frostThread: { about: 'A narrow, tightly wound chrysalis with a quiet blue hairline crack.', colors: ['#7fcbe2', '#324378', '#c4f6fb'], speed: 0.68, params: { fullness: 0.62, turns: 13, gap: 0.055, slant: -0.19, swell: 0.23 } },
    hatchling: { about: 'A small sac with a short, rapidly beating green slit.', scale: 0.65, speed: 1.6, colors: ['#80ca75', '#27485b', '#dbff76'], params: { reach: 0.33, swell: 0.76, gap: 0.14 } },
  },
  build(fx) {
    const { radius, fullness, gap, reach, slant, turns, spill, swell } = fx.p as Record<
      'radius' | 'fullness' | 'gap' | 'reach' | 'slant' | 'turns' | 'spill' | 'swell', number>;
    const scale = radius * Math.sqrt(fx.intensity);
    const phase = fx.rand.next() * 6.2831853;
    const beat = pulse(1);
    const breath = (u: number) => fx.reduced ? 0.72 + 0.08 * beat(u) : beat(u) ** 1.6;
    const open = (u: number) => 1 - swell * (1 - breath(u));
    const size = [(u: number) => scale * fullness * (0.93 + 0.07 * open(u)), scale] as const;
    const close = { size: keys([0, 1], [0.22, 0.96], [0.68, 0.24], [0.9, 0]),
      p: { gap: keys([0, 1], [0.5, 0.12]), reach: keys([0, 1], [0.62, 0.18]) } };
    const geometry = { phase, turns, slant, spill, pulse: breath,
      gap: (u: number) => gap * open(u), reach: (u: number) => reach * (0.74 + 0.26 * open(u)) };
    // The silk sac hangs upright in space, turned and leaned a little so the casing reads as a body; the lit torn
    // edges and the glowing seam stand proud of it at their own depths and push out as the seam breathes open.
    const facing: readonly [number, number, number] = [-0.21, 0.07, 1];
    fx.shape(silkSac, { name: 'cocoon', size, close, color: 'primary', color2: 'secondary', color3: 'accent',
      pos: [0, 0, 0], facing, p: { ...geometry, layer: 0 } });
    fx.shape(silkSac, { name: 'folds', size, close, color: 'accent', color2: 'primary', glow: 0.46,
      pos: (u: number) => [0, 0, 0.09 + 0.03 * open(u)], facing, p: { ...geometry, layer: 1 } });
    fx.shape(silkSac, { name: 'slit', size, close, color: 'core', color2: 'accent', color3: 'primary', glow: 0.86,
      pos: (u: number) => [0, 0, 0.17 + 0.07 * open(u)], facing, p: { ...geometry, layer: 2 } });
    fx.light({ name: 'slit', radius: scale * 0.9, color: 'accent', intensity: u => 0.54 * open(u) });
    fx.sound('sweep', { volume: 0.18, pitch: 0.76 });
  },
});
