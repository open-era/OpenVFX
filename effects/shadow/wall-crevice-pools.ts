import { defineEffect } from '../../core/index.ts';
import { creviceShade, footShade } from '../../shapes/wall-crevice-pools.ts';

export default defineEffect({
  id: 'shadow.wall-crevice-pools',
  title: 'Shadows pooling in wall crevices',
  category: 'shadow',
  use: 'Place at the foot of a worn wall as light ebbs, or hide the stone to lay the shadows over existing masonry.',
  find: {
    en: ['shadows pooling in wall crevices', 'darkness gathering in mortar joints', 'recessed stone seams', 'deepening cracks in masonry'],
    zh: ['墙缝积影', '墙壁缝隙中的阴影', '石墙砖缝渐暗', '阴影渗入石缝'],
  },
  events: ['ambient.dust'], kind: 'shadow', objects: ['stone'],
  timing: 'loop', duration: 6, release: 0.8, extent: 2.1, extentMax: 2.8,
  params: {
    radius: { default: 2, min: 1.2, max: 2.7, about: 'Radius of the patch of masonry.' },
    courses: { default: 4, min: 3, max: 6, about: 'Number of stone courses across the patch.' },
    joint: { default: 0.045, min: 0.015, max: 0.085, about: 'Width of the permanent shadow in the mortar.' },
    pool: { default: 0.125, min: 0.04, max: 0.19, about: 'How far darkness spreads out from each recess.' },
    chip: { default: 0.035, min: 0.006, max: 0.075, about: 'Roughness of the hewn edges.' },
    lean: { default: 0.055, min: -0.24, max: 0.24, about: 'Sideways slope of the upright joints.' },
    linger: { default: 1.2, min: 0.38, max: 3.5, about: 'Higher values shorten the time the shadows stay full.' },
  },
  variants: {
    crypt: { about: 'Wide blue shadows gather between massive crypt stones.', colors: ['#7797b2', '#372c58', '#c7dbe2'], params: { courses: 3, pool: 0.19, linger: 0.42 } },
    brickwork: { about: 'Fine mortar lines darken across six courses of warm brick.', colors: ['#c17152', '#753737', '#ffd396'], params: { courses: 6, chip: 0.012, pool: 0.052, joint: 0.025 } },
    ruin: { about: 'Crooked, crumbling joints catch a brief swell of dark.', params: { lean: -0.23, chip: 0.075, joint: 0.082, linger: 3.4 }, speed: 1.4 },
  },
  build(fx) {
    const { radius, courses, joint, pool, chip, lean, linger } = fx.p as Record<'radius' | 'courses' | 'joint' | 'pool' | 'chip' | 'lean' | 'linger', number>;
    const phase = fx.rand.range(1, 24);
    const tide = (u: number) => {
      const wave = (0.5 - 0.5 * Math.cos(2 * Math.PI * (u - 0.13))) ** linger;
      return fx.reduced ? 0.5 + 0.14 * wave : wave;
    };
    const size = radius * Math.sqrt(fx.intensity);
    const close = { size: (u: number) => Math.max(0, 1 - 1.2 * u * u) ** 2 };
    const joints = { courses: Math.round(courses), joint, pool, chip, lean, phase, tide };
    for (const floorSide of [1, 0]) {
      for (const [layer, name] of ['stone', 'penumbra', 'pockets'].entries()) {
        fx.shape(creviceShade, {
          name, space: floorSide ? 'ground' : 'view', size: [size, size * (floorSide ? 0.92 : 1.07)], close, glow: 0,
          color: 'primary', color2: 'secondary', color3: 'accent', p: { ...joints, layer, floorSide, tint: fx.recoloured(name) ? 1 : 0 },
        });
      }
      if (floorSide) {
        fx.shape(footShade, {
          name: 'spill', space: 'ground', size: [size, size * 0.47], close, glow: 0,
          color: 'primary', color2: 'secondary', color3: 'accent',
          p: { courses: joints.courses, pool, lean, phase, tide, tint: fx.recoloured('spill') ? 1 : 0 },
        });
      }
    }
    fx.sound('wind', { loop: true, volume: 0.06, pitch: 0.65 });
  },
});
