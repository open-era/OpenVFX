import { defineEffect, ease, keys } from '../../core/index.ts';
import { honeycombCutaway } from '../../shapes/honeycomb-cutaway.ts';

export default defineEffect({
  id: 'light.honeycomb-cutaway',
  title: 'Glowing honeycomb cutaway',
  category: 'light',
  use: 'Centre on an exposed hive or energy panel when a hit lights the cell rims and the light sinks into the open wells.',
  find: {
    en: ['glowing honeycomb cutaway depth fade', 'illuminated hexagonal wells', 'hive cross section', 'light fading down cell walls', 'extruded hex grid'],
    zh: ['发光蜂巢剖面', '蜂窝纵深渐隐', '六边形孔洞', '蜂房内壁光波'],
  },
  events: ['hit.light', 'bullet.impact'],
  timing: 'once', duration: 1.8, extent: 2.6, extentMax: 3.5,
  kind: 'rim', objects: ['walls', 'wells'], elemental: true,
  params: {
    radius: { default: 2.6, min: 1.65, max: 3.5, about: 'Half-width of the comb including the spill of light.' },
    rings: { default: 2, min: 1, max: 3, about: 'Rings of cells around the centre, rounded to whole rows.' },
    pitch: { default: 0.68, min: 0.52, max: 0.79, about: 'Projected height of a cell relative to its upright height.' },
    depth: { default: 0.51, min: 0.28, max: 0.62, about: 'Exposed wall length as a fraction of the patch radius.' },
    lip: { default: 0.09, min: 0.055, max: 0.16, about: 'Width of the luminous bevel in cell radii.' },
    decay: { default: 2.1, min: 1, max: 3.8, about: 'How quickly the cell walls darken with depth.' },
    transit: { default: 0.64, min: 0.42, max: 0.85, about: 'Fraction of the play the pulse takes to reach the outer wells.' },
  },
  variants: {
    amber: { about: 'Seven broad wax cells catch a slow wash of honey light.', colors: ['#ffa624', '#80320c', '#ffdf69', '#fffacb'], params: { rings: 1, lip: 0.14, transit: 0.82 } },
    coreSample: { about: 'A steep cut reveals long blue prisms under a dense cap of luminous cells.', colors: ['#35e7ff', '#3d37a7', '#6bffc3'], params: { rings: 3, pitch: 0.52, depth: 0.62, decay: 1.25 } },
    shallow: { about: 'A quick pulse skims a thin wafer with dark centres and fine bright rims.', params: { pitch: 0.79, depth: 0.28, decay: 3.6, lip: 0.06, transit: 0.43 }, speed: 1.32 },
    fillSequence: { about: 'Amber hexagon faces fill with light a ring at a time, spreading outward across a shallow open comb.', colors: ['#ffbf00', '#d9840a', '#ffe27a', '#fff6cf'], params: { rings: 2, lip: 0.07, depth: 0.3, pitch: 0.79, decay: 2.1, transit: 0.85 } },
  },
  build(fx) {
    const { radius, rings, pitch, depth, lip, decay, transit } = fx.p as Record<
      'radius' | 'rings' | 'pitch' | 'depth' | 'lip' | 'decay' | 'transit', number>;
    const rows = Math.round(rings);
    const span = (rows + 0.5) * Math.sqrt(3) + 0.42;
    const seed = fx.rand.next() * 19;
    const reach = radius * Math.sqrt(fx.intensity);
    const envelope = keys([0, 0], [0.16, 1], [0.71, 1], [0.94, 0]);
    const size = (u: number) => reach * ease.smooth(envelope(u));
    const extend = keys([0, 0.12], [0.3, 1], [0.63, 1], [0.95, 0.08]);
    const p = {
      rings: rows, pitch, lip, decay, seed,
      depth: (u: number) => span * depth * (fx.reduced ? 1 : ease.out(extend(u))),
      wave: (u: number) => fx.reduced ? 0.45 : 1.55 * u / transit - 0.31,
    };
    // Extrude the cut walls and hex wells backward as shaded upright slices so the slab has real prism depth in 3D
    // while keeping the front faces and glowing rims aligned in 2D.
    const rearZ = [-0.55, -0.44, -0.33, -0.22, -0.11];
    for (const z of rearZ) {
      fx.shape(honeycombCutaway, { name: 'walls', pos: [0, 0, z], facing: 'upright', size,
        color: 'secondary', color2: 'secondary', color3: 'secondary', glow: 0, p: { ...p, pass: 0 } });
      fx.shape(honeycombCutaway, { name: 'wells', pos: [0, 0, z], facing: 'upright', size,
        color: 'secondary', color2: 'secondary', color3: 'secondary', glow: 0, p: { ...p, pass: 1 } });
    }
    fx.shape(honeycombCutaway, { name: 'walls', pos: [0, 0, 0], facing: 'upright', size,
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.08, p: { ...p, pass: 0 } });
    fx.shape(honeycombCutaway, { name: 'wells', pos: [0, 0, 0], facing: 'upright', size,
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.04, p: { ...p, pass: 1 } });
    fx.shape(honeycombCutaway, { name: 'rims', pos: [0, 0, 0.02], facing: 'upright', size,
      color: 'secondary', color2: 'accent', color3: 'core', glow: 0.72, p: { ...p, pass: 2 } });
    fx.sound('hit', { volume: 0.28, pitch: 1.3 });
  },
});
