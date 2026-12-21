import { defineEffect } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';

function smooth(t: number) {
  const v = Math.max(0, Math.min(1, t));
  return v * v * (3 - 2 * v);
}

export default defineEffect({
  id: 'ui.weather-chart-rise',
  title: 'Rising weather chart',
  category: 'ui',
  use: 'Play at the centre of a forecast panel when the player selects a warming trend from showers to sunshine.',
  find: {
    en: ['thin line climbing weather chart', 'rising temperature graph', 'forecast line drawing', 'rain to sunshine trend', 'weather station readout'],
    zh: ['天气图表细线上升', '气温上升曲线', '天气预报折线图', '雨转晴', '气象站温度走势'],
  },
  events: ['ui.select'],
  timing: 'once', duration: 2.4, extent: 2.2, extentMax: 2.75,
  kind: 'hud', objects: ['axes', 'grid', 'showers', 'sun'],
  params: {
    span: { default: 3.7, min: 2.8, max: 4.8, about: 'Width of the time axis.' },
    rise: { default: 1.55, min: 0.9, max: 1.8, about: 'Height gained from the first reading to the last.' },
    width: { default: 0.065, min: 0.045, max: 0.095, about: 'Thickness of the temperature trace.' },
    ripple: { default: 0.16, min: 0.04, max: 0.26, about: 'Size of the dips between warming spells.' },
    sweep: { default: 1.42, min: 0.78, max: 1.68, about: 'Seconds for the pen to cross the chart.' },
    intervals: { default: 4, min: 3, max: 7, about: 'Time intervals marked on the chart.' },
    marker: { default: 0.14, min: 0.1, max: 0.19, about: 'Radius of the travelling observation marker.' },
    symbol: { default: 0.35, min: 0.25, max: 0.43, about: 'Size of the two forecast symbols.' },
  },
  variants: {
    heatwave: { about: 'A steep fast climb with a bright sun for a heat warning.', hue: 105, params: { rise: 1.8, sweep: 0.86, symbol: 0.43, ripple: 0.06 }, parts: { showers: { off: true } } },
    drizzle: { about: 'A slow uneven rise under a shower cloud for a wet morning.', hue: -35, params: { rise: 0.95, ripple: 0.24, intervals: 6, sweep: 1.64 }, parts: { sun: { off: true } } },
    compact: { about: 'A short bold plot without grid lines for a small watch display.', params: { span: 2.9, width: 0.074, intervals: 3, marker: 0.17 }, parts: { grid: { off: true } } },
  },
  build(fx) {
    const { span, rise, width, ripple, sweep, intervals, marker, symbol } = fx.p as Record<
      'span' | 'rise' | 'width' | 'ripple' | 'sweep' | 'intervals' | 'marker' | 'symbol', number>;
    const n = Math.round(intervals);
    const dur = fx.duration;
    const weight = Math.pow(fx.intensity, 0.32);
    const left = -span / 2, right = span / 2, base = -1.26;
    const envelope = (u: number) => smooth(u / 0.09) * smooth((0.945 - u) / 0.15);
    const finish = (u: number) => smooth((0.945 - u) / 0.09);
    const dot = { hole: -0.1, radius: 0.58, bloom: 0 };
    const pen = (u: number) => {
      if (fx.reduced) return 1;
      const t = Math.max(0, Math.min(1, (u * dur - 0.14) / sweep));
      return t * (1.16 - 0.16 * t);
    };
    const readings = Array.from({ length: 9 }, (_, i) => {
      const deviation = i === 0 || i === 8 ? 0 : (i % 2 ? 1 : -0.72) * (0.6 + fx.rand.next() * 0.65);
      return -0.98 + rise * i / 8 + deviation * ripple;
    });
    const point = (s: number): [number, number] => {
      const i = Math.min(7, Math.floor(s * 8));
      const f = s * 8 - i;
      const y = readings[i]! + (readings[i + 1]! - readings[i]!) * (0.4 * f + 0.6 * smooth(f));
      return [left + span * s, y];
    };

    // Keep the vertical guides below the observations so they never cut through the trace.
    const rule = (x: number, y: number, dx: number, dy: number, w: number) => {
      fx.ribbon({ name: 'axes', dur, path: s => [x + dx * s, y + dy * s], segments: 2, taper: () => 1, alpha: finish,
        width: u => w * envelope(u) * weight * (fx.look.theme.pixel > 0 ? 1.6 : 1.22),
        color: x <= left && dy !== 0 ? 'secondary' : 'accent', glow: 0 });
    };
    for (let i = 0; i <= n; i++) {
      const x = left + span * i / n;
      if (i > 0) {
        const s = i / n;
        const length = point(s)[1] - base - marker * (i === n ? 1.25 : 0.85);
        fx.ribbon({ name: 'grid', dur, segments: 2, taper: () => 1, alpha: finish, color: 'secondary', glow: 0,
          path: t => [x, base + t * length], width: u => 0.039 * weight * envelope(u) * smooth((pen(u) - s + 0.07) / 0.07) });
      }
      rule(x, base - 0.095, 0, 0.105, 0.034);
    }
    for (let i = 1; i <= 4; i++) rule(left - 0.1, base + i * 0.53, 0.11, 0, 0.036);
    rule(left, base, 0, 2.14, 0.035);
    rule(left, base, span + 0.1, 0, 0.035);

    // A single continuous cloud outline with a level underside and three unequal lobes.
    const cx = left + 0.44, cy = 1.46;
    const icon = (u: number) => envelope(u) * symbol * weight;
    fx.ribbon({ name: 'showers', dur, color: 'primary', width: u => 0.17 * icon(u),
      segments: 48, taper: () => 1, alpha: finish, path: s => {
        const t = s * 4;
        if (t < 1) return [cx + symbol * (0.39 - 0.96 * t), cy - symbol * 0.22];
        const [x, y, r, a] = t < 2 ? [-0.57, 0.13, 0.35, 1.5 - (t - 1)] as const
          : t < 3 ? [-0.09, 0.48, 0.48, 1 - (t - 2)] as const
          : [0.39, 0.13, 0.35, 0.5 - (t - 3)] as const;
        return [cx + symbol * (x + r * Math.cos(a * Math.PI)), cy + symbol * (y + r * Math.sin(a * Math.PI))];
      } });
    for (let i = -1; i <= 1; i++) {
      fx.ribbon({ name: 'showers', dur, segments: 2, taper: () => 1, alpha: finish, color: 'accent',
        path: s => [cx + symbol * (i * 0.45 - s * 0.15), cy - symbol * (0.46 + s * 0.36)], width: u => 0.17 * icon(u) });
    }
    const sunX = right - 0.42;
    fx.shape(disc, { name: 'sun', pos: [sunX, cy], dur, size: u => icon(u) * 0.8,
      color: 'secondary', color2: 'accent', p: dot, glow: 0.2 });
    for (let i = 0; i < 8; i++) {
      const angle = i * Math.PI / 4;
      fx.ribbon({ name: 'sun', dur, segments: 2, taper: () => 1, alpha: finish, color: 'accent',
        path: s => [sunX + symbol * (0.65 + 0.31 * s) * Math.cos(angle), cy + symbol * (0.65 + 0.31 * s) * Math.sin(angle)],
        width: u => 0.17 * icon(u) });
    }

    fx.ribbon({ name: 'trace', dur, path: point, head: pen, taper: () => 1, alpha: finish, segments: 96,
      width: u => width * weight * envelope(u), color: 'primary', glow: 0.18 });
    for (let i = 0; i < n; i++) {
      const s = i / n;
      fx.shape(disc, { name: 'readings', dur, pos: point(s), color: 'secondary', color2: 'core',
        size: u => marker * 0.96 * envelope(u) * smooth((pen(u) - s) * 20), p: dot });
    }
    const pos = (u: number) => point(pen(u));
    const nib = (u: number) => marker * envelope(u) * weight;
    fx.shape(ring, { name: 'pen', dur, pos, size: u => nib(u) * 1.38, color: 'secondary', color2: 'accent',
      p: { radius: 0.58, width: 0.18, bloom: 0 }, glow: 0.2 });
    fx.shape(disc, { name: 'pen', dur, pos, size: u => nib(u) * 0.83, color: 'accent', color2: 'core', p: dot });
    fx.sound('pop', { at: 0.14 + sweep, volume: 0.32 });
  },
});
