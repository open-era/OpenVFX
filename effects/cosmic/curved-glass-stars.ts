import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { curvedPane, passingStars } from '../../shapes/curved-glass-stars.ts';

type Controls = 'radius' | 'height' | 'count' | 'starSize' | 'curve' | 'passes' | 'rim' | 'reflection';

function view(calm: boolean) {
  return function build(fx: Fx<Controls>) {
    const { radius, height, count, starSize, curve, passes, rim, reflection } = fx.p as Record<Controls, number>;
    const size = [radius, radius * height] as const;
    const glassClose = { size: keys([0, 1], [0.18, 0.92], [0.68, 0], [1, 0]) };
    const close = { ...glassClose, p: { visibility: keys([0, 1], [0.15, 1], [0.5, 0]) } };
    const phase = fx.rand.next();
    const pixel = fx.look.theme.pixel > 0;
    const columns = Math.max(3, Math.round(count * Math.sqrt(fx.intensity) * (pixel ? 0.76 : 1)));
    const turns = calm ? 0 : Math.round(passes);
    const point = starSize * (fx.look.solid > 0 ? 1.15 : 1);
    // Separate the starfields and viewport pane in Z for real 3D parallax; back bezel slices share glassClose so closing never leaves a ring behind.
    fx.shape(passingStars, {
      name: 'distantStars', facing: 'upright', pos: [0, 0, -0.14 * radius], size, close, color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.48,
      p: { columns: columns + 4, travel: turns, bend: curve, phase, point: point * 0.72,
        rays: 0.24, flicker: calm ? 0.1 : 0.65 },
    });
    fx.shape(passingStars, {
      name: 'nearStars', facing: 'upright', pos: [0, 0, -0.02 * radius], size, close, color: 'primary', color2: 'accent', color3: 'core', glow: 0.78,
      p: { columns, travel: turns * 2, bend: curve, phase: fx.rand.next(), point,
        rays: 1, flicker: calm ? 0.15 : 1 },
    });
    for (const z of [0.025, 0.045, 0.065, 0.085]) {
      fx.shape(curvedPane, {
        name: 'glass', facing: 'upright', pos: [0, 0, z * radius], size, close: glassClose,
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
        p: { rim, shine: 0, phase, sway: 0 },
      });
    }
    fx.shape(curvedPane, {
      name: 'glass', facing: 'upright', pos: [0, 0, 0.105 * radius], size, close: glassClose,
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.18,
      p: { rim, shine: reflection, phase, sway: calm ? 0 : 1 },
    });
    fx.sound('hit', { when: 'stop', volume: 0.09, pitch: 0.6 });
  };
}

export default defineEffect({
  id: 'cosmic.curved-glass-stars',
  title: 'Stars drifting past curved glass',
  category: 'cosmic',
  use: 'Center on a cockpit window during space travel to show stars slipping behind a curved pane.',
  find: {
    en: ['stars drifting past curved glass', 'starfield through a porthole', 'cockpit window star drift', 'space canopy reflections', 'parallax stars'],
    zh: ['星星掠过弧形玻璃', '飞船舷窗外的星空', '驾驶舱玻璃反光', '星空视差移动'],
  },
  events: ['ambient.fireflies'],
  timing: 'loop', duration: 8, release: 0.55, attack: 0.16,
  extent: 2.4, extentMax: 3.2,
  kind: 'glints', objects: ['glass'],
  params: {
    radius: { default: 2.4, min: 1.6, max: 3.2, about: 'Half-width of the window and its surrounding glow.' },
    height: { default: 0.72, min: 0.52, max: 1, about: 'Height relative to the width, up to a round porthole.' },
    count: { default: 8, min: 5, max: 12, about: 'Number of nearby star lanes across the window.' },
    starSize: { default: 0.092, min: 0.065, max: 0.13, about: 'Size of a star relative to the gap between stars.' },
    curve: { default: 0.34, min: 0.06, max: 0.65, about: 'How tightly star paths bend and compress near the edge.' },
    passes: { default: 1, min: 1, max: 3, about: 'Whole widths of distant sky that drift past each cycle.' },
    rim: { default: 0.052, min: 0.026, max: 0.085, about: 'Thickness of the bevel around the pane.' },
    reflection: { default: 1, min: 0.45, max: 1.4, about: 'Breadth of the paired cabin reflections on the glass.' },
  },
  variants: {
    porthole: { about: 'A small circular cabin port with a heavy bevel and a few large stars.',
      params: { radius: 1.8, height: 1, count: 5, starSize: 0.115, rim: 0.085 } },
    flyby: { about: 'A wide, shallow canopy with a dense field rushing past at cruising speed.',
      params: { height: 0.54, count: 11, passes: 3, curve: 0.56, rim: 0.035 }, colors: ['#69dfff', '#4667d9', '#ffba73'] },
    stargazing: { about: 'Slow violet starlight with no glass for a game that supplies its own window.',
      parts: { glass: { off: true } }, params: { height: 0.96, count: 7, starSize: 0.125, curve: 0.12 }, speed: 0.55,
      blend: 'normal', colors: ['#9757e8', '#5550c8', '#dc629e', '#6097e4'] },
  },
  build: view(false),
  reduced: view(true),
});
