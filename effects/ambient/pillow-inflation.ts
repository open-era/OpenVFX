import { defineEffect } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { pillowCase } from '../../shapes/pillow-inflation.ts';

function smooth(t: number) {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
}

export default defineEffect({
  id: 'ambient.pillow-inflation',
  title: 'Floating pillows inflate in sequence',
  category: 'ambient',
  use: 'Play at the centre of a dream platform as its hovering cushions puff up one after another.',
  find: {
    en: ['floating pillows inflate in sequence', 'hovering cushions swell one by one', 'pillow filling with air', 'dream platform puff up'],
    zh: ['漂浮的枕头依次充气', '悬空靠垫逐个鼓起', '梦境枕头平台'],
  },
  events: ['spawn'],
  kind: 'deform', objects: ['pillows', 'shadows'], elemental: true,
  timing: 'once', duration: 3.6, extent: 2.95, extentMax: 4.35,
  params: {
    count: { default: 3, min: 2, max: 5, about: 'Number of pillows sharing the row.' },
    radius: { default: 0.94, min: 0.7, max: 1.14, about: 'Half-width of a full pillow before fitting the row.' },
    spacing: { default: 2.05, min: 1.94, max: 2.42, about: 'Space between centres in pillow radii.' },
    loft: { default: 0.82, min: 0.55, max: 1.04, about: 'Thickness reached when the fabric pulls taut.' },
    hover: { default: 0.15, min: 0.04, max: 0.26, about: 'Height of the idle bob in pillow radii.' },
    cadence: { default: 0.59, min: 0.42, max: 0.67, about: 'Share of the play taken by the row filling with air.' },
    piping: { default: 0.052, min: 0.025, max: 0.094, about: 'Width of the cord along the sewn edge.' },
    breath: { default: 0.42, min: 0.24, max: 0.65, about: 'Reach of the little air strokes above each swelling pillow.' },
  },
  variants: {
    daybed: { about: 'Two especially plump cushions fill slowly for a resting spot.', params: { count: 2, radius: 1.14, loft: 1.04, cadence: 0.66 }, colors: ['#f6b9a5', '#aa587c', '#ffe390'] },
    steppingStones: { about: 'Five slim cushions pop up quickly along a path.', params: { count: 5, loft: 0.58, cadence: 0.43, hover: 0.06 }, speed: 1.25 },
    moonlight: { about: 'Lilac pillows drift high with silver piping and no ground shadows.', colors: ['#ab98ff', '#56479d', '#baf5ff'], params: { hover: 0.26, piping: 0.09, spacing: 2.32 }, parts: { shadows: { off: true } } },
    airshipPanels: { about: 'Five canvas panels pack into one long airship envelope and swell in order from nose to tail.', colors: ['#e6d9ba', '#7a5a3a', '#a6372c'], params: { count: 5, radius: 1.14, spacing: 1.94, loft: 1.04, hover: 0.04, cadence: 0.67, piping: 0.08, breath: 0.24 }, parts: { shadows: { off: true }, breath: { off: true } } },
  },
  build(fx) {
    const { count, radius, spacing, loft, hover, cadence, piping, breath } = fx.p as Record<
      'count' | 'radius' | 'spacing' | 'loft' | 'hover' | 'cadence' | 'piping' | 'breath', number>;
    const n = Math.round(count);
    const r = radius * Math.min(1, 3 / n) * Math.sqrt(fx.intensity);
    const motion = fx.reduced ? 0.17 : 1;
    const step = cadence / n;
    const dur = fx.duration;
    for (let i = 0; i < n; i++) {
      const side = i - (n - 1) / 2;
      const x = side * spacing * r;
      const phase = fx.rand.next() * Math.PI * 2;
      const tilt = (fx.rand.next() - 0.5) * 0.17 - 0.1 * side;
      const y = r * (0.39 - 0.36 * Math.abs(side) / Math.max(1, (n - 1) / 2));
      const start = 0.07 + i * step;
      // Only this pillow fills in its time slot. The next waits until the recoil ends.
      const progress = (u: number) => (u - start) / step;
      const air = (u: number) => smooth(progress(u) / 0.74);
      const spring = (u: number) => motion * smooth((progress(u) - 0.34) / 0.34) * (1 - smooth((progress(u) - 0.68) / 0.32));
      const appear = (u: number) => smooth(u / 0.065) * (1 - smooth((u - 0.79 - 0.045 * i / (n - 1)) / 0.145));
      const bob = (u: number) => motion * hover * Math.sin(4 * Math.PI * u + phase);
      const height = (u: number) => y + r * (bob(u) + motion * (0.27 * air(u) + 0.13 * spring(u)));
      const thickness = (u: number) => r * loft * ((fx.reduced ? 0.63 : 0.26) * (1 - air(u)) + air(u) + 0.14 * spring(u));
      fx.shape(disc, {
        name: 'shadows', dur, pos: [x, -1.04 * r],
        size: [u => r * appear(u) * (0.81 - bob(u) * 0.5 - 0.14 * air(u)), u => r * 0.15 * appear(u)],
        color: 'dark', color2: 'dark', p: { hole: -0.15, bloom: 0 }, glow: 0, alpha: 0.64,
      });
      fx.shape(pillowCase, {
        name: 'pillows', dur, pos: u => [x, height(u)],
        rot: u => tilt + 0.44 * bob(u) - 0.06 * spring(u),
        size: [u => 1.24 * r * (0.8 + 0.2 * air(u) - 0.04 * spring(u)) * appear(u), u => 1.24 * thickness(u) * appear(u)],
        color: i % 2 ? 'accent' : 'primary', color2: 'secondary', color3: i % 2 ? 'primary' : 'accent',
        p: { air, cord: piping }, glow: 0,
      });
      for (const sign of [-1, 1]) {
        fx.ribbon({
          name: 'breath', at: (start + 0.24 * step) * dur, dur: 0.82 * step * dur,
          path: (s, u) => {
            const time = start + (0.24 + u * 0.82) * step;
            return [x + sign * r * (0.34 + breath * s * s),
              height(time) + 0.87 * thickness(time) + r * (0.09 + breath * (1.24 * s - 0.48 * s * s))];
          },
          width: u => r * 0.15 * Math.sin(Math.PI * u) * (fx.reduced ? 0.5 : 1),
          head: u => smooth(u / 0.62), tail: u => smooth((u - 0.36) / 0.64),
          taper: s => 0.2 + 0.8 * Math.sin(Math.PI * s), color: ['primary', 'core', 'accent'],
        });
      }
      fx.sound('shield', { at: (start + 0.32 * step) * dur, volume: 0.12, pitch: 0.78 + 0.12 * i });
    }
  },
});
