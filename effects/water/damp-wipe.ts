import { defineEffect, ease } from '../../core/index.ts';
import { dampWipe } from '../../shapes/damp-wipe.ts';

export default defineEffect({
  id: 'water.damp-wipe',
  title: 'Damp wipe drying inward',
  category: 'water',
  use: 'Centre on a freshly wiped surface to leave a wet cloth streak that dries from both margins toward its middle.',
  find: {
    en: ['damp wipe streak drying inward', 'wet rag swipe', 'cloth streak evaporating', 'receding wet edges', 'damp smear drying on glass'],
    zh: ['湿抹布擦痕向内干燥', '水痕从边缘向中心干去', '湿布擦过玻璃', '擦拭水迹蒸发'],
  },
  events: ['water.splash'],
  timing: 'once', duration: 2.8,
  extent: 2.6, extentMax: 3.6,
  kind: 'creep', objects: [],
  params: {
    reach: { default: 2.35, min: 1.7, max: 3.15, about: 'Half length of the cloth pass including its loose ends.' },
    breadth: { default: 1.14, min: 0.78, max: 1.46, about: 'Width of the damp swath in units.' },
    bend: { default: 0.38, min: -0.46, max: 0.5, about: 'Arch of the hand stroke, with negative values dipping at the centre.' },
    tilt: { default: 0.16, min: -0.38, max: 0.4, about: 'Angle of the wipe in radians.' },
    threads: { default: 7, min: 3, max: 11, about: 'Number of cloth ridges across the wet band.' },
    bead: { default: 0.86, min: 0.52, max: 1.12, about: 'Size of the droplets squeezed out at the margins.' },
    swipe: { default: 0.18, min: 0.08, max: 0.34, about: 'Fraction of the play used to lay down the wet streak.' },
    soak: { default: 0.12, min: 0.03, max: 0.29, about: 'Fraction of the play the water rests before drying.' },
  },
  variants: {
    fingertip: { about: 'A narrow fingertip mark dries quickly on a misted pane.',
      speed: 1.35, params: { reach: 1.72, breadth: 0.78, threads: 3, tilt: -0.33, bead: 0.55, soak: 0.04 } },
    sponge: { about: 'A saturated sponge leaves a broad bowed band and heavy beads.',
      colors: ['#55c9d8', '#246795', '#b3f4ee'], speed: 0.81,
      params: { breadth: 1.45, bend: -0.46, tilt: 0.02, soak: 0.28, bead: 1.1, threads: 5 } },
    squeegee: { about: 'A long straight pass leaves fine parallel lines without stray drops.',
      params: { reach: 3.1, breadth: 0.85, tilt: 0, bend: 0, swipe: 0.1, threads: 11 }, parts: { beads: { off: true } } },
    defrost: { about: 'A wide icy visor clears from its perimeter inward as the frost warms away.',
      colors: ['#8fdcff', '#e8fbff', '#ffffff'], speed: 0.9,
      params: { reach: 3.05, breadth: 1.42, bend: -0.1, tilt: 0, threads: 4, bead: 0.58, swipe: 0.1, soak: 0.24 },
      parts: { beads: { off: true } } },
    paperDry: { about: 'A broad matte sheet of wet paper lightens from its edges inward as it dries.',
      colors: ['#b8ae94', '#f2ecda', '#fffdf6'], speed: 0.72,
      params: { reach: 2.9, breadth: 1.46, bend: 0, tilt: 0, threads: 8, bead: 0.52, swipe: 0.08, soak: 0.04 },
      parts: { beads: { off: true }, sheen: { off: true } } },
  },
  build(fx) {
    const { reach, breadth, bend, tilt, threads, bead, swipe, soak } = fx.p as Record<
      'reach' | 'breadth' | 'bend' | 'tilt' | 'threads' | 'bead' | 'swipe' | 'soak', number>;
    const k = Math.sqrt(fx.intensity);
    const phase = fx.rand.range(1, 19);
    const rot = tilt + fx.rand.range(-0.035, 0.035);
    const start = swipe + soak;
    const front = (u: number) => fx.reduced ? 1 : 2 * ease.out(Math.min(1, u / swipe)) - 1;
    const dry = (u: number) => Math.max(0, (u - start) / (1 - start));
    for (const [name, pass, color, z] of [['film', 0, 'primary', 0.01], ['sheen', 1, 'accent', 0.025], ['beads', 2, 'primary', 0.05]] as const) {
      fx.shape(dampWipe, {
        name, space: 'ground', pos: [0, 0, z], size: [reach*k, breadth*k], rot, dur: fx.duration,
        color, color2: 'secondary', color3: pass === 0 ? 'accent' : 'core', glow: pass === 1 ? 0.14 : 0,
        alpha: u => Math.min(1, (1 - dry(u)) * 6),
        p: { pass, phase, front, dry, bend, threads, ratio: breadth / reach, bead },
      });
    }
    fx.sound('rain', { volume: 0.12, pitch: 1.15 });
  },
});
