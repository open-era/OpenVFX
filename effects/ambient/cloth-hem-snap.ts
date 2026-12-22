import { defineEffect, ease } from '../../core/index.ts';
import { turnedHem } from '../../shapes/turned-hem.ts';

export default defineEffect({
  id: 'ambient.cloth-hem-snap', title: 'Curling cloth edge snapping flat', category: 'ambient',
  use: 'Place at the middle of a loose piece of fabric when a tug whips its rolled hem flat.',
  find: {
    en: ['curling cloth edge snapping flat', 'free hem whipping straight', 'fabric edge unrolling', 'sheet flick', 'snapping folded cloth'],
    zh: ['卷起的布边突然弹平', '布料下摆甩直', '卷边展开', '抖平床单'],
  },
  kind: 'peel', objects: ['cloth', 'turnback', 'stitching'], events: ['hit.light'], timing: 'once', duration: 1.18,
  extent: 2.15, extentMax: 2.86,
  params: {
    span: { default: 2.04, min: 1.45, max: 2.7, about: 'Half width of the fabric panel in units.' },
    drop: { default: 1.54, min: 1.05, max: 2.04, about: 'Length of the hanging panel from centre to edge.' },
    curl: { default: 0.93, min: 0.55, max: 1.2, about: 'Depth of the turn under the loose edge.' },
    release: { default: 0.44, min: 0.31, max: 0.55, about: 'Fraction of the play at which the first corner lets go.' },
    sweep: { default: 0.12, min: 0.04, max: 0.19, about: 'Fraction of the play that the tug takes to cross the hem.' },
    folds: { default: 3.4, min: 1.8, max: 5.8, about: 'Number of soft ridges gathering into the roll.' },
    binding: { default: 0.105, min: 0.065, max: 0.17, about: 'Width of the sewn border relative to the panel half height.' },
    stitches: { default: 19, min: 9, max: 29, about: 'Number of running stitches along the hem.' },
  },
  variants: {
    sail: { about: 'A broad canvas belly pulls taut with a slow diagonal snap.', colors: ['#eed49b', '#794e39', '#c35334'], params: { span: 2.6, folds: 2, sweep: 0.18, binding: 0.16 }, speed: 0.8 },
    silk: { about: 'A narrow silk panel gathers into fine ripples and flicks open quickly.', colors: ['#ea5475', '#751754', '#f9bc63'], params: { span: 1.5, drop: 1.92, folds: 5.6, binding: 0.07, release: 0.34 }, speed: 1.2 },
    pennant: { about: 'A short blue pennant with a tight contrasting rolled edge snaps almost all at once.', colors: ['#3987e6', '#26397a', '#56ebd0'], params: { drop: 1.06, curl: 1.15, sweep: 0.05, stitches: 11 }, mirror: true },
    strap: { about: 'A narrow leather suitcase strap with a wide bound edge whips straight and snaps loose.', colors: ['#9c5f2c', '#2e1b12', '#eac27b'], params: { span: 1.45, drop: 2.04, curl: 1.2, release: 0.36, sweep: 0.06, folds: 2, binding: 0.17, stitches: 10 }, speed: 1.12, stretch: [0.74, 1.28], mirror: true },
  },
  build(fx) {
    const { span, drop, curl, release, sweep, folds, binding, stitches } = fx.p as Record<
      'span' | 'drop' | 'curl' | 'release' | 'sweep' | 'folds' | 'binding' | 'stitches', number>;
    const phase = fx.rand.angle();
    const tilt = fx.rand.range(-0.115, 0.015);
    const motion = fx.reduced ? 0.46 : 1;
    const strength = Math.sqrt(fx.intensity);
    const scale = (u: number) => strength * (0.84 + 0.16 * ease.outCubic(Math.min(1, u / 0.2)))
      * ease.smooth(Math.max(0, Math.min(1, (0.98 - u) / 0.22)));
    const p = { phase, curl, release, sweep, folds, binding, stitches, motion };
    const layerZ = (layer: number, u: number) => {
      if (layer === 0) return 0;
      const load = ease.smooth(Math.max(0, Math.min(1, u / Math.max(0.01, release))));
      const held = 1 - ease.smooth(Math.max(0, Math.min(1, (u - release - sweep * 0.5 + 0.05) / 0.14)));
      const lift = (0.018 + 0.095 * curl * (0.5 + 0.5 * load) * held * motion) * drop * scale(u);
      return layer === 1 ? lift : lift + 0.024 * drop * scale(u);
    };
    for (const [layer, name, color, color2, color3] of [
      [0, 'cloth', 'primary', 'secondary', 'accent'],
      [1, 'turnback', 'accent', 'secondary', 'primary'],
      [2, 'stitching', 'core', 'secondary', 'accent'],
    ] as const) {
      fx.shape(turnedHem, {
        name, color, color2, color3, dur: fx.duration, glow: 0, rot: tilt, facing: 'upright',
        pos: u => [0, 0, layerZ(layer, u)],
        size: [u => span * scale(u), u => drop * scale(u)], p: { ...p, layer },
      });
    }
    fx.sound('hit', { at: (release + 0.5 * sweep + 0.08) * fx.duration, volume: 0.27, pitch: 1.72 });
  },
});
