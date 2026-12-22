import { defineEffect, keys, type Fx } from '../../core/index.ts';
import { prismCatch, prismFan, prismPane } from '../../shapes/glass-rainbow-fans.ts';

type Control = 'radius' | 'reach' | 'spread' | 'drift' | 'swing' | 'ribs' | 'bevel' | 'glint';

function reflections(calm: boolean) {
  return function build(fx: Fx<Control>) {
    const { radius, reach, spread, drift, swing, ribs, bevel, glint } = fx.p as Record<Control, number>;
    const size = radius * Math.sqrt(fx.intensity);
    const phase = fx.rand.range(0, Math.PI * 2);
    const motion = calm ? 0.08 : 1;
    const cycle = (u: number) => 2 * Math.PI * u + phase;
    const close = { size: keys([0, 1], [0.16, 0.95], [0.68, 0.08], [0.78, 0], [1, 0]) };
    const paneZs = [-0.35, -0.28, -0.21, -0.14, -0.07, 0] as const;
    // Stack bevel-only rim slices behind the front glass face so the pane reads as a thick crystal block in 3D.
    for (const z of paneZs) {
      fx.shape(prismPane, {
        name: 'glass', pos: [0, 0, z], facing: 'upright',
        size, close, color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
        p: { bevel, slide: u => 0.38 * drift * motion * Math.sin(cycle(u)), edgeOnly: z < 0 ? 1 : 0 },
      });
    }
    // The near and far faces catch the light on opposite sides of the thick glass slab and drift out of phase.
    const foci = [false, true].map(near => {
      const name = near ? 'nearFan' : 'farFan';
      const offset = near ? 0 : 1.87;
      const z = near ? 0.04 : -0.31;
      const skew = fx.rand.range(-0.07, 0.07);
      const x = (u: number) => (near ? -0.5 : 0.53) + motion * drift * Math.sin(cycle(u) + offset);
      const y = (u: number) => (near ? 0.245 : -0.27) + skew + 0.4 * motion * drift * Math.cos(cycle(u) + offset);
      fx.shape(prismFan, {
        name, pos: [0, 0, z], facing: 'upright',
        size, close, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.19,
        p: {
          x, y, bevel, spread: spread * (near ? 1 : 0.84), reach: reach * (near ? 1 : 0.77),
          angle: u => (near ? 0.14 : 3.35) + swing * motion * Math.sin(cycle(u) + offset + 0.86),
          bend: near ? 0.13 : -0.18, ribs: Math.round(ribs), split: fx.recoloured(name) ? 0 : 0.93,
          phase: u => 0.32 * motion * Math.cos(cycle(u) + offset),
        },
      });
      return { near, offset, z, x, y };
    });
    for (const { near, offset, z, x, y } of foci) {
      fx.shape(prismCatch, {
        name: 'glints', pos: [0, 0, z + (near ? 0.04 : 0.03)], facing: 'upright',
        size, close, color: 'core', color2: 'accent', glow: 0.64,
        p: { x, y, span: u => glint * (near ? 1 : 0.74) * (1 + 0.22 * motion * Math.cos(cycle(u) * 2 + offset)) },
      });
    }
    fx.sound('hit', { when: 'stop', pitch: 1.8, volume: 0.035 });
  };
}

export default defineEffect({
  id: 'light.glass-rainbow-fans', title: 'Drifting rainbow fans on glass', category: 'light',
  kind: 'lightcast', objects: ['glass'],
  use: 'Center on a window or crystal panel to cast two slowly wandering fans of prismatic light across the glass.',
  find: {
    en: ['drifting rainbow fans on glass', 'prismatic window reflections', 'moving fan of spectral light', 'rainbow caustics on a pane', 'glass diffraction rays'],
    zh: ['玻璃上漂移的扇形彩虹', '窗玻璃上的七彩反光', '棱镜扇形光束', '缓缓移动的光谱', '玻璃色散光斑'],
  },
  timing: 'loop', duration: 6, release: 0.7, events: ['ambient.fireflies'],
  extent: 2.25, extentMax: 3.2,
  params: {
    radius: { default: 2.25, min: 1.45, max: 3.2, about: 'Half-size of the square holding the glass.' },
    reach: { default: 0.94, min: 0.64, max: 1.17, about: 'Length of the larger fan in pane half-widths.' },
    spread: { default: 1.04, min: 0.53, max: 1.47, about: 'Opening angle of the near fan in radians.' },
    drift: { default: 0.17, min: 0.04, max: 0.26, about: 'Sideways travel of each focus in pane half-widths.' },
    swing: { default: 0.21, min: 0.045, max: 0.42, about: 'Angle in radians swept to each side as the light drifts.' },
    ribs: { default: 9, min: 5, max: 14, about: 'Number of bright rays across each spectrum.' },
    bevel: { default: 0.024, min: 0.012, max: 0.052, about: 'Width of the polished glass border relative to the radius.' },
    glint: { default: 0.14, min: 0.085, max: 0.205, about: 'Length of the star points at the two foci relative to the radius.' },
  },
  variants: {
    sliver: { about: 'Long, narrow shafts skim the edge of a finely cut window.', params: { spread: 0.55, reach: 1.15, bevel: 0.015, swing: 0.36, ribs: 6 } },
    opal: { about: 'Wide pastel fans move slowly behind a heavy polished bevel.', colors: ['#85e4f1', '#c687ff', '#ffb788'], speed: 0.65, params: { spread: 1.42, bevel: 0.049, drift: 0.09, glint: 0.19 } },
    bareLight: { about: 'Small mobile rainbows play over existing glass artwork without drawing another pane.', parts: { glass: { off: true } }, params: { reach: 0.74, drift: 0.245, spread: 1.27, swing: 0.3 } },
    crystalSweep: { about: 'A faceted crystal glint sweeps sharp iridescent shards over a creature face without drawing a pane.', colors: ['#ff8aeb', '#ffffff', '#7df9ff'], speed: 1.45, scale: 0.85, saturation: 1.2, parts: { glass: { off: true } }, params: { reach: 0.92, spread: 0.57, drift: 0.22, swing: 0.39, ribs: 14, bevel: 0.04, glint: 0.205 } },
    tileSweep: { about: 'Wide rainbow fans slide and sweep across existing tiled surfaces without drawing a pane.', speed: 1.3, parts: { glass: { off: true } }, params: { reach: 0.88, spread: 1.18, drift: 0.26, swing: 0.34, ribs: 11, glint: 0.11 } },
  },
  build: reflections(false), reduced: reflections(true),
});
