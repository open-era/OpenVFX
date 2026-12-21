import { defineEffect } from '../../core/index.ts';
import { twinScript, twinSpindles, twinVellum } from '../../shapes/twin-parchment-unroll.ts';

const duration = 2.1;

function smooth(t: number) {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
}

function reveal(calm: boolean) {
  return function build(fx: Parameters<Parameters<typeof defineEffect>[0]['build']>[0]) {
    const { span, high, gap, roll, unroll, lines, grain, flecks } = fx.p as Record<
      'span' | 'high' | 'gap' | 'roll' | 'unroll' | 'lines' | 'grain' | 'flecks', number>;
    const unit = 2 * Math.sqrt(fx.intensity);
    const seed = fx.rand.range(0, 11);
    const opened = 0.16 + unroll;
    const size = (u: number) => unit * smooth(u / 0.095) * smooth((0.97 - u) / 0.16);
    const progress = (u: number) => {
      const t = smooth((u * duration - 0.16) / unroll);
      const travel = t * smooth((0.91 - u) / 0.21);
      return calm ? 0.76 + 0.24 * travel : travel;
    };
    // Wound cross-sectional area decreases in proportion to paper released.
    const radius = (u: number) => roll * Math.sqrt(1 - 0.61 * progress(u));
    const edge = (u: number) => roll + (span - roll) * progress(u);
    const leaf = { gap, high, span, edge, radius };
    fx.shape(twinVellum, {
      name: 'pages', dur: duration, size, glow: 0,
      color: fx.recoloured('pages') ? 'primary' : 'gold', color2: 'secondary', color3: 'core',
      p: { ...leaf, grain, seed },
    });
    fx.shape(twinScript, {
      name: 'inscription', dur: duration, size, glow: 0, color: 'secondary', color2: 'accent',
      p: { ...leaf, lines: Math.round(lines), seed },
    });
    fx.shape(twinSpindles, {
      name: 'rollers', dur: duration, size, glow: 0, color: 'accent', color2: 'secondary', color3: 'primary',
      p: { ...leaf, turn: u => 2 * (edge(u) - roll) / (roll + radius(u)) },
    });
    for (const side of [-1, 1]) {
      for (const end of [-1, 1]) {
        const x = side * (span + gap) * unit;
        const y = end * high * unit;
        fx.sprites({ name: 'flecks', at: opened - 0.045, emit: 0.08,
          count: Math.round(flecks * fx.intensity), sprite: 'mote', life: [0.24, 0.46],
          from: { shape: 'point', at: [x, y] },
          flight: { from3d: { shape: 'sphere', at: [x, y, 0], r: 0.04 * unit }, tilt: side * 0.31, dragZ: 2 },
          dir: end * Math.PI / 2, spread: 2.6, speed: calm ? 0.12 : [0.45, 1.35], drag: 3, gravity: 1.6,
          size: [0.034, 0.064], sizeOver: u => (1 - u * u), color: ['core', 'primary', 'accent'], glow: 0.32,
        });
      }
    }
    fx.sound('whoosh', { at: 0.14, pitch: 1.24, volume: 0.26 });
    fx.sound('hit', { at: opened, pitch: 1.65, volume: 0.12 });
    fx.signal('opened', opened);
  };
}

export default defineEffect({
  id: 'ui.twin-parchment-unroll',
  title: 'Twin parchment panels unroll outward',
  category: 'ui',
  use: 'Play at the divider between two quest choices to unroll a parchment toward each side.',
  find: {
    en: ['twin parchment panels unroll outward', 'two scrolls open from center', 'double manuscript reveal', 'side by side quest scrolls'],
    zh: ['双羊皮纸面板向两侧展开', '左右卷轴从中间打开', '双卷轴展开', '任务选择卷轴'],
  },
  events: ['ui.confirm'], timing: 'once', duration, extent: 2, extentMax: 2.2,
  kind: 'hud', objects: ['pages', 'rollers'],
  params: {
    span: { default: 0.72, min: 0.48, max: 0.78, about: 'Reach of each open panel as a share of the half frame.' },
    high: { default: 0.49, min: 0.31, max: 0.64, about: 'Half height of the parchment relative to the frame.' },
    gap: { default: 0.062, min: 0.034, max: 0.13, about: 'Distance from the divider to each fixed inner edge.' },
    roll: { default: 0.092, min: 0.06, max: 0.12, about: 'Starting radius of each wound roll relative to the frame.' },
    unroll: { default: 0.78, min: 0.44, max: 1.15, about: 'Seconds for both spindles to reach the outer edges.' },
    lines: { default: 5, min: 2, max: 8, about: 'Number of handwritten rows below each seal.' },
    grain: { default: 0.16, min: 0.04, max: 0.36, about: 'Contrast of the mottled parchment fibres.' },
    flecks: { default: 5, min: 2, max: 10, about: 'Loose flecks shaken from each end of a roll.' },
  },
  variants: {
    treaty: { about: 'Tall aged vellum with heavy rollers and dense writing for a formal agreement.',
      colors: ['#eab669', '#713f2c', '#b14022', '#fff0bd'], params: { high: 0.64, lines: 8, roll: 0.12, unroll: 1.08, grain: 0.29 } },
    blank: { about: 'Broad unmarked cream panels leave room for two custom choice labels.',
      colors: ['#ffce83', '#794736', '#bf873b', '#fff4d7'], parts: { inscription: { off: true } }, params: { high: 0.32, span: 0.77, grain: 0.08 } },
    dispatch: { about: 'Two compact blue dispatches snap apart with a wide divider for a quick decision.',
      colors: ['#8bcace', '#243759', '#267aa2', '#d4ffff'], speed: 1.28, params: { span: 0.51, gap: 0.13, lines: 3, unroll: 0.45, roll: 0.065 } },
  },
  build: reveal(false), reduced: reveal(true),
});
