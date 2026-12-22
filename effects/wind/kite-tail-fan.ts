import { defineEffect } from '../../core/index.ts';

type Builder = Parameters<Parameters<typeof defineEffect>[0]['build']>[0];
type Point = [number, number];

function smooth(t: number) {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
}

function fly(fx: Builder, calm: boolean) {
  const { count, reach, spread, width, ripple, waves, opening, sail, bow } = fx.p as Record<'count' | 'reach' | 'spread' | 'width' | 'ripple' | 'waves' | 'opening' | 'sail' | 'bow', number>;
  const phase = fx.rand.range(0, 1) * 6.283;
  const n = Math.round(count);
  const strength = Math.sqrt(fx.intensity);
  const dur = 2.4;
  const colors = ['accent', 'primary', 'secondary'] as const;
  const turn = (u: number) => (calm ? 0.018 : 0.095) * Math.sin(6.283 * u + phase);
  const alpha = (u: number) => 1 - smooth((u - 0.86) / 0.1);
  const fold = (u: number) => 1 - smooth((u - 0.74) / 0.22);
  const loft = (u: number) => sail * smooth(u / 0.14) * (1 - smooth((u - 0.79) / 0.18));
  const rotate = (x: number, y: number, a: number): Point =>
    [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];

  // Each strip unfurls from the same knot. A travelling wave reaches the free ends last.
  for (let i = 0; i < n; i++) {
    const lane = 2 * i / (n - 1) - 1;
    const delay = 0.032 * Math.abs(lane) + 0.019 * fx.rand.range(0, 1);
    const length = reach * (1 - 0.09 * Math.abs(lane) - 0.055 * fx.rand.range(0, 1));
    const bias = 1.45 * lane + phase + 0.33 * fx.rand.range(0, 1);
    const open = (u: number) => smooth((u - delay) * dur / opening);
    const cloth = (u: number) => (calm ? 0.88 + 0.12 * open(u) : 1 - (1 - open(u)) ** 2) * fold(u);
    const weight = (u: number) => width * strength * smooth((u - delay) / 0.12) * fold(u);
    const angle = (u: number) => turn(u) + lane * spread * (calm ? 1 : 0.2 + 0.8 * open(u));
    const path = (s: number, u: number): Point => {
      const t = s * cloth(u);
      const wave = 6.283 * (t * waves - u * (calm ? 0.28 : 2.2)) + bias;
      const bend = ripple * t * (calm ? 0.36 : 1) * (Math.sin(wave) + 0.22 * Math.sin(2 * wave + lane));
      return rotate(bend, -t * length, angle(u));
    };
    const base = colors[i % 3]!;
    const trim = colors[(i + 1) % 3]!;
    fx.ribbon({
      name: 'tails', dur, alpha, path, width: weight, glow: 0.08,
      taper: s => (0.48 + 0.52 * smooth(s * 4)) * (0.83 + 0.17 * Math.cos(12 * s + bias)),
      color: [base, base, trim, base, base],
    });
    // Folded bow ties span the strips rather than drifting off them like particles.
    const at = 0.67 + (i % 2 === 0 ? 0.085 : -0.085) + 0.034 * Math.cos(i * 2.5);
    const spacing = 2 * spread * at * length / (n - 1);
    const bowSize = (u: number) => Math.min(bow * weight(u), spacing * 0.29 * fold(u))
      * (calm ? 1 : smooth((open(u) - 0.24) / 0.62));
    fx.ribbon({
      name: 'bows', dur, alpha, color: [trim, 'core', trim], glow: 0.04,
      path: (s, u) => {
        const [x, y] = path(at, u);
        const tilt = angle(u) + 0.23 * Math.sin(bias + u * (calm ? 1 : 13));
        const [dx, dy] = rotate((s - 0.5) * bowSize(u) * 3.2, 0, tilt);
        return [x + dx, y + dy];
      },
      width: u => bowSize(u) * 1.92,
      taper: s => 0.21 + 0.79 * smooth(Math.abs(s * 2 - 1) * 1.18),
    });
  }

  // Two paper panels meet at the cross spar, above the tail attachment.
  for (const upper of [false, true]) {
    fx.ribbon({
      name: 'kite', dur, alpha, color: upper ? ['primary', 'accent'] : ['secondary', 'primary'],
      path: (s, u) => rotate(0, loft(u) * (upper ? 0.86 + 0.54 * s : 0.86 * s), turn(u)),
      width: u => 1.18 * loft(u), taper: s => upper ? 1 - s : s, glow: 0.04,
    });
  }
  fx.ribbon({
    name: 'kite', dur, alpha, color: 'core', width: u => 0.046 * loft(u),
    path: (s, u) => rotate(1.16 * (s - 0.5) * loft(u), 0.86 * loft(u), turn(u)),
  });
  fx.ribbon({
    name: 'kite', dur, alpha, color: ['accent', 'core', 'core'], width: u => 0.043 * loft(u),
    path: (s, u) => rotate(0, s * 1.38 * loft(u), turn(u)),
  });
  fx.sound('whoosh');
}

export default defineEffect({
  id: 'wind.kite-tail-fan',
  title: 'Kite tail fan',
  category: 'wind',
  use: 'Play at the bottom point of a kite as a gust spreads its knotted streamers into a colorful fan.',
  find: {
    en: ['colorful kite tails fanning out', 'kite ribbon fan', 'bow ties on fluttering streamers', 'diamond kite catching wind'],
    zh: ['彩色风筝尾巴扇形展开', '风筝飘带', '蝴蝶结彩带迎风飘动', '菱形风筝'],
  },
  events: ['pickup.powerup', 'jump'],
  timing: 'once', duration: 2.4,
  extent: 2.6, center: [0, -0.8], extentMax: 3.9,
  kind: 'strips', objects: ['kite'],
  params: {
    count: { default: 5, min: 3, max: 8, about: 'Number of tails tied at the lower point, rounded to a whole number.' },
    reach: { default: 3.15, min: 2.3, max: 4, about: 'Length of the longest streamer in units.' },
    spread: { default: 0.86, min: 0.48, max: 1.12, about: 'Angle in radians from the middle to either side of the fan.' },
    width: { default: 0.215, min: 0.14, max: 0.28, about: 'Full width of each cloth strip in units.' },
    ripple: { default: 0.24, min: 0.08, max: 0.38, about: 'Sideways swing of the free ends in units.' },
    waves: { default: 1.45, min: 0.65, max: 2.2, about: 'Number of ripples along each strip.' },
    opening: { default: 0.76, min: 0.4, max: 1.25, about: 'Seconds until the gust opens the fan.' },
    sail: { default: 1, min: 0.65, max: 1.32, about: 'Size of the paper kite relative to the usual sail.' },
    bow: { default: 1, min: 0.55, max: 1.42, about: 'Size of each bow relative to its streamer.' },
  },
  variants: {
    parade: { about: 'A full fan of bright festival ribbons sweeps wide in a quick gust.', colors: ['#ff3666', '#1ad9de', '#ffbd25'], params: { count: 8, spread: 1.12, opening: 0.5, width: 0.16 } },
    breeze: { about: 'Three long silk tails trail together in a gentle breeze.', speed: 0.78, params: { count: 3, reach: 3.9, spread: 0.49, ripple: 0.14, waves: 0.8 } },
    toy: { about: 'A little diamond kite with short, broad tails and chunky bows for a playful reward.', scale: 0.78, params: { reach: 2.3, width: 0.2, bow: 1.33, sail: 1.2, count: 4 }, colors: ['#ff8926', '#8845ed', '#98ed39'] },
    paperBirds: {
      about: 'A flock of folded paper birds trailing bright ribbons, with the diamond sail left out.',
      colors: ['#f05a3c', '#ffc53d', '#2f8fe6'],
      intensity: 1.25,
      params: { count: 4, reach: 3.85, spread: 1.06, width: 0.25, ripple: 0.3, waves: 1.5, opening: 0.58, bow: 1.42 },
      parts: { kite: { off: true }, bows: { colors: '#fff3dc', size: 0.95 } },
    },
  },
  build(fx) { fly(fx, false); },
  reduced(fx) { fly(fx, true); },
});
