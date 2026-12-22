import { defineEffect, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ventGrid } from '../../shapes/tech-vent-grid-pulse.ts';

type Control = 'radius' | 'height' | 'columns' | 'rows' | 'opening' | 'rim' | 'spread' | 'travel';

function vent(calm: boolean) {
  return function build(fx: Fx<Control>) {
    const { radius, height, columns, rows, opening, rim, spread, travel } = fx.p as Record<Control, number>;
    const reach = radius * Math.sqrt(fx.intensity);
    const shutter = keys([0, 0], [0.08, 0.86], [0.15, 1], [0.7, 1], [0.81, 0.62], [0.89, 0.14], [0.92, 0], [1, 0]);
    const wide = keys([0, 0.6], [0.1, 1], [0.71, 1], [0.81, 0.7], [0.89, 0.16], [0.92, 0], [1, 0]);
    const size = [(u: number) => reach * wide(u), (u: number) => reach * height * shutter(u)] as const;
    const bias = (fx.rand.next() - 0.5) * 0.28;
    const wave = calm ? ramp(0.36, 0.71) : (u: number) => (u - 0.09) * 1.34 / travel - 0.12;
    const grid = { rows: Math.round(rows), columns: Math.round(columns), gap: opening, bevel: rim,
      bias, wave, spread: calm ? spread + 0.48 : spread };
    const painted = fx.recoloured('frame');
    // Stacked upright housing slices give the chamfered vent real thickness from side angles.
    const slice = 0.03 * reach;
    for (const back of [-3, -2, -1, 0]) {
      fx.shape(ventGrid, {
        name: 'frame', size, pos: [0, 0, back * slice], facing: 'upright', dur: fx.duration,
        color: 'secondary', color2: 'accent', color3: painted ? 'secondary' : 'good',
        glow: 0, p: { ...grid, layer: 0 },
      });
    }
    fx.shape(ventGrid, {
      name: 'slots', size, pos: [0, 0, 0.35 * slice], facing: 'upright', dur: fx.duration,
      color: fx.recoloured('slots') ? 'primary' : 'good', color2: 'accent', glow: 0.12,
      p: { ...grid, layer: 1 },
    });
    fx.shape(ventGrid, {
      name: 'pulse', size, pos: [0, 0, 0.85 * slice], facing: 'upright', dur: fx.duration,
      color: fx.recoloured('pulse') ? 'accent' : 'good', color2: 'core', glow: calm ? 0.2 : 0.55,
      p: { ...grid, layer: 2 },
    });
    fx.sound('hit', { at: 0.12, volume: 0.22 });
  };
}

export default defineEffect({
  id: 'tech.vent-grid-pulse',
  title: 'Green vent grid pulse',
  category: 'tech',
  use: 'Centre this green clearance pulse on an air vent as its filtration system comes online.',
  find: {
    en: ['green vent grid pulse', 'air vent lighting up', 'glowing ventilation grille', 'air filter ready', 'louvered panel power pulse'],
    zh: ['绿色通风口网格脉冲', '发光通风格栅', '空气过滤器就绪', '百叶通风口亮起'],
  },
  events: ['ui.confirm'],
  timing: 'once', duration: 1.4, extent: 2.2, extentMax: 3,
  kind: 'wave', objects: ['frame', 'slots'],
  params: {
    radius: { default: 2.1, min: 1.4, max: 2.9, about: 'Half-width of the vent housing in world units.' },
    height: { default: 0.77, min: 0.52, max: 1, about: 'Height of the grille relative to its width.' },
    columns: { default: 4, min: 2, max: 6, about: 'Number of louver banks across the panel.' },
    rows: { default: 7, min: 4, max: 10, about: 'Number of slits in each bank.' },
    opening: { default: 0.62, min: 0.38, max: 0.8, about: 'Fraction of each row open to the light below.' },
    rim: { default: 0.1, min: 0.055, max: 0.18, about: 'Bevel width around the recessed grille.' },
    spread: { default: 0.34, min: 0.2, max: 0.62, about: 'Breadth of the travelling band of light.' },
    travel: { default: 0.61, min: 0.38, max: 0.8, about: 'Fraction of the cue used to carry light out to the corners.' },
  },
  variants: {
    cleanAir: {
      about: 'A broad green wave washes over two banks of deep air intakes.',
      colors: ['#39f576', '#124d47', '#87ffd1'], params: { columns: 2, rows: 5, spread: 0.56, opening: 0.75 },
    },
    overheat: {
      about: 'A quick amber warning races across a narrow red exhaust strip.',
      colors: ['#ff932b', '#921e32', '#ffcf56'], speed: 1.3, params: { height: 0.54, rows: 4, travel: 0.41 },
    },
    cryoFilter: {
      about: 'A slow icy ripple crosses a tall fine mesh on a coolant intake.',
      colors: ['#59edff', '#25439b', '#a5bcff'], speed: 0.76, params: { columns: 6, rows: 10, height: 1, spread: 0.22 },
    },
    skylight: {
      about: 'A slow orange sunrise pulse spreads across wide open slats in a tall skylight panel.',
      colors: ['#ff5a00', '#26344d', '#ff6a00', '#ff4500'], speed: 0.85,
      params: { radius: 2.4, columns: 2, rows: 10, height: 1, opening: 0.8, rim: 0.055, spread: 0.42, travel: 0.75 },
    },
  },
  build: vent(false), reduced: vent(true),
});
