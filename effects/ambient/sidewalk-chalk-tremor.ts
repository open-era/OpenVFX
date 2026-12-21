import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { chalkCourt } from '../../shapes/ambient-sidewalk-chalk-tremor.ts';

type Controls = 'radius' | 'width' | 'tremor' | 'speed' | 'grit' | 'lean' | 'ticks';

function build(fx: Fx<Controls>): void {
  const { radius, width, tremor, speed, grit, lean, ticks } = fx.p as Record<Controls, number>;
  const phase = fx.rand.angle();
  const size = radius * Math.sqrt(fx.intensity);
  const cycles = fx.reduced ? 1 : Math.round(speed * fx.duration);
  const reach = tremor * (fx.reduced ? 0.12 : 1);
  const p = { phase, beat: (u: number) => u * TAU * cycles, reach, width, grit, lean, ticks: Math.round(ticks) };
  const close = { size: keys([0, 1], [0.12, 0.93], [0.38, 0.61], [0.63, 0], [1, 0]) };
  fx.shape(chalkCourt, {
    name: 'grid', space: 'ground', size, close, color: 'primary', color2: 'secondary', color3: 'core',
    p: { ...p, pass: 0 },
  });
  fx.shape(chalkCourt, {
    name: 'numbers', space: 'ground', size, close, color: 'accent', color2: 'secondary', color3: 'core',
    p: { ...p, pass: 1 },
  });
  fx.shape(chalkCourt, {
    name: 'quiver', space: 'ground', size, close, color: 'secondary', color2: 'primary', color3: 'accent',
    p: { ...p, pass: 2 },
  });
  fx.sound('hit', { volume: 0.14, pitch: 0.72 });
}

export default defineEffect({
  id: 'ambient.sidewalk-chalk-tremor', category: 'ambient', title: 'Sidewalk chalk tremor',
  use: 'Place at the centre of a pavement drawing when footsteps or a rumbling train make the chalk lines shake in place.',
  find: {
    en: ['sidewalk chalk lines vibrating', 'shaking hopscotch grid', 'pavement chalk tremor', 'quivering chalk marks'],
    zh: ['人行道粉笔线震动', '跳房子格子颤动', '地面粉笔画抖动'],
  },
  events: ['world.quake'], kind: 'jolt', objects: [],
  timing: 'loop', duration: 2, attack: 0, release: 0.42, extent: 2.6, extentMax: 3.6,
  params: {
    radius: { default: 2.6, min: 1.7, max: 3.6, about: 'Half the width of the patch of pavement in units.' },
    width: { default: 0.026, min: 0.018, max: 0.036, about: 'Chalk stick radius as a fraction of the patch radius.' },
    tremor: { default: 0.043, min: 0.012, max: 0.065, about: 'Sideways travel of the chalk in patch radii.' },
    speed: { default: 4, min: 1.5, max: 5, about: 'Vibrations per second in half-cycle steps.' },
    grit: { default: 0.74, min: 0.18, max: 1, about: 'Roughness of the edges and amount of loose pigment.' },
    lean: { default: 0.12, min: -0.17, max: 0.17, about: 'Sideways slant of the hopscotch court.' },
    ticks: { default: 2, min: 1, max: 3, about: 'Number of curved shake marks on either side.' },
  },
  variants: {
    pastel: { about: 'Broad pink and mint chalk shivers gently on the playground.', colors: ['#f998b2', '#67b9ae', '#ffe299'], params: { width: 0.035, speed: 2, tremor: 0.022, ticks: 1 } },
    rumble: { about: 'A hard passing rumble sets off three sharp vibration marks.', params: { speed: 5, tremor: 0.064, ticks: 3, lean: -0.14, grit: 1 } },
    faded: { about: 'A small weathered drawing twitches without the extra shake marks.', params: { radius: 1.85, width: 0.019, speed: 2.5, grit: 0.98 }, parts: { quiver: { off: true } } },
  },
  build, reduced: build,
});
