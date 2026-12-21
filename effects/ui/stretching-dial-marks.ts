import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';

function smooth(t: number): number {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
}

export default defineEffect({
  id: 'ui.stretching-dial-marks',
  title: 'Stretching dial marks',
  category: 'ui', kind: 'hud', objects: ['rail', 'hand', 'pivot'],
  use: 'Centre on a gauge as it charges to stretch each graduation outward under the sweeping hand.',
  find: {
    en: ['stretching dial marks', 'elastic gauge ticks', 'speedometer scale stretches', 'expanding clock graduations', 'needle sweep'],
    zh: ['表盘刻度拉伸', '弹性刻度线', '仪表指针扫过', '速度表刻度伸长'],
  },
  events: ['ui.ready'], timing: 'once', duration: 1.65,
  extent: 1.92, extentMax: 2.76,
  params: {
    radius: { default: 1, min: 0.72, max: 1.3, about: 'Radius at the roots of the dial marks.' },
    divisions: { default: 8, min: 5, max: 10, about: 'Number of major intervals, with three smaller ticks in each.' },
    arc: { default: 268, min: 190, max: 324, about: 'Angle covered by the instrument scale in degrees.' },
    length: { default: 0.24, min: 0.15, max: 0.32, about: 'Resting length of each long mark in dial radii.' },
    pull: { default: 0.58, min: 0.25, max: 0.74, about: 'Extra reach of a mark as the hand passes, in dial radii.' },
    spread: { default: 0.16, min: 0.09, max: 0.28, about: 'Fraction of the scale pulled to either side of the needle.' },
    weight: { default: 0.106, min: 0.068, max: 0.135, about: 'Stroke width of a major mark in dial radii.' },
    sweep: { default: 0.64, min: 0.43, max: 0.72, about: 'Fraction of the play spent traversing the scale.' },
  },
  variants: {
    tachometer: { about: 'A tight redline sweep across a dense racing gauge.', colors: ['#ff5441', '#944260', '#ffd08a'], params: { divisions: 10, arc: 306, spread: 0.1, sweep: 0.45 } },
    fan: { about: 'Broad blades open in a shallow semicircle for a power meter.', params: { divisions: 5, arc: 190, weight: 0.1, pull: 0.73, spread: 0.27 } },
    countdown: { about: 'A fine blue scale unwinds slowly without a centre hand.', reverse: true, speed: 0.78, colors: ['#39caff', '#5460d7', '#89ffe4'], parts: { hand: { off: true }, pivot: { off: true } }, params: { arc: 324, length: 0.17, weight: 0.072 } },
  },
  build(fx) {
    const { radius, divisions, arc, length, pull, spread, weight, sweep } = fx.p as Record<
      'radius' | 'divisions' | 'arc' | 'length' | 'pull' | 'spread' | 'weight' | 'sweep', number>;
    const calm = fx.reduced;
    const r = radius * Math.sqrt(fx.intensity);
    const steps = 4 * Math.round(divisions);
    const span = arc * Math.PI / 180;
    const bearing = Math.PI / 2 + fx.rand.range(-0.095, 0.095);
    const angle = (t: number) => bearing + (0.5 - t) * span;
    const finish = 0.11 + sweep;
    const open = (u: number) => ease.outCubic(clamp01(u / 0.13)) * smooth((0.97 - u) / 0.16);
    const travel = (u: number) => {
      if (calm) return 0.55;
      const x = clamp01((u - 0.11) / sweep);
      return 0.38 * x + 0.62 * smooth(x);
    };
    const tension = (u: number) => calm ? 0.55 * Math.sin(Math.PI * u)
      : smooth((u - 0.045) / 0.11) * smooth((finish + 0.115 - u) / 0.115);

    // The roots never follow the crest: the fixed inner arc is the ruler for the stretch.
    fx.ribbon({ alpha: open, name: 'rail', color: 'secondary', segments: 84, taper: () => 1,
      width: u => r * weight * 1.08 * open(u),
      path: s => [r * 0.91 * Math.cos(angle(s)), r * 0.91 * Math.sin(angle(s))] });
    fx.ribbon({ alpha: open, name: 'rail', color: ['secondary', 'primary', 'accent'], segments: 64,
      width: u => r * weight * 0.52 * open(u), taper: s => 0.5 + 0.5 * s,
      path: (s, u) => {
        const a = angle(s * travel(u));
        return [r * 0.8 * Math.cos(a), r * 0.8 * Math.sin(a)];
      } });

    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const major = i % 4 === 0;
      const rest = length * (major ? 1 : i % 2 === 0 ? 0.72 : 0.48);
      const x = r * Math.cos(angle(t)), y = r * Math.sin(angle(t));
      const stroke = Math.min(weight, 0.84 * span / steps) * (major ? 1 : 0.74);
      const flex = (u: number) => {
        const gap = (travel(u) - t) / spread;
        const crest = smooth(1 - Math.abs(gap) / (gap > 0 ? 1.28 : 0.82));
        const rebound = calm ? 0 : 0.075 * smooth(1 - Math.abs(gap - 1.45) / 0.53);
        return tension(u) * (crest - rebound);
      };
      fx.ribbon({ alpha: open, name: major ? 'indices' : 'ticks', segments: 4,
        color: major ? ['primary', 'accent', 'accent'] : ['secondary', 'primary', 'primary'],
        width: u => r * stroke * open(u) * (1 + 0.16 * flex(u)),
        taper: s => major ? 0.92 + 0.35 * s : 0.94 + 0.1 * s,
        path: (s, u) => {
          const reach = 1 + open(u) * s * (rest + pull * flex(u));
          return [x * reach, y * reach];
        } });
    }

    fx.ribbon({ alpha: open, name: 'hand', segments: 10, color: ['secondary', 'accent', 'accent', 'core'],
      width: u => r * weight * 1.8 * open(u), taper: s => s < 0.26 ? 0.32 + 0.68 * smooth(s / 0.26) : 1 - 0.92 * (s - 0.26),
      path: (s, u) => {
        const a = angle(travel(u)), d = r * open(u) * (1.19 * s - 0.27);
        return [d * Math.cos(a), d * Math.sin(a)];
      } });
    fx.shape(disc, { name: 'pivot', color: 'secondary', color2: 'primary',
      size: u => r * 0.22 * open(u), p: { hole: -0.1, bloom: 0.3 } });
    fx.shape(ring, { name: 'pivot', color: 'core', color2: 'accent',
      size: u => r * 0.15 * open(u), p: { radius: 0.63, width: 0.33, bloom: 0.4 } });
    fx.sound('pop', { at: 0.08, volume: 0.22, pitch: 1.25 });
    fx.sound('coin', { at: finish * fx.duration, volume: 0.24, pitch: 1.42 });
  },
});
