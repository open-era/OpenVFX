import { defineEffect, clamp01, keys } from '../../core/index.ts';
import { citrusSkin, citrusSprig } from '../../shapes/citrus-ripening.ts';

type Controls = 'radius' | 'roundness' | 'ripenTime' | 'mottle' | 'pores' | 'leaf' | 'polish';

// Oblate citrus globe with a flattened base and crown (radius 1, strictly bottom-to-top height -0.86..0.85).
const CITRUS_PROFILE: [number, number][] = [
  [0, -0.86],
  [0.36, -0.84],
  [0.68, -0.7],
  [0.92, -0.38],
  [1, -0.02],
  [0.95, 0.36],
  [0.78, 0.68],
  [0.5, 0.82],
  [0.2, 0.85],
  [0, 0.85],
];

export default defineEffect({
  id: 'nature.citrus-ripening',
  title: 'Citrus rind turning gold',
  category: 'nature',
  use: 'Centre on a growing citrus fruit to show its intact green skin ripening to harvest gold.',
  find: {
    en: ['citrus rind slowly turns golden', 'orange ripening on the tree', 'green lemon turns yellow',
      'fruit skin changing colour', 'tangerine ready to harvest'],
    zh: ['柑橘果皮慢慢变成金黄色', '青橘成熟', '柠檬由绿变黄', '果实转色', '橘子熟了'],
  },
  events: ['pickup.item'],
  timing: 'once', duration: 4, extent: 1.48, extentMax: 2.3, center: [0, 1.05],
  kind: 'creep', objects: ['fruit', 'sprig'],
  params: {
    radius: { default: 1, min: 0.65, max: 1.3, about: 'Equatorial radius of the whole citrus fruit.' },
    roundness: { default: 0.91, min: 0.74, max: 1.04, about: 'Height of the rind relative to its width.' },
    ripenTime: { default: 2.7, min: 1.35, max: 3, about: 'Seconds for gold to spread from the sunny cheek to the stem.' },
    mottle: { default: 0.55, min: 0.1, max: 1, about: 'Unevenness of the islands of changing colour.' },
    pores: { default: 23, min: 13, max: 34, about: 'Number of oil gland cells across the peel.' },
    leaf: { default: 0.85, min: 0.55, max: 1, about: 'Length and breadth of the folded leaf above the calyx.' },
    polish: { default: 0.7, min: 0.25, max: 1.2, about: 'Breadth of the reflected light on the waxy peel.' },
  },
  variants: {
    mandarin: { about: 'A squat, fine-skinned mandarin with a wide leaf and an early harvest.',
      params: { roundness: 0.75, pores: 33, ripenTime: 1.7, leaf: 1 }, scale: 0.82 },
    pomelo: { about: 'A large round pomelo with deep pores that ripens in scattered patches.',
      params: { radius: 1.23, roundness: 1.02, pores: 15, mottle: 0.97, polish: 0.4 }, speed: 0.8 },
    kumquat: { about: 'A small glossy oval fruit with a smooth blush and a short leaf.',
      params: { radius: 0.7, roundness: 1.04, mottle: 0.15, polish: 1.15, leaf: 0.58 }, stretch: [0.78, 1] },
  },
  build(fx) {
    const { radius, roundness, ripenTime, mottle, pores, leaf, polish } = fx.p as Record<Controls, number>;
    const seed = fx.rand.next() * 18;
    const rot = (fx.rand.next() - 0.5) * 0.32;
    const k = Math.sqrt(fx.intensity);
    const lift = 1.05 * radius * k;
    const globeY = lift - (0.095 / 0.71) * radius * k;
    const recess = globeY * (2 - Math.sqrt(3));
    const envelope = keys([0, 0.42], [0.045, 0.92], [0.09, 1], [0.85, 1], [0.9, 0.82], [0.96, 0.14], [0.98, 0]);
    const size = (u: number) => radius * k * envelope(u) / 0.71;
    const globeScale = Math.min(1, roundness / 0.91);
    const globeSize = (u: number) => 0.99 * globeScale * radius * k * envelope(u);
    const ripe = (u: number) => clamp01((u * fx.duration - 0.32) / ripenTime);
    const body = { rot, size, dur: fx.duration, glow: 0 };
    const skin = { seed, roundness, mottle, pores, polish, ripe };

    // Solid 3D lathe globe + creeping gold blush shell (standing on y = 0); 2D layers keep dimpled peel detail.
    const tintedFruit = fx.recoloured('fruit');
    const tintedBlush = fx.recoloured('blush');
    fx.mesh({
      name: 'fruit',
      dur: fx.duration,
      pos: [0, recess, globeY],
      size: globeSize,
      geometry: { kind: 'lathe', profile: CITRUS_PROFILE, segments: 28 },
      color: tintedFruit ? 'secondary' : 'good',
      color2: tintedFruit ? 'primary' : 'gold',
      color3: tintedFruit ? 'accent' : 'good',
      rim: 0.25,
      emissive: 0.04,
      fallback: 'none',
    });
    fx.mesh({
      name: 'blush',
      dur: fx.duration,
      pos: [0, recess, globeY],
      size: (u) => globeSize(u) * 1.008,
      geometry: { kind: 'lathe', profile: CITRUS_PROFILE, segments: 28 },
      erode: (u) => 1 - ripe(u),
      color: tintedBlush ? 'primary' : 'gold',
      color2: tintedBlush ? 'secondary' : 'good',
      color3: tintedBlush ? 'accent' : 'core',
      rim: 0.2,
      emissive: 0.05,
      fallback: 'none',
    });
    fx.shape(citrusSkin, { ...body, name: 'fruit', pos: [0, lift, -recess], color: tintedFruit ? 'secondary' : 'good',
      color2: tintedFruit ? 'primary' : 'gold', color3: tintedFruit ? 'accent' : 'good',
      p: { ...skin, coat: 0, tinted: tintedFruit ? 1 : 0 } });
    fx.shape(citrusSkin, { ...body, name: 'blush', pos: [0, lift, -recess], color: tintedBlush ? 'primary' : 'gold',
      color2: tintedBlush ? 'secondary' : 'good', color3: tintedBlush ? 'accent' : 'core',
      p: { ...skin, coat: 1, tinted: tintedBlush ? 1 : 0 } });
    fx.shape(citrusSkin, { ...body, name: 'sheen', pos: [0, lift, -recess],
      color: fx.recoloured('sheen') ? 'primary' : 'light',
      color2: 'gold', color3: 'accent', p: { ...skin, coat: 2 } });
    for (const slice of [-1, 0, 1] as const) {
      fx.shape(citrusSprig, { ...body, name: 'sprig', facing: 'upright', pos: (u) => [0, lift, slice * 0.04 * radius * k * envelope(u) - recess],
        color: 'good', color2: fx.recoloured('sprig') ? 'secondary' : 'gold', color3: 'accent', p: { roundness, leaf } });
    }
    fx.sound('rise', { at: 0.32, pitch: 0.7, volume: 0.14 });
    fx.sound('pop', { at: 0.32 + ripenTime, pitch: 1.3, volume: 0.16 });
  },
});
