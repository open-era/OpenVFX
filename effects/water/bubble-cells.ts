import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { bubbleCells } from '../../shapes/water-bubble-cells.ts';

type Params = 'radius' | 'foamDensity' | 'pressure' | 'wobble' | 'pace' | 'rim' | 'glint';

const draw = (calm: boolean) => (fx: Fx<Params>): void => {
  const { radius, foamDensity, pressure, wobble, pace, rim, glint } = fx.p as Record<Params, number>;
  const phase = fx.rand.next() * TAU;
  const size = radius * Math.sqrt(fx.intensity);
  const motion = wobble * (calm ? 0.16 : 1);
  const dome = size * (0.09 + 0.04 * (pressure - 0.54) / 0.22);
  const spec = {
    space: 'ground' as const,
    size, rot: (fx.rand.next() - 0.5) * 0.68,
    close: { size: keys([0, 1], [0.12, 1.02], [0.52, 0.4], [0.72, 0.055], [0.79, 0]) },
  };
  // The two harmonics trade weight rather than changing frequency at the loop seam.
  const p = {
    phase, density: foamDensity, pressure, wobble: motion, pace: calm ? 0 : pace,
    rim, glint, clock: (u: number) => TAU * u,
  };
  fx.shape(bubbleCells, { ...spec, pos: [0, 0, dome * 0.14], name: 'film', color: 'secondary', color2: 'primary', color3: 'accent',
    glow: 0, p: { ...p, pass: 0 } });
  fx.shape(bubbleCells, { ...spec, pos: u => [0, 0, dome * (0.62 + (calm ? 0 : 0.14 * Math.sin(TAU * u + phase)))],
    name: 'rims', color: 'primary', color2: 'accent', color3: 'secondary',
    glow: 0.16, p: { ...p, pass: 1 } });
  fx.shape(bubbleCells, { ...spec, pos: u => [0, 0, dome * (1.2 + (calm ? 0 : 0.24 * Math.sin(TAU * u + phase)))],
    name: 'reflections', color: 'core', color2: 'accent', color3: 'primary',
    glow: 0.33, p: { ...p, pass: 2 } });
  fx.sound('bubble', { pitch: 1.08, volume: 0.36 });
  fx.sound('pop', { when: 'stop', at: 0.15, volume: 0.28, pitch: 1.3 });
};

export default defineEffect({
  id: 'water.bubble-cells',
  title: 'Wobbling bubble cells',
  category: 'water',
  use: 'Place at the centre of a patch of suds to show tightly packed bubbles wobbling against each other until stopped.',
  find: {
    en: ['wobbling packed bubble cells', 'soap foam raft', 'jiggling cluster of bubbles', 'quivering suds', 'cellular froth'],
    zh: ['紧密排列的气泡晃动', '肥皂泡沫团', '颤动的泡泡群', '蜂窝状泡沫'],
  },
  events: ['water.splash'],
  timing: 'loop', duration: 3, release: 0.48,
  extent: 1.65, extentMax: 2.35,
  kind: 'bubbles', objects: [], elemental: true,
  params: {
    radius: { default: 1.65, min: 0.95, max: 2.3, about: 'Half-width of the patch in effect units.' },
    foamDensity: { default: 2.35, min: 1.65, max: 3.45, about: 'How many rows of bubbles fit from the centre to the edge.' },
    pressure: { default: 0.65, min: 0.54, max: 0.76, about: 'Inflate the cells from round beads to tightly joined foam.' },
    wobble: { default: 0.85, min: 0.18, max: 1.25, about: 'How far each bubble pushes into its neighbours.' },
    pace: { default: 0.54, min: 0, max: 1, about: 'Shift from one slow heave to three quick jiggles per cycle.' },
    rim: { default: 0.075, min: 0.04, max: 0.135, about: 'Thickness of each liquid seam in cell spacings.' },
    glint: { default: 1, min: 0.55, max: 1.45, about: 'Width of the crescent reflections on the film.' },
  },
  variants: {
    suds: { about: 'Small, close-set bubbles for a dense raft of bath foam.', params: { foamDensity: 3.38, pressure: 0.72, rim: 0.096, pace: 0.24 } },
    jelly: { about: 'A handful of plump bouncing cells for a blob of slime.', colors: ['#89e743', '#17705a', '#dfed5c'], params: { foamDensity: 1.72, pressure: 0.59, wobble: 1.2, pace: 0.93 } },
    pearls: { about: 'Slow violet pearls with bright crescents for enchanted pools.', colors: ['#b59cff', '#5537ac', '#48e5e7'], speed: 0.64, params: { pressure: 0.55, glint: 1.42, rim: 0.047, wobble: 0.38 } },
    dented: { about: 'Big tightly pressed bubbles whose flattened edges dent in and spring back.', colors: ['#63d8ff', '#0f5fa8', '#e6fbff'], params: { foamDensity: 1.65, pressure: 0.76, wobble: 1.25, pace: 1, rim: 0.135, glint: 1.2 } },
  },
  build: draw(false), reduced: draw(true),
});
