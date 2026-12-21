import { defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import { grassCrown, hangingVines, skyBanks } from '../../shapes/grass-bridge.ts';

export default defineEffect({
  id: 'earth.grass-bridge', title: 'Floating grass bridge', category: 'earth',
  use: 'Place the origin at the midpoint of a grassy crossing between two hovering islands and stop it when the route closes.',
  find: {
    en: ['floating grass ledge connecting islands', 'grass bridge between sky islands', 'floating turf platform', 'hovering land bridge', 'grassy sky walkway', 'hanging vines under a ledge'],
    zh: ['连接浮岛的草地平台', '空中草桥', '悬浮草坪', '浮空岛之间的陆桥', '垂藤草台'],
  },
  events: ['ambient.fireflies'], timing: 'loop', duration: 3, release: 0.72,
  kind: 'jolt', objects: ['islands', 'vines', 'turf'],
  extent: 3.3, extentMax: 4.3, center: [0, -0.38],
  params: {
    span: { default: 3.2, min: 2.35, max: 4.2, about: 'Half the distance across the islands in units.' },
    depth: { default: 0.69, min: 0.48, max: 0.82, about: 'Depth of the two tapered rock faces below the grass.' },
    arch: { default: 0.09, min: -0.075, max: 0.24, about: 'Bend of the central ledge from a sag to a high arch.' },
    thickness: { default: 0.16, min: 0.105, max: 0.24, about: 'Thickness of the shelf that joins the two banks.' },
    tufts: { default: 32, min: 17, max: 49, about: 'Number of clumps along the grassy edge.' },
    height: { default: 0.19, min: 0.09, max: 0.31, about: 'Height of the tallest grass blades above the rim.' },
    reach: { default: 0.45, min: 0.28, max: 0.74, about: 'Length of the longest trailing vines.' },
    hover: { default: 0.13, min: 0.035, max: 0.28, about: 'Vertical travel either side of the resting height in units.' },
    count: { default: 9, min: 4, max: 21, about: 'Pollen lights carried away from the crossing each second.' },
  },
  variants: {
    orchard: { about: 'Deep orchard soil, bright meadow grass and long vines for a lush crossing.', colors: ['#83c632', '#522e28', '#ca8245', '#fff794'], params: { reach: 0.73, height: 0.29, tufts: 44, arch: -0.05 } },
    highPass: { about: 'An arched alpine crossing rises above two steep, icy crags.', colors: ['#9be7db', '#24345b', '#6682bc', '#edffff'], params: { depth: 0.81, arch: 0.23, span: 2.46, reach: 0.29, height: 0.1, count: 5 } },
    sunlit: { about: 'A long golden causeway floats gently over a field of lights.', colors: ['#f7c843', '#612b4c', '#d05039', '#fff3a1'], params: { span: 4.12, count: 20, hover: 0.06, depth: 0.49, tufts: 19 }, speed: 0.75 },
    springy: { about: 'A thin springy span sags in the middle and bounces deeply as if flexing under each footstep.', colors: ['#9df05a', '#63344c', '#eda47b', '#fff0b8'], params: { span: 2.86, depth: 0.55, arch: -0.075, thickness: 0.105, reach: 0.3, height: 0.17, tufts: 30, hover: 0.28, count: 12 }, speed: 1.5 },
  },
  build(fx) {
    const { span, depth, arch, thickness, tufts, height, reach, hover, count } = fx.p as Record<
      'span' | 'depth' | 'arch' | 'thickness' | 'tufts' | 'height' | 'reach' | 'hover' | 'count', number>;
    const k = Math.sqrt(fx.intensity);
    const key = 1 + 8 * fx.rand.next();
    const phase = TAU * fx.rand.next();
    const motion = fx.reduced ? 0.15 : 1;
    const gust = (u: number) => motion * Math.sin(2 * TAU * u + phase);
    const pos = (u: number): [number, number] => [0, motion * hover * k * Math.sin(TAU * u + phase)];
    // Settle the last sliver quickly so it doesn't hang in the air for a stepped frame.
    const close = { size: (u: number) => Math.max(0, 1 - ease.smooth(Math.min(1, u / 0.93)) * 1.08) };
    const size: [number, number] = [span * k, 2.1 * k];
    const shared = { size, pos, close, glow: 0 };
    fx.shape(skyBanks, {
      ...shared, name: 'islands', color: 'accent', color2: 'secondary', color3: 'primary',
      p: { arch, key, depth, thickness, drift: u => 0.05 * gust(u) },
    });
    fx.shape(hangingVines, {
      ...shared, name: 'vines', color: 'good', color2: 'secondary',
      p: { arch, key, reach, gust },
    });
    fx.shape(grassCrown, {
      ...shared, name: 'turf', color: 'good', color2: 'primary', color3: 'core',
      p: { arch, key, height, tufts, gust },
    });
    fx.sprites({
      name: 'pollen', sprite: 'mote', rate: count * fx.intensity,
      from: { shape: 'line', from: [-span * k * 0.83, 0.16 * k], to: [span * k * 0.83, 0.16 * k] },
      life: [0.76, 1.5], speed: [0.07 * k, 0.31 * k], gravity: -1.15 * k, drag: 0.5,
      size: [0.04 * k, 0.083 * k], color: ['primary', 'core', 'accent'], glow: 0.48,
      alphaOver: fade(0.23, 0.32), sizeOver: keys([0, 0], [0.36, 1], [1, 0]),
      close: { size: keys([0, 1], [0.35, 0], [1, 0]) },
    });
    fx.sound('hit', { volume: 0.12, pitch: 0.57 });
  },
});
