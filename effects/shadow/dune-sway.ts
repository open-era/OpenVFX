import { defineEffect, keys } from '../../core/index.ts';
import { duneSway } from '../../shapes/dune-sway.ts';

export default defineEffect({
  id: 'shadow.dune-sway',
  title: 'Swinging palm shadows on a dune slope',
  category: 'shadow',
  use: 'Place at the foot of a sunlit dune to cast swaying palm shadows across its rippled face.',
  find: {
    en: ['swinging shadows on dune slope', 'palm frond shadows on sand', 'swaying desert shade', 'oasis dune shadow'],
    zh: ['沙丘斜坡上摇摆的阴影', '沙地上的棕榈叶影', '绿洲树影摇曳'],
  },
  events: ['ambient.dust'],
  timing: 'loop', duration: 4, release: 0.76,
  extent: 3.4, extentMax: 4.6,
  kind: 'sweep', objects: ['dune', 'ripples'],
  params: {
    radius: { default: 3.4, min: 2.3, max: 4.6, about: 'Half-width of the sand patch in world units.' },
    rise: { default: 1, min: 0.61, max: 1.32, about: 'Height of the steep crest above the slip face.' },
    ridges: { default: 7, min: 4, max: 11, about: 'Wind ripples per half-width of sand.' },
    swing: { default: 0.24, min: 0.07, max: 0.38, about: 'Angular sweep of the shadows in radians to either side.' },
    breadth: { default: 1, min: 0.68, max: 1.4, about: 'Spread of the leaflets on each shadow.' },
    reach: { default: 1, min: 0.7, max: 1.22, about: 'Cast length of the fronds relative to the dune.' },
    gust: { default: 0.24, min: 0.05, max: 0.58, about: 'Strength of the second, faster tug on the leaves each cycle.' },
  },
  variants: {
    sunset: { about: 'Long, broad fronds rock slowly over a copper ridge at sunset.',
      colors: ['#e8914a', '#702d41', '#ffd483'], speed: 0.65, params: { reach: 1.22, breadth: 1.34, ridges: 4 } },
    moonlit: { about: 'Short shadows barely stir on a steep silver dune at night.',
      colors: ['#7a93c5', '#22274f', '#c5e7ff'], params: { swing: 0.08, rise: 1.3, reach: 0.78 } },
    squall: { about: 'A sharp gust whips narrow shadows over low, finely rippled sand.',
      speed: 1.5, params: { swing: 0.37, gust: 0.52, rise: 0.7, ridges: 10, breadth: 0.75 } },
  },
  build(fx) {
    const { radius, rise, ridges, swing, breadth, reach, gust } = fx.p as Record<
      'radius' | 'rise' | 'ridges' | 'swing' | 'breadth' | 'reach' | 'gust', number>;
    const size = radius * Math.sqrt(fx.intensity);
    const close = { size: keys([0, 1], [0.26, 0.86], [0.68, 0.11], [0.85, 0]) };
    const p = { rise, ridges, phase: fx.rand.angle(), swing: swing * (fx.reduced ? 0.13 : 1), breadth, reach, gust };
    fx.shape(duneSway, {
      name: 'dune', space: 'ground', size, close, glow: 0,
      color: fx.recoloured('dune') ? 'primary' : 'gold', color2: 'secondary', color3: 'accent', p: { ...p, layer: 0 },
    });
    fx.shape(duneSway, {
      name: 'ripples', space: 'ground', size, close, glow: 0,
      color: fx.recoloured('ripples') ? 'accent' : 'gold', color2: 'secondary', color3: 'core', p: { ...p, layer: 1 },
    });
    fx.shape(duneSway, {
      name: 'shadows', space: 'ground', size, close, glow: 0,
      color: 'dark', color2: 'secondary', p: { ...p, layer: 2, shade: fx.look.solid > 0 ? 1 : 0.86 },
    });
    fx.sound('whoosh', { loop: true, pitch: 0.65, volume: 0.08 + 0.16*gust });
  },
});
