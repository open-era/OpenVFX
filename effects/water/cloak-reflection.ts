import { defineEffect, keys } from '../../core/index.ts';
import { cloakImage, cloakWake } from '../../shapes/cloak-reflection.ts';

export default defineEffect({
  id: 'water.cloak-reflection',
  title: 'Rippling cloak reflection',
  category: 'water', kind: 'reflect', objects: ['cloak'],
  use: 'Place at the waterline under a hooded traveller to mirror the moving folds in ripples, hiding the cloak if the game draws it.',
  find: {
    en: ['rippling cloak reflection in water', 'hooded cape mirrored in a lake', 'wavy reflection of a cloaked silhouette', 'mantle reflected in a pool'],
    zh: ['水中斗篷倒影', '涟漪中的披风', '湖面上的兜帽人影', '水波扭曲的斗篷剪影'],
  },
  events: ['water.splash'], elemental: true,
  timing: 'loop', duration: 4, release: 0.55, extent: 1.85, extentMax: 2.4,
  params: {
    height: { default: 1.8, min: 1.25, max: 2.35, about: 'Height from the waterline to the tip of the hood in units.' },
    flare: { default: 0.49, min: 0.33, max: 0.62, about: 'Half span of the sweeping hem relative to the height.' },
    sway: { default: 0.14, min: 0.02, max: 0.23, about: 'Sideways billow of the lower folds.' },
    depth: { default: 0.88, min: 0.57, max: 0.98, about: 'Length of the reflected silhouette relative to the original.' },
    waves: { default: 7, min: 4, max: 11, about: 'Number of wave crests crossing the reflected cloth.' },
    chop: { default: 0.072, min: 0.018, max: 0.125, about: 'Sideways refraction of the reflected folds.' },
    spread: { default: 0.9, min: 0.64, max: 0.98, about: 'Reach of the wake relative to the height.' },
    thickness: { default: 0.014, min: 0.008, max: 0.028, about: 'Thickness of the broken highlights on the wake.' },
  },
  variants: {
    stillPond: { about: 'A long clear reflection in sheltered water.', speed: 0.55, params: { waves: 4, chop: 0.018, depth: 0.98, sway: 0.035, spread: 0.72 } },
    squall: { about: 'Short choppy waves scatter a windswept cape.', speed: 1.35, params: { waves: 10, chop: 0.115, depth: 0.68, sway: 0.23, thickness: 0.024 } },
    crimsonTrain: { about: 'A broad crimson mantle with gold trim for a royal arrival.', colors: ['#df3550', '#521544', '#ffc655'], params: { flare: 0.62, sway: 0.19, height: 2.1 } },
  },
  build(fx) {
    const { height, flare, sway, depth, waves, chop, spread, thickness } = fx.p as Record<
      'height' | 'flare' | 'sway' | 'depth' | 'waves' | 'chop' | 'spread' | 'thickness', number>;
    const phase = fx.rand.next() * Math.PI * 2;
    const size = height * Math.sqrt(fx.intensity);
    const motion = fx.reduced ? 0 : 1;
    const close = { size: keys([0, 1], [0.22, 0.86], [0.79, 0]) };
    const cloth = { phase, motion, flare, sway: motion ? sway : sway*0.38, depth, waves, chop: motion ? chop : chop*0.45 };
    const depthScale = size / 1.8;
    // Lay the rippling mirror image flat across the water plane in 3D while 2D keeps the vertical reflection.
    fx.shape(cloakImage, {
      name: 'reflection', pos: [0, 0, 0], facing: 'floor', size, close,
      color: 'primary', color2: 'secondary', color3: 'accent',
      p: { ...cloth, mirror: 1 }, alpha: fx.look.solid > 0 ? 1 : 0.8,
    });
    // Stack six tight upright cloth slices behind the exact front face so the hooded cloak has solid 3D bulk.
    const cloakSlices: readonly [number, number][] = [
      [-0.22, 0.92], [-0.176, 0.96], [-0.132, 0.985], [-0.088, 0.995], [-0.044, 1], [0, 1],
    ];
    for (const [z, flareScale] of cloakSlices) {
      fx.shape(cloakImage, {
        name: 'cloak', pos: u => [0, 0, z * depthScale * close.size(u)], facing: 'upright', size, close,
        color: 'primary', color2: 'secondary', color3: 'accent',
        p: { ...cloth, flare: cloth.flare * flareScale },
      });
    }
    fx.shape(cloakWake, {
      name: 'ripples', pos: [0, 0.015, 0], facing: 'floor', size, close,
      color: 'primary', color2: 'core', glow: 0.32,
      p: { phase, spread, thickness, motion },
    });
    fx.sound('water', { loop: true, volume: 0.18 });
  },
});
