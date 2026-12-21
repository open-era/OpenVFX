import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import { snowBank, snowCourse, snowEntry, snowGlint } from '../../shapes/igloo-assembly.ts';

export default defineEffect({
  id: 'ice.igloo-assembly', title: 'Snow bricks forming an igloo', category: 'ice',
  use: 'Place at the foot of a new winter shelter as snow blocks stack into a dome and seal the roof.',
  find: {
    en: ['snow bricks forming igloo dome', 'build an igloo', 'stacking snow blocks', 'arctic snow shelter', 'ice hut construction'],
    zh: ['雪砖堆成圆顶冰屋', '搭建雪屋', '冰砖垒墙', '极地避难所', '雪块堆叠'],
  },
  events: ['spawn'], kind: 'growth', objects: ['bricks', 'entrance'], elemental: true,
  timing: 'once', duration: 2.6, center: [0, 0.9], extent: 2.65, extentMax: 3.45,
  params: {
    radius: { default: 2, min: 1.45, max: 2.55, about: 'Half the breadth of the igloo at ground level.' },
    height: { default: 1, min: 0.8, max: 1.15, about: 'Height of the vault relative to its radius.' },
    courses: { default: 5, min: 4, max: 7, about: 'Number of brick rows from sill to crown.' },
    brickWidth: { default: 0.4, min: 0.29, max: 0.61, about: 'Width of the middle snow blocks in radii.' },
    buildTime: { default: 1.46, min: 1, max: 1.78, about: 'Seconds from the first block to the closing cap.' },
    travel: { default: 0.19, min: 0.07, max: 0.29, about: 'Gap above its bed where each block takes shape.' },
    joints: { default: 0.009, min: 0.003, max: 0.018, about: 'Depth of the shaded seams between blocks.' },
    doorway: { default: 0.42, min: 0.33, max: 0.51, about: 'Size of the projecting tunnel relative to the dome.' },
    powder: { default: 9, min: 4, max: 17, about: 'Snow flecks displaced as each course locks in.' },
  },
  variants: {
    outpost: { about: 'A low, quick shelter built from a few large slabs.', params: { radius: 1.55, height: 0.83, brickWidth: 0.59, courses: 4, buildTime: 1.03 } },
    palace: { about: 'A tall, finely jointed vault with a generous entrance.', params: { radius: 2.36, courses: 7, height: 1.14, doorway: 0.5, brickWidth: 0.3, buildTime: 1.72 } },
    moonlit: { about: 'A violet ice house catches blue moonlight through a flurry of powder.', colors: ['#76bafa', '#383774', '#e0d6ff'], params: { powder: 17, travel: 0.28, joints: 0.015 } },
  },
  build(fx) {
    const { radius, height, courses, brickWidth, buildTime, travel, joints, doorway, powder } = fx.p as Record<
      'radius' | 'height' | 'courses' | 'brickWidth' | 'buildTime' | 'travel' | 'joints' | 'doorway' | 'powder', number>;
    const rows = Math.round(courses);
    const h = height * radius;
    const flight = fx.reduced ? 0.015 : travel;
    const bias = fx.rand.next() * 0.24 - 0.12;
    const leave = (s: number) => 1 - ease.smooth(clamp01((s - 2.03) / 0.44));
    const bed = (u: number) => ease.outCubic(clamp01(u * 6)) * leave(u * fx.duration);
    fx.shape(snowBank, {
      name: 'drift', size: [u => 1.24 * radius * bed(u), u => 0.26 * h * bed(u)],
      pos: [0, 0], color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
      p: { roll: 0.63 },
    });
    const interval = buildTime / (rows + 0.6);
    for (let i = 0; i < rows; i++) {
      const at = i * interval;
      const dur = fx.duration - at;
      const scale = (u: number) => leave(at + u * dur);
      const level = (i + 0.5) / rows;
      const span = 0.5 / rows + 0.16 + flight;
      const pitch = brickWidth * (1 + 0.08 * (fx.rand.next() - 0.5));
      fx.shape(snowCourse, {
        name: 'bricks', at, dur, pos: u => [0, h * level * scale(u)],
        size: [u => radius * 1.08 * scale(u), u => h * span * scale(u)],
        color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
        p: { level, half: 0.5 / rows, span, pitch, shift: 0.5 * ((rows - i) % 2) + bias,
          seed: fx.rand.next() * 20, flight, gap: joints, phase: u => clamp01(u * dur / (1.6 * interval)) },
      });
      const seat = at + 1.23 * interval;
      const reach = Math.sqrt(1 - level * level) * radius;
      fx.sprites({
        name: 'powder', at: seat, emit: 0.09, from: { shape: 'box', w: 1.82 * reach, h: 0.08, at: [0, h * (i + 0.9) / rows] },
        count: Math.round(powder * fx.intensity), sprite: 'mote', life: [0.18, 0.38], gravity: 5.2,
        speed: [0.55, 1.65], dir: Math.PI / 2, spread: 2.4, drag: 2, size: [0.037, 0.084],
        sizeOver: keys([0, 0.35], [0.21, 1], [1, 0]), color: ['core', 'primary', 'secondary'], glow: 0.2,
      });
      fx.sound('hit', { at: seat, pitch: 0.68 + 0.7 * level, volume: 0.17 + 0.08 * level });
    }
    const start = buildTime * 0.32;
    const arch = (u: number) => leave(start + u * (fx.duration - start));
    fx.shape(snowEntry, {
      name: 'entrance', at: start, dur: fx.duration - start, glow: 0,
      pos: u => [0.19 * radius * arch(u), (0.93 * doorway - 0.14) * h * arch(u)],
      size: [u => doorway * radius * arch(u), u => doorway * h * arch(u)],
      color: 'primary', color2: 'secondary', color3: 'core',
      p: { progress: u => ease.out(clamp01(u * (fx.duration - start) / (0.41 * buildTime))) },
    });
    fx.signal('built', buildTime);
    for (let i = 0; i < 3; i++) {
      const x = (i - 1) * 0.6 + bias;
      const y = Math.sqrt(1 - x * x) + 0.13 * x * x;
      fx.shape(snowGlint, { name: 'glints', at: buildTime - 0.1 + i * 0.1, dur: 0.37,
        pos: [x * radius, y * h], size: keys([0, 0], [0.32, radius * (0.13 + 0.07 * fx.rand.next())], [1, 0]),
        color: 'core', color2: 'primary', glow: 0.32 });
    }
  },
});
