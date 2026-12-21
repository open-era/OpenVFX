import { defineEffect } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';

function smooth(t: number) {
  const v = Math.max(0, Math.min(1, t));
  return v * v * (3 - 2 * v);
}

function build(fx: Fx) {
  const { count, length, breadth, curl, snap, lag, lift } = fx.p as Record<
    'count' | 'length' | 'breadth' | 'curl' | 'snap' | 'lag' | 'lift', number>;
  const calm = fx.reduced;
  const scale = Math.sqrt(fx.intensity);
  const locks = Math.round(count);
  const weight = breadth * scale * Math.sqrt(9 / locks);
  const show = (u: number) => smooth(u / 0.13) * smooth((0.93 - u) / 0.21);
  const gust = fx.rand.range(-0.25, 0.25);
  const strandTiming = { dur: fx.duration, segments: 12, tail: 0,
    head: (u: number) => smooth((0.93 - u) / 0.13) };

  // The poll is high and the roots arc down towards the withers. Shorter
  // locks at either end leave a longer, loose middle section to catch the gust.
  for (let i = locks - 1; i >= 0; i--) {
    const row = i / (locks - 1);
    const x = -0.34 + 0.79 * row + 0.1 * Math.sin(Math.PI * row);
    const y = 0.84 - 1.29 * row;
    const reach = length * (0.73 + 0.25 * Math.sin(Math.PI * (row + 0.09))) * fx.rand.range(0.9, 1.06);
    const phase = gust + 3.8 * row + fx.rand.range(-0.48, 0.48);
    const delay = lag * row + fx.rand.range(0, 0.025);
    const lean = fx.rand.range(-0.115, 0.115);
    const width = weight * fx.rand.range(0.88, 1.26);
    const root = fx.rand.range(0.07, 0.18);
    const taper = (s: number) => (0.26 + 0.74 * smooth(s / root))
      * (0.95 + 0.36 * Math.sin(Math.PI * (s + 0.12))) * (1 - s ** 1.7);

    // Time runs later towards the tip, so the root turns first and the
    // trailing end flicks up only after the body of the lock has straightened.
    function strand(s: number, u: number, offset: number): [number, number] {
      const t = u - delay - s * (0.09 + lag * 0.55);
      const pull = smooth((t - 0.07) / snap) * smooth((0.61 - t) / 0.28);
      const bounce = smooth((t - 0.47) / 0.16) * smooth((0.79 - t) / 0.16);
      const swing = calm ? 0.53 + 0.18 * pull : pull - 0.14 * bounce;
      const angle = -1.14 + (1.06 + lift - row * 0.26) * swing + 0.33 * (1 - s) ** 2 + lean * (0.52 + s);
      const wave = curl * (calm ? 0.46 : 1) * Math.sin(7.6 * s - 9 * u + phase) * s;
      const cross = offset * taper(s) + wave + 0.24 * Math.sin(Math.PI * s);
      const d = s * reach;
      return [scale * (x + d * Math.cos(angle) - cross * Math.sin(angle)),
        scale * (y + d * Math.sin(angle) + cross * Math.cos(angle))];
    }

    fx.ribbon({ name: 'locks', ...strandTiming,
      path: (s, u) => strand(s, u, 0), width: u => width * show(u), taper,
      color: ['secondary', 'primary', 'secondary', 'primary'], glow: 0 });
    fx.ribbon({ name: 'silk', ...strandTiming,
      path: (s, u) => strand(s, u, breadth * 0.18), width: u => width * 0.37 * show(u), taper,
      color: ['primary', 'core', 'accent', 'core'], glow: 0.08 });
    fx.ribbon({ name: 'flyaways', ...strandTiming,
      path: (s, u) => strand(s, u, breadth * (0.36 + s * Math.sin(5 * s + phase))),
      width: u => weight * 0.13 * show(u), taper: s => Math.sin(Math.PI * s) ** 0.65,
      color: ['accent', 'core', 'primary'], glow: 0.16 });
  }
  fx.sound('whoosh', { at: 0.09, pitch: 1.28, volume: 0.42 });
}

export default defineEffect({
  id: 'wind.horse-mane-whip', title: 'Horse mane whip', category: 'wind',
  use: 'Place at the middle of a horse’s crest when a head toss or sudden gallop whips its mane sideways.',
  find: {
    en: ['silver horse mane whips sideways', 'windblown mane', 'horsehair flick', 'galloping horse mane', 'long hair toss'],
    zh: ['银色马鬃向侧面甩动', '马鬃飞扬', '骏马甩鬃', '长发随风飘动'],
  },
  events: ['dash'], timing: 'once', duration: 1.1, center: [0.97, -0.22], extent: 1.97, extentMax: 2.6,
  kind: 'strips', objects: [],
  params: {
    count: { default: 9, min: 6, max: 13, about: 'Number of locks down the crest.' },
    length: { default: 2.16, min: 1.44, max: 2.62, about: 'Length of the longest locks in units.' },
    breadth: { default: 0.24, min: 0.15, max: 0.34, about: 'Width of each lock before it tapers.' },
    curl: { default: 0.18, min: 0.06, max: 0.32, about: 'Depth of the travelling wave in the tips.' },
    snap: { default: 0.19, min: 0.12, max: 0.29, about: 'Fraction of the toss spent lifting a lock.' },
    lag: { default: 0.09, min: 0.025, max: 0.16, about: 'Delay from the first root to the last as a fraction of the toss.' },
    lift: { default: 0.36, min: 0.12, max: 0.58, about: 'Extra angle in radians above the horizontal sweep.' },
  },
  variants: {
    silver: { about: 'Long silver locks with a cool white ridge catch a sharp crosswind.',
      colors: ['#b7c8da', '#516680', '#dee9f6', '#f9fdff'], params: { length: 2.48, snap: 0.14, count: 11 } },
    cropped: { about: 'A short chestnut mane bristles in a quick gallop.', speed: 1.32,
      colors: ['#c96d38', '#562236', '#ffae58', '#ffe4ba'], params: { count: 7, length: 1.46, curl: 0.07, breadth: 0.3 } },
    billow: { about: 'A slow, high toss separates the tips into loose waves.', speed: 0.76,
      params: { lag: 0.15, curl: 0.3, lift: 0.56, snap: 0.27, breadth: 0.19 } },
  },
  build, reduced: build,
});
