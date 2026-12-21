import { defineEffect, ease, fall, keys } from '../../core/index.ts';
import { glazedJar } from '../../shapes/glazed-jar.ts';
import { disc } from '../../shapes/basic.ts';

export default defineEffect({
  id: 'destruction.pottery-stack-crash',
  title: 'Stacked pottery crashing into shards',
  category: 'destruction',
  use: 'Play at the foot of a stack of ceramic jars when a collision sends them tumbling onto the floor.',
  find: {
    en: ['stacked pottery crashing into shards', 'toppling stack of ceramic jars', 'clay pots smashing one after another', 'falling crockery breaking on the floor'],
    zh: ['堆叠陶罐倒塌摔碎', '一摞陶器接连砸碎', '瓷罐倾倒碎片飞溅', '瓦罐落地破裂'],
  },
  events: ['break.glass', 'hit.heavy'], kind: 'debris', objects: ['pots'], elemental: true,
  timing: 'once', duration: 1.65, center: [0, 1.35], extent: 2.38, extentMax: 3.12,
  params: {
    width: { default: 0.78, min: 0.61, max: 0.94, about: 'Half-width of the bottom jar including the handles.' },
    height: { default: 0.72, min: 0.56, max: 0.85, about: 'Height scale of the thrown vessels.' },
    band: { default: 0.2, min: 0.11, max: 0.32, about: 'Breadth of the painted diamond band around each belly.' },
    topple: { default: 1, min: 0.45, max: 1.35, about: 'Sideways travel and roll before each pot strikes the floor.' },
    interval: { default: 0.19, min: 0.13, max: 0.235, about: 'Seconds between successive breakages.' },
    count: { default: 16, min: 8, max: 26, about: 'Number of large ceramic wedges released per pot.' },
    size: { default: 0.19, min: 0.12, max: 0.27, about: 'Radius of each broken piece before variation.' },
    speed: { default: 2.65, min: 1.5, max: 3.45, about: 'Outward launch speed of the flying pieces.' },
  },
  variants: {
    terracotta: { about: 'Squat earthenware storage pots break into a few heavy pieces close to the stack.',
      colors: ['#e58048', '#732e27', '#ffdc91'], params: { width: 0.94, height: 0.57, count: 9, size: 0.26, speed: 1.65 } },
    porcelain: { about: 'Tall blue and white porcelain jars spray a wide fan of fine splinters.',
      colors: ['#d7f6ff', '#253087', '#3688d6'], params: { width: 0.64, height: 0.81, band: 0.29, count: 26, size: 0.13, speed: 3.4 } },
    avalanche: { about: 'A sideways blow knocks the entire stack down in rapid succession.',
      speed: 1.22, params: { topple: 1.35, interval: 0.13, count: 22, size: 0.23 } },
  },
  build(fx) {
    const { width, height, band, topple, interval, count, size, speed } = fx.p as
      Record<'width' | 'height' | 'band' | 'topple' | 'interval' | 'count' | 'size' | 'speed', number>;
    const motion = fx.reduced ? 0.42 : 1;
    const side = fx.rand.sign();
    const lean = topple * motion * side;
    const launch = speed * motion;
    const turn = fx.rand.range(0.82, 1.12);
    const wedge = size * Math.sqrt(16 / count);
    const recede = fall(0.69);
    const tumble = fall(0.63, ease.out);
    const settle = keys([0, 0.1], [0.3, 0.87], [0.62, 0.83], [1, 0]);
    let base = 0;
    for (let i = 0; i < 3; i++) {
      const h = height * (1 - 0.075 * i);
      const w = width * (1 - 0.11 * i);
      const start = base + 0.84 * h;
      base += 1.59 * h;
      const hit = 0.38 + i * interval;
      const dx = lean * (i === 0 ? -0.38 : i === 1 ? 0.22 : 0.87);
      const depth = (i - 1) * 0.105;
      const twist = (i === 0 ? 0.59 : -0.26 - i * 0.48) * lean * turn;
      const rock = fx.rand.range(0.05, 0.12) * (i + 1) * lean;
      const phase = fx.rand.next();
      const drop = (u: number) => Math.max(0, (u * hit - 0.22) / (hit - 0.22));
      const sway = (u: number) => Math.sin(Math.min(1, u * hit / 0.36) * Math.PI) * rock;
      const glaze = i === 1 ? 'accent' : 'primary';
      const trim = i === 1 ? 'primary' : 'accent';
      const potX = (u: number) => dx * drop(u) ** 1.4 + sway(u);
      fx.shape(disc, { name: 'shadow', space: 'ground', dur: hit + 0.41,
        pos: u => [potX(Math.min(1, u * (hit + 0.41) / hit)), depth * drop(Math.min(1, u * (hit + 0.41) / hit))],
        size: [w, w * 0.26], color: 'secondary', color2: 'secondary', glow: 0,
        alpha: u => (i === 0 ? 0.32 : 0.21 * u) * recede(u), p: { hole: -0.1, bloom: 0 } });
      // Keep the painted body, crack and contact cue on the same timed path.
      fx.shape(glazedJar, { name: 'pots', dur: hit,
        pos: u => [potX(u), start - (start - 0.76 * h) * drop(u) ** 2],
        rot: u => twist * drop(u) ** 1.7 - sway(u), size: [w, h],
        color: glaze, color2: 'secondary', color3: trim, glow: 0,
        p: { phase, band, split: u => Math.max(0, 1 - (1 - u) * hit / 0.115) } });
      fx.mesh({ name: 'shards', geometry: 'shards', pos: [dx, depth, 0.37 * h], at: hit, dur: 0.59,
        radius: w * 0.27, count: Math.round(count * fx.intensity), rot: phase * 6.28,
        speed: launch, lift: 3.1 * motion, gravity: 12 * motion, drag: 1.35, spin: 10 * motion,
        size: u => wedge * 1.54 * tumble(u), variation: 0.34, color: glaze, color2: 'secondary',
        color3: trim, rim: 0.37, fallback: 'none' });
      fx.field({ name: 'chips', at: hit, sprite: 'shard', count: Math.round(count * 0.95 * fx.intensity),
        from3d: { shape: 'cone', at: [dx, 0.1, depth], h: 0.17, r: w * 0.52 },
        speed: [launch * 0.83, launch * 1.85], gravity: 9.5 * motion, drag: 1.9, dragZ: 2.2,
        life: [0.2, 0.38], size: [size * 0.23, size * 0.55], aspect: [1.1, 1.95],
        spin: [-12 * motion, 12 * motion], sizeOver: fall(0.48), color: ['core', trim, glaze, 'secondary'], glow: 0.08 });
      // Low pieces slide out over the floor and outlast the airborne fragments.
      fx.mesh({ name: 'rubble', geometry: 'shards', at: hit + 0.08, dur: 0.66,
        pos: [dx, depth, 0.05], count: Math.round(count * 0.64 * fx.intensity), rot: phase * 5,
        radius: u => w * 0.21 + launch * 0.26 * ease.outCubic(u), speed: 0, lift: 0, gravity: 0, spin: 0,
        size: u => wedge * 1.15 * settle(u), variation: 0.56,
        color: trim, color2: 'secondary', color3: glaze, rim: 0.22, fallback: 'none' });
      fx.sound('hit', { at: hit, pitch: 0.91 + i * 0.23, volume: 0.68 - i * 0.09 });
      fx.sound('hit', { at: hit + 0.074, pitch: 1.75 + i * 0.08, volume: 0.21 });
      fx.feel({ at: hit, shake: 0.13 - 0.025 * i });
    }
  },
});
