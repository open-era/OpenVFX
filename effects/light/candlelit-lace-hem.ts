import { defineEffect, type Fx, type Vec3 } from '../../core/index.ts';
import { laceBorder, laceCandle } from '../../shapes/candlelit-lace-hem.ts';

type Knob = 'span' | 'count' | 'sag' | 'drop' | 'thread' | 'pool' | 'travel' | 'taper';
const duration = 2.8;

function smooth(x: number) {
  const t = Math.max(0, Math.min(x, 1));
  return t * t * (3 - 2 * t);
}

function makePass(calm: boolean) {
  return function build(fx: Fx<Knob>) {
    const { span, count, sag, drop, thread, pool, travel, taper } = fx.p as Record<Knob, number>;
    const phase = fx.rand.range(0, 6.28);
    const draft = fx.rand.range(-0.08, 0.08);
    const size = (u: number) => span * Math.sqrt(fx.intensity) * smooth(u / 0.12) * smooth((0.97 - u) / 0.18);
    const head = (u: number) => {
      const t = Math.min(1, Math.max(0, (u - 0.46) / travel + 0.5));
      return (calm ? 0.14 : 1.56) * (0.64 * t + 0.36 * smooth(t) - 0.5);
    };
    const flicker = (u: number) => (calm ? 0.08 : 1) * (0.64 * Math.sin(34 * u + phase) + 0.36 * Math.sin(53 * u - phase));
    const warmth = (u: number) => smooth((u - 0.065) / 0.095) * smooth((0.91 - u) / 0.14) * (0.95 + 0.05 * flicker(u));
    const design = { count: Math.round(count), sag, drop, thread, phase };
    fx.shape(laceBorder, { name: 'satin', dur: duration, facing: 'upright', pos: [0, 0, -0.07 * span], size, color: 'secondary', color2: 'primary', color3: 'accent',
      p: { ...design, pass: 0 }, glow: 0 });
    fx.shape(laceBorder, { name: 'lace', dur: duration, facing: 'upright', pos: [0, 0, 0], size, color: 'primary', color2: 'accent', color3: 'secondary',
      p: { ...design, pass: 1 }, glow: 0 });
    fx.shape(laceBorder, { name: 'reflection', dur: duration, facing: 'upright', pos: [0, 0, 0.025 * span], size, color: 'gold', color2: 'core', color3: 'primary', glow: 0.42,
      p: { ...design, pass: 2, head, warmth, pool: u => pool * (1 + 0.12 * flicker(u)) } });

    // Follow the drape in front of the lace hem so the lit candle arcs cleanly past it in 3D space.
    const pos = (u: number): Vec3 => {
      const x = head(u);
      const sz = size(u);
      return [x * sz, (sag * (x*x - 0.23) - drop - 0.115 - taper * 0.79) * sz, (0.26 + 0.14 * Math.cos(x * 1.5)) * sz];
    };
    const wax = (u: number) => size(u) * taper * smooth((u - 0.025) / 0.1) * smooth((0.935 - u) / 0.13);
    fx.shape(laceCandle, { name: 'taper', dur: duration, facing: 'upright', size: wax, pos, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0 });
    fx.shape(laceCandle, { name: 'taper', dur: duration, facing: [1, 0, 0], size: wax, pos, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0 });
    fx.shape(laceCandle, { name: 'flame', dur: duration, facing: 'upright', size: u => wax(u) * Math.sqrt(warmth(u)), pos, color: 'gold', color2: 'core', glow: 0.38,
      p: { fire: 1, lean: u => draft + 0.19 * flicker(u), height: u => 0.82 + 0.13 * flicker(u) } });
    fx.shape(laceCandle, { name: 'flame', dur: duration, facing: [1, 0, 0], size: u => wax(u) * Math.sqrt(warmth(u)), pos, color: 'gold', color2: 'core', glow: 0.24,
      p: { fire: 1, lean: u => draft + 0.19 * flicker(u), height: u => 0.82 + 0.13 * flicker(u) } });
    fx.sound('whoosh', { at: 0.23, volume: 0.16, pitch: 0.83 });
  };
}

export default defineEffect({
  id: 'light.candlelit-lace-hem', title: 'Candlelight glides along a lace hem', category: 'light',
  use: 'Centre on a dress or curtain hem as a passing candle lights the scallops and embroidered eyelets in turn.',
  find: {
    en: ['candlelight glides along lace hem', 'candle reflection on scalloped trim', 'flickering light on embroidered dress edge', 'lace curtain hem illuminated'],
    zh: ['烛光滑过蕾丝裙边', '烛火映亮花边', '烛光掠过刺绣裙摆', '蕾丝帘边流光'],
  },
  events: ['ui.confirm'], timing: 'once', duration, center: [0, -0.24], extent: 2.5, extentMax: 3.2,
  kind: 'sweep', objects: ['satin', 'lace', 'taper'],
  params: {
    span: { default: 2.5, min: 1.7, max: 3.2, about: 'Half width of the hem frame in units.' },
    count: { default: 5, min: 3, max: 8, about: 'Number of scalloped flowers across the hem.' },
    sag: { default: 0.32, min: 0.1, max: 0.48, about: 'Depth of the curved drape relative to its half width.' },
    drop: { default: 0.35, min: 0.27, max: 0.42, about: 'Length of the openwork below the satin seam.' },
    thread: { default: 0.016, min: 0.011, max: 0.022, about: 'Radius of the embroidery thread relative to the frame.' },
    pool: { default: 0.43, min: 0.24, max: 0.68, about: 'Half width of the candle reflection on the hem.' },
    travel: { default: 0.7, min: 0.42, max: 0.81, about: 'Fraction of the play spent passing the candle beneath the lace.' },
    taper: { default: 0.19, min: 0.13, max: 0.23, about: 'Size of the lit taper relative to the hem frame.' },
  },
  variants: {
    bridal: { about: 'Fine pearl lace catches a broad warm reflection on a slow bridal pass.', colors: ['#f5e7de', '#a480a3', '#ffd2b8', '#fff6cc'], speed: 0.8, params: { count: 7, thread: 0.012, pool: 0.62, sag: 0.19 } },
    velvet: { about: 'Deep crimson velvet hangs in a pronounced arc over heavy gold embroidery.', colors: ['#c13f56', '#481533', '#e69551', '#fff1ac'], params: { count: 4, sag: 0.46, drop: 0.41, thread: 0.021, taper: 0.22 } },
    cuff: { about: 'A tiny light moves briskly across three short loops on a sleeve cuff.', scale: 0.72, speed: 1.27, params: { count: 3, sag: 0.12, drop: 0.28, pool: 0.31, travel: 0.55 } },
  },
  build: makePass(false), reduced: makePass(true),
});
