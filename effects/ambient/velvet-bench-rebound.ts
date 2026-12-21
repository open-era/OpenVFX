import { defineEffect, ease, type Fx } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { velvetBench } from '../../shapes/ambient-velvet-bench-rebound.ts';

type Controls = 'span' | 'loft' | 'depth' | 'spread' | 'recovery' | 'tufts' | 'nap' | 'trim' | 'lint';

function seat(motion: number) {
  return function build(fx: Fx<Controls>) {
    const { span, loft, depth, spread, recovery, tufts, nap, trim, lint } = fx.p as Record<Controls, number>;
    const scale = Math.sqrt(fx.intensity);
    const center = (fx.rand.next() - 0.5) * 0.38;
    const opened = (u: number) => 1 - ease.smooth(Math.min(1, Math.max(0, (u - 0.804) / 0.18)));
    const height = (u: number) => opened(u) * scale;
    const width = (u: number) => height(u) * span;
    const press = (u: number) => {
      const t = Math.max(0, Math.min(1, (u - 0.045) / recovery));
      return depth * loft * motion * (1 - ease.smooth(t)) * (1 - t * 0.32);
    };
    const surface = { seat: center, spread, loft, tufts: Math.round(tufts), nap, trim, press };
    const pos = (u: number): [number, number] => [0, height(u)];
    const size = [(u: number) => width(u) * 1.1, (u: number) => height(u) * 1.16] as const;

    fx.shape(disc, { name: 'shadow', space: 'ground', size: [width, u => height(u) * 0.17],
      color: 'dark', color2: 'dark', alpha: fx.look.solid > 0 ? 0.79 : 0.38, p: { radius: 0.92, hole: -0.1 } });
    // Rear supports sit behind the front elevation, leaving the floor visible between the feet.
    for (const side of [-1, 1]) {
      fx.mesh({ name: 'frame', geometry: 'column', pos: [side * span * scale * 0.65, 0.31 * scale, 0],
        size: u => scale * 0.65 * (1 - ease.smooth(Math.min(1, Math.max(0, (u - 0.77) / 0.06)))),
        color: 'secondary', color2: 'primary', color3: 'accent',
        fallback: 'none' });
    }
    fx.shape(velvetBench, { name: 'frame', pos, size, color: 'primary', color2: 'secondary', color3: 'accent',
      p: { panel: 0 } });
    fx.shape(velvetBench, { name: 'velvet', pos, size, color: 'primary', color2: 'secondary', color3: 'accent',
      p: { ...surface, panel: 1 } });
    fx.shape(velvetBench, { name: 'piping', pos, size, color: 'accent', color2: 'secondary', color3: 'core',
      p: { ...surface, panel: 2 } });

    // A little lint breaks loose from the two shoulders of the impression as the pile unbends.
    for (const side of [-1, 1]) {
      const x = span * (center + side * spread * 0.69);
      fx.field({ name: 'fibres', sprite: 'mote', at: fx.duration * (0.09 + recovery * 0.24),
        count: Math.round(lint * fx.intensity * 0.5), emit: recovery * 1.3, life: [0.42, 0.93],
        from3d: { shape: 'box', at: [scale * x, scale * (0.68 + 0.83 * loft), 0],
          w: span * spread * 0.56 * scale, h: 0.095 * scale, d: 0.53 * scale },
        speed: [0.04, 0.22], drag: 1.8, gravity: -0.72 * motion, size: [0.013, 0.029],
        sizeOver: u => Math.sin(Math.PI * u), color: ['primary', 'accent', 'core'] });
    }
    fx.sound('whoosh', { at: 0.22, volume: 0.065, pitch: 0.62 });
  };
}

export default defineEffect({
  id: 'ambient.velvet-bench-rebound', title: 'Velvet bench dip rising slowly', category: 'ambient',
  use: 'Place at floor level under a vacated bench as the impression of a sitter slowly fills back out.',
  find: {
    en: ['velvet bench dip rising slowly', 'seat cushion regaining shape', 'upholstery dent filling in',
      'tufted ottoman springing back', 'someone just stood up', 'slow cushion rebound'],
    zh: ['天鹅绒长凳凹陷缓慢回弹', '坐垫恢复原形', '起身后绒面凹痕渐渐消失', '软凳回弹'],
  },
  events: ['jump'], kind: 'deform', objects: ['frame', 'shadow'],
  timing: 'once', duration: 3.8, center: [0, 0.85], extent: 2.14, extentMax: 2.7,
  params: {
    span: { default: 2.1, min: 1.43, max: 2.65, about: 'Half width of the bench including its rounded ends.' },
    loft: { default: 1, min: 0.77, max: 1.28, about: 'Thickness of the uncompressed cushion relative to the frame.' },
    depth: { default: 0.54, min: 0.28, max: 0.64, about: 'Initial indentation as a fraction of the padding height unit.' },
    spread: { default: 0.45, min: 0.27, max: 0.64, about: 'Width of the seat impression relative to the span.' },
    recovery: { default: 0.7, min: 0.36, max: 0.75, about: 'Share of the play taken for the velvet to rise.' },
    tufts: { default: 7, min: 4, max: 11, about: 'Number of button gathers across the padded top.' },
    nap: { default: 0.84, min: 0.14, max: 1.45, about: 'Contrast of brushed fibres along the curve of the seat.' },
    trim: { default: 0.027, min: 0.016, max: 0.047, about: 'Thickness of the two cords around the cushion.' },
    lint: { default: 16, min: 8, max: 38, about: 'Number of loose fibres released from the creases.' },
  },
  variants: {
    opera: { about: 'A long wine velvet theatre bench with bright braid and a lingering hollow.',
      colors: ['#c52857', '#410f34', '#ecb35e'], params: { span: 2.56, trim: 0.042, tufts: 10, spread: 0.34, recovery: 0.75 } },
    footstool: { about: 'A compact green footstool with a thick pad that regains its shape quickly.',
      colors: ['#48b597', '#153d46', '#dfceb0'], params: { span: 1.46, loft: 1.23, recovery: 0.4, tufts: 4 }, speed: 1.28 },
    worn: { about: 'A low, dusty seat with a broad worn patch and no decorative cord.',
      params: { loft: 0.8, spread: 0.62, depth: 0.62, nap: 0.19, lint: 36 }, parts: { piping: { off: true } } },
  },
  build: seat(1), reduced: seat(0.48),
});
