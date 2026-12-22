import { defineEffect, keys, type Fx } from '../../core/index.ts';
import { vacuumBell, suspendedPlume } from '../../shapes/vacuum-glass-plume.ts';

function floatPlume(motion: number) {
  return (fx: Fx) => {
    const { radius, rim, length, breadth, barbs, swing, beats, drift } = fx.p as Record<
      'radius' | 'rim' | 'length' | 'breadth' | 'barbs' | 'swing' | 'beats' | 'drift', number>;
    const size = 2 * Math.sqrt(fx.intensity);
    const close = { size: keys([0, 1], [0.14, 0.96], [0.5, 0.32], [0.7, 0]) };
    const phase = fx.rand.range(0, 2 * Math.PI);
    const cycle = (u: number) => u * 2 * Math.PI + phase;
    const beat = (u: number) => Math.round(beats) * cycle(u) + 0.44 * Math.sin(cycle(u));
    const R = radius * size;
    // The seal stands at the back of the chamber, under the bell.
    fx.shape(vacuumBell, {
      name: 'seal', size, close, color: 'secondary', color2: 'accent', color3: 'core', glow: 0,
      facing: 'upright', pos: [0, 0, -0.1 * R],
      p: { radius, rim, base: 1 },
    });
    // Work in the same local frame for the glass and feather so they close together.
    const clearance = Math.min(1, (radius - rim) / (length + 0.1));
    const lift = Math.min(0.1, 0.57 - length);
    const vane = {
      span: length, breadth, barbs,
      drift: (u: number) => motion * drift * clearance * Math.sin(cycle(u)),
      bob: (u: number) => 0.035 + motion * lift * (0.78 * Math.cos(2 * cycle(u)) + 0.22 * Math.sin(beat(u))),
      lean: (u: number) => 0.21 + motion * clearance * swing * (0.83 * Math.sin(beat(u)) + 0.17 * Math.sin(cycle(u))),
      flex: (u: number) => motion * 0.16 * Math.cos(beat(u) - 0.47),
      roll: (u: number) => motion * 0.36 * Math.cos(beat(u) + 0.32),
    };
    // The plume hangs turned a little across the chamber and drifts forward and back inside the bell.
    const turn: [number, number, number] = [0.43, 0, 0.9];
    const sway = (u: number): [number, number, number] => [0, 0, 0.32 * R * Math.sin(cycle(u) + 0.6) * (0.3 + 0.7 * motion)];
    fx.shape(suspendedPlume, {
      name: 'feather', size, close, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.12, p: vane,
      facing: turn, pos: sway,
    });
    fx.shape(suspendedPlume, {
      name: 'quill', size, close, color: 'core', color2: 'primary', glow: 0.18, p: { ...vane, shaft: 1 },
      facing: turn, pos: sway,
    });
    fx.shape(vacuumBell, {
      name: 'glass', size, close, color: 'primary', color2: 'secondary', color3: 'core', glow: 0.06,
      facing: 'upright', pos: [0, 0, 0.12 * R],
      p: { radius, rim, shine: u => motion * Math.sin(cycle(u) - 0.25) },
    });
    fx.sound('whoosh', { volume: 0.12 });
  };
}

export default defineEffect({
  id: 'ambient.vacuum-glass-plume',
  title: 'Fluttering plume in a vacuum bell',
  category: 'ambient',
  use: 'Place at the centre of a vacuum display to keep a single feather fluttering behind curved glass.',
  find: {
    en: ['plume fluttering inside vacuum glass', 'feather suspended in a bell jar', 'floating quill in a vacuum chamber', 'weightless feather under glass'],
    zh: ['真空玻璃罩里飘动的羽毛', '钟形罩内悬浮的羽毛', '真空舱里的羽翎', '失重羽毛摆动'],
  },
  events: ['ambient.dust'],
  timing: 'loop', duration: 5, release: 0.65, attack: 0.16,
  extent: 2, kind: 'strips', objects: ['glass', 'seal'], elemental: true,
  params: {
    radius: { default: 0.58, min: 0.52, max: 0.73, about: 'Half-width of the bell and its matching seal.' },
    rim: { default: 0.038, min: 0.024, max: 0.065, about: 'Thickness of the curved glass wall.' },
    length: { default: 0.48, min: 0.33, max: 0.54, about: 'Half the distance from bare quill to tip.' },
    breadth: { default: 0.17, min: 0.115, max: 0.205, about: 'Width of the vanes on either side of the shaft.' },
    barbs: { default: 9, min: 5, max: 15, about: 'Number of split barbs along each vane.' },
    swing: { default: 0.49, min: 0.12, max: 0.63, about: 'Angle in radians that the plume rocks from its resting tilt.' },
    beats: { default: 3, min: 1, max: 6, about: 'Number of flutter strokes per loop, rounded to a whole stroke.' },
    drift: { default: 0.07, min: 0.02, max: 0.105, about: 'Travel either side of the centre of the chamber.' },
  },
  variants: {
    down: { about: 'A short fluffy feather rocks lazily inside a squat, wide bell.', speed: 0.73, params: { radius: 0.72, length: 0.34, breadth: 0.2, barbs: 6, beats: 2 } },
    pinion: { about: 'A long narrow flight feather beats rapidly in a thin glass case.', params: { length: 0.54, breadth: 0.12, rim: 0.026, beats: 5, swing: 0.57 }, colors: ['#64d6e8', '#154681', '#fff1a6'] },
    relic: { about: 'A gold specimen hangs almost still in heavy museum glass.', colors: ['#edaa42', '#934148', '#ffdf8b'], params: { rim: 0.064, swing: 0.13, drift: 0.025, barbs: 13, beats: 1 } },
  },
  build: floatPlume(1),
  reduced: floatPlume(0.16),
});
