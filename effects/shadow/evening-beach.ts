import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { beachSun, beachShore, beachPalm } from '../../shapes/evening-beach.ts';

export default defineEffect({
  id: 'shadow.evening-beach', title: 'Shrinking beach shadows', category: 'shadow',
  use: 'Centre on a beach at dusk to draw long palm shadows back across the sand as the last sunlight slips away.',
  find: {
    en: ['shrinking shadows across evening beach', 'palm tree shadows shortening', 'receding shade on sand', 'sunset shoreline time lapse'],
    zh: ['傍晚沙滩上缩短的影子', '椰树影子收缩', '夕阳下的海滩', '海岸日落延时'],
  },
  kind: 'shadow', objects: ['sun', 'sand', 'surf', 'palms'], events: ['level.start'],
  timing: 'once', duration: 4.8, extent: 3.4, extentMax: 4.6,
  params: {
    radius: { default: 3.4, min: 2.2, max: 4.6, about: 'Half span of the beach in world units.' },
    count: { default: 2, min: 1, max: 3, about: 'Number of palms casting separate shadows.' },
    reach: { default: 0.52, min: 0.31, max: 0.57, about: 'Opening length of the tallest shadow in beach radii.' },
    retreat: { default: 0.69, min: 0.39, max: 0.78, about: 'Share of the play spent drawing the shadows back to the roots.' },
    crown: { default: 1, min: 0.72, max: 1.13, about: 'Spread of the frond fans and their projected silhouettes.' },
    bend: { default: 0.13, min: 0.04, max: 0.18, about: 'Seaward lean of the curved trunks in beach radii.' },
    sun: { default: 0.21, min: 0.13, max: 0.28, about: 'Radius of the sinking sun relative to the beach.' },
    tide: { default: 0.033, min: 0.012, max: 0.059, about: 'Distance the foam line travels over wet sand.' },
  },
  variants: {
    afterglow: { about: 'One wide palm reaches across copper sand under a large red sun.',
      colors: ['#ffac5d', '#512454', '#ff5352', '#ffedb0'], params: { count: 1, sun: 0.28, crown: 1.13, bend: 0.18, reach: 0.57 } },
    lagoon: { about: 'Three compact palms fringe turquoise breakers as the tide rolls high.',
      colors: ['#ffdca1', '#184666', '#37d8c6', '#fffae1'], params: { count: 3, crown: 0.8, tide: 0.059, reach: 0.4, retreat: 0.48 } },
    moonlit: { about: 'A small silver disc casts slow blue shadows along a quiet shore.',
      colors: ['#92b3e5', '#30275e', '#75d7ff', '#ebfaff'], speed: 0.73, params: { sun: 0.135, bend: 0.05, tide: 0.014, retreat: 0.78 } },
    harvestMoon: { about: 'Three leaning palms sweep long golden shadows across a calm moonlit shore.',
      colors: ['#d8cf9c', '#26264c', '#ffeaa8', '#f8f6e8'], speed: 0.6,
      params: { count: 3, reach: 0.57, retreat: 0.78, crown: 1.13, bend: 0.18, sun: 0.13, tide: 0.012 } },
  },
  build(fx) {
    const { radius, count, reach, retreat, crown, bend, sun, tide } = fx.p as Record<
      'radius' | 'count' | 'reach' | 'retreat' | 'crown' | 'bend' | 'sun' | 'tide', number>;
    const n = Math.round(count);
    const phase = fx.rand.range(0, 6.28);
    const span = radius * Math.sqrt(fx.intensity);
    const size = (u: number) => span * ease.outCubic(clamp01(u / 0.13)) * ease.smooth(clamp01((0.968 - u) / 0.16));
    const dusk = (u: number) => (fx.reduced ? 0.24 : 0) + (fx.reduced ? 0.42 : 1) * ease.smooth(clamp01((u - 0.09) / retreat));
    const time = (u: number) => phase + u * (fx.reduced ? 1.6 : 12.6);
    const horizon = { size, glow: 0, color2: 'secondary', color3: 'accent' } as const;
    fx.shape(beachSun, { size, name: 'sun', color: 'accent', color2: 'core', color3: 'secondary', glow: 0,
      p: { radius: sun, dusk } });
    fx.shape(beachShore, { ...horizon, name: 'sand', color: fx.recoloured('sand') ? 'primary' : 'gold',
      p: { phase, tide, time, dusk } });
    fx.shape(beachShore, { ...horizon, name: 'surf', color: 'primary', color3: 'core',
      p: { phase, tide, time, dusk, sea: 1 } });
    const trees = Array.from({ length: n }, (_, i) => ({
      x: (n === 1 ? -0.23 : -0.46 + i * (n === 2 ? 0.72 : 0.465)) + fx.rand.range(-0.018, 0.018),
      y: -0.105 - i * 0.041 + fx.rand.range(-0.013, 0.013),
      height: (1 - 0.17 * i) * fx.rand.range(0.95, 1.025),
      lean: bend * (n === 3 ? [0.54, 0.38, -0.24][i]! : i === 0 ? 1 : -0.57),
      fan: crown * (n === 3 ? 0.83 : 1) * fx.rand.range(0.93, 1.04),
    }));
    for (const tree of trees) {
      const length = (u: number) => reach * tree.height * (1 - 0.84 * dusk(u));
      fx.shape(beachPalm, { ...horizon, name: 'shadows', color: 'secondary', color2: 'primary',
        p: { ...tree, cast: 1, length, dusk } });
    }
    for (const tree of trees) {
      fx.shape(beachPalm, { ...horizon, name: 'palms', color: 'secondary', color2: 'primary',
        p: { ...tree, length: 0.61 * tree.height, dusk } });
    }
    fx.sound('sweep', { volume: 0.16 });
  },
});
