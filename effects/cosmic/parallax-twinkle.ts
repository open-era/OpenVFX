import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { parallaxStars } from '../../shapes/parallax-stars.ts';

type Params = 'area' | 'count' | 'size' | 'drift' | 'depth' | 'twinkle' | 'rays';

function build(fx: Fx<Params>): void {
  const { area, count, size, drift, depth, twinkle, rays } = fx.p as Record<Params, number>;
  const calm = fx.reduced;
  const start = fx.rand.next();
  const pixel = fx.look.theme.pixel > 0;
  const weightScale = (pixel ? 1 : fx.look.solid > 0 ? 1.44 : 1.22) * Math.max(1, Math.sqrt(4 / area));
  const zStep = (1 - depth) * area * 0.48;
  // A shallow closed camera orbit keeps the three planes registered through the loop seam.
  const planes = [
    ['farStars', 'secondary', 1.55, 0.54, depth * depth, 0, -zStep * 1.35],
    ['middleStars', 'primary', 1, 0.83, depth, 0.26, 0],
    ['nearStars', 'accent', 0.56, 1.28, 1, 1, zStep * 0.9],
  ] as const;
  for (const [name, color, density, weight, travel, points, z] of planes) {
    const distance = calm ? 0 : drift * travel;
    fx.shape(parallaxStars, {
      name, size: area, pos: [0, 0, z], facing: 'upright', color, color2: 'primary', color3: 'core', glow: 0.58,
      p: {
        seed: 40 * fx.rand.next(), cells: density * Math.sqrt(count * fx.intensity) * (pixel ? 0.76 : 1),
        radius: size * weight * weightScale, rays: rays * points, twinkle: calm ? 0.09 : twinkle,
        shiftX: u => distance * Math.sin(TAU * (u + start)),
        shiftY: u => 0.26 * distance * Math.cos(TAU * (u + start)),
      },
      close: { p: { opening: keys([0, 1], [0.58, 0]) }, size: keys([0, 1], [0.6, 1], [0.72, 0]) },
    });
  }
  fx.sound('hit', { pitch: 1.8, volume: 0.04 });
}

export default defineEffect({
  id: 'cosmic.parallax-twinkle', title: 'Slow parallax stars', category: 'cosmic',
  use: 'Place behind a night scene for a slow drift through three depths of independently twinkling stars.',
  find: {
    en: ['slow parallax twinkling stars', 'layered starfield', 'drifting night sky', 'twinkling star background'],
    zh: ['缓慢视差星空', '闪烁的星星', '多层星空背景', '星光缓缓漂移'],
  },
  events: ['ambient.fireflies'], timing: 'loop', duration: 8, attack: 0, release: 0.55,
  extent: 4, extentMax: 7, kind: 'glints', objects: [],
  params: {
    area: { default: 4, min: 2, max: 7, about: 'Half-width of the star field in scene units.' },
    count: { default: 68, min: 28, max: 125, about: 'Approximate number of stars in the middle plane.' },
    size: { default: 0.019, min: 0.013, max: 0.025, about: 'Radius of a middle star relative to the field, with extra weight in small fields.' },
    drift: { default: 0.16, min: 0.05, max: 0.32, about: 'Sideways camera excursion as a fraction of the half-width.' },
    depth: { default: 0.4, min: 0.16, max: 0.74, about: 'Fraction of the camera motion carried into each deeper plane.' },
    twinkle: { default: 0.85, min: 0.15, max: 1, about: 'Contrast of each star’s independent brightness cycle.' },
    rays: { default: 1.15, min: 0.2, max: 1.7, about: 'Reach of the four points on bright stars.' },
  },
  variants: {
    deepSpace: { about: 'A dense field of tiny stars recedes far behind the nearest lights.', params: { count: 125, size: 0.015, depth: 0.18, rays: 0.42 } },
    winterSky: { about: 'Sparse cold stars throw prominent points across a dark winter sky.', colors: ['#93cfff', '#6884cb', '#d8faff'], params: { count: 32, size: 0.02, rays: 1.65, twinkle: 1 } },
    goldenHour: { about: 'Warm pinpricks move almost together in a quiet copper sky.', colors: ['#ec922f', '#c35b47', '#ffbd4f'], params: { count: 58, size: 0.022, drift: 0.06, depth: 0.7, twinkle: 0.28, rays: 0.35 } },
  },
  build, reduced: build,
});
