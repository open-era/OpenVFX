import { defineEffect, keys, TAU } from '../../core/index.ts';
import { polarGlobe, polarVeil } from '../../shapes/polar-haze.ts';

export default defineEffect({
  id: 'cosmic.polar-haze', title: 'Wobbling polar haze', category: 'cosmic',
  use: 'Place at the centre of a planet to roll luminous haze over its pole, hiding the globe when the map supplies one.',
  find: {
    en: ['wobbling haze around planetary pole', 'wavering atmospheric cap', 'polar mist on a gas giant', 'shimmering planetary limb', 'rippling polar atmosphere'],
    zh: ['行星极地雾霭', '星球极点上空晃动的薄雾', '行星大气光晕', '气态巨行星极冠', '极地雾气波动'],
  },
  events: ['objective'], kind: 'vapour', objects: ['planet'], elemental: true,
  timing: 'loop', duration: 4, release: 0.68, extent: 2.4, extentMax: 3.3,
  params: {
    radius: { default: 1.48, min: 1, max: 1.9, about: 'Radius of the globe in world units.' },
    tilt: { default: -0.26, min: -0.86, max: 0.86, about: 'Turn of the polar axis from vertical in radians.' },
    span: { default: 1.02, min: 0.63, max: 1.24, about: 'Angular reach of the mist on either side of the pole in radians.' },
    height: { default: 0.33, min: 0.2, max: 0.41, about: 'Height of the atmospheric cap as a fraction of the radius.' },
    wobble: { default: 0.11, min: 0.025, max: 0.17, about: 'Excursion of the rolling crests in planet radii.' },
    folds: { default: 7, min: 3, max: 11, about: 'Number of waves around a full circumference.' },
    bands: { default: 5, min: 2, max: 8, about: 'Number of broad weather belts between the poles.' },
    rate: { default: 6, min: 3, max: 10, about: 'Puffs shed per second from each sector of the polar cloud.' },
  },
  variants: {
    iceGiant: { about: 'A wide, quiet blue mantle drifts over a tipped ice giant.',
      colors: ['#53d6f2', '#32479e', '#8dffca', '#ebffff'], speed: 0.65, params: { tilt: 0.62, span: 1.2, wobble: 0.05, folds: 4 } },
    stormCrown: { about: 'Short, fast copper waves churn above a banded storm world.',
      colors: ['#ff9648', '#862c59', '#ffce65', '#fff8c6'], speed: 1.28, params: { height: 0.4, wobble: 0.16, folds: 10, bands: 7, rate: 9 } },
    thinAir: { about: 'A narrow wisp of violet gas clings to a small moon.',
      colors: ['#be8aed', '#61469b', '#fa8be0'], params: { radius: 1.12, span: 0.72, height: 0.22, rate: 3, bands: 2, tilt: -0.68 } },
  },
  build(fx) {
    const { radius, tilt, span, height, wobble, folds, bands, rate } = fx.p as Record<
      'radius' | 'tilt' | 'span' | 'height' | 'wobble' | 'folds' | 'bands' | 'rate', number>;
    const r = radius * Math.sqrt(fx.intensity);
    const phase = fx.rand.range(0, TAU);
    const time = (u: number) => fx.reduced ? 0.16 * Math.sin(TAU * u) : TAU * u;
    const close = { size: keys([0, 1], [0.18, 0.94], [0.56, 0.29], [0.74, 0.045], [0.83, 0], [1, 0]) };
    const sway = fx.reduced ? wobble * 0.3 : wobble;

    // Tip a latitude circle toward the viewer. The far side peeks above the limb;
    // the near side crosses the sunlit face, in front of the weather belts.
    const c = Math.cos(tilt), s = Math.sin(tilt);
    for (let i = 0; i < 10; i++) {
      if (i === 5) {
        fx.shape(polarGlobe, { name: 'planet', size: 1.08 * r, color: 'secondary', color2: 'primary', color3: 'accent',
          p: { phase, bands, turn: time, tilt }, glow: 0, close });
        fx.shape(polarVeil, { name: 'veil', size: 1.7 * r, color: 'primary', color2: 'accent', color3: 'core',
          p: { phase, time, height, span, folds, wobble: sway, tilt }, glow: 0.45, close });
      }
      const a = TAU * (i + 0.5) / 10;
      const colatitude = 0.42 * span;
      const shell = r * (1 + height * 0.55);
      const x = shell * Math.sin(colatitude) * Math.cos(a);
      const depth = -shell * Math.sin(colatitude) * Math.sin(a);
      const up = shell * Math.cos(colatitude);
      const y = up * 0.954 - depth * 0.3;
      const z = up * 0.3 + depth * 0.954;
      const size = r * height * (fx.look.solid > 0 ? 0.21 : 0.53);
      fx.field({ name: 'mist', sprite: 'puff', rate: rate * fx.intensity, life: 1,
        from3d: { shape: 'sphere', at: [x * c - y * s, x * s + y * c, z], r: 0.085 * r },
        speed: [0.18 * sway * r, sway * r], drag: 1, size: [0.56 * size, size],
        sizeOver: u => Math.sin(Math.PI * u), alphaOver: u => Math.sin(Math.PI * u),
        alpha: fx.look.solid > 0 ? 0.85 : 0.36, color: ['primary', 'accent', 'secondary'], glow: 0.31,
        close: { size: keys([0, 1], [0.3, 0], [1, 0]) } });
    }
    fx.sound('charge', { loop: true, volume: 0.09, pitch: 0.62 });
  },
});
