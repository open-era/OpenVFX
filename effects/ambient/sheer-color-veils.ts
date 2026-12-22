import { defineEffect, keys, TAU } from '../../core/index.ts';
import { sheerVeil } from '../../shapes/sheer-color-veils.ts';

type Controls = 'size' | 'breadth' | 'offset' | 'sway' | 'pleats' | 'curl' | 'weight' | 'trim' | 'shift';

export default defineEffect({
  id: 'ambient.sheer-color-veils',
  title: 'Color-shifting sheer veils',
  category: 'ambient',
  use: 'Center on an enchanted doorway to hang overlapping layers of sheer cloth that change color in the breeze.',
  find: {
    en: ['sheer fabric layers shifting colors', 'iridescent chiffon curtains', 'overlapping translucent veils', 'billowing organza drapes'],
    zh: ['变色薄纱层叠', '半透明纱帘', '幻彩轻纱飘动', '多层薄纱'],
  },
  events: ['portal.open'],
  timing: 'loop', duration: 6, release: 0.7,
  extent: 2.4, extentMax: 3.2,
  kind: 'strips', objects: [],
  params: {
    size: { default: 2.4, min: 1.45, max: 3.2, about: 'Half-size of the space occupied by the veils.' },
    breadth: { default: 0.4, min: 0.31, max: 0.49, about: 'Width of each loose panel relative to the opening.' },
    offset: { default: 0.33, min: 0.2, max: 0.41, about: 'Separation of the gathered tops.' },
    sway: { default: 0.14, min: 0.035, max: 0.19, about: 'Sideways travel of the loose fabric.' },
    pleats: { default: 3.5, min: 2, max: 6, about: 'Number of folds crossing each panel.' },
    curl: { default: 0.065, min: 0.02, max: 0.095, about: 'Depth of the waves along the lower hems.' },
    weight: { default: 0.46, min: 0.3, max: 0.64, about: 'Thread density from gauze to a heavier weave.' },
    trim: { default: 0.013, min: 0.006, max: 0.024, about: 'Thickness of the rolled edges and matching stitch.' },
    shift: { default: 1, min: 0.25, max: 1.5, about: 'Distance the color washes travel along the cloth.' },
  },
  variants: {
    bridal: { about: 'Pale fine pleats hang almost still in a ceremonial doorway.', colors: ['#e7ceff', '#83cdd8', '#fff2d3'], speed: 0.65, params: { pleats: 5.5, weight: 0.32, sway: 0.045, trim: 0.02 } },
    sunset: { about: 'Broad folds of saffron and plum billow in a strong draft.', colors: ['#ffad43', '#933487', '#ff586b'], params: { pleats: 2.2, sway: 0.19, curl: 0.09, offset: 0.4 } },
    moonlit: { about: 'A narrow pair of blue veils frames an open passage.', colors: ['#4da3ee', '#6343bc', '#85ffe3'], parts: { frontVeil: { off: true } }, params: { breadth: 0.31, offset: 0.41, weight: 0.58 } },
  },
  build(fx) {
    const { size, breadth, offset, sway, pleats, curl, weight, trim, shift } = fx.p as Record<Controls, number>;
    const phase = fx.rand.next() * TAU;
    const calm = fx.reduced ? 0.12 : 1;
    // The three loose panels hang in separate planes (side veils behind, the front veil nearest) so the
    // overlapping cloth has real depth; their 2D positions stay unchanged.
    const panels = [
      ['leftVeil', -1, 'secondary', 'primary', 'accent', -0.32],
      ['rightVeil', 1, 'accent', 'secondary', 'primary', -0.16],
      ['frontVeil', 0, 'primary', 'accent', 'secondary', 0.1],
    ] as const;
    for (const [name, side, color, color2, color3, z] of panels) {
      const start = phase + side * 2.1 + fx.rand.next() * 0.42;
      fx.shape(sheerVeil, {
        name, color, color2, color3, size: size * Math.sqrt(fx.intensity), glow: 0.05,
        pos: [0, 0, z * size], facing: 'upright',
        close: { size: keys([0, 1], [0.15, 0.96], [0.65, 0.12], [0.82, 0]) },
        p: {
          side, phase: start, breadth, offset, sway, pleats, curl, weight, trim, flat: fx.look.solid > 0 ? 1 : 0,
          drift: u => calm * 1.85 * Math.sin(TAU * u + start),
          dye: u => calm * shift * 2.6 * Math.sin(TAU * u + 0.6 * side),
        },
      });
    }
    fx.sound('shield', { volume: 0.12, pitch: 1.35 });
  },
});
