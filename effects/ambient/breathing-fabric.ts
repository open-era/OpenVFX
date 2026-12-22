import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { breathingFabric } from '../../shapes/ambient-breathing-fabric.ts';

type Params = 'span' | 'depth' | 'amplitude' | 'folds' | 'gather' | 'hem' | 'riseTime';

function fabric(motion: number) {
  return function build(fx: Fx<Params>) {
    const { span, depth, amplitude, folds, gather, hem, riseTime } = fx.p;
    const k = Math.sqrt(fx.intensity);
    const seed = fx.rand.next() * 6.2831853;
    const cycle = (u: number) => Math.PI * (u < riseTime ? u / riseTime : 1 + (u - riseTime) / (1 - riseTime));
    const size = [span * k, 1.55 * k] as const;
    const close = { size: keys([0, 1], [0.2, 0.94], [0.66, 0.24], [0.86, 0], [1, 0]) };
    const surface = { depth, amplitude, folds, gather, hem, motion, seed, cycle };
    // Stack tight upright blanket slices in Z so the breathing comforter carries real 3D thickness.
    for (const z of [-0.075, -0.055, -0.035, -0.015, 0.005, 0.025]) {
      fx.shape(breathingFabric, {
        name: 'cloth', facing: 'upright', pos: [0, 0, z * k], size, close, color: 'primary', color2: 'secondary', color3: 'accent',
        p: { ...surface, panel: 0 },
      });
    }
    fx.shape(breathingFabric, {
      name: 'sheen', facing: 'upright', pos: [0, 0, 0.032 * k], size, close, color: 'primary', color2: 'core', color3: 'accent',
      p: { ...surface, panel: 1 },
    });
    fx.shape(breathingFabric, {
      name: 'binding', facing: 'upright', pos: [0, 0, -0.082 * k], size, close, color: 'accent', color2: 'secondary', color3: 'core',
      p: { ...surface, panel: 2 },
    });
    fx.shape(breathingFabric, {
      name: 'binding', facing: 'upright', pos: [0, 0, 0.038 * k], size, close, color: 'accent', color2: 'secondary', color3: 'core',
      p: { ...surface, panel: 2 },
    });
    fx.sound('whoosh', { volume: 0.08, pitch: 0.65, loop: true });
  };
}

export default defineEffect({
  id: 'ambient.breathing-fabric',
  title: 'Breathing fabric',
  category: 'ambient',
  use: 'Center the cloth over a sleeping figure so the folds lift with each breath and slowly settle back down.',
  find: {
    en: ['fabric rising and falling slowly', 'breathing blanket', 'sheet lifting and settling', 'sleeping under covers', 'gentle cloth billow'],
    zh: ['布料缓慢起伏', '被子随呼吸起伏', '床单轻轻鼓起', '睡眠呼吸'],
  },
  events: ['debuff.sleep'],
  timing: 'loop', duration: 5, attack: 0.22, release: 0.7,
  kind: 'deform', objects: [], extent: 1.85, extentMax: 2.45,
  params: {
    span: { default: 1.85, min: 1.35, max: 2.45, about: 'Half-width of the spread fabric before the edges draw inward.' },
    depth: { default: 0.32, min: 0.23, max: 0.41, about: 'Depth of cloth between the back edge and the hanging hem.' },
    amplitude: { default: 0.43, min: 0.15, max: 0.58, about: 'Height gained at the crown during each breath.' },
    folds: { default: 5, min: 3, max: 8, about: 'Number of broad folds fanning out toward the front edge.' },
    gather: { default: 0.068, min: 0.025, max: 0.11, about: 'How deeply the hanging edge gathers into scallops.' },
    hem: { default: 0.09, min: 0.055, max: 0.15, about: 'Width of the stitched binding around the fabric.' },
    riseTime: { default: 0.42, min: 0.28, max: 0.72, about: 'Fraction of each breath spent lifting before the slower return.' },
  },
  variants: {
    comforter: { about: 'A heavy, wide cover with a broad border and shallow breaths.', params: { span: 2.25, depth: 0.4, folds: 3, amplitude: 0.22, hem: 0.145 }, speed: 0.78, parts: { sheen: { off: true } } },
    silk: { about: 'A light satin sheet that rises high with narrow rippling pleats.', colors: ['#e078a8', '#682050', '#f7b589'], params: { folds: 7.5, gather: 0.094, amplitude: 0.55, hem: 0.06 } },
    swaddle: { about: 'A small plain wrap with a short rise and a long exhale.', colors: ['#72c9be', '#314875', '#fcdd92'], params: { span: 1.38, depth: 0.28, riseTime: 0.3, folds: 4 }, parts: { binding: { off: true } }, speed: 1.18 },
  },
  build: fabric(1),
  reduced: fabric(0.16),
});
