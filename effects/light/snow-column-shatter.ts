import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import { litSnowbank, snowShaft } from '../../shapes/snow-column-shatter.ts';

export default defineEffect({
  id: 'light.snow-column-shatter',
  title: 'Light columns shattering over snow',
  category: 'light',
  use: 'Place at ground level where a frozen spell breaks a cluster of light shafts into falling prisms over snow.',
  find: {
    en: ['light columns shattering over snow', 'splintering pillars of light', 'shattered beams above a snowdrift', 'winter prism burst'],
    zh: ['雪地上碎裂的光柱', '光束破碎', '冰雪棱光爆裂', '雪地光柱碎片'],
  },
  events: ['spell.cast', 'hit.heavy'], elemental: true,
  timing: 'once', duration: 1.75, center: [0, 1.35], extent: 2.55, extentMax: 3.45,
  kind: 'debris', objects: ['snow'],
  params: {
    height: { default: 3.45, min: 2.5, max: 4.1, about: 'Height of the middle shaft above the snow.' },
    spacing: { default: 1.24, min: 0.72, max: 1.5, about: 'Distance from the central column to each outer shaft.' },
    hold: { default: 0.48, min: 0.32, max: 0.62, about: 'Seconds until the first column breaks.' },
    count: { default: 16, min: 7, max: 26, about: 'Number of bright splinters released per column.' },
    speed: { default: 2.1, min: 1.2, max: 2.8, about: 'Outward speed of the flying fragments.' },
    shardSize: { default: 0.17, min: 0.1, max: 0.24, about: 'Radius of a tumbling piece of light.' },
    bank: { default: 2.36, min: 1.95, max: 2.85, about: 'Half width of the wind-sculpted snowbank.' },
  },
  variants: {
    polarNight: { about: 'Tall blue shafts pause before splitting into a shower of fine ice.', colors: ['#57dfff', '#3351ac', '#b6fff9'], params: { height: 4, hold: 0.6, count: 25, shardSize: 0.12 } },
    sunburst: { about: 'Low golden pillars break quickly and fling large pieces wide.', colors: ['#ffb542', '#e46142', '#ffefad'], params: { height: 2.6, speed: 2.8, shardSize: 0.24, hold: 0.33 } },
    closeCluster: { about: 'A tight knot of beams drops a few heavy fragments on a small drift.', params: { spacing: 0.73, count: 8, speed: 1.25, bank: 1.96, shardSize: 0.22 }, speed: 0.8 },
  },
  build(fx) {
    const { height, spacing, hold, count, speed, shardSize, bank } = fx.p as Record<
      'height' | 'spacing' | 'hold' | 'count' | 'speed' | 'shardSize' | 'bank', number>;
    const k = Math.sqrt(fx.intensity);
    const bankSize = keys([0, 0.08], [0.09, 0.95], [0.22, 1], [0.65, 1], [0.81, 0.74], [0.95, 0]);
    fx.shape(litSnowbank, {
      name: 'snow', space: 'ground', dur: 1.72,
      size: [u => bank * bankSize(u), u => 0.49 * bank * bankSize(u)],
      color: 'core', color2: 'secondary', color3: 'accent',
      p: { crest: keys([0, 0], [hold / 1.72, 0.48], [(hold + 0.22) / 1.72, 0.24], [0.7, 0]) },
    });

    // The front shaft breaks first, exposing two unevenly spaced shafts behind it.
    for (const side of [-1, 1, 0]) {
      const x = side * spacing;
      const z = side === 0 ? -0.31 : side < 0 ? 0.15 : 0.39;
      const h = height * (side === 0 ? 1 : fx.rand.range(0.66, 0.84));
      const start = side === 0 ? 0 : side < 0 ? 0.05 : 0.1;
      const crack = hold + 2 * start;
      const dur = crack - start + 0.17;
      const rise = (u: number) => h * ease.outCubic(clamp01(u * dur / 0.24));
      const split = (u: number) => clamp01((u * dur - (crack - start)) / 0.16);
      const pool = keys([0, 0], [0.2, 0.79], [(crack - start) / (dur + 0.39), 1], [0.8, 0.66], [1, 0]);
      fx.light({ name: 'columns', at: start, dur: dur + 0.39, pos: [x, z], color: 'primary', radius: 1.35, intensity: u => 1.2 * k * pool(u) });
      fx.mesh({
        name: 'columns', geometry: 'column', pos: [x, z, 0], at: start, dur,
        size: rise, erode: split, color: 'primary', color2: 'core', color3: 'accent',
        rim: 0.85, emissive: 0.7, rot: fx.rand.range(0, 3),
        fallback: { shape: snowShaft, spec: {
          at: start, dur, pos: u => [x, rise(u) * 0.5 + z * 0.4],
          size: [h * 0.11, u => rise(u) * 0.53], color: 'primary', color2: 'secondary', color3: 'core',
          glow: 0.48, p: { split },
        } },
      });
      // Brief streaks stream along the outside of the shaft and vanish into the break.
      fx.field({
        name: 'rays', sprite: 'spark', at: start + 0.09, emit: crack - start - 0.04,
        count: 1.8 * count * fx.intensity, life: [0.12, 0.23],
        from3d: { shape: 'box', at: [x, h * 0.49, z], w: 0.49 * h, h: h * 0.86, d: 0.42 * h },
        dir: Math.PI / 2, spread: 0.045, speed: [0.6, 1.65], gravity: -0.65,
        size: [0.022, 0.046], aspect: [4, 9], sizeOver: keys([0, 0], [0.32, 1], [1, 0]),
        color: ['accent', 'core', 'primary'], glow: 0.82,
      });
      // Two fracture planes launch solid wedges; smaller glints shed from the whole length between them.
      for (const level of [0.34, 0.75]) {
        fx.mesh({
          name: 'prisms', geometry: 'shards', count: Math.round(count * fx.intensity * 0.35),
          at: crack + (0.75 - level) * 0.14, dur: 0.68, pos: [x, z, h * level],
          size: u => shardSize * 1.55 * (1 - u ** 2), variation: 0.46, speed, lift: 0.72, gravity: 7.3, drag: 1.3,
          spin: fx.rand.range(4, 8), rot: fx.rand.range(0, 6), color: 'accent', color2: 'secondary', color3: 'core',
          emissive: 0.55, rim: 0.62, fallback: 'none',
        });
      }
      fx.field({
        name: 'splinters', sprite: 'shard', at: crack, emit: 0.105, count: count * fx.intensity,
        from3d: { shape: 'box', at: [x, h * 0.57, z], w: 0.23, h: h * 0.73, d: 0.28 },
        speed: [speed * 0.48, speed * 1.28], drag: 1.6, gravity: 4.8, spin: [-7, 7],
        life: [0.34, 0.7], size: [shardSize * 0.34, shardSize * 0.67], aspect: [1.4, 2.5],
        sizeOver: keys([0, 0.35], [0.14, 1], [0.56, 0.81], [1, 0]), color: ['core', 'primary', 'accent'], glow: 0.68,
      });
    }
    fx.field({
      name: 'powder', sprite: 'mote', at: hold + 0.08, emit: 0.32, count: count * 4.8 * fx.intensity,
      from3d: { shape: 'box', at: [0, 0.13, 0], w: spacing * 2.45, h: 0.2, d: 1.1 },
      dir: Math.PI / 2, spread: 2.3, speed: [0.8, 2.5], drag: 1.5, gravity: 5.3,
      life: [0.28, 0.61], size: [0.035, 0.088], sizeOver: u => 1 - u * u,
      color: ['core', 'accent', 'secondary'], glow: 0.24,
    });
    fx.sound('hit', { at: hold, pitch: 1.45, volume: 0.58 });
    fx.feel({ at: hold, shake: 0.09 });
  },
});
