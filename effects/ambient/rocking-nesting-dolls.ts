import { defineEffect, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { paintedDoll, rockerTicks } from '../../shapes/rocking-nesting-dolls.ts';

type Param = 'count' | 'height' | 'ratio' | 'spacing' | 'swing' | 'tempo' | 'flower' | 'echo';

function build(fx: Fx<Param>) {
  const { count, height, ratio, spacing, swing, tempo, flower, echo } = fx.p as Record<Param, number>;
  const n = Math.round(count);
  const calm = fx.reduced;
  const scale = height / 1.84 * Math.sqrt(fx.intensity);
  const radii = Array.from({ length: n }, (_, i) => scale * ratio ** i);
  // Measure the entire row, including the changing widths of the two end dolls.
  const pitch = spacing + swing * 0.68;
  const span = pitch * radii.reduce((sum, r) => sum + r, 0);
  let edge = -span / 2;
  for (let i = 0; i < n; i++) {
    const r = radii[i]!;
    const x = edge + r * pitch / 2;
    edge += r * pitch;
    const phase = 2.4 * i + fx.rand.range(-0.7, 0.7);
    const turns = (calm ? 1 : Math.round(tempo)) + i;
    const amplitude = swing * (calm ? 0.19 : 1) * fx.rand.range(0.86, 1.02);
    const wave = (u: number) => Math.sin(turns * TAU * u + phase);
    const tilt = (u: number) => amplitude * wave(u);
    // The circular foot rolls a short way; the shell centre rotates about that foot.
    const foot = (u: number) => x - 0.4 * r * tilt(u);
    const point = (u: number, h: number): [number, number] => [
      foot(u) - h * r * Math.sin(tilt(u)), r * (0.57 + h * Math.cos(tilt(u))),
    ];
    const close = { size: (u: number) => Math.max(0, 1 - u / (0.88 - i * 0.07)) ** 2 };
    const accentsClose = { size: (u: number) => Math.max(0, 1 - u / 0.24) ** 2 };
    fx.shape(disc, {
      name: 'shadows', pos: u => [foot(u), 0], size: [0.54 * r, 0.082 * r],
      color: 'secondary', color2: 'secondary', p: { radius: 0.61, bloom: 0, hole: -0.1 }, alpha: 0.6, glow: 0, close: accentsClose,
    });
    fx.shape(paintedDoll, {
      name: 'dolls', pos: u => point(u, 0.35), rot: tilt, size: [0.61 * r, r],
      color: i % 2 ? 'secondary' : 'primary', color2: i % 2 ? 'accent' : 'secondary', color3: 'core', glow: 0,
      p: { flower, shine: u => 0.38 * tilt(u), petals: 5 + i % 3 }, close,
    });
    fx.shape(rockerTicks, {
      name: 'swayLines', pos: u => point(u, 0.76), rot: tilt,
      size: [r, r * echo * (calm ? 0.19 : 0.36)], color: 'primary', color2: 'accent',
      p: { lean: wave }, glow: 0.1, close: accentsClose,
    });
  }
  fx.sound('hit', { volume: 0.13, pitch: 1.4 });
}

export default defineEffect({
  id: 'ambient.rocking-nesting-dolls',
  title: 'Rocking nesting dolls',
  category: 'ambient',
  use: 'Place the origin at the centre of a shelf to show a row of rocking wooden charms while a luck bonus is active.',
  find: {
    en: ['nesting dolls rocking independently', 'matryoshka dolls', 'graduated rocking toys', 'Russian dolls swaying out of sync', 'wobbling wooden dolls'],
    zh: ['俄罗斯套娃', '大小套娃各自摇摆', '不倒翁左右晃动', '一排木偶'],
  },
  events: ['buff.luck'],
  timing: 'loop', duration: 4, release: 0.52,
  extent: 3.05, extentMax: 5.55, center: [0, 1.15],
  kind: 'figure', objects: ['dolls'],
  params: {
    count: { default: 4, min: 3, max: 5, about: 'Number of dolls standing side by side.' },
    height: { default: 2.3, min: 1.7, max: 2.65, about: 'Height of the largest upright doll in units.' },
    ratio: { default: 0.76, min: 0.68, max: 0.84, about: 'Size of each smaller shell relative to its neighbour.' },
    spacing: { default: 1.39, min: 1.28, max: 1.62, about: 'Shelf space per doll in half-heights, before allowing room to rock.' },
    swing: { default: 0.245, min: 0.1, max: 0.36, about: 'Peak lean of each wooden shell in radians.' },
    tempo: { default: 3, min: 2, max: 5, about: 'Whole swings of the largest doll in four seconds, with one more for each smaller doll.' },
    flower: { default: 1, min: 0.65, max: 1.22, about: 'Diameter multiplier for the painted apron flower.' },
    echo: { default: 1, min: 0.55, max: 1.35, about: 'Length of the curved motion strokes beside each scarf.' },
  },
  variants: {
    lullaby: { about: 'Three closely spaced dolls sway slowly with short, quiet strokes.', params: { count: 3, swing: 0.11, tempo: 2, echo: 0.58 }, speed: 0.74 },
    festival: { about: 'Five dolls in scarlet and gold rock briskly in a festive display.', colors: ['#e33939', '#253359', '#ffad20', '#fff2c3'], params: { count: 5, flower: 1.18, tempo: 4, swing: 0.32 } },
    porcelain: { about: 'A pair of deep blue glazes frames pale faces on widely spaced miniature dolls.', colors: ['#458acc', '#142649', '#43bdb9', '#fff7e0'], params: { height: 1.8, ratio: 0.7, spacing: 1.6 }, parts: { swayLines: { off: true } } },
  },
  build, reduced: build,
});
