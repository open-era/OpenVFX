import { defineEffect } from '../../core/index.ts';

function smooth(x: number) {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
}

export default defineEffect({
  id: 'ambient.thread-tuck', title: 'Stray threads slipping under cloth', category: 'ambient',
  use: 'Place at the edge of a fabric repair as loose ends pull tight and slip under the hem.',
  find: {
    en: ['stray threads slipping under cloth', 'loose ends drawn beneath a hem', 'tuck frayed yarn', 'sewing repair'],
    zh: ['散线滑入布下', '线头缩回布边', '缝补衣物', '藏线头'],
  },
  events: ['hit.light'], timing: 'once', duration: 1.8, extent: 1.85, extentMax: 2.48,
  kind: 'strips', objects: ['cloth', 'hem', 'stitches'],
  params: {
    count: { default: 5, min: 2, max: 7, about: 'Number of stray ends at the fold.' },
    length: { default: 1.65, min: 0.95, max: 2.12, about: 'Exposed length of the longest thread.' },
    curl: { default: 0.27, min: 0.08, max: 0.38, about: 'Slack in each loose curl before it straightens.' },
    gauge: { default: 0.078, min: 0.05, max: 0.105, about: 'Thickness of the spun yarn.' },
    span: { default: 1.55, min: 1.15, max: 2.05, about: 'Half width of the folded cloth.' },
    fold: { default: 0.85, min: 0.52, max: 1.1, about: 'Depth of cloth visible above the stitched edge.' },
    pull: { default: 0.46, min: 0.28, max: 0.56, about: 'Fraction of the play spent drawing in each thread.' },
    stitches: { default: 11, min: 6, max: 16, about: 'Running stitches along the turned edge.' },
  },
  variants: {
    silk: { about: 'Two fine silk ends slide slowly under a closely sewn hem.', speed: 0.8, params: { count: 2, gauge: 0.05, pull: 0.56, stitches: 16, curl: 0.13 } },
    wool: { about: 'A deep cuff catches a tangle of thick wool curls.', params: { count: 6, gauge: 0.09, curl: 0.38, fold: 1.1, stitches: 7 }, colors: ['#bb573e', '#682143', '#ffc365', '#fff4d3'] },
    quickMend: { about: 'Short frays snap under a narrow patch in quick succession.', speed: 1.35, params: { length: 0.95, span: 1.15, pull: 0.28, count: 3, fold: 0.56 } },
  },
  build(fx) {
    const { count, length, curl, gauge, span, fold, pull, stitches } = fx.p as Record<'count' | 'length' | 'curl' | 'gauge' | 'span' | 'fold' | 'pull' | 'stitches', number>;
    const calm = fx.reduced;
    const n = Math.max(2, Math.round(count * Math.sqrt(fx.intensity) * (calm ? 0.7 : 1)));
    const bias = fx.rand.range(-0.14, 0.14);
    const show = (u: number) => smooth(u / 0.1) * smooth((0.94 - u) / 0.17);
    // All bands share the same ground-plane crease. Its small bow relaxes after the pull.
    const edge = (x: number, u: number) => {
      const arc = span * Math.sin(1.45 * x / span) / 1.45;
      return 0.21 + 0.15 * arc + 0.09 * Math.sin(3.6 * arc + bias) -
        (calm ? 0 : 0.11 * Math.sin(Math.PI * smooth((u - 0.13) / 0.68)) * Math.cos(2.2 * arc));
    };
    for (let i = 0; i < n; i++) {
      const lane = 2 * i / (n - 1) - 1;
      const root = (lane * 0.62 + fx.rand.range(-0.045, 0.045)) * span;
      const phase = fx.rand.angle();
      const reach = length * fx.rand.range(0.68, 1) * (calm ? 0.72 : 1);
      const slack = curl * fx.rand.range(0.72, 1.1) * (calm ? 0.5 : 1);
      const start = 0.12 + (0.68 - pull) * (0.5 + 0.5 * lane) + fx.rand.range(0, 0.035);
      const left = (u: number) => 1 - smooth((u - start) / pull);
      const path = (s: number, u: number): readonly [number, number] => {
        const loose = left(u);
        const f = loose * s;
        const turn = phase + f * 7.3 + (calm ? 0 : (1 - loose) * 2.3);
        const wave = slack * Math.sqrt(f) * loose;
        const open = show(u);
        return [open * (root + 0.19 * lane * f + wave * Math.sin(turn)),
          edge(root * open, u) + open * (0.07 - reach * f + 0.57 * wave * Math.cos(turn))];
      };
      const width = (u: number) => gauge * show(u) * smooth(left(u) * 6);
      const taper = (s: number) => 1 - 0.58 * s ** 7;
      fx.ribbon({ name: 'threads', space: 'ground', path, segments: 16, taper, head: u => smooth(left(u) * 6),
        width: u => 1.46 * width(u), color: 'secondary', glow: 0 });
      fx.ribbon({ name: 'threads', space: 'ground', path, segments: 16, taper, head: u => smooth(left(u) * 6),
        width, color: i % 2 ? ['primary', 'core', 'primary'] : ['accent', 'core', 'accent'], glow: 0 });
    }
    const band = (s: number, u: number, offset: number): readonly [number, number] => {
      const x = span * (2 * s - 1) * show(u);
      return [x, edge(x, u) + offset * fold * show(u)];
    };
    const selvage = (s: number) => 0.94 + 0.06 * Math.sin(s * Math.PI);
    fx.ribbon({ name: 'cloth', space: 'ground', head: u => smooth(show(u) * 4), segments: 24, path: (s, u) => band(s, u, 0.47),
      width: u => 1.12 * fold * show(u), taper: selvage, color: ['secondary', 'primary', 'accent', 'primary', 'secondary'], glow: 0 });
    fx.ribbon({ name: 'hem', space: 'ground', head: u => smooth(show(u) * 4), segments: 24, path: (s, u) => band(s, u, 0.14),
      width: u => fold * 0.46 * show(u), taper: selvage, color: 'secondary', glow: 0 });
    fx.ribbon({ name: 'hem', space: 'ground', head: u => smooth(show(u) * 4), segments: 24, path: (s, u) => band(s, u, 0.01),
      width: u => fold * 0.072 * show(u), taper: selvage, color: ['accent', 'primary', 'accent'], glow: 0 });
    const m = Math.round(stitches);
    for (let j = 0; j < m; j++) {
      fx.ribbon({ name: 'stitches', space: 'ground', segments: 4, head: u => smooth(show(u) * 4),
        path: (s, u) => band((j + 0.17 + 0.66 * s) / m, u, 0.14 + 0.035 * Math.sin(Math.PI * s)),
        width: u => 0.062 * fold * show(u), taper: s => 0.65 + 0.35 * Math.sin(Math.PI * s),
        color: ['accent', 'core', 'accent'], glow: 0 });
    }
    fx.field({ name: 'lint', sprite: 'mote', space: 'ground', at: 0.52, emit: 0.63,
      count: Math.round(14 * fx.intensity), life: [0.18, 0.38],
      from3d: { shape: 'box', at: [0, 0.19, 0.04], w: 1.28 * span, h: 0.16, d: 0.08 },
      speed: [0.3, 1.1], dir: -1.57, spread: 1.8, tilt: 0.68, drag: 2, gravityZ: -2.2,
      size: [0.026, 0.046], sizeOver: u => Math.sin(Math.PI * u), color: ['core', 'accent'], glow: 0 });
    fx.sound('hit', { at: 1.8 * (0.12 + pull), pitch: 1.7, volume: 0.075 });
  },
});
