import { defineEffect } from '../../core/index.ts';
import { bankScour } from '../../shapes/bank-scour.ts';

function sweep(t: number) {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
}

export default defineEffect({
  id: 'water.bank-scour', title: 'Riverbank washout', category: 'water',
  use: 'Place at the waterline where a flood cuts into the bank above it and sweeps soil to the right.',
  find: {
    en: ['rushing water eroding bank', 'riverbank erosion', 'flash flood undercutting soil', 'bank slumping into rapids', 'stream scours a muddy ledge'],
    zh: ['急流冲刷河岸', '洪水侵蚀河堤', '河岸坍塌', '泥沙随水流走'],
  },
  timing: 'once', duration: 2, extent: 2.55, extentMax: 3.1,
  elemental: true, events: ['hit.heavy'], kind: 'liquid', objects: ['bank'],
  params: {
    reach: { default: 2.36, min: 1.75, max: 2.9, about: 'Half length of the river reach in units.' },
    height: { default: 0.54, min: 0.43, max: 0.68, about: 'Height of the exposed earth relative to the reach.' },
    depth: { default: 0.42, min: 0.31, max: 0.59, about: 'Width of the rushing channel relative to the reach.' },
    bite: { default: 0.35, min: 0.15, max: 0.49, about: 'How far the crest bites into the bank relative to its reach.' },
    speed: { default: 2.6, min: 1.3, max: 4.2, about: 'Travel of the current in reach lengths per second.' },
    foam: { default: 0.062, min: 0.025, max: 0.11, about: 'Thickness of the foam gathered against the cut.' },
    clods: { default: 18, min: 7, max: 34, about: 'Number of earth fragments torn from the lip.' },
  },
  variants: {
    freshet: { about: 'A shallow spring run clips a low ledge and carries off fine gravel.', scale: 0.8, params: { bite: 0.16, depth: 0.32, height: 0.44, clods: 8, foam: 0.035 } },
    breach: { about: 'A broad flash flood tears all the way through a low embankment.', params: { height: 0.43, bite: 0.49, depth: 0.57, speed: 3.9, clods: 32, foam: 0.1 }, speed: 1.22 },
    redClay: { about: 'A slow turquoise bend undermines a high shelf of red clay.', colors: ['#149dba', '#194963', '#dc7240', '#ddfbf0'], params: { height: 0.66, speed: 1.55, bite: 0.32, foam: 0.045 }, speed: 0.81 },
    turfSplit: {
      about: 'A green-topped riverbank slowly parts along a dark seam while a thin stream slips through.',
      colors: ['#3f8072', '#3c2b1e', '#5a9638', '#eaf2cf'],
      speed: 0.5,
      params: { speed: 1.3, bite: 0.49, height: 0.66, depth: 0.31, foam: 0.025, clods: 7 },
    },
  },
  build(fx) {
    const { reach, height, depth, bite, speed, foam, clods } = fx.p as Record<'reach' | 'height' | 'depth' | 'bite' | 'speed' | 'foam' | 'clods', number>;
    const grain = fx.rand.angle();
    const motion = fx.reduced ? 0.28 : 1;
    const radius = reach * Math.sqrt(fx.intensity);
    const size = (u: number) => radius * sweep(u / 0.12) * sweep((0.965 - u) / 0.23);
    const cut = (u: number) => bite * (0.26 * sweep((u - 0.1) / 0.21) + 0.53 * sweep((u - 0.3) / 0.16) + 0.21 * sweep((u - 0.49) / 0.19));
    const phase = (u: number) => 2 * u * speed * motion;
    fx.shape(bankScour, {
      name: 'bank', dur: 2, size, color: 'accent', color2: 'secondary', color3: 'core', glow: 0,
      p: { land: 1, cut, height, grain },
    });
    fx.shape(bankScour, {
      name: 'rapids', dur: 2, size, color: 'primary', color2: 'secondary', color3: 'core', glow: 0.04,
      p: { cut, depth, phase, grain, froth: foam },
    });

    // Mud peels off in successive tongues behind the three failures of the lip.
    for (let i = 0; i < 3; i++) {
      const at = 0.36 + 0.31 * i;
      const source = cut(at / 2) - 0.074;
      const drift = fx.rand.angle();
      fx.ribbon({
        name: 'silt', at, dur: 0.63, color: ['accent', 'accent', 'secondary'], glow: 0,
        path: (s, u) => {
          const t = sweep((u - 0.12) / 0.88) + s * (sweep(u * 1.38) - sweep((u - 0.12) / 0.88));
          const x = -0.095 + t * 0.90;
          const y = source - (source + depth * (0.38 + i * 0.09)) * sweep(t * 1.66) - x * 0.19
            + 0.032 * Math.sin(13 * t - u * speed * motion + drift);
          return [radius * x, radius * y];
        },
        width: u => radius * (0.075 + foam * 0.74) * Math.sin(Math.PI * u),
        taper: s => Math.sin(Math.PI * s) * (1.14 - 0.62 * s),
      });
      fx.sprites({
        name: 'clods', at, emit: 0.14, count: clods * fx.intensity / 3, sprite: 'shard',
        from: { shape: 'disc', at: [-0.1 * radius, (source + 0.09) * radius], r: 0.085 * radius },
        life: [0.32, 0.51], speed: [0.58 * radius * motion, 1.55 * radius * motion], dir: 0.08, spread: 0.87,
        gravity: radius * 3.9 * motion, spin: [-7 * motion, 8 * motion], size: [0.033 * radius, 0.077 * radius],
        sizeOver: u => sweep((1 - u) / 0.55), color: ['secondary', 'accent', 'secondary'], glow: 0,
      });
      fx.sprites({
        name: 'spray', at: at + 0.08, emit: 0.18, count: (4 + foam * 86) * fx.intensity, sprite: 'mote',
        from: { shape: 'disc', at: [0, radius * source], r: 0.094 * radius },
        life: [0.25, 0.43], speed: [radius * 0.68 * motion, radius * 1.81 * motion], dir: 0.94, spread: 1.58,
        gravity: radius * 6.5 * motion, size: [0.014 * radius, 0.035 * radius], aspect: [1, 1.7],
        sizeOver: u => 1 - u * u, color: ['core', 'core', 'primary'], glow: 0.23,
      });
    }
    fx.sound('rain', { volume: 0.58, pitch: 0.76 });
    fx.sound('hit', { at: 0.69, pitch: 0.59, volume: 0.38 });
    fx.feel({ shake: 0.09, at: 0.69 });
  },
});
