import { clamp01, defineEffect, ease, fall, keys, TAU } from '../../core/index.ts';
import { leafBasin, leafRun, rainLeaf } from '../../shapes/water-leaf-overflow.ts';

export default defineEffect({
  id: 'water.leaf-overflow',
  title: 'Rainwater spilling from a leaf',
  category: 'water',
  use: 'Place at the middle of a cupped leaf when a shower fills it enough to spill over the tip.',
  find: {
    en: ['leaf rainwater pool spilling over', 'rain collecting in a leaf', 'leaf tip dripping', 'water running down a leaf vein', 'overflowing dew puddle'],
    zh: ['叶片积水溢出', '雨水汇聚在叶子上', '叶尖滴水', '雨水顺着叶脉流下', '露水滑落'],
  },
  events: ['water.splash'],
  timing: 'once',
  duration: 2.4,
  extent: 2.12,
  extentMax: 2.65,
  kind: 'liquid',
  objects: ['leaf'],
  params: {
    span: { default: 1.92, min: 1.38, max: 2.36, about: 'Half span of the leaf and its central channel.' },
    breadth: { default: 1, min: 0.76, max: 1.27, about: 'Breadth of the blade and its rain basin.' },
    bend: { default: 0.23, min: 0.13, max: 0.36, about: 'How far the loaded tip leans down.' },
    fillTime: { default: 0.68, min: 0.48, max: 0.88, about: 'Seconds before the full pool starts to run over.' },
    stream: { default: 0.061, min: 0.037, max: 0.092, about: 'Thickness of the rivulet pouring out of the pool.' },
    drops: { default: 4, min: 2, max: 12, about: 'Number of beads that break free of the tip.' },
    beadSize: { default: 0.132, min: 0.088, max: 0.174, about: 'Radius of each falling bead of water.' },
    shower: { default: 5, min: 2, max: 11, about: 'Number of raindrops feeding the pool.' },
  },
  variants: {
    cloudburst: { about: 'A broad tropical leaf sheds a heavy downpour in a thick stream.',
      params: { breadth: 1.22, bend: 0.35, fillTime: 0.49, shower: 11, drops: 11, stream: 0.089 }, speed: 1.18 },
    dew: { about: 'A small leaf releases a few fat beads of morning dew.',
      params: { span: 1.43, breadth: 0.8, drops: 3, stream: 0.041, beadSize: 0.125, fillTime: 0.84 }, parts: { rain: { off: true } }, speed: 0.8 },
    autumn: { about: 'A long copper leaf catches a late shower before the water runs clear.',
      parts: { leaf: { colors: ['#f8b036', '#a7321c', '#ffe799'] } }, params: { span: 2.3, bend: 0.16, breadth: 0.81, shower: 3 } },
    snowmelt: { about: 'Cold meltwater creeps off a frost-white leaf in a slow line of fat pale beads.',
      colors: ['#c9eeff', '#5aa6d4', '#ffffff'],
      parts: { leaf: { colors: ['#dcefff', '#6fa3c9', '#ffffff'] }, rain: { off: true } },
      params: { span: 1.68, breadth: 0.88, bend: 0.3, fillTime: 0.72, stream: 0.055, drops: 7, beadSize: 0.17 }, speed: 0.7 },
    brimStream: { about: 'Rainwater streams off a wide flat straw brim in one long thick steady line of falling beads.',
      parts: { leaf: { colors: ['#f4d27a', '#9c6b2c', '#fff2c4'] } },
      params: { span: 2.36, breadth: 1.27, bend: 0.13, fillTime: 0.48, stream: 0.092, drops: 12, beadSize: 0.13, shower: 11 }, speed: 1.1 },
  },
  build(fx) {
    const { span, breadth, bend, fillTime, stream, drops, beadSize, shower } = fx.p as Record<
      'span' | 'breadth' | 'bend' | 'fillTime' | 'stream' | 'drops' | 'beadSize' | 'shower', number>;
    const k = Math.sqrt(fx.intensity);
    const width = span * k;
    const height = 1.56 * k;
    const phase = TAU * fx.rand.next();
    const hit = 0.62 * fx.rand.next() - 0.31;
    const tipX = 0.8 * width;
    const tipY = (-0.1566 - 0.8 * bend) * height;
    const life = fx.duration;
    const hold = keys([0, 0.12], [0.065, 1], [0.73, 1], [0.86, 0.73], [0.96, 0]);
    const size = [(u: number) => width * hold(u), (u: number) => height * hold(u)] as const;
    const runoff = (u: number) => clamp01((u * life - fillTime) / 0.31);
    const drain = fall(0.51, ease.inOut);
    const neck = keys([0, 1], [0.63, 1], [0.71, 0.35], [0.75, 0]);
    const wave = (u: number) => clamp01((u * life - 0.46) / 0.68);

    fx.shape(rainLeaf, {
      name: 'leaf', dur: life, size, color: 'accent', color2: 'secondary', color3: 'core', glow: 0,
      p: { breadth, bend, phase },
    });
    fx.shape(leafBasin, {
      name: 'pool', dur: life, size, color: 'primary', color2: 'secondary', color3: 'core', glow: 0.09,
      p: {
        breadth, hit, phase: u => phase + 8 * u,
        level: u => (0.48 + 0.54 * ease.smooth(clamp01(u * life / fillTime))) * (0.31 + 0.69 * drain(u)),
        ripple: u => 1.14 * ease.out(wave(u)), wave: u => Math.sin(Math.PI * wave(u)),
      },
    });
    fx.shape(leafRun, {
      name: 'spill', dur: life, size, color: 'primary', color2: 'secondary', color3: 'core', glow: 0.07,
      p: {
        bend, phase: u => phase + 26 * u, head: u => ease.smooth(runoff(u)),
        width: u => stream * ease.out(runoff(u)) * neck(u),
        bead: u => ease.smooth(clamp01((runoff(u) - 0.74) / 0.26)) * (0.85 + 0.23 * Math.cos(phase + 5 * drops * u)) * drain(u),
      },
    });
    fx.sprites({
      name: 'rain', sprite: 'drop', count: Math.round(shower * fx.intensity), emit: fillTime * 0.84,
      from: { shape: 'line', from: [-0.34 * width, 1.48 * k], to: [0.14 * width, 1.48 * k] },
      gravity: 11.3 * k, life: 0.51, size: [0.068 * k, 0.098 * k], aspect: 1.92, rot: -Math.PI / 2,
      sizeOver: keys([0, 0], [0.22, 1], [0.86, 1], [1, 0]), color: ['primary', 'core', 'primary'], glow: 0.18,
    });
    fx.sprites({
      name: 'drips', sprite: 'drop', at: fillTime + 0.31, emit: 1.29 - fillTime,
      from: { shape: 'point', at: [tipX, tipY] }, count: Math.round(drops * fx.intensity),
      life: [0.48, 0.57], dir: 0, speed: [0.07 * k, 0.42 * k], spread: 0.26, gravity: 8.6 * k,
      size: [beadSize * 0.76 * k, beadSize * 1.24 * k], aspect: 1.17, rot: -Math.PI / 2,
      sizeOver: keys([0, 0.53], [0.16, 1], [0.65, 0.94], [1, 0]), color: ['primary', 'core', 'primary'], glow: 0.15,
    });
    fx.sound('rain', { volume: 0.21, pitch: 1.24 });
    fx.sound('pop', { at: fillTime + 0.31, volume: 0.18, pitch: 1.44 });
  },
});
