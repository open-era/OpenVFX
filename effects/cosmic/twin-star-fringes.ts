import { defineEffect, keys, TAU } from '../../core/index.ts';
import { splitStarlight } from '../../shapes/split-starlight.ts';

type Params = 'spacing' | 'slope' | 'radius' | 'fringe' | 'waist' | 'twinkle' | 'count' | 'drift';

export default defineEffect({
  id: 'cosmic.twin-star-fringes', title: 'Twin stars with colour fringes', category: 'cosmic',
  use: 'Place the anchor between two stars to mark a binary system or a pair of lights seen through a prism.',
  find: {
    en: ['twin stars with colour fringes', 'two stars with color fringes', 'binary star sparkle', 'chromatic aberration on twin stars', 'split spectrum glints'],
    zh: ['带彩边的双星', '两颗闪烁的星星', '双星色散', '棱镜星光', '星芒色差'],
  },
  events: ['ambient.fireflies'], kind: 'glints', objects: [], elemental: true,
  timing: 'loop', duration: 3, attack: 0, release: 0.55, extent: 1.85, extentMax: 2.5,
  params: {
    spacing: { default: 0.79, min: 0.65, max: 1.08, about: 'Distance from the midpoint to each star along the horizontal axis.' },
    slope: { default: 0.48, min: -0.7, max: 0.85, about: 'Rise of the line through the pair per unit of horizontal separation.' },
    radius: { default: 0.91, min: 0.62, max: 1.16, about: 'Length of the tallest diffraction spike at full brightness.' },
    fringe: { default: 0.083, min: 0.035, max: 0.13, about: 'Sideways separation of each spectral image from the centre, in star radii.' },
    waist: { default: 0.39, min: 0.26, max: 0.55, about: 'Fullness of the curved shoulders where the four rays meet.' },
    twinkle: { default: 0.36, min: 0.08, max: 0.53, about: 'Fraction of the ray length lost between alternating peaks.' },
    count: { default: 18, min: 6, max: 38, about: 'Number of grains of stardust shed by each star per second.' },
    drift: { default: 0.61, min: 0.24, max: 0.9, about: 'Outward speed of the fastest grains in units per second.' },
  },
  variants: {
    prism: { about: 'Broad magenta and turquoise edges split away from brilliant white centres.', colors: ['#ffe789', '#ff3980', '#00edff', '#ffffff'], params: { fringe: 0.126, waist: 0.53, slope: -0.56 } },
    emberPair: { about: 'A close pair of amber stars sheds a dense shower of copper dust.', colors: ['#ffb433', '#fa4726', '#ffdd68'], params: { spacing: 0.67, radius: 0.78, count: 36, drift: 0.89, twinkle: 0.51 } },
    distant: { about: 'Two fine, widely separated points shimmer slowly on the horizon.', speed: 0.66, params: { slope: 0.06, spacing: 1.02, radius: 0.65, count: 8, waist: 0.29, twinkle: 0.14 } },
  },
  build(fx) {
    const { spacing, slope, radius, fringe, waist, twinkle, count, drift } = fx.p as Record<Params, number>;
    const phase = fx.rand.next();
    const tilt = (fx.rand.next() - 0.5) * 0.28;
    const k = Math.sqrt(fx.intensity);
    const grain = 1 / Math.sqrt(fx.look.chunk);
    const close = { size: keys([0, 1], [0.18, 0.94], [0.72, 0]) };
    for (const side of [-1, 1]) {
      const x = side * spacing * k;
      const y = x * slope;
      const z = side * spacing * 0.39 * k;
      const r = radius * k * (1 - side * 0.07);
      const beat = (u: number) => 0.5 + 0.5 * side * Math.cos(TAU * (u + phase));
      const size = (u: number) => r * (1 - twinkle * (fx.reduced ? 0.18 : 1) * (1 - beat(u) ** 2));
      const rot = (u: number) => tilt + side * 0.09 + (fx.reduced ? 0 : 0.16 * Math.sin(TAU * (u + phase)));
      // The dust fills two distinct spheres; the diffraction pattern is an image at each projected centre.
      fx.sprites({
        name: 'stardust', sprite: 'mote', rate: count * fx.intensity, life: [0.65, 1],
        from: { shape: 'disc', at: [x, y], r: 0.51 * r },
        flight: { from3d: { shape: 'sphere', at: [x, y, z], r: 0.51 * r } },
        speed: [0.32 * drift * k, drift * k], drag: 1.6, size: [0.04 * grain, 0.085 * grain],
        sizeOver: keys([0, 0], [0.25, 1], [0.5, 0.78], [1, 0]), color: ['primary', 'accent', 'secondary'],
        glow: 0.68, close: { size: keys([0, 1], [0.3, 0]) },
      });
      fx.shape(splitStarlight, {
        name: 'fringes', pos: [x, y], size, rot, color: 'secondary', color2: 'accent', color3: 'primary',
        p: { split: u => fringe * (0.82 + 0.32 * beat(u)), waist }, glow: 0.32, close,
      });
      fx.shape(splitStarlight, {
        name: 'rays', pos: [x, y], size: u => 0.86 * size(u), rot, color: 'primary', color2: 'primary', color3: 'primary',
        p: { split: 0, waist: waist * 0.73 }, glow: 0.54, close,
      });
      fx.shape(splitStarlight, {
        name: 'hearts', pos: [x, y], size: u => 0.57 * size(u), rot, color: 'core', color2: 'core', color3: 'core',
        p: { split: 0, waist: waist * 0.62 }, glow: 0.8, close,
      });
    }
    fx.sound('hit', { pitch: 1.95, volume: 0.04 });
  },
});
