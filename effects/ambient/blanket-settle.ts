import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { hangingThrow } from '../../shapes/ambient-blanket-settle.ts';

type Params = 'span' | 'drop' | 'swing' | 'cycles' | 'damping' | 'folds' | 'border' | 'fringe';
const duration = 5.6;

function drape(motion: number) {
  return function build(fx: Fx<Params>) {
    const { span, drop, swing, cycles, damping, folds, border, fringe } = fx.p as Record<Params, number>;
    const phase = fx.rand.next() * Math.PI * 2;
    const direction = fx.rand.next() < 0.5 ? -1 : 1;
    const travel = swing * direction * motion * (0.92 + 0.08 * fx.rand.next());
    const scale = Math.sqrt(fx.intensity);
    const halfX = span * 1.09 + swing * 1.18;
    const halfY = drop / 1.55;
    const settle = 0.76;
    // Start at the turning point. The free end trails the shoulders and loses its last curl at rest.
    const oscillation = (lag: number) => (u: number) => {
      const t = clamp01(u / settle);
      return travel * (1 - t) ** damping * Math.cos(2 * Math.PI * cycles * t - lag);
    };
    const finish = (u: number) => 1 - ease.inOut(clamp01((u - 0.84) / 0.12));
    const size = [(u: number) => halfX * scale * finish(u), (u: number) => halfY * scale * finish(u)] as const;
    const restY = (u: number) => -0.86 * halfY * scale * finish(u);
    // The throw hangs upright on its rail. While the heavy hem settles it also drifts
    // toward and away from the viewer, swinging through depth, with the binding and
    // fringe layered just in front of the woven face.
    const drift = (u: number) => {
      const t = clamp01(u / settle);
      return direction * 0.22 * scale * finish(u) * (1 - t) ** damping * Math.cos(2 * Math.PI * cycles * t);
    };
    const at = (front: number) => (u: number) => [0, restY(u), drift(u) + front * scale * finish(u)] as const;
    const cloth = {
      span: span / halfX, arc: oscillation(0), follow: oscillation(0.56),
      reach: 1 / halfX, rise: 1 / (drop * drop), phase, folds, border, fringe,
    };
    fx.shape(hangingThrow, {
      name: 'weave', pos: at(0), facing: 'upright', size, color: 'primary', color2: 'secondary', color3: 'accent',
      p: { ...cloth, layer: 0 }, glow: 0,
    });
    fx.shape(hangingThrow, {
      name: 'binding', pos: at(0.05), facing: 'upright', size, color: 'accent', color2: 'secondary', color3: 'core',
      p: { ...cloth, layer: 1 }, glow: 0,
    });
    fx.shape(hangingThrow, {
      name: 'tassels', pos: at(0.075), facing: 'upright', size, color: 'accent', color2: 'primary', color3: 'secondary',
      p: { ...cloth, layer: 2 }, glow: 0,
    });
    const pass = duration * settle / cycles;
    fx.sound('whoosh', { at: pass * 0.21, volume: 0.13 * swing, pitch: 0.64 });
    fx.sound('whoosh', { at: pass * 0.71, volume: 0.07 * swing, pitch: 0.58 });
  };
}

export default defineEffect({
  id: 'ambient.blanket-settle', title: 'Hanging blanket swings to rest', category: 'ambient',
  use: 'Place the top edge at a rail after a passing body brushes the blanket and sets its heavy hem swinging.',
  find: {
    en: ['dangling blanket slowly stops swinging', 'heavy quilt sways to rest', 'hanging throw settles', 'damped cloth swing', 'fringed blanket on a rail'],
    zh: ['悬挂的毛毯慢慢停止摆动', '厚毯子晃动后静止', '垂挂的被子', '流苏毛毯摇摆'],
  },
  events: ['footstep'], kind: 'strips', objects: ['weave', 'binding', 'tassels'], timing: 'once', duration,
  center: [0, -1.4], extent: 2.08, extentMax: 2.85,
  params: {
    span: { default: 1.08, min: 0.76, max: 1.42, about: 'Half the width of the blanket across its fixed top edge.' },
    drop: { default: 2.58, min: 2.1, max: 3.04, about: 'Hanging length from the rail to the weighted binding.' },
    swing: { default: 0.78, min: 0.24, max: 1.05, about: 'Sideways travel of the hem on the first swing.' },
    cycles: { default: 2.65, min: 1.65, max: 3.65, about: 'Number of oscillations before the blanket comes to rest.' },
    damping: { default: 1.65, min: 1.15, max: 3.2, about: 'How quickly successive swings lose their reach.' },
    folds: { default: 4.5, min: 2.5, max: 7, about: 'Number of draped folds running down the weave.' },
    border: { default: 0.128, min: 0.08, max: 0.2, about: 'Depth of the patterned hem as a fraction of the drop.' },
    fringe: { default: 0.074, min: 0.035, max: 0.112, about: 'Length of the tassels relative to the fabric.' },
  },
  variants: {
    wool: { about: 'A wide wool blanket with a deep border and a slow, short swing.', colors: ['#bd5140', '#55263a', '#f6c77a'], params: { span: 1.38, cycles: 1.8, swing: 0.49, folds: 3, border: 0.19, damping: 2.3 }, speed: 0.86 },
    runner: { about: 'A long narrow throw with a swinging fringe and close folds.', colors: ['#328e9d', '#193751', '#e4a557'], params: { span: 0.78, drop: 3, fringe: 0.11, folds: 6.4, swing: 0.98, damping: 1.25 } },
    cot: { about: 'A short plain-edged cot blanket that settles quickly after a nudge.', params: { drop: 2.12, span: 0.94, border: 0.084, cycles: 3.3, damping: 2.7 }, parts: { tassels: { off: true } }, speed: 1.24 },
    squareSail: {
      about: 'A square canvas sail swings in smaller and smaller arcs until it hangs still.',
      colors: ['#e5eff2', '#91afbe', '#f8faf5'],
      params: { span: 1.36, drop: 2.28, folds: 2.5, swing: 0.86, cycles: 2.8, damping: 1.3, border: 0.08 },
      parts: { binding: { off: true }, tassels: { off: true } }, speed: 0.84,
    },
  },
  build: drape(1), reduced: drape(0.15),
});
