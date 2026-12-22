import { defineEffect } from '../../core/index.ts';
import { leafGobo, leafMist } from '../../shapes/rippling-leaf-projections.ts';

// Projector coordinates: centre, inclination, magnification. Alternate depths so
// even a small canopy keeps some silhouettes in front of the drifting veil.
const canopy = [
  [-0.39, 0.27, -0.56, 0.33], [0.08, 0.025, 0.54, 0.43],
  [0.47, -0.24, 2.54, 0.28], [-0.32, -0.31, 2.83, 0.32],
  [0.28, 0.44, -0.34, 0.26], [-0.05, 0.52, 1.87, 0.22],
  [-0.62, -0.05, 2.06, 0.22], [0.58, 0.16, -1.92, 0.23],
  [0.08, -0.51, -0.54, 0.23], [-0.58, -0.4, -0.76, 0.19],
] as const;

export default defineEffect({
  id: 'light.rippling-leaf-projections', category: 'light', title: 'Rippling leaf projections in fog',
  use: 'Place in a shaft of light under trees to cast wavering leaf silhouettes through a bank of mist.',
  find: {
    en: ['rippling leaf projections in fog', 'leaf shadows in mist', 'wavering foliage gobo', 'dappled canopy light in haze'],
    zh: ['雾中摇曳的树叶投影', '薄雾中的斑驳树影', '林间雾光', '波动的叶影'],
  },
  events: ['weather.fog'], kind: 'lightcast', objects: [], elemental: true,
  timing: 'loop', duration: 4, release: 0.65, extent: 3.3, extentMax: 4.6,
  params: {
    radius: { default: 3, min: 1.9, max: 4, about: 'Half-width of the illuminated fog bank.' },
    count: { default: 7, min: 4, max: 10, about: 'Number of projected leaf silhouettes.' },
    leafSize: { default: 1, min: 0.72, max: 1.19, about: 'Magnification of the canopy pattern.' },
    breadth: { default: 0.36, min: 0.22, max: 0.49, about: 'Width of each blade relative to its length.' },
    ripple: { default: 0.105, min: 0.025, max: 0.19, about: 'Bending of the silhouettes along each passing wave.' },
    drift: { default: 0.16, min: 0.045, max: 0.29, about: 'Travel of the fog and sway of the canopy.' },
    fog: { default: 0.78, min: 0.48, max: 1, about: 'Thickness of the backlit mist and its nearer folds.' },
    slant: { default: 0.46, min: -0.8, max: 0.9, about: 'Slope of the light shafts crossing the mist.' },
  },
  variants: {
    dawn: { about: 'Wide amber leaves drift through dense fog at first light.', colors: ['#f0a253', '#703858', '#ffe599'], params: { fog: 1, breadth: 0.48, count: 5, slant: -0.7 }, speed: 0.74 },
    willow: { about: 'A breeze sends quick ripples through a screen of narrow green leaves.', colors: ['#65c59c', '#174b54', '#d7f491'], params: { count: 10, breadth: 0.22, ripple: 0.17, drift: 0.26 }, speed: 1.35 },
    moonlit: { about: 'A few large silhouettes hang in a still patch of blue moonlight.', colors: ['#669ad9', '#232956', '#b7eaff'], params: { count: 4, leafSize: 1.18, ripple: 0.04, fog: 0.55, drift: 0.06 }, scale: 0.82 },
  },
  build(fx) {
    const { radius, count, leafSize, breadth, ripple, drift, fog, slant } = fx.p as Record<
      'radius' | 'count' | 'leafSize' | 'breadth' | 'ripple' | 'drift' | 'fog' | 'slant', number>;
    const radiusNow = radius * Math.sqrt(fx.intensity);
    const phase = fx.rand.next() * Math.PI * 2;
    const motion = fx.reduced ? 0.14 : 1;
    const wave = (u: number) => phase + (fx.reduced ? 0.18 * Math.sin(2 * Math.PI * u) : 2 * Math.PI * u);
    const close = { size: (u: number) => Math.max(0, 1 - 1.12 * u) ** 1.6 };
    const mist = { wave, drift: drift * motion, depth: fog, slant };
    fx.shape(leafMist, {
      name: 'fog', size: radiusNow, pos: [0, 0, -0.32 * radiusNow], facing: 'upright',
      color: 'secondary', color2: 'primary', color3: 'accent',
      p: mist, glow: 0.15, close,
    });
    const n = Math.min(canopy.length, Math.max(2, Math.round(count * Math.sqrt(fx.intensity))));
    for (let j = 0; j < n; j++) {
      const far = j < Math.ceil(n / 2);
      const i = far ? j * 2 : (j - Math.ceil(n / 2)) * 2 + 1;
      if (i === 1) {
        fx.shape(leafMist, {
          name: 'wisps', size: radiusNow, pos: [0, 0, 0.14 * radiusNow], facing: 'upright',
          color: 'accent', color2: 'primary', color3: 'core',
          p: { ...mist, front: 1, depth: fog * 0.57 }, close,
        });
      }
      const [x, y, angle, size] = canopy[i]!;
      const a = angle + (fx.rand.next() - 0.5) * 0.35;
      const lag = 4.7 * x + 2 * y;
      const sway = drift * motion * (far ? 0.22 : 0.36);
      const turn = (u: number) => wave(u) - lag;
      const zPlane = far ? -0.22 + (i / canopy.length) * 0.18 : 0.28 + (i / canopy.length) * 0.24;
      fx.shape(leafGobo, {
        name: far ? 'farShadows' : 'leafShadows',
        size: size * radiusNow * leafSize * (0.94 + 0.12 * fx.rand.next()),
        facing: 'upright',
        pos: u => [
          radiusNow * (x + sway * Math.cos(turn(u))),
          radiusNow * (y + sway * 0.61 * Math.sin(turn(u))),
          radiusNow * (zPlane + sway * 0.25 * Math.sin(turn(u) + 0.7)),
        ],
        rot: u => a + 2.6 * sway * Math.sin(turn(u)),
        color: 'secondary', color2: far ? 'primary' : 'secondary', color3: far ? 'accent' : 'core',
        p: { wave: turn, bend: ripple * motion, breadth, curl: (fx.rand.next() - 0.5) * 0.23,
          focus: far ? 0.94 : 0.18, veil: far ? 0.18 : 0 },
        close: { size: u => Math.max(0, 1 - 3.1 * u) ** 1.5 },
      });
    }
    fx.sound('rain', { loop: true, volume: 0.09 * fog });
  },
});
