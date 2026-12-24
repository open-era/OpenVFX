import { defineEffect, keys, TAU } from '../../core/index.ts';
import { beadedLens, pendantShade, prismaticFootprint, refractedFan } from '../../shapes/dripping-lamp-spot.ts';

export default defineEffect({
  id: 'light.dripping-lamp-spot',
  title: 'Dripping lamp bends a spot of color',
  category: 'light',
  use: 'Place at the center of a floor light where water gathering under a pendant lamp deflects its beam.',
  find: {
    en: ['dripping lamp bends color spot', 'leaking pendant light', 'water droplet refracts spotlight', 'curved pool of colored light'],
    zh: ['滴水吊灯扭曲彩色光斑', '水滴折射灯光', '弯曲的彩色光束', '漏水的吊灯'],
  },
  events: ['objective'],
  timing: 'loop', duration: 2, release: 0.65,
  extent: 2.02, extentMax: 2.55, center: [0, 1.36],
  kind: 'lightcast', objects: ['lamp'], elemental: true,
  params: {
    height: { default: 2.25, min: 1.75, max: 2.72, about: 'Height of the glass above the pool of light.' },
    shade: { default: 0.91, min: 0.61, max: 1.13, about: 'Half width of the fluted lamp shade.' },
    radius: { default: 1.16, min: 0.78, max: 1.42, about: 'Width of the illuminated footprint and fan.' },
    bend: { default: 0.66, min: 0.2, max: 0.95, about: 'How far the growing drop bends the beam sideways.' },
    bead: { default: 0.19, min: 0.13, max: 0.26, about: 'Radius of each lens of water under the bulb.' },
    rays: { default: 4, min: 2, max: 7, about: 'Number of bright ribs in the refracted shaft.' },
    flight: { default: 0.51, min: 0.37, max: 0.69, about: 'Seconds a detached droplet takes to reach the floor in normal gravity.' },
  },
  variants: {
    honey: { about: 'A slow amber lamp sheds heavy drops over a broad puddle of gold.', speed: 0.74,
      colors: ['#ffbe32', '#b74a21', '#fff295'], params: { bead: 0.26, flight: 0.66, rays: 2, radius: 1.4 } },
    prism: { about: 'A tall gallery lamp casts a sharply hooked fan of spectral stripes.',
      colors: ['#32f6e6', '#6736cc', '#ff5486'], params: { height: 2.7, shade: 0.68, rays: 7, bend: 0.93 } },
    nightlight: { about: 'A low reading light with a small steady pool and fine drips.',
      params: { height: 1.76, shade: 0.72, radius: 0.8, bend: 0.23, bead: 0.14 }, parts: { beam: { opacity: 0.55 } } },
    candy: { about: 'A pastel sweet-shop lamp scatters striped candy-coloured spots across the floor.',
      colors: ['#ff55a8', '#9b4ce8', '#5cf7d6', '#fff7d1'], glow: 1.5,
      params: { height: 1.95, shade: 1.08, radius: 1.38, bend: 0.82, bead: 0.24, rays: 7, flight: 0.44 } },
  },
  build(fx) {
    const { height, shade, radius, bend, bead, rays, flight } = fx.p as Record<
      'height' | 'shade' | 'radius' | 'bend' | 'bead' | 'rays' | 'flight', number>;
    const phase = fx.rand.next() * TAU;
    const side = fx.rand.next() < 0.5 ? -1 : 1;
    const strength = fx.reduced ? 0.24 : 1;
    const flat = fx.look.solid > 0;
    const fan = radius * 0.9 + bend + 0.1;
    const lens = bead * (0.84 + 0.16 * Math.sqrt(fx.intensity));
    // The neck pinches off twice a cycle. The caustic springs back as the glass clears.
    const swell = keys([0, 0.28], [0.42, 0.85], [0.59, 1], [0.69, 0.08], [0.82, 0.15], [1, 0.28]);
    const focus = (u: number) => 0.48 + strength * (swell((2 * u) % 1) - 0.48);
    const shift = (u: number) => side * bend * (0.76 * focus(u) + 0.14 * strength * Math.sin(TAU * u + phase) - 0.14);
    const narrow = keys([0, 1], [0.46, 0]);
    const close = { size: keys([0, 1], [0.26, 0.97], [0.84, 0]) };
    fx.shape(refractedFan, {
      name: 'beam', size: [fan, height / 1.84], pos: [0, height / 2],
      color: 'primary', color2: 'accent', color3: 'core', glow: flat ? 0 : 0.46,
      p: { spread: 0.74 * radius / fan, throat: 0.27 * shade / fan, rays: Math.round(rays),
        offset: u => shift(u) / fan, focus, reach: 1 },
      close: { p: { reach: narrow }, size: keys([0, 1], [0.46, 1], [0.5, 0]) },
    });
    fx.shape(prismaticFootprint, {
      name: 'spot', space: 'ground', pos: u => [shift(u), 0],
      size: [radius, u => radius * (0.42 + 0.14 * focus(u))],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.32,
      p: { curl: u => side * bend * (0.15 + 0.56 * focus(u)), focus }, close,
    });
    fx.shape(pendantShade, {
      name: 'lamp', size: [shade, shade * 0.72], pos: [0, height + 0.31 * shade],
      color: 'secondary', color2: 'primary', color3: 'core',
      p: { facets: Math.round(rays) + 2 }, close,
    });
    fx.shape(beadedLens, {
      name: 'lens', pos: u => [shift(u) * 0.11, height - lens * (0.44 + 0.77 * focus(u))],
      size: [u => 1.32 * lens * (0.57 + 0.74 * focus(u)), u => 1.32 * lens * (0.59 + 0.96 * focus(u))],
      color: 'secondary', color2: 'accent', color3: 'core', close: { size: narrow },
    });
    if (!fx.reduced) {
      for (const at of [0.61, 1.61]) {
        const y = height - 2.1 * lens;
        fx.sprites({
          name: 'drips', at, sprite: 'drop', count: Math.max(1, Math.round(fx.intensity)),
          from: { shape: 'point', at: [shift(at / 2) * 0.11, y] }, life: flight, speed: [0, 0.14],
          gravity: 2 * y / (flight * flight), size: (flat ? 0.72 : 0.98) * lens, aspect: 1.38, rot: -Math.PI / 2,
          sizeOver: keys([0, 0.72], [0.15, 1], [0.93, 0.96], [1, 0]),
          color: ['accent', 'core', 'core'], glow: 0.48, close: { size: keys([0, 1], [0.32, 0]) },
        });
      }
    }
    fx.sound('portal', { loop: true, volume: 0.07, pitch: 0.8 });
    fx.sound('pop', { when: 'stop', volume: 0.15, pitch: 1.35 });
  },
});
