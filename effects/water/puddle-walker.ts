import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { puddleWalker } from '../../shapes/puddle-walker.ts';

type Controls = 'radius' | 'height' | 'travel' | 'steps' | 'lag' | 'depth' | 'bend' | 'wake';

function crossing(fx: Fx<Controls>) {
  const { radius, height, travel, steps, lag, depth, bend, wake } = fx.p as Record<Controls, number>;
  const calm = fx.reduced === true;
  const strideCount = Math.round(steps);
  const reach = radius * Math.sqrt(fx.intensity);
  const size = keys([0, 0], [0.05, reach * 0.82], [0.11, reach], [0.84, reach], [0.9, reach * 0.86], [0.98, 0], [1, 0]);
  const water = {
    phase: fx.rand.next() * 6.283185, height, travel: travel * (calm ? 0.42 : 1),
    steps: strideCount, lag, depth, bend: bend * (calm ? 0.25 : 1), wake: wake * (calm ? 0.6 : 1),
    clock: (u: number) => (u - 0.1) / 0.66,
  };
  // Keep the mirror and its shoreline on the same plane when a host foreshortens the ground.
  const floor = { space: 'ground' as const, size, glow: 0 };
  fx.shape(puddleWalker, { ...floor, name: 'puddle', color: 'secondary', color2: 'primary', color3: 'accent',
    p: { ...water, pass: 0 } });
  fx.shape(puddleWalker, { ...floor, name: 'reflection', color: 'accent', color2: 'primary', color3: 'core',
    p: { ...water, pass: 1 } });
  fx.shape(puddleWalker, { ...floor, name: 'ripples', color: 'primary', color2: 'core', color3: 'accent',
    p: { ...water, pass: 2 } });
  fx.shape(puddleWalker, { name: 'pedestrian', size, glow: 0, color: 'primary', color2: 'secondary', color3: 'accent',
    p: { ...water, pass: 3 } });
  for (let i = 0; i < strideCount; i++) {
    fx.sound('whoosh', { at: fx.duration * (0.1 + 0.66 * i / strideCount), volume: 0.065 * wake, pitch: i % 2 ? 1.6 : 1.4 });
  }
}

export default defineEffect({
  id: 'water.puddle-walker', title: 'A pedestrian’s delayed reflection', category: 'water',
  use: 'Place at the midpoint of a wet sidewalk crossing to let a pedestrian walk ahead of their own reflection.',
  find: {
    en: ['puddle reflection trails pedestrian', 'delayed mirror of a walking figure', 'lagging reflection in rainwater', 'footstep ripples on wet pavement'],
    zh: ['水洼倒影跟在行人身后', '行走的人影延迟倒映', '雨后路面积水倒影', '脚步涟漪'],
  },
  events: ['footstep'], timing: 'once', duration: 3.2, extent: 2.6, extentMax: 3.5,
  kind: 'reflect', objects: ['pedestrian', 'puddle'],
  params: {
    radius: { default: 2.6, min: 1.7, max: 3.5, about: 'Half width of the crossing in world units.' },
    height: { default: 0.86, min: 0.68, max: 0.95, about: 'Height of the walker relative to the crossing radius.' },
    travel: { default: 0.55, min: 0.37, max: 0.63, about: 'How far either end of the walk lies from the centre.' },
    steps: { default: 4, min: 3, max: 6, about: 'Footfalls across the puddle, rounded to a whole step.' },
    lag: { default: 0.14, min: 0.025, max: 0.24, about: 'Fraction of the crossing time the mirrored gait falls behind.' },
    depth: { default: 0.78, min: 0.55, max: 0.94, about: 'Length of the reflection and the water beneath it.' },
    bend: { default: 0.018, min: 0.003, max: 0.044, about: 'Sideways displacement of the image in passing waves.' },
    wake: { default: 1, min: 0.52, max: 1.48, about: 'Spread of the expanding rings at each shoe.' },
  },
  variants: {
    afterimage: { about: 'A long violet reflection lingers a full step behind its owner.',
      params: { depth: 0.94, lag: 0.24, steps: 5, travel: 0.61 }, colors: ['#73d9fb', '#292354', '#f28abd', '#fff2b7'] },
    stillWater: { about: 'A slow, nearly synchronous reflection crosses a clear sheet of water.',
      speed: 0.78, params: { lag: 0.035, bend: 0.003, wake: 0.55, steps: 3, travel: 0.4 }, colors: ['#93e4cf', '#1a485f', '#ffcf72'] },
    brisk: { about: 'Quick short steps break the image into bright slivers in a shallow pool.',
      speed: 1.24, params: { steps: 6, depth: 0.58, wake: 1.45, bend: 0.039, height: 0.76 }, colors: ['#ffbe57', '#492445', '#ff7358'] },
  },
  build: crossing, reduced: crossing,
});
