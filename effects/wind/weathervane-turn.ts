import { defineEffect, type Fx } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';

type Controls = 'span' | 'fin' | 'compass' | 'turnTime' | 'rebound' | 'streams' | 'curl';
const duration = 2.4;
const pivot = 0.62;
const smooth = (t: number) => {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
};

// Upright strokes at the ends of the fixed arms, independent of the rotating shaft.
const directions: readonly [number, number, readonly [number, number][]][] = [
  [-0.43, 0.38, [[-0.7, -1], [-0.7, 1], [0.7, -1], [0.7, 1]]],
  [1, 0.14, [[0.7, 1], [-0.7, 1], [-0.7, -1], [0.7, -1]]],
  [0.43, -0.38, [[0.7, 0.95], [-0.4, 0.95], [-0.7, 0.68], [-0.7, 0.24], [0.7, -0.24], [0.7, -0.68], [0.4, -0.95], [-0.7, -0.95]]],
  [-1, -0.14, [[-1, 1], [-0.55, -1], [0, 0.24], [0.55, -1], [1, 1]]],
];

const vane = (calm: boolean) => function build(fx: Fx<Controls>) {
  const { span, fin, compass, turnTime, rebound, streams, curl } = fx.p as Record<Controls, number>;
  const k = Math.sqrt(fx.intensity);
  const start = fx.rand.range(0.18, 0.56);
  const target = Math.PI - fx.rand.range(0.13, 0.31);
  const phase = fx.rand.angle();
  const close = (u: number) => smooth((0.93 - u) / 0.17);
  const scale = (u: number) => k * smooth(u / 0.105) * close(u);
  const angle = (u: number) => {
    const t = (u * duration - 0.28) / turnTime;
    if (calm) return target - 0.48 * (1 - smooth(t / 1.45));
    const settle = Math.max(0, t - 1);
    return start + (target - start) * smooth(t) + rebound * Math.sin(8.2 * settle) * Math.exp(-3.6 * settle);
  };

  // Gusts move downwind; the broad tail follows them and the point faces the source.
  const count = Math.max(2, Math.round(streams * k * (calm ? 0.55 : 1)));
  for (let i = 0; i < count; i++) {
    const lane = (i + 0.5) / count;
    const y = -0.24 + 1.68 * lane + fx.rand.range(-0.09, 0.09);
    const wave = phase + i * 2.4;
    const length = fx.rand.range(1.42, 1.72);
    const weight = fx.rand.range(0.068, 0.102);
    fx.ribbon({ name: 'gust', at: 0.13 + (i % 3) * 0.21 + fx.rand.range(0, 0.16),
      dur: calm ? 1.45 : 0.84 + 0.43 * turnTime, segments: 32,
      path: (s, u) => {
        const bend = Math.sin(s * 7 + wave - u * 1.6);
        return [k * length * (2 * s - 1), k * (y + curl * (bend + 0.3 * Math.sin(14 * s + wave)))];
      },
      width: u => k * weight * Math.sin(Math.PI * u), taper: s => Math.sin(Math.PI * s) ** 0.55,
      head: u => calm ? 1 : Math.min(1, u * 1.65), tail: u => calm ? 0 : Math.max(0, 1.65 * u - 0.65),
      color: ['secondary', 'primary', 'core'], glow: 0.32,
    });
  }

  const hub = -0.59;
  for (const [x, y, points] of directions) {
    const dx = x * compass, dy = y * compass;
    const letter = 0.125 * compass;
    const reach = 1 - 0.19 / Math.hypot(x, y);
    fx.ribbon({ alpha: close, name: 'compass', segments: 2, color: ['secondary', 'accent'],
      path: (s, u) => [scale(u) * dx * reach * s, scale(u) * (hub + dy * reach * s)],
      width: u => 0.083 * scale(u), taper: () => 1 });
    const strokes = points.length - 1 + (x === 1 ? 1 : 0);
    for (let j = 1; j <= strokes; j++) {
      const middle = j === points.length;
      const [a, b] = middle ? [-0.7, 0] : points[j - 1]!;
      const [c, d] = middle ? [0.55, 0] : points[j]!;
      fx.ribbon({ alpha: close, name: 'compass', segments: 2, color: y > 0.3 ? 'accent' : 'primary',
        path: (s, u) => [scale(u) * (dx + letter * (a + (c - a) * s)),
          scale(u) * (hub + dy + letter * (b + (d - b) * s))],
        width: u => 0.072 * compass * scale(u), taper: () => 1 });
    }
  }

  fx.ribbon({ alpha: close, name: 'mast', segments: 12, path: (s, u) => [0, scale(u) * (-1.42 + 2.53 * s)],
    color: ['secondary', 'primary', 'secondary'], width: u => 0.11 * scale(u),
    taper: s => 1.2 - 0.7 * s + 2.8 * Math.max(0, 1 - 8 * s) });
  for (const [height, radius] of [[-1.42, 0.33], [-1.29, 0.19], [hub, 0.14], [pivot - 0.24, 0.12], [pivot + 0.24, 0.12]] as const) {
    fx.ribbon({ alpha: close, name: 'mast', segments: 2, width: u => 0.084 * scale(u), taper: () => 1,
      path: (s, u) => [(2 * s - 1) * radius * scale(u), height * scale(u)], color: ['secondary', 'accent', 'primary'] });
  }
  fx.ribbon({ alpha: close, name: 'mast', segments: 4, path: (s, u) => [0, (pivot + 0.32 + 0.46 * s) * scale(u)],
    color: ['primary', 'accent', 'core'], width: u => scale(u) * 0.26, taper: s => 1 - Math.abs(2 * s - 1) });

  // Project the rotating beam onto a shallow ellipse. Narrow the plates when seen edge-on.
  // A folded edge keeps the fin visible even when seen end-on.
  const plate = (u: number) => scale(u) * fin * Math.sqrt(0.085 + 0.915 * Math.abs(Math.cos(angle(u))));
  for (const [part, from, to] of [['shaft', -0.96, 0.88], ['point', 0.56, 1], ['tail', -1, -0.52], ['tailBand', -0.91, -0.845]] as const) {
    fx.ribbon({ alpha: close, name: part === 'tailBand' ? 'tail' : part, segments: 12,
      path: (s, u) => {
        const r = (from + (to - from) * s) * span;
        const a = angle(u);
        return [scale(u) * r * Math.cos(a), scale(u) * (pivot + 0.23 * r * Math.sin(a))];
      },
      width: u => part === 'shaft' ? scale(u) * 0.1 : plate(u),
      taper: s => part === 'shaft' ? 1 : part === 'point' ? 1 - s : 1.1 - 0.78 * (1 + from + (to - from) * s) / 0.48,
      color: part === 'shaft' ? ['secondary', 'primary', 'accent'] : part === 'point' ? ['accent', 'core'] : part === 'tailBand' ? 'accent' : ['secondary', 'primary'],
    });
  }
  for (const [y, r, color] of [[hub, 0.13, 'secondary'], [hub, 0.07, 'accent'], [pivot, 0.21, 'secondary'],
    [pivot, 0.15, 'accent'], [pivot, 0.074, 'core']] as const) {
    fx.shape(disc, { name: y === pivot ? 'bearing' : 'mast', size: u => 1.88 * r * scale(u),
      pos: u => [0, y * scale(u)], color, p: { radius: 0.5, hole: -0.5, bloom: 0 }, glow: 0 });
  }
  fx.sound('hit', { at: 0.28 + turnTime, pitch: 1.8, volume: 0.14 });
};

export default defineEffect({
  id: 'wind.weathervane-turn', title: 'Weathervane turning into wind', category: 'wind',
  use: 'Place the mast over a rooftop when a gust swings the arrow around to point upwind.',
  find: {
    en: ['weathervane turning into wind', 'weather vane', 'wind direction arrow', 'roof wind indicator', 'weathercock swiveling', 'compass points'],
    zh: ['风向标转向迎风', '屋顶风向标', '风向箭头', '风向鸡', '风向变化'],
  },
  events: ['weather.thunder'], timing: 'once', duration, extent: 1.78, extentMax: 1.94,
  kind: 'jolt', objects: ['compass', 'mast', 'shaft', 'point', 'tail'],
  params: {
    span: { default: 1.43, min: 1.05, max: 1.78, about: 'Distance from the bearing to the tip of the arrow.' },
    fin: { default: 0.55, min: 0.32, max: 0.76, about: 'Height of the sheet metal point and tail.' },
    compass: { default: 1.08, min: 0.84, max: 1.29, about: 'Scale of the fixed compass arms and letters.' },
    turnTime: { default: 0.72, min: 0.45, max: 1.05, about: 'Seconds the vane takes to swing into the gust.' },
    rebound: { default: 0.88, min: 0.18, max: 1.45, about: 'Angular spring travel as the vane settles.' },
    streams: { default: 6, min: 3, max: 10, about: 'Number of wind streaks crossing the arrow.' },
    curl: { default: 0.14, min: 0.04, max: 0.28, about: 'Height of the ripples along a gust.' },
  },
  variants: {
    squall: { about: 'A hard gust throws a wide tail past its mark before it settles.', params: { turnTime: 0.45, streams: 10, curl: 0.26, rebound: 1.45, fin: 0.72 } },
    copper: { about: 'A long copper arrow with a green patina turns slowly in a light breeze.', colors: ['#de843a', '#28786a', '#ffcc76'], params: { span: 1.72, fin: 0.4, turnTime: 1, streams: 3, rebound: 0.27 } },
    cottage: { about: 'A short red and cream vane fits a small farmhouse roof.', colors: ['#df4b3d', '#473758', '#ffdc9b'], params: { span: 1.09, compass: 0.86, fin: 0.63, curl: 0.06 }, scale: 0.82 },
    silverGleam: {
      about: 'A polished silver vane flashes a broad white glint while pale gleams sweep across it.',
      colors: ['#d5dde6', '#7a8897', '#ffffff'],
      glow: 1.5,
      params: { span: 1.6, fin: 0.6, turnTime: 0.55, rebound: 0.62, streams: 6, curl: 0.06 },
      parts: { bearing: { colors: '#ffffff', brightness: 1.35, glow: 1.8, size: 1.35 }, gust: { colors: '#ffffff', brightness: 1.35, glow: 1.7, size: 1.4 } },
    },
  },
  build: vane(false), reduced: vane(true),
});
