import { defineEffect } from '../../core/index.ts';

const turn = 2 * Math.PI;
const close = {
  size: (u: number) => Math.max(0, 1 - (u / 0.72) ** 1.4) ** 2,
  alpha: (u: number) => Math.max(0, 1 - (u / 0.7) ** 2),
};

export default defineEffect({
  id: 'light.shimmering-stair-trim-glow',
  title: 'Shimmering stair trim glow',
  category: 'light',
  use: 'Place at the middle of a stairway to guide players up a flight of illuminated steps.',
  find: {
    en: ['shimmering stair trim glow', 'staircase edge lighting', 'glinting tread strips', 'illuminated steps', 'chasing stair lights'],
    zh: ['闪烁的楼梯灯带', '台阶边缘发光', '阶梯引导灯', '楼梯踏步流光'],
  },
  events: ['ui.select'],
  timing: 'loop', duration: 3, release: 0.5,
  kind: 'lamprow', objects: ['stairs'], elemental: true,
  extent: 2.85, extentMax: 3.7,
  params: {
    count: { default: 5, min: 3, max: 7, about: 'Number of lit stair edges.' },
    width: { default: 3.6, min: 2.6, max: 4.6, about: 'Width of the nearest tread.' },
    rise: { default: 0.7, min: 0.52, max: 0.93, about: 'Vertical spacing between adjacent strips.' },
    run: { default: 1.45, min: 0.6, max: 2.1, about: 'Horizontal recession of the top step behind the lowest one.' },
    trim: { default: 0.105, min: 0.07, max: 0.15, about: 'Thickness of the luminous nosing on each step.' },
    reach: { default: 0.31, min: 0.15, max: 0.47, about: 'Fraction of each strip caught by the passing reflection.' },
    delay: { default: 0.55, min: 0.18, max: 0.84, about: 'Fraction of one cycle between the bottom and top gleams.' },
  },
  variants: {
    theatre: { about: 'Slow amber footlights mark three wide steps at a stage entrance.', colors: ['#ffae45', '#853f37', '#ffeb92'], speed: 0.7, params: { count: 3, width: 4.4, reach: 0.42 } },
    ascent: { about: 'A quick mint chase runs up a tall, narrow flight to point out an exit.', colors: ['#31ecc9', '#205497', '#acff93'], speed: 1.4, params: { count: 7, rise: 0.83, width: 2.8, delay: 0.8 } },
    aisle: { about: 'Slender violet lights sit almost head-on along a shallow aisle.', colors: ['#be85ff', '#4839ac', '#ff90da'], params: { run: 0.62, rise: 0.54, trim: 0.075, reach: 0.18, count: 6 } },
    hearth: { about: 'A slow amber glow spreads across broad wooden treads as it climbs the flight.', colors: ['#ffa32e', '#7a3f1c', '#ffe8ad'], speed: 0.62, glow: 1.25, params: { count: 4, width: 4.6, rise: 0.54, run: 2.1, trim: 0.15, reach: 0.47, delay: 0.75 }, parts: { glints: { size: 0.45, opacity: 0.55 }, spill: { size: 1.35, glow: 1.35 }, sheen: { size: 1.2, opacity: 0.88 }, trim: { glow: 1.1 } } },
  },
  build(fx) {
    const { count, width, rise, run, trim, reach, delay } = fx.p as Record<'count' | 'width' | 'rise' | 'run' | 'trim' | 'reach' | 'delay', number>;
    const steps = Math.round(count);
    const k = Math.sqrt(fx.intensity);
    const start = fx.rand.range(0, 1);
    const solid = fx.look.solid > 0;
    const pitch = -0.105;
    const dx = run / (steps - 1);
    const taper = width * 0.14 / (steps - 1);
    const zAt = (i: number) => k * run * 1.15 * (0.5 - i / (steps - 1));
    for (let i = 0; i < steps; ++i) {
      const t = i / (steps - 1);
      const span = width * (1 - 0.28 * t);
      const x = run * (t - 0.5);
      const y = (i - (steps - 1) / 2) * rise;
      const zNow = zAt(i);
      const edge = (s: number, offset = 0, zOff = 0): [number, number, number] => {
        const along = (s - 0.5) * span;
        return [k * (x + along), k * (y + pitch * along + offset), zNow + zOff];
      };
      // A short riser and tread link each pair of nosings, leaving the step faces open.
      if (i < steps - 1) {
        const zNext = zAt(i + 1);
        for (const side of [-1, 1]) {
          const [a, b] = edge((side + 1) / 2);
          fx.ribbon({ name: 'stairs', width: u => k * trim * (0.89 + 0.19 * Math.cos(turn * (u + start - delay * t))),
            taper: () => 1, color: ['primary', 'secondary', 'secondary'],
            path: s => [
              a + k * (dx - side * taper) * Math.min(1, 2 * s),
              b + k * (rise * (0.66 * Math.min(1, 2 * s) + 0.34 * Math.max(0, 2 * s - 1)) - pitch * side * taper * s),
              zNow + (zNext - zNow) * Math.max(0, 2 * s - 1),
            ],
            segments: 4, head: 1, tail: 0, close });
        }
      }
      const seed = fx.rand.range(0, 1);
      const phase = (u: number) => turn * (u + start - delay * t + 0.055 * seed);
      const wave = (u: number) => 0.5 + 0.5 * Math.cos(phase(u));
      const thick = trim * k * (1 - 0.22 * t);
      fx.ribbon({ name: 'spill', path: s => edge(s, -trim * 0.5, -0.04 * k), segments: 8,
        width: u => thick * (solid ? 1.85 : 2.7) * (0.85 + 0.38 * wave(u)),
        taper: s => 0.82 + 0.18 * Math.sin(Math.PI * s), color: ['secondary', 'accent', 'secondary'], alpha: solid ? 1 : 0.48, glow: 0.65, head: 1, tail: 0, close });
      fx.ribbon({ name: 'trim', path: s => edge(s), segments: 12, taper: () => 1, width: u => thick * (1 + 0.42 * wave(u)),
        color: ['accent', 'primary', 'primary', 'accent'], glow: 0.68, head: 1, tail: 0, close });
      const center = (u: number) => 0.5 + (0.48 - reach * 0.5) * Math.sin(phase(u));
      const shine = (u: number) => 0.25 + 0.75 * wave(u) ** 2;
      fx.ribbon({ name: 'sheen', path: (s, u) => edge(center(u) + (s - 0.5) * reach, 0, 0.03 * k), segments: 12,
        width: u => thick * 2.2 * shine(u), taper: s => Math.sin(Math.PI * s) ** 0.7,
        color: ['primary', 'core', 'core', 'primary'], glow: 1, head: 1, tail: 0, close });
      fx.ribbon({ name: 'glints', path: (s, u) => edge(center(u) + (s - 0.5) * 0.022, (s - 0.5) * trim * (6 + seed) * shine(u), 0.05 * k),
        segments: 8, width: u => thick * 1.7 * shine(u), taper: s => (1 - Math.abs(2 * s - 1)) ** 1.6,
        color: 'core', glow: 1, head: 1, tail: 0, close });
    }
    fx.sound('hit', { volume: 0.09, pitch: 1.65 });
  },
});
