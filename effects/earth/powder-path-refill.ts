import { defineEffect } from '../../core/index.ts';
import { powderCut } from '../../shapes/powder-path-refill.ts';

export default defineEffect({
  id: 'earth.powder-path-refill',
  title: 'Swept powder path slowly refilling',
  category: 'earth',
  use: 'Place at the middle of a dusty floor where a passing body sweeps a lane that slowly fills back in.',
  find: {
    en: ['swept powder path slowly refilling', 'dust falling back into a cleared track', 'sand filling a furrow', 'powder drifting over a trail'],
    zh: ['扫开的粉末缓缓回填', '尘土重新覆盖小径', '沙沟逐渐填平', '粉尘滑回扫痕'],
  },
  events: ['dash'],
  timing: 'once', duration: 3.8, extent: 2.95, extentMax: 3.9,
  kind: 'sweep', objects: [], elemental: true,
  params: {
    length: { default: 3, min: 2.15, max: 4, about: 'Half length of the sweep in ground units.' },
    breadth: { default: 2, min: 1.45, max: 2.55, about: 'Half depth of the patch of loose powder.' },
    gap: { default: 0.24, min: 0.13, max: 0.33, about: 'Width of the cleared track relative to the powder bed.' },
    bend: { default: 0.14, min: 0.025, max: 0.21, about: 'How far the stroke bows across the bed.' },
    settle: { default: 0.73, min: 0.48, max: 0.8, about: 'Fraction of the play when the banks meet again.' },
    grit: { default: 1, min: 0.58, max: 1.55, about: 'Fineness of the grains and clumps on the surface.' },
    count: { default: 240, min: 90, max: 480, about: 'Number of loose grains sliding off the two banks.' },
  },
  variants: {
    flour: { about: 'A fine pale dusting mends a narrow stroke on a work surface.', colors: ['#f9edd3', '#ad8969', '#fffdf5'], params: { grit: 1.5, gap: 0.14, bend: 0.04, count: 125 } },
    dune: { about: 'Coarse golden sand trickles into a broad, winding trench.', colors: ['#e8ac54', '#9c5125', '#ffe59a'], params: { grit: 0.66, gap: 0.31, breadth: 2.42, bend: 0.2, settle: 0.8, count: 405 } },
    snow: { about: 'Windblown snow rapidly covers a long straight skid mark.', colors: ['#b6deff', '#517ba9', '#f0ffff'], speed: 1.22, params: { length: 3.8, breadth: 1.6, bend: 0.025, settle: 0.54, count: 370 } },
  },
  build(fx) {
    const { length, breadth, gap, bend, settle, grit, count } = fx.p as Record<'length' | 'breadth' | 'gap' | 'bend' | 'settle' | 'grit' | 'count', number>;
    const k = Math.sqrt(fx.intensity);
    const phase = fx.rand.range(-0.65, 0.65);
    const w = length * k, h = breadth * k;
    const age = (u: number) => fx.reduced ? 0.17 + 0.83 * u : u;
    const size = (u: number) => Math.min(1, Math.max(0, (0.98 - u) / 0.075));
    for (const ridge of [0, 1]) {
      fx.shape(powderCut, {
        name: ridge ? 'crests' : 'powder', space: 'ground', dur: fx.duration,
        size: [u => w * size(u), u => h * size(u)],
        color: ridge ? 'accent' : 'primary', color2: 'secondary', color3: ridge ? 'core' : 'accent',
        p: { age, gap, bend, settle, grit, phase, ridge },
      });
    }

    // Short bursts follow the curving banks in ground coordinates; the third axis is height.
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const x = (i - 1) * 0.44 + fx.rand.range(-0.035, 0.035);
        const y = 0.13 * x + bend * Math.sin(3.7 * x + phase);
        const start = 0.16 + 0.05 * x + fx.rand.range(0, 0.045);
        for (const late of [false, true]) {
          const offset = gap * h * (late ? 0.53 : 1);
          const span = (settle - start) * fx.duration;
          fx.field({
            name: 'grains', space: 'ground', at: start * fx.duration + (late ? 0.4 * span : 0),
            sprite: 'mote', count: count * fx.intensity / 12, emit: 0.36 * span,
            from3d: { shape: 'box', at: [x * w, y * h + side * offset, 0.055 * k], w: 0.44 * w, h: 0.085 * h, d: 0.075 * k },
            life: [0.32, 0.48], dir: -side * Math.PI / 2, spread: 0.8, tilt: 0.12,
            speed: [offset * 1.4, offset * (fx.reduced ? 1.8 : 3.2)], drag: 1.4, gravityZ: -0.7 * k,
            size: [0.03 * k, 0.067 * k], sizeOver: u => Math.min(1, 7 * u, 3 * (1 - u)),
            color: ['accent', 'core', 'primary'],
          });
        }
      }
    }
    fx.sound('whoosh', { at: 0.04, volume: 0.24 });
  },
});
