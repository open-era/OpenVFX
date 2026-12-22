import { defineEffect } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { serpentHide } from '../../shapes/serpent-hide.ts';

function breathing(motion: number) {
  return function build(fx: Fx) {
    const { radius, rows, depth, bend, lift, breath, lag } = fx.p as Record<
      'radius' | 'rows' | 'depth' | 'bend' | 'lift' | 'breath' | 'lag', number>;
    const size = radius * Math.sqrt(fx.intensity);
    const phase = fx.rand.range(-0.14, 0.14);
    const p = { rows, depth, bend, lift, breath, lag, phase, motion };
    const close = { size: (u: number) => Math.max(0, 1 - u * 1.32) ** 2 };
    const yLift = 0.39 * size;
    const pulse = (u: number) => 0.94 + 0.06 * Math.sin(Math.PI * 2 * (u + phase)) * motion;
    fx.shape(ring, {
      name: 'reflections', space: 'ground', pos: [0, 0, 0], close,
      size: [u => size * 1.06 * pulse(u), u => size * 0.3 * pulse(u)],
      color: 'accent', color2: 'core', glow: 0.34,
      p: { radius: 0.85, width: 0.036, bloom: 0.85 },
    });
    fx.shape(serpentHide, { name: 'fins', pos: [0, yLift, -0.09 * size], facing: 'upright', size, close, p: { ...p, pass: 0 },
      color: 'secondary', color2: 'accent', color3: 'primary', glow: 0 });
    fx.shape(serpentHide, { name: 'scales', pos: [0, yLift, 0], facing: 'upright', size, close, p: { ...p, pass: 1 },
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0 });
    fx.shape(serpentHide, { name: 'reflections', pos: [0, yLift, 0.08 * size], facing: 'upright', size, close, p: { ...p, pass: 2 },
      color: 'accent', color2: 'core', glow: 0.32 });
    fx.sound('rain', { loop: true, volume: 0.12, pitch: 0.62 });
  };
}

export default defineEffect({
  id: 'water.serpent-scale-breath',
  title: 'Breathing sea serpent scales',
  category: 'water',
  use: 'Place over a resting sea serpent’s flank where its scales lift with each breath above the waterline.',
  find: {
    en: ['breathing sea serpent scales', 'leviathan idle', 'sea dragon breathing', 'wet reptile scales', 'dorsal fins'],
    zh: ['海蛇鳞片呼吸', '海龙起伏', '巨兽待机', '湿润的鳞片', '背鳍'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: 3,
  release: 0.65,
  extent: 2.35,
  extentMax: 3.1,
  center: [0, 0.8],
  kind: 'deform',
  objects: ['fins', 'scales'],
  params: {
    radius: { default: 2.2, min: 1.45, max: 2.9, about: 'Half the width of the visible coil in world units.' },
    rows: { default: 10, min: 6, max: 15, about: 'Number of overlapping scale columns across the flank.' },
    depth: { default: 0.32, min: 0.24, max: 0.38, about: 'Thickness of the resting flank relative to the coil width.' },
    bend: { default: 0.43, min: 0.26, max: 0.58, about: 'How steeply the back curves down into the water.' },
    lift: { default: 0.22, min: 0.12, max: 0.3, about: 'Height of the swept fins above the spine.' },
    breath: { default: 0.4, min: 0.16, max: 0.58, about: 'How much the rib cage expands on the inhale.' },
    lag: { default: 0.23, min: 0.05, max: 0.45, about: 'Delay in cycles for the breath to travel from the middle to the tail.' },
  },
  variants: {
    sleeping: { about: 'A submerged sleeper takes slow, shallow breaths beneath small folded fins.',
      speed: 0.62, params: { lift: 0.12, breath: 0.18, bend: 0.55, rows: 13 } },
    tideKing: { about: 'Broad jade plates and tall golden fins mark an ancient leviathan.',
      colors: ['#35c5ae', '#093455', '#f5b74e'], params: { rows: 6, lift: 0.3, depth: 0.38 } },
    gasping: { about: 'A wounded serpent draws quick, uneven breaths that ripple down its back.',
      speed: 1.65, params: { breath: 0.58, lag: 0.45, bend: 0.28, depth: 0.27 } },
  },
  build: breathing(1),
  reduced: breathing(0.2),
});
