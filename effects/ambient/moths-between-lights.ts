import { defineEffect, keys, TAU, type Fx } from '../../core/index.ts';
import { shuttleBulb, shuttleMoth, shuttleRadiance } from '../../shapes/moths-between-lights.ts';

type Param = 'count' | 'spacing' | 'radius' | 'wings' | 'crossing' | 'flutter' | 'bulb' | 'flicker';

function flight(calm: boolean) {
  return function build(fx: Fx<Param>) {
    const { count, spacing, radius, wings, crossing, flutter, bulb, flicker } = fx.p;
    const phase = fx.rand.next() * TAU;
    const soft = fx.look.edge > 0.2;
    const close = { size: keys([0, 1], [0.16, 0.82], [0.48, 0]) };
    for (const side of [-1, 1]) {
      const x = side * spacing;
      const y = side * 0.25;
      const power = (u: number) => {
        const t = u * TAU + phase;
        const dip = 0.5 - side * 0.5 * Math.sin(t);
        return 1 - flicker * (calm ? 0.10 * dip : dip * (0.78 + 0.22 * Math.cos(9 * t + side)));
      };
      const color = side < 0 ? 'primary' : 'accent';
      fx.shape(shuttleRadiance, {
        name: 'halos', pos: [x, y], size: bulb * 2.5, color, color2: 'secondary',
        p: { power }, glow: soft ? 0.72 : 0, close,
      });
      fx.ribbon({
        name: 'cords', path: (s, u) => [x + Math.sin(Math.PI * s) * (calm ? 0.012 : 0.065) * Math.sin(TAU * u + side + phase), y + bulb * 0.68 + s * (1.36 - y)],
        head: 1, tail: 0, taper: () => 1, segments: 6, width: (u) => bulb * (0.105 + 0.047 * power(u)), color: ['secondary', color],
        close: { size: keys([0, 1], [0.32, 0]), alpha: keys([0, 1], [0.19, 1], [0.32, 0]) },
      });
      fx.shape(shuttleBulb, {
        name: 'bulbs', pos: [x, y], size: bulb, color, color2: 'secondary', color3: 'core',
        p: { power }, glow: soft ? 0.21 : 0, close,
      });
    }

    // Each pair trades lamps twice a cycle, passing on opposite sides of the midpoint.
    const total = Math.min(10, Math.max(2, Math.round(count * Math.sqrt(fx.intensity))));
    for (let i = 0; i < total; i++) {
      const side = i % 2 ? 1 : -1;
      const pair = Math.floor(i / 2);
      const start = TAU * (pair + (side > 0 ? 0.48 : 0) + 0.16 * fx.rand.next()) / Math.ceil(total / 2);
      const delay = 1.55 * ((pair + 0.5) / Math.ceil(total / 2) - 0.5) + 0.09 * fx.rand.next();
      const jitter = fx.rand.next() * TAU;
      const lane = side * (pair % 2 ? 1 : -1);
      const spread = wings * (0.85 + 0.31 * fx.rand.next());
      const orbit = (t: number) => start + (calm ? 0.09 * Math.sin(t) : 2 * t + 0.2 * Math.sin(5 * t + jitter));
      const bank = (t: number) => calm ? side : side * Math.tanh(Math.sin(t - delay) / crossing);
      fx.shape(shuttleMoth, {
        name: 'moths', size: spread, color: side < 0 ? 'accent' : 'primary', color2: 'secondary', color3: 'core',
        pos: (u) => {
          const t = u * TAU + phase;
          const b = bank(t);
          const transit = 1 - b * b;
          const a = orbit(t);
          const r = radius * (1 + (calm ? 0.018 : 0.13) * Math.cos(7 * t + jitter));
          return [spacing * b + r * Math.cos(a) * (1 - 0.75 * transit),
            0.25 * b + r * (Math.sin(a) * (1 - 0.7 * transit) + lane * transit * 0.77)];
        },
        rot: (u) => {
          const t = u * TAU + phase;
          const b = bank(t);
          const a = orbit(t);
          return Math.atan2(Math.sin(a) * b * b - side * Math.cos(t - delay) * (1 - b * b), Math.cos(a));
        },
        p: { spread: (u) => 0.98 - flutter * (calm ? 0.055 : 0.275) * (1 + Math.sin(TAU * u * (calm ? 1 : 14 + i % 5) + jitter)) },
        close: { size: keys([0, 1], [0.42, 0]) },
      });
    }
    fx.sound('rain', { loop: true, volume: 0.055, pitch: 1.65 });
  };
}

export default defineEffect({
  id: 'ambient.moths-between-lights',
  title: 'Moths swapping between flickering lights',
  category: 'ambient', kind: 'flock', objects: ['cords', 'bulbs'],
  use: 'Place midway between two hanging lights to have moths circle them and trade places as each light dims.',
  find: {
    en: ['flickering moths swapping around lights', 'moths switching lamps', 'moths flying between bulbs', 'fluttering insects crossing at night', 'twin pendant lights'],
    zh: ['飞蛾在两盏灯之间穿梭', '飞蛾绕灯', '灯光忽明忽暗', '夜间飞虫扑灯', '双吊灯'],
  },
  events: ['ambient.dust'], timing: 'loop', duration: 5, release: 0.52,
  extent: 2.65, extentMax: 3.44,
  params: {
    count: { default: 8, min: 4, max: 10, about: 'Number of moths shared by both lights at normal intensity.' },
    spacing: { default: 1.23, min: 0.93, max: 1.65, about: 'Horizontal distance from the midpoint to either light.' },
    radius: { default: 0.92, min: 0.7, max: 1.17, about: 'Radius of the flight around each bulb.' },
    wings: { default: 0.305, min: 0.18, max: 0.35, about: 'Half span of a moth with open wings.' },
    crossing: { default: 0.31, min: 0.16, max: 0.56, about: 'Time spent in transit relative to circling near the light.' },
    flutter: { default: 0.84, min: 0.25, max: 1, about: 'How tightly each moth folds its wings on the upstroke.' },
    bulb: { default: 0.51, min: 0.38, max: 0.64, about: 'Size of the hanging bulbs and their pools of light.' },
    flicker: { default: 0.78, min: 0, max: 1, about: 'Depth of the alternating light dips, with 0 for steady lights.' },
  },
  variants: {
    porch: { about: 'A few broad moths drift between two steady amber porch lights.', colors: ['#ffb44e', '#9f4650', '#ffe993'], speed: 0.67, params: { count: 5, wings: 0.34, flicker: 0, spacing: 1.45 } },
    rush: { about: 'A crowd of small moths darts between sputtering blue lights.', colors: ['#4befff', '#4866bd', '#b9abff'], speed: 1.26, params: { count: 10, wings: 0.2, crossing: 0.18, flicker: 1, radius: 1.1 } },
    wisps: { about: 'Moths glide around two floating green lights without visible fixtures.', colors: ['#91ffae', '#1688ab', '#d2ff56'], objects: false, params: { bulb: 0.59, spacing: 1.05, crossing: 0.5, flutter: 0.4 } },
    jellyfish: {
      about: 'Two floating sea-blue jellyfish lamps glow softly while moths drift between them.',
      colors: ['#35e3ff', '#5a46ff', '#52e6ff', '#eaffff'], glow: 1.6, speed: 0.82,
      parts: { cords: { off: true }, bulbs: { size: 1.18, stretch: [1.1, 0.92] }, halos: { size: 1.05, glow: 1.3, offset: [0, -0.24] } },
      params: { bulb: 0.63, spacing: 1.14, radius: 1.02, count: 5, crossing: 0.5, flutter: 0.42, flicker: 0.18 },
    },
    wallSconces: {
      about: 'Two paired wall sconces at the sides trade brightness in a slow warm crossfade while moths drift between them.',
      colors: ['#ffcd7a', '#a84e2c', '#fff2cc'], glow: 1.55, speed: 0.58,
      parts: { cords: { off: true }, bulbs: { size: 1.12, stretch: [1.42, 0.84] }, halos: { size: 1.16, glow: 1.3 } },
      params: { spacing: 1.62, radius: 0.9, count: 6, wings: 0.27, flicker: 1, crossing: 0.38, bulb: 0.55 },
    },
  },
  build: flight(false), reduced: flight(true),
});
