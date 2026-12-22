import { defineEffect, keys } from '../../core/index.ts';
import { stageGobo } from '../../shapes/stage-gobo.ts';

type Stage = Parameters<Parameters<typeof defineEffect>[0]['build']>[0];

function project(fx: Stage, calm: boolean) {
  const p = fx.p;
  const phase = fx.rand.range(0, Math.PI * 2);
  const travel = calm ? 0.08 : 1;
  const angle = (u: number) => phase + 2 * Math.PI * u;
  const pan = (u: number) => p.sweep! * travel * Math.sin(angle(u));
  const turn = (u: number) => p.tilt! + p.swing! * travel * Math.cos(angle(u));
  const size = p.size! * Math.sqrt(fx.intensity);
  const close = { size: keys([0, 1], [0.28, 0.87], [0.78, 0], [1, 0]) };
  const inputs = {
    pan, turn, radius: p.radius!, cells: p.cells!, bar: p.bar!, depth: p.depth!,
    flat: fx.look.solid > 0 ? 1 : 0,
  };
  // Lay the raked stage, spotlight pool and projected grid flat on the floor; cross the beam and lamp planes in 3D.
  fx.shape(stageGobo, {
    name: 'stage', size, dur: 4, close, space: 'ground', pos: [0, 0, 0.02],
    color: 'secondary', color2: 'primary', color3: 'accent',
    glow: 0, p: { ...inputs, layer: 0 },
  });
  for (const [facing, g] of [[[0.866, 0, 0.5], 0.18], [[-0.866, 0, 0.5], 0.18], [[0, 0, 1], 0.36]] as const) {
    fx.shape(stageGobo, {
      name: 'shafts', size, dur: 4, close, facing, pos: [0, 0, 0],
      color: 'core', color2: 'secondary',
      glow: g, p: { ...inputs, layer: 1 },
    });
  }
  for (const facing of [[0.866, 0, 0.5], [-0.866, 0, 0.5], [0, 0, 1]] as const) {
    fx.shape(stageGobo, {
      name: 'lamp', size, dur: 4, close, facing, pos: [0, 0, 0],
      color: 'secondary', color2: 'accent', color3: 'core',
      glow: 0, p: { ...inputs, layer: 2 },
    });
  }
  fx.shape(stageGobo, {
    name: 'pool', size, dur: 4, close, space: 'ground', pos: [0, 0, 0.04],
    color: 'secondary', color2: 'accent',
    glow: 0.08, p: { ...inputs, layer: 3 },
  });
  fx.shape(stageGobo, {
    name: 'grid', size, dur: 4, close, space: 'ground', pos: [0, 0, 0.06],
    color: 'primary', color2: 'core', color3: 'core',
    glow: 0.12, p: { ...inputs, layer: 4 },
  });
  fx.sound('hum' as Parameters<typeof fx.sound>[0], { loop: true, volume: 0.12 });
}

export default defineEffect({
  id: 'light.sweeping-stage-grid',
  title: 'Sweeping stage grid',
  category: 'light',
  use: 'Place at centre stage to sweep a rotating grid of light across a concert floor.',
  find: {
    en: ['sweeping stage grid', 'moving lattice spotlight', 'dance floor grid projection', 'theatre gobo sweep'],
    zh: ['舞台网格扫光', '舞台格栅投影', '舞池移动灯光', '旋转网格聚光灯'],
  },
  events: ['level.start'],
  timing: 'loop', duration: 4, release: 0.48,
  extent: 3.2, extentMax: 4.4,
  kind: 'lightcast', objects: ['stage', 'lamp'],
  params: {
    size: { default: 3.2, min: 2.2, max: 4.4, about: 'Half width of the stage and lighting rig in units.' },
    sweep: { default: 0.39, min: 0.15, max: 0.53, about: 'How far the lamp pans from centre stage on each pass.' },
    tilt: { default: 0.32, min: -0.7, max: 0.78, about: 'Resting angle of the projected grid in radians.' },
    swing: { default: 0.46, min: 0.08, max: 0.9, about: 'How far the lattice twists in radians as the light crosses the floor.' },
    radius: { default: 0.57, min: 0.38, max: 0.76, about: 'Radius of the projected pool relative to the stage half width.' },
    cells: { default: 6, min: 3, max: 9, about: 'Number of grid squares across the pool diameter.' },
    bar: { default: 0.18, min: 0.1, max: 0.34, about: 'Fraction of each square occupied by a grid line.' },
    depth: { default: 0.37, min: 0.26, max: 0.49, about: 'Apparent depth of the stage in perspective.' },
  },
  variants: {
    gridShadows: {
      about: 'Sweep dark grille shadows through a warm spotlight for a theatrical reveal.',
      colors: ['#be7149', '#623d63', '#ffdb83', '#fff0ce'],
      parts: { grid: { colors: ['#201632', '#36213d', '#1e112c'], blend: 'normal' }, pool: { colors: ['#e99343', '#fff2ad'] } },
      params: { cells: 5, bar: 0.27, radius: 0.66, tilt: -0.38, swing: 0.32 }, speed: 0.78,
    },
    laserMesh: {
      about: 'Run a fine lime laser mesh quickly over a wide violet dance floor.',
      colors: ['#96ff49', '#382790', '#ae37ef', '#e2ff97'],
      params: { radius: 0.74, cells: 9, bar: 0.12, swing: 0.83, depth: 0.45 }, speed: 1.36,
    },
    diamondSolo: {
      about: 'Keep a few broad diamond panes near the soloist in a quiet rose wash.',
      colors: ['#ff6b84', '#551347', '#ae2457', '#ffe8bf'],
      params: { sweep: 0.19, tilt: 0.78, cells: 3, swing: 0.08, bar: 0.25, radius: 0.44 },
      parts: { shafts: { off: true } }, speed: 0.58,
    },
  },
  build(fx) { project(fx, false); },
  reduced(fx) { project(fx, true); },
});
