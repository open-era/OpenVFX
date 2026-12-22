import { defineEffect, ease } from '../../core/index.ts';
import { rickShadow, strawStack, threshingFloor } from '../../shapes/haystack-sundial.ts';

export default defineEffect({
  id: 'shadow.haystack-sundial', category: 'shadow', title: 'Haystack shadow turning across dirt',
  use: 'Place at a farm checkpoint to show a day passing over a haystack when the player rests.',
  find: {
    en: ['haystack shadow turning across dirt', 'moving hayrick shadow', 'straw mound casting a shadow', 'farmyard time lapse', 'hay pile in shifting sunlight'],
    zh: ['干草堆的影子在泥地上转动', '草垛投影', '稻草堆日影', '农场日照变化', '日影移动'],
  },
  events: ['checkpoint'], kind: 'shadow', objects: ['dirt', 'haystack'],
  timing: 'once', duration: 5, extent: 2.5, extentMax: 3.2,
  params: {
    radius: { default: 2.5, min: 1.95, max: 3.2, about: 'Radius of the threshing floor in world units.' },
    breadth: { default: 0.31, min: 0.25, max: 0.37, about: 'Haystack base radius as a share of the yard radius.' },
    height: { default: 0.59, min: 0.47, max: 0.71, about: 'Height of the tufted crown in yard radii.' },
    length: { default: 0.72, min: 0.56, max: 0.76, about: 'Distance from the stack to the projected crown at sunset in yard radii.' },
    turn: { default: 2.65, min: 1.4, max: 3.3, about: 'Angle in radians covered from morning to evening.' },
    travel: { default: 0.78, min: 0.48, max: 0.88, about: 'Fraction of the day the shadow spends travelling.' },
    shade: { default: 0.82, min: 0.57, max: 0.97, about: 'Darkness of the shadow on the dirt.' },
    litter: { default: 0.39, min: 0.1, max: 0.72, about: 'Share of soil patches scattered with stray straw.' },
  },
  variants: {
    harvest: { about: 'An amber stack with a deep, slowly moving shadow on ruddy soil at harvest time.',
      colors: ['#e69c36', '#8b472b', '#ffdf76'], speed: 0.72, params: { breadth: 0.36, shade: 0.94, litter: 0.68 } },
    noon: { about: 'A small tidy rick with a short pale shadow in the midday sun.',
      params: { breadth: 0.25, height: 0.48, length: 0.56, shade: 0.59, litter: 0.14, turn: 1.6 }, scale: 0.82 },
    blueHour: { about: 'A tall silvery hayrick throwing a long shadow as twilight approaches.',
      colors: ['#8292c6', '#4d406a', '#d7cfe2'], params: { height: 0.7, length: 0.76, turn: 3.25, travel: 0.59 }, reverse: true },
    spiceMounds: { about: 'Low heaps of saffron and paprika casting a long shadow that sweeps across a spice-dusted floor.',
      colors: ['#ff8a1f', '#b83a1a', '#ffd447'], params: { breadth: 0.37, height: 0.47, length: 0.76, turn: 3.2, travel: 0.68, shade: 0.95, litter: 0.72 }, speed: 0.82 },
  },
  build(fx) {
    const { radius, breadth, height, length, turn, travel, shade, litter } = fx.p as Record<
      'radius' | 'breadth' | 'height' | 'length' | 'turn' | 'travel' | 'shade' | 'litter', number>;
    const seed = fx.rand.range(0.1, 8.9);
    const offset = fx.rand.range(-0.08, 0.08);
    const smooth = (t: number) => ease.smooth(Math.max(0, Math.min(t, 1)));
    const yard = (u: number) => radius * Math.sqrt(fx.intensity) * smooth(u / 0.1) * smooth((0.98 - u) / 0.14);
    const sweep = (u: number) => smooth((u - 0.5) / travel + 0.5) * 2 - 1;
    const bearing = (u: number) => offset + (fx.reduced ? 0.78 + 0.09 * sweep(u) : turn * 0.5 * sweep(u));
    const reach = (u: number) => (length - 0.18 * breadth) * (0.73 + 0.27 * Math.abs(Math.sin(bearing(u))));
    const floor = { space: 'ground' as const, size: yard, dur: fx.duration, glow: 0 };
    const natural = !fx.recoloured('dirt');
    fx.shape(threshingFloor, { ...floor, name: 'dirt', color: natural ? 'gold' : 'primary', color2: 'secondary',
      color3: natural ? 'gold' : 'accent', p: { seed, litter } });
    fx.shape(rickShadow, { ...floor, name: 'shadow', color: 'secondary', color2: 'primary',
      p: { seed, bearing, reach, foot: breadth, shade } });

    // A packed heart and concentric sheaves. The outer sheaves lean towards the ridge.
    const straw = fx.recoloured('haystack') ? 'primary' : 'gold';
    const tips = fx.recoloured('haystack') ? 'accent' : 'gold';
    const hay = { name: 'haystack', dur: fx.duration, color: straw as 'gold' | 'primary', color2: 'secondary' as const,
      color3: 'accent' as const, rim: 0.14, emissive: 0, fallback: 'none' as const };
    fx.mesh({ ...hay, geometry: 'dome', size: u => yard(u) * breadth,
      fallback: { shape: strawStack, spec: { size: [u => yard(u) * breadth * 1.21, u => yard(u) * height * 0.69],
        pos: u => [0, yard(u)*height*0.44], color: straw, color2: 'secondary', color3: 'accent',
        p: { seed, sun: u => Math.sin(bearing(u)) } } } });
    fx.mesh({ ...hay, geometry: 'spikes', size: u => yard(u) * height * 0.96, count: 12, radius: u => yard(u)*breadth*0.34,
      rot: seed, variation: 0.12, tilt: -0.03, color2: straw });
    fx.mesh({ ...hay, geometry: 'spikes', size: u => yard(u) * height * 0.84, count: 19, radius: u => yard(u)*breadth*0.58,
      rot: seed + 1, tilt: -0.14, variation: 0.24 });
    fx.mesh({ ...hay, geometry: 'spikes', size: u => yard(u) * height * 0.67, count: 23, radius: u => yard(u)*breadth*0.85,
      rot: seed, tilt: -0.24, variation: 0.4, color: tips, color2: 'secondary' });
    fx.mesh({ ...hay, geometry: 'spikes', size: u => yard(u) * height * 0.49, count: 13, radius: u => yard(u)*breadth*0.97,
      rot: seed + 2, tilt: -0.31, variation: 0.55, color2: 'accent' });
    fx.sound('wind', { volume: 0.11, pitch: 0.83 });
  },
});
