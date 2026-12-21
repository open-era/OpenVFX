import { clamp01, defineEffect, fade, keys } from '../../core/index.ts';
import { bandedGecko, mirageWisp } from '../../shapes/lizard-stripe-haze.ts';

type Control = 'size' | 'bars' | 'breadth' | 'curl' | 'depth' | 'crossing' | 'ripple' | 'spread';

export default defineEffect({
  id: 'nature.lizard-stripe-haze',
  title: 'Lizard stripes soften in haze',
  category: 'nature',
  use: 'Place at the centre of a basking lizard as heat haze washes the sharp bands out of its skin.',
  find: {
    en: ['lizard stripes soften in haze', 'striped gecko in heat shimmer', 'reptile markings blur in hot air', 'desert lizard mirage'],
    zh: ['蜥蜴条纹在热雾中变模糊', '热浪中的斑纹壁虎', '蜥蜴背纹逐渐淡化', '沙漠蜥蜴热气扭曲'],
  },
  events: ['spawn'],
  timing: 'once', duration: 2, extent: 1.95, extentMax: 2.55,
  kind: 'shimmer', objects: ['lizard'],
  params: {
    size: { default: 1.8, min: 1.25, max: 2.35, about: 'Half span of the lizard and its surrounding hot air.' },
    bars: { default: 5.8, min: 3.4, max: 8.2, about: 'Number of dark bands per half span of hide.' },
    breadth: { default: 0.43, min: 0.24, max: 0.66, about: 'Fraction of each band occupied by the dark stripe.' },
    curl: { default: 0.36, min: 0.15, max: 0.58, about: 'Bend of the tapered tail towards the hind foot.' },
    depth: { default: 0.95, min: 0.52, max: 1, about: 'How completely the mirage washes out the stripes.' },
    crossing: { default: 0.79, min: 0.48, max: 1.06, about: 'Seconds for the heat front to pass from tail to head.' },
    ripple: { default: 0.013, min: 0.004, max: 0.026, about: 'Sideways distortion of the skin behind the heat front.' },
    spread: { default: 0.34, min: 0.22, max: 0.49, about: 'Distance between the outer air currents and the spine.' },
  },
  variants: {
    sand: { about: 'Broad ochre bars vanish in a slow, wide desert mirage.', colors: ['#eab45b', '#753d26', '#fff0bc'], params: { bars: 3.6, breadth: 0.61, spread: 0.46, crossing: 1.04 } },
    hatchling: { about: 'A small leaf-green gecko with fine bands and a tightly bent tail.', colors: ['#91d75a', '#184839', '#fffab7'], params: { size: 1.29, bars: 7.7, breadth: 0.31, curl: 0.54 }, speed: 1.18 },
    heatwave: { about: 'A strong ripple quickly blurs a large lizard from tail to snout.', params: { size: 2.22, curl: 0.19, crossing: 0.5, ripple: 0.025, depth: 1 }, hue: 85 },
  },
  build(fx) {
    const { size, bars, breadth, curl, depth, crossing, ripple, spread } = fx.p as Record<Control, number>;
    const flat = fx.look.solid > 0;
    const calm = fx.reduced ? 0.28 : 1;
    const phase = fx.rand.range(0, 6.28);
    const angle = fx.rand.range(0.17, 0.32);
    const strength = Math.min(1.25, Math.sqrt(fx.intensity));
    const appear = keys([0, 0.62], [0.09, 1], [0.7, 1], [0.8, 0.84], [0.88, 0.31], [0.93, 0], [1, 0]);
    const front = (u: number) => -1.22 + 2.44 * clamp01((u * 2 - 0.28) / (crossing * 1.18));
    fx.shape(bandedGecko, {
      name: 'lizard', size: u => size * appear(u), rot: angle, dur: 2,
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      alpha: flat ? 1 : fade(0.08, 0.3),
      p: { bars, breadth, curl, depth, phase, mist: front, ripple: ripple * calm * strength },
    });

    // The two outer currents frame the animal before the thin central veil crosses its spine.
    for (const side of [-1, 1, 0]) {
      const middle = side === 0;
      const start = middle ? 0.26 : side < 0 ? 0.11 : 0.19;
      const wave = fx.rand.range(0, 6.28);
      const height = side * spread + (middle ? 0.06 : 0);
      const drift = (u: number) => (u - 0.49) * 0.67 * calm;
      const grow = keys([0, 0], [0.23, 0.85], [0.48, 1], [0.69, 0.93], [1, 0]);
      const width = (middle ? 0.72 : 0.66) * size;
      const veil = (flat ? 0.116 : 0.23) * size * depth * strength;
      fx.shape(mirageWisp, {
        name: middle ? 'veil' : 'currents', at: start, dur: 1.5 + 0.34 * (crossing - 0.79),
        pos: u => [size * (drift(u) * Math.cos(angle) - height * Math.sin(angle)),
          size * (height * Math.cos(angle) + drift(u) * Math.sin(angle))],
        size: [u => width * grow(u), u => veil * grow(u) * (middle ? 0.72 : 1)], rot: angle,
        color: middle ? 'accent' : 'primary', color2: middle ? 'core' : 'accent',
        alpha: flat ? 1 : (middle ? 0.35 : 0.54), glow: 0.18,
        p: { phase: wave, curl: 0.26 + 4 * ripple, flow: calm },
      });
    }
    fx.sound('hiss', { at: 0.27, volume: 0.24, pitch: 0.84 });
  },
});
