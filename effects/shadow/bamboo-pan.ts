import { defineEffect, fade } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { bambooPan } from '../../shapes/bamboo-pan.ts';

function build(fx: Fx) {
  const { radius, travel, bend, thickness, foliage, reach, breeze } = fx.p as Record<
    'radius' | 'travel' | 'bend' | 'thickness' | 'foliage' | 'reach' | 'breeze', number>;
  const phase = fx.rand.range(-0.55, 0.55);
  const joint = fx.rand.range(-0.08, 0.08);
  const sign = fx.rand.range(0, 1) < 0.5 ? -1 : 1;
  const motion = fx.reduced ? 0.16 : 1;
  const envelope = fade(0.14, 0.21);
  const size = (u: number) => {
    const t = envelope(Math.min(1, u / 0.975));
    return radius * Math.sqrt(fx.intensity) * t * t * (3 - 2 * t);
  };
  const projection = {
    joint, sign, thickness, foliage: Math.round(foliage), reach,
    pan: (u: number) => travel * motion * (u - 0.5),
    bow: (u: number) => bend * (0.2 + motion * Math.sin(phase + u * Math.PI * breeze)),
    rustle: (u: number) => motion * Math.sin(phase + u * Math.PI * breeze * 2 - 0.65),
  };
  const layer = { size, dur: fx.duration, glow: 0, space: 'ground' as const };
  fx.shape(bambooPan, {
    ...layer, name: 'sunPatch', color: 'primary', color2: 'accent', color3: 'secondary',
    p: { pass: 0, pan: projection.pan },
  });
  fx.shape(bambooPan, {
    ...layer, name: 'farCane', color: 'secondary', color2: 'primary', color3: 'accent',
    p: { ...projection, pass: 1, tone: fx.recoloured('farCane', true) ? 1 : 0.56 },
  });
  fx.shape(bambooPan, {
    ...layer, name: 'stalk', color: 'secondary', color2: 'primary', color3: 'accent',
    p: { ...projection, pass: 2, tone: fx.recoloured('stalk', true) ? 1 : 0.22 },
  });
  fx.shape(bambooPan, {
    ...layer, name: 'leaves', color: 'secondary', color2: 'primary', color3: 'accent',
    p: { ...projection, pass: 3, tone: fx.recoloured('leaves', true) ? 1 : 0.27 },
  });
  fx.sound('sweep', { volume: 0.09, pitch: 0.68 });
}

export default defineEffect({
  id: 'shadow.bamboo-pan', title: 'Bending bamboo shadow', category: 'shadow',
  use: 'Place on a sunlit wall or path as the camera pans past bamboo swaying in a breeze.',
  find: {
    en: ['bamboo shadow bending across pan', 'moving bamboo leaf shadows', 'bamboo silhouette on wall', 'jointed cane shadow', 'sunlight through bamboo'],
    zh: ['横移镜头中的竹影', '竹影摇曳', '墙上的竹叶投影', '风吹竹影', '竹林光影'],
  },
  events: ['level.start'], timing: 'once', duration: 4.2, extent: 3, extentMax: 4.8,
  kind: 'shadow', objects: [],
  params: {
    radius: { default: 3, min: 1.5, max: 4.8, about: 'Radius of the pool of sunlight in world units.' },
    travel: { default: 1.36, min: 0.35, max: 1.95, about: 'Distance the near shadow crosses in pool radii.' },
    bend: { default: 0.38, min: 0.05, max: 0.64, about: 'Sideways flex at the upper joints in pool radii.' },
    thickness: { default: 0.063, min: 0.034, max: 0.099, about: 'Half width of the nearest cane relative to the pool.' },
    foliage: { default: 5, min: 3, max: 7, about: 'Number of pointed blades on each spray.' },
    reach: { default: 1, min: 0.64, max: 1.24, about: 'Length multiplier for the branches and leaves.' },
    breeze: { default: 2.3, min: 1, max: 4, about: 'Number of half swings of the cane during the pan.' },
  },
  variants: {
    moonGate: {
      about: 'Sparse narrow reeds drift slowly through cool moonlight.',
      colors: ['#6292bf', '#1a2546', '#deedfc'], speed: 0.68,
      params: { foliage: 3, thickness: 0.037, travel: 0.84, bend: 0.12, breeze: 1.3 },
    },
    gust: {
      about: 'A sharp gust bows long sprays across a green patch of afternoon light.',
      colors: ['#93bb77', '#14392e', '#eadb82'], speed: 1.28,
      params: { bend: 0.61, foliage: 7, reach: 1.19, breeze: 3.7, travel: 1.8 },
    },
    lantern: {
      about: 'A thick stalk rocks gently in a small circle of amber lantern light.',
      colors: ['#ee974f', '#482544', '#ffecc2'],
      params: { radius: 2.1, thickness: 0.094, travel: 0.49, reach: 0.77, breeze: 1.6 },
    },
    longShadows: {
      about: 'Low golden sun stretches long bamboo shadows across the floor.',
      colors: ['#f2b45c', '#1f3034', '#ffe9b8'], speed: 0.82, stretch: [2.4, 1],
      params: { bend: 0.15, foliage: 5, reach: 1.24, thickness: 0.036, breeze: 1.6, travel: 0.55 },
    },
  },
  build, reduced: build,
});
