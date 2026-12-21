import { defineEffect, fade } from '../../core/index.ts';
import { alpineNight, silverCloud, silverPeaks, silverStars } from '../../shapes/silver-galaxy-rise.ts';

export default defineEffect({
  id: 'cosmic.silver-galaxy-rise',
  title: 'Silver galaxy rise',
  category: 'cosmic',
  use: 'Centre on a mountain pass at nightfall to reveal the Milky Way climbing above its peaks.',
  find: {
    en: ['silver galaxy rising over mountains', 'Milky Way above snowy peaks', 'galactic band rising behind a ridge', 'alpine night sky time lapse'],
    zh: ['银色银河升起在群山之上', '雪峰上的银河', '山脊星空延时', '银河升起'],
  },
  events: ['level.start'],
  timing: 'once', duration: 5, extent: 4, extentMax: 5,
  kind: 'sky', objects: ['mountains', 'nightSky'],
  params: {
    radius: { default: 4, min: 2.8, max: 5, about: 'Half span of the mountain vista.' },
    tilt: { default: 0.48, min: -0.6, max: 0.8, about: 'Slope of the star belt across the pass.' },
    breadth: { default: 0.24, min: 0.15, max: 0.38, about: 'Spread of the two luminous banks around the dust lane.' },
    rise: { default: 0.76, min: 0.49, max: 0.94, about: 'Vertical travel from behind the ridge in sky radii.' },
    height: { default: 0.39, min: 0.27, max: 0.51, about: 'Height of the highest summits above the valley.' },
    count: { default: 32, min: 18, max: 44, about: 'Number of star cells along a sky radius.' },
    twinkle: { default: 3, min: 1, max: 5, about: 'Number of scintillation cycles during the climb.' },
  },
  variants: {
    highPass: { about: 'A steep thread of stars rises between tall crags.', params: { tilt: 0.79, height: 0.51, breadth: 0.16, count: 42 } },
    winter: { about: 'A broad pale belt hangs low in the long winter night.', speed: 0.72, saturation: 0.3, params: { breadth: 0.36, tilt: 0.04, rise: 0.57, twinkle: 1.3 } },
    westward: { about: 'A violet arm leans west over a low mountain range.', hue: 65, params: { height: 0.28, tilt: -0.54, rise: 0.9, count: 23 } },
  },
  build(fx) {
    const { radius, tilt, breadth, rise, height, count, twinkle } = fx.p as Record<'radius' | 'tilt' | 'breadth' | 'rise' | 'height' | 'count' | 'twinkle', number>;
    const grain = fx.rand.range(0.01, 0.99);
    const size = radius * Math.sqrt(fx.intensity);
    const quiet = fx.reduced;
    const altitude = (u: number) => {
      const t = Math.min(1, u / 0.88);
      const lift = t * t * (3 - 2 * t);
      return -0.38 + rise * (quiet ? 0.61 + 0.12 * lift : lift);
    };
    // Flat looks close the entire vista together, without a last-frame disc.
    const edge = fade(0.12, 0.23);
    const common = {
      size: (u: number) => size * (fx.look.solid > 0 ? edge(u) : 1),
      dur: 5, alpha: edge,
    };
    fx.shape(alpineNight, {
      ...common, name: 'nightSky', color: 'secondary', color2: 'primary', color3: 'accent',
      p: { palette: fx.recoloured('nightSky') ? 1 : 0, horizon: u => 0.1 + 0.28 * Math.exp(-8 * (altitude(u) + 0.28) ** 2) },
    });
    fx.shape(silverCloud, {
      ...common, name: 'starCloud', color: 'secondary', color2: 'primary', color3: 'core',
      p: { grain, tilt, altitude, breadth, silver: fx.recoloured('starCloud') ? 0 : 0.88 }, glow: 0.32,
    });
    fx.shape(silverStars, {
      ...common, name: 'stars', color: 'accent', color2: 'core', color3: 'core', glow: 0.55,
      p: { grain, tilt, altitude, breadth, count, phase: u => u * twinkle * (quiet ? 0.8 : 2 * Math.PI) },
    });
    fx.shape(silverPeaks, {
      ...common, name: 'mountains', color: 'secondary', color2: 'primary', color3: 'core',
      p: { grain, height, palette: fx.recoloured('mountains') ? 1 : 0 },
    });
    fx.sound('hit', { at: 0.95, volume: 0.09, pitch: 0.5 });
  },
});
