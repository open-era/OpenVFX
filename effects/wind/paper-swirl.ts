import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { loosePage } from '../../shapes/loose-page.ts';

const turn = 2 * Math.PI;

function paperCurrent(calm: boolean) {
  return function build(fx: Fx) {
    const { count, radius, height, pageSize, flutter, gust, strokeWidth, fold } = fx.p as
      Record<'count' | 'radius' | 'height' | 'pageSize' | 'flutter' | 'gust' | 'strokeWidth' | 'fold', number>;
    const k = Math.sqrt(fx.intensity);
    const n = Math.max(4, Math.round(count * k * (calm ? 0.7 : 1)));
    const start = turn * fx.rand.next();
    const time = (u: number) => calm ? 0.09 * Math.sin(turn * u) : turn * u + gust * Math.sin(turn * u);
    const close = { size: keys([0, 1], [0.18, 0.93], [0.76, 0]) };

    // Short, broken arcs keep the centre open between the near and far turns.
    for (let j = 0; j < 4; j++) {
      const phase = start + j * 2.4;
      const level = (j - 1.5) * 0.48;
      const reach = radius * (0.72 + j * 0.105);
      fx.ribbon({
        name: 'gusts', segments: 32,
        close: { size: keys([0, 1], [0.55, 0]), alpha: keys([0, 1], [0.48, 1], [0.58, 0]) },
        path: (s, u) => {
          const a = phase + time(u) + (s - 0.5) * (j % 2 ? 2.15 : 3.52);
          return [reach * Math.cos(a), height * (level + 0.26 * Math.sin(a) + 0.34 * (s - 0.5))];
        },
        width: u => strokeWidth * k * (j % 2 ? 0.67 : 1) * (0.88 + 0.12 * Math.sin(time(u) + phase)),
        taper: s => Math.sin(Math.PI * s) ** 0.8,
        color: j % 2 ? ['secondary', 'accent', 'primary'] : ['primary', 'core', 'primary'],
        alpha: fx.look.solid > 0 ? 1 : 0.68, glow: 0.14,
      });
    }

    for (let i = 0; i < n; i++) {
      const small = i % 3 === 1;
      const phase = start + i * 2.4 + fx.rand.range(-0.19, 0.19);
      const level = ((i + 0.5) / n - 0.5) * 1.76;
      const reach = radius * fx.rand.range(0.78, 1.04) * (1 + level * 0.16);
      const size = pageSize * k * fx.rand.range(0.89, 1.1) * (small ? 0.71 : 1);
      const bias = fx.rand.range(-0.94, 0.94);
      const beat = fx.rand.next() * turn;
      const angle = (u: number) => phase + time(u);
      const ripple = (u: number) => beat + (small ? 4 : 3) * time(u);
      const breadth = (u: number) => size * (0.89 + 0.14 * Math.sin(angle(u)));
      fx.shape(loosePage, {
        name: small ? 'slips' : 'pages', close,
        pos: u => [reach * Math.cos(angle(u)), height * (level + 0.27 * Math.sin(angle(u)) + 0.09 * Math.cos(ripple(u)))],
        size: [u => breadth(u) * 0.81 * (1 - flutter * 0.46 * (0.5 + 0.5 * Math.sin(ripple(u)))), breadth],
        rot: u => bias + 0.46 * Math.cos(angle(u)) + flutter * 0.44 * Math.sin(ripple(u)),
        color: small ? 'accent' : 'core', color2: i % 3 === 0 ? 'primary' : 'secondary', color3: small ? 'primary' : 'secondary',
        p: { curl: u => 0.22 * flutter * Math.cos(ripple(u)), tilt: u => 0.15 * Math.sin(angle(u) * 2 + beat), fold },
      });
    }
    fx.sound('whoosh', { volume: 0.28, pitch: 1.22 });
    fx.sound('rain', { loop: true, volume: 0.13, pitch: 1.53 });
  };
}

export default defineEffect({
  id: 'wind.paper-swirl',
  title: 'Loose pages swirling in the air',
  category: 'wind',
  use: 'Place at the centre of a draught in a library or office to keep loose sheets circling in midair until the wind stops.',
  find: {
    en: ['paper floating in air swirl', 'papers caught in a whirlwind', 'loose pages fluttering in the wind', 'swirling documents', 'flying sheets of paper'],
    zh: ['纸张在空中盘旋', '旋风卷起纸页', '风中翻飞的文件', '飘舞的纸片'],
  },
  events: ['weather.storm'],
  timing: 'loop', duration: 4, attack: 0.24, release: 0.62,
  extent: 2.25, extentMax: 3.1,
  kind: 'vortex', objects: ['pages', 'slips'],
  params: {
    count: { default: 9, min: 5, max: 15, about: 'Number of loose sheets carried around the current.' },
    radius: { default: 1.39, min: 0.82, max: 1.96, about: 'Horizontal radius of the circling papers.' },
    height: { default: 1.32, min: 0.72, max: 1.93, about: 'Vertical spacing and bob of the turns.' },
    pageSize: { default: 0.48, min: 0.33, max: 0.64, about: 'Half-height of the largest sheets before they tilt.' },
    flutter: { default: 0.86, min: 0.18, max: 1.22, about: 'How far the paper curls and turns edge-on.' },
    gust: { default: 0.38, min: 0.06, max: 0.78, about: 'How strongly the wind accelerates and eases each turn.' },
    strokeWidth: { default: 0.102, min: 0.055, max: 0.16, about: 'Thickness of the tapered strokes of air.' },
    fold: { default: 0.39, min: 0.19, max: 0.63, about: 'Size of each turned page corner.' },
  },
  variants: {
    loveLetters: { about: 'A few large pink letters rock slowly in a gentle breeze.', colors: ['#fb8da6', '#9d3253', '#ffd9b8', '#fff4de'], speed: 0.69, params: { count: 5, pageSize: 0.62, flutter: 0.4 } },
    wastebasket: { about: 'A tight column of small scraps whips up from a wastebasket.', params: { count: 15, pageSize: 0.34, height: 1.8, radius: 0.84, gust: 0.68 }, speed: 1.31 },
    oldLedger: { about: 'Broad parchment leaves drift in a low circle across a study.', colors: ['#de9c46', '#633728', '#d4ad72', '#ffedbe'], params: { height: 0.8, radius: 1.85, fold: 0.56, strokeWidth: 0.058 }, speed: 0.82 },
    musicPages: {
      about: 'Large cream sheet-music pages flutter and curl free in a slow, gentle swirl.',
      colors: ['#cbb27f', '#4a3928', '#efe1bc', '#fff8e7'],
      speed: 0.78,
      glow: 0.22,
      params: { count: 7, radius: 1.02, height: 1.08, pageSize: 0.62, flutter: 1.08, gust: 0.28, strokeWidth: 0.092, fold: 0.28 },
      parts: {
        gusts: { colors: ['#ecdfbe', '#cbb891', '#fff7e6'], brightness: 0.85 },
      },
    },
  },
  build: paperCurrent(false),
  reduced: paperCurrent(true),
});
