import { defineEffect, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { stripedBeetle } from '../../shapes/insect-stripe-noise.ts';

type Controls = 'radius' | 'breadth' | 'bars' | 'coverage' | 'grain' | 'contrast' | 'rate';

function beetle(calm: boolean) {
  return function build(fx: Fx<Controls>) {
    const { radius, breadth, bars, coverage, grain, contrast, rate } = fx.p as Record<Controls, number>;
    const salt = 43 * fx.rand.next();
    const start = TAU * fx.rand.next();
    const cycles = calm ? 1 : Math.round(rate);
    const size = radius * Math.sqrt(fx.intensity);
    const pose = {
      space: 'ground' as const, size, rot: -0.23 + 0.1 * (fx.rand.next() - 0.5),
      close: { size: (u: number) => Math.max(0, 1 - u * 1.25) ** 2 },
    };
    fx.shape(stripedBeetle, {
      ...pose, name: 'legs', color: 'secondary', color2: 'accent',
      p: { pass: 0, breadth, wobble: u => (calm ? 0 : Math.sin(TAU * u + start)) },
    });
    fx.shape(stripedBeetle, {
      ...pose, name: 'shell', color: 'secondary', color2: 'accent', color3: 'core',
      p: { pass: 1, breadth },
    });
    fx.shape(stripedBeetle, {
      ...pose, name: 'stripes', color: 'primary', color2: 'accent', color3: 'core',
      p: { pass: 2, breadth, bars: Math.round(bars), coverage, grain, salt,
        contrast: contrast * (calm ? 0.64 : 1),
        phase: u => start + TAU * cycles * u,
        drift: u => start - TAU * (cycles + 1) * u },
    });
    fx.sound('hit', { volume: 0.08, pitch: 1.7 });
  };
}

export default defineEffect({
  id: 'nature.insect-stripe-noise',
  title: 'Subtle noise across insect stripes',
  category: 'nature',
  use: 'Place at the centre of a resting beetle to let fine grain flicker only inside its curved markings.',
  find: {
    en: ['subtle noise across insect stripes', 'beetle stripe grain', 'speckled wing cases', 'insect markings shimmer'],
    zh: ['昆虫条纹上的细微噪点', '甲虫斑纹', '鞘翅颗粒微闪'],
  },
  events: ['buff.defense'],
  timing: 'loop', duration: 3, release: 0.48,
  extent: 1.75, extentMax: 2.45,
  kind: 'figure', objects: ['legs', 'shell'],
  params: {
    radius: { default: 1.55, min: 1.05, max: 2.1, about: 'Half span of the beetle including its antennae.' },
    breadth: { default: 0.48, min: 0.39, max: 0.56, about: 'Width of the wing cases relative to the body length.' },
    bars: { default: 4, min: 3, max: 6, about: 'Number of paired bars on the shell.' },
    coverage: { default: 0.53, min: 0.35, max: 0.72, about: 'Fraction of each stripe interval occupied by pigment.' },
    grain: { default: 0.019, min: 0.011, max: 0.035, about: 'Width of one reflective scale relative to the radius.' },
    contrast: { default: 0.39, min: 0.16, max: 0.72, about: 'Variation in brightness between neighbouring scales.' },
    rate: { default: 5, min: 2, max: 8, about: 'Reflectance cycles in each three-second loop.' },
  },
  variants: {
    hornet: { about: 'A slender insect with three broad amber markings.', colors: ['#ffbe35', '#392436', '#ec7728'], params: { bars: 3, breadth: 0.4, coverage: 0.66 } },
    jewel: { about: 'A broad green jewel beetle with close, finely stippled bars.', colors: ['#6bffca', '#18334c', '#13957b'], params: { bars: 6, breadth: 0.55, grain: 0.014, contrast: 0.53 } },
    mottled: { about: 'Coarser flecks turn over slowly in narrow rose bands.', colors: ['#ffadc5', '#462152', '#b35991'], params: { grain: 0.034, rate: 2, coverage: 0.41, contrast: 0.66 } },
  },
  build: beetle(false), reduced: beetle(true),
});
