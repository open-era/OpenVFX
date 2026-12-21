import { defineEffect, ease, keys } from '../../core/index.ts';
import { clearingStars, partingMist } from '../../shapes/stars-through-haze.ts';

type Control = 'radius' | 'count' | 'size' | 'rays' | 'thickness' | 'clearTime' | 'twinkle';

export default defineEffect({
  id: 'cosmic.stars-through-haze',
  title: 'Stars emerge through haze',
  category: 'cosmic',
  use: 'Place over a patch of night sky when a break in the mist reveals the stars behind it.',
  find: {
    en: ['stars emerge through haze', 'mist parts to reveal stars', 'night sky clearing', 'stars shining through fog'],
    zh: ['星星从薄雾中浮现', '雾散星现', '夜空放晴', '星光穿透云雾'],
  },
  events: ['spawn'],
  timing: 'once',
  duration: 4,
  extent: 3.6,
  extentMax: 5,
  kind: 'fog',
  objects: [],
  params: {
    radius: { default: 3.6, min: 2.2, max: 5, about: 'Half the span of the clearing in world units.' },
    count: { default: 3.2, min: 2.2, max: 4.6, about: 'Star cells per radius in the bright foreground group.' },
    size: { default: 1, min: 0.75, max: 1.3, about: 'Diameter of star points and their soft halos.' },
    rays: { default: 1, min: 0.52, max: 1.25, about: 'Length of the four points on each bright star.' },
    thickness: { default: 1, min: 0.65, max: 1.4, about: 'Depth of the two banks of mist.' },
    clearTime: { default: 2.5, min: 1.6, max: 3.1, about: 'Seconds for the break to reach the outer stars.' },
    twinkle: { default: 0.8, min: 0.15, max: 1.3, about: 'Strength of the slow variation in starlight.' },
  },
  variants: {
    frost: {
      about: 'A crowded blue winter sky appears quickly through thin ice fog.',
      colors: ['#8bd5ff', '#3c63c2', '#bcffff', '#f7fdff'],
      params: { count: 4.4, clearTime: 1.7, thickness: 0.7, rays: 0.6 },
    },
    evening: {
      about: 'A few large golden stars appear in lingering rose mist at twilight.',
      colors: ['#ff926f', '#6f417f', '#ffda79', '#fff5dc'],
      params: { count: 2.3, clearTime: 2.95, size: 1.24, thickness: 1.3 },
    },
    quiet: {
      about: 'Only distant pinpricks remain in this slow clearing for a quiet background.',
      parts: { glints: { off: true } }, speed: 0.74, params: { twinkle: 0.18, count: 2.7, size: 1.2 },
    },
    crimson: {
      about: 'Two dark cloud banks split apart to expose a glowing crimson sky behind them.',
      colors: { primary: '#ff2218', secondary: '#a80f1a', accent: '#ff5a3a', core: '#ffd0a8' },
      parts: {
        haze: { colors: { secondary: '#20070e', primary: '#57101c', accent: '#ff3b2a' } },
        glints: { colors: { accent: '#ff4a34', primary: '#ff2218', core: '#ffd0a8' } },
      },
      params: { count: 4.6, size: 1.3, rays: 0.52, thickness: 1.15, clearTime: 2.3, twinkle: 0.5 },
      glow: 2.4,
    },
    bamboo: {
      about: 'Bamboo-green banks curl apart to uncover pale stars in the night sky overhead.',
      parts: {
        haze: { colors: { secondary: '#103a1d', primary: '#65a83a', accent: '#d4f078' } },
        stars: { colors: { secondary: '#8fb4e8', primary: '#e8f2ff', accent: '#d8ef9a' } },
        glints: { colors: { accent: '#f4f7ff', primary: '#9fc4f0', core: '#ffffff' } },
      },
      params: { thickness: 1.4, clearTime: 2.7, count: 3.3, rays: 0.9, size: 1.06 },
    },
  },
  build(fx) {
    const { radius, count, size, rays, thickness, clearTime, twinkle } = fx.p as Record<Control, number>;
    const phase = fx.rand.range(0.2, 6.2);
    const span = radius * Math.sqrt(fx.intensity);
    const flat = fx.look.solid > 0;
    const gap = (u: number) => -0.12 + 1.12 * ease.smooth(Math.min(1, u * fx.duration / clearTime));
    // Keep the projected sky fixed. Extinguish each star in place before retiring the empty quad.
    const retire = (u: number) => span * Math.min(1, Math.max(0, (0.97 - u) / 0.06));
    const shine = keys([0, 1], [0.73, 1], [0.9, 0]);
    const narrow = { phase, gap, twinkle: fx.reduced ? 0 : twinkle, shine };
    fx.shape(clearingStars, {
      name: 'stars', size: retire, color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.3,
      p: { ...narrow, cells: count * 2.35, weight: size * (flat ? 0.27 : 0.25), rays: 0.45 },
    });
    fx.shape(clearingStars, {
      name: 'glints', size: retire, color: 'accent', color2: 'primary', color3: 'core', glow: 0.56,
      p: { ...narrow, cells: count, weight: size * (flat ? 0.35 : 0.31), rays },
    });
    fx.shape(partingMist, {
      name: 'haze', size: retire, color: 'secondary', color2: 'primary', color3: 'accent',
      p: { phase, gap, thickness, cover: keys([0, 0], [0.09, 1], [0.45, 1], [0.77, 0]) },
    });
    fx.sound('wind', { volume: 0.16 });
  },
});
