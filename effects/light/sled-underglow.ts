import { defineEffect, fade } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';

export default defineEffect({
  id: 'light.sled-underglow',
  title: 'Passing sled underglow',
  category: 'light',
  use: 'Place at the midpoint of a sled pass to sweep light and two runner wakes across the snow beneath it.',
  find: {
    en: ['blue glow beneath passing sled', 'moving sled underglow', 'sleigh runner lights', 'twin luminous ski tracks', 'toboggan light pass'],
    zh: ['雪橇经过时底下的蓝光', '雪橇滑行底光', '双道发光滑痕', '冰面掠过的光晕'],
  },
  events: ['dash'],
  timing: 'once', duration: 1.2, extent: 2.85, extentMax: 3.85,
  kind: 'glow', objects: [],
  params: {
    travel: { default: 3.6, min: 2.2, max: 4.8, about: 'Distance the light travels across the midpoint of the pass.' },
    length: { default: 1.2, min: 0.9, max: 1.55, about: 'Half-length of the illuminated sled footprint.' },
    gauge: { default: 0.38, min: 0.25, max: 0.54, about: 'Distance from the middle of the glow to either runner.' },
    breadth: { default: 0.9, min: 0.66, max: 1.2, about: 'Width of the light spill beyond the tracks.' },
    wake: { default: 0.86, min: 0.32, max: 1.35, about: 'Length of the light left behind each runner.' },
    count: { default: 38, min: 14, max: 66, about: 'Number of ice flecks kicked up behind both runners.' },
    thickness: { default: 0.09, min: 0.055, max: 0.14, about: 'Width of the two hot contact lines.' },
  },
  variants: {
    blue: { about: 'A broad electric blue reflection on packed snow.', colors: ['#008aff', '#1b38cd', '#40daff', '#e1ffff'], params: { breadth: 1.12, gauge: 0.43 } },
    sprint: { about: 'Fast narrow racing runners throw a long spray of ice.', speed: 1.45, params: { travel: 4.6, gauge: 0.26, wake: 1.3, count: 62 } },
    lantern: { about: 'A warm slow procession with little trailing light.', colors: ['#ff973b', '#bc3748', '#ffce54'], speed: 0.74, params: { count: 16, wake: 0.35, thickness: 0.13 } },
  },
  build(fx) {
    const { travel, length, gauge, breadth, wake, count, thickness } = fx.p as Record<'travel' | 'length' | 'gauge' | 'breadth' | 'wake' | 'count' | 'thickness', number>;
    const calm = fx.reduced;
    const scale = Math.sqrt(fx.intensity);
    const distance = travel * (calm ? 0.22 : 1);
    const phase = fx.rand.angle();
    const flat = fx.look.solid > 0;
    const pool = flat ? disc : glow;
    const bands = { radius: 0.73, hole: -0.1, bloom: 0 };
    const envelope = fade(0.2, 0.29);
    const sweep = (u: number) => envelope(Math.min(1, u / 0.94));
    const span = (u: number) => scale * sweep(u);
    const reach = (u: number) => length * span(u);
    const pulse = (u: number) => 1 + (calm ? 0 : 0.06 * Math.sin(phase + u * 11));
    const trail = wake * (calm ? 0.35 : 1);
    fx.motion(age => {
      const u = Math.min(1, age / fx.duration);
      return [distance * (u - 0.5 - 0.045 * Math.sin(2 * Math.PI * u)), 0];
    });

    // A broad penumbra, then concentrated light in the gap between the runners.
    fx.shape(pool, {
      name: 'pool', space: 'ground', dur: fx.duration,
      size: [u => 1.32 * reach(u), u => (gauge + breadth * (flat ? 0.53 : 0.86)) * span(u) * pulse(u)],
      color: 'secondary', color2: 'primary', glow: 0.42, p: flat ? bands : { radius: 0.86, power: 1.35 },
    });
    fx.shape(pool, {
      name: 'pool', space: 'ground', dur: fx.duration,
      size: [reach, u => (gauge + breadth * 0.35) * span(u)],
      color: 'primary', color2: 'accent', glow: 0.56, p: flat ? bands : { radius: 0.86, power: 0.9 },
    });
    fx.light({ name: 'pool', dur: fx.duration, radius: (length + breadth) * scale,
      color: 'primary', intensity: u => 0.8 * sweep(u) * pulse(u) });

    for (const side of [-1, 1]) {
      const offset = (u: number) => side * gauge * span(u);
      const scratch = fx.rand.range(0.86, 1.1);
      const trace = (s: number, u: number): [number, number] => [
        (1.36 * s - 0.65) * reach(u), offset(u) * (1 - 0.33 * s ** 9),
      ];
      fx.shape(pool, {
        name: 'runners', space: 'ground', dur: fx.duration, pos: u => [0, offset(u)],
        size: [u => 1.03 * reach(u), u => (0.24 + thickness) * span(u)],
        color: 'primary', color2: 'core', glow: 0.65, p: flat ? bands : { radius: 0.86, power: 1.45 },
      });
      fx.ribbon({
        name: 'runners', space: 'ground', dur: fx.duration, path: trace,
        alpha: sweep, width: u => thickness * (flat ? 1.65 : 1.18) * span(u), taper: s => Math.sin(Math.PI * s) ** 0.45,
        color: ['primary', 'core', 'core', 'accent'], glow: 0.74, segments: 20,
      });
      // The tracks open slightly at the back, like snow pushed aside by the blades.
      for (let i = 0; i < 3; i++) {
        const end = fx.rand.range(0.25, 0.46);
        const fan = i * 0.105 * scratch;
        fx.ribbon({
          name: 'wake', space: 'ground', dur: fx.duration,
          path: (s, u) => [-(end * length + (1 - s) * (0.26 * length + trail * scratch / (1 + i * 0.32))) * span(u),
            offset(u) + side * (fan + 0.09 * (1 - s) ** 2) * span(u)],
          alpha: sweep, width: u => thickness * (0.9 - i * 0.22) * span(u), taper: s => Math.sin(Math.PI * s) * (0.52 + s),
          color: ['secondary', 'accent', 'primary'], glow: 0.48, segments: 12,
        });
      }
      const x = -length * 0.46 * scale;
      const z = side * gauge * scale;
      fx.sprites({
        name: 'ice', sprite: 'shard', world: true, at: 0.22, emit: 0.61,
        count: count * fx.intensity / 2, life: [0.14, 0.31],
        from: { shape: 'disc', at: [x, z], r: 0.075 },
        flight: { from3d: { shape: 'sphere', at: [x, 0.065, z], r: 0.06 }, tilt: side * 0.4, dragZ: 1.8 },
        dir: 2.56, spread: 0.9, speed: calm ? [0.3, 0.6] : [1.1, 2.8], drag: 1.7, gravity: 6,
        size: [0.032 * scale, 0.075 * scale], sizeOver: u => (1 - u * u), aspect: [1, 2.3],
        color: ['core', 'accent', 'primary'], glow: 0.48,
      });
    }
    fx.sound('hit', { at: 0.42, volume: 0.18, pitch: 1.4 });
  },
});
