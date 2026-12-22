import { defineEffect, keys } from '../../core/index.ts';
import { lampProjection } from '../../shapes/clay-lamp-projection.ts';

export default defineEffect({
  id: 'shadow.swaying-clay-lamp', category: 'shadow', title: 'Swaying clay lamp wall shadow',
  use: 'Place on a wall where a hanging oil lamp swings through a pool of light.',
  find: {
    en: ['swaying clay lamp wall shadow', 'swinging oil lamp silhouette', 'earthen lamp shadow', 'hanging wick lamp', 'pendulum shadow on stone'],
    zh: ['摇曳的陶灯墙影', '悬挂油灯投影', '摆动的陶灯影子', '石墙灯影'],
  },
  kind: 'shadow', objects: ['masonry'], events: ['ambient.dust'],
  timing: 'loop', duration: 4, release: 0.55, extent: 2.5, extentMax: 3.2,
  params: {
    radius: { default: 2.5, min: 1.65, max: 3.2, about: 'Half span of the light on the wall.' },
    swing: { default: 0.32, min: 0.07, max: 0.49, about: 'Angle of the swing to either side in radians.' },
    size: { default: 1, min: 0.7, max: 1.16, about: 'Magnification of the clay bowl and wick.' },
    drop: { default: 1.06, min: 0.87, max: 1.2, about: 'Distance from the suspension point to the bowl in pool radii.' },
    cycles: { default: 1, min: 1, max: 3, about: 'Whole swings in each four second loop.' },
    bend: { default: 0.12, min: 0.03, max: 0.48, about: 'Curvature of the moving shadows along the wall.' },
    ribs: { default: 0.037, min: 0.015, max: 0.13, about: 'Thickness of the two curved bands of shade.' },
    flame: { default: 1, min: 0.48, max: 1.45, about: 'Length of the luminous tongue above the spout.' },
  },
  variants: {
    cellar: { about: 'Broad curved shadows sweep across the stone vault of a cellar.',
      colors: ['#da8744', '#54334b', '#ffdb88'], params: { swing: 0.47, bend: 0.46, ribs: 0.115, size: 0.78, cycles: 2 } },
    vigil: { about: 'A low hanging temple lamp barely stirs around its long wick.',
      colors: ['#d44e27', '#582333', '#ffbf4c'], params: { swing: 0.085, drop: 1.17, size: 1.13, flame: 1.4, ribs: 0.018 } },
    draught: { about: 'A short tether jerks a little lamp back and forth in a cold draught.',
      colors: ['#5399bc', '#413e76', '#c2fcec'], params: { drop: 0.91, cycles: 3, size: 0.73, swing: 0.42, flame: 0.56 }, parts: { masonry: { off: true } } },
  },
  build(fx) {
    const { radius, swing, size, drop, cycles, bend, ribs, flame } = fx.p as Record<
      'radius' | 'swing' | 'size' | 'drop' | 'cycles' | 'bend' | 'ribs' | 'flame', number>;
    const phase = fx.rand.angle();
    const close = { size: keys([0, 1], [0.22, 0.88], [0.74, 0], [1, 0]) };
    const motion = fx.reduced ? 0.1 : 1;
    const names = ['pool', 'masonry', 'vaultShade', 'lampShadow', 'wickLight'] as const;
    // The lit wall stands at the back; its vault shade lies on it; the hanging lamp swings in front with its flame.
    const depths = [-0.16, -0.15, -0.135, 0.06, 0.068];
    const span = radius * Math.sqrt(fx.intensity);
    names.forEach((name, pass) => {
      fx.shape(lampProjection, {
        name, size: span, close, glow: 0, facing: 'upright', pos: [0, 0, depths[pass]! * span],
        color: 'primary', color2: 'secondary', color3: 'accent',
        p: { pass, phase, swing: swing * motion, lamp: size, drop, cycles: fx.reduced ? 1 : Math.round(cycles),
          bend, ribs, flame, motion },
      });
    });
    fx.sound('sweep', { volume: 0.07, pitch: 0.64 });
  },
});
