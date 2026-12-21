import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/types.ts';
import { caveMinnow, caveOutcrop } from '../../shapes/cave-fish-split.ts';

const duration = 4;

function swim(fx: Fx) {
  const { count, size, radius, spread, crossing, stroke, wake } = fx.p as
    Record<'count' | 'size' | 'radius' | 'spread' | 'crossing' | 'stroke' | 'wake', number>;
  const k = Math.sqrt(fx.intensity);
  const calm = fx.reduced;
  const n = Math.min(12, Math.max(4, Math.round(count * Math.sqrt(k) * (calm ? 0.72 : 1))));
  const phase = fx.rand.angle();
  const rock = keys([0, 0], [0.065, 1], [0.88, 1], [0.97, 0]);
  fx.shape(caveOutcrop, {
    name: 'rock', dur: duration, size: u => radius * k * rock(u), rot: fx.rand.range(-0.19, 0.19),
    color: 'secondary', color2: 'primary', color3: 'core', glow: 0,
    p: { glint: u => 0.5 + 0.5 * Math.sin(u * TAU + phase) },
  });

  const emerge = keys([0, 0], [0.11, 1], [0.86, 1], [1, 0]);
  for (let i = 0; i < n; i++) {
    const side = i % 2 ? -1 : 1;
    const row = Math.floor(i / 2);
    const lane = ((2 * row + (side < 0 ? 1 : 0)) % 3) / 2;
    const t = i / (n - 1);
    const start = calm ? 0.14 + t * 0.3 : 0.05 + (3.79 - crossing) * t;
    const life = calm ? 3.23 : crossing + fx.rand.range(-0.06, 0.06);
    const length = size * fx.rand.range(0.83, 1.12) * k;
    const beat = fx.rand.angle();
    const turns = calm ? 1.5 : life * stroke * fx.rand.range(0.91, 1.08);
    const offset = fx.rand.range(-0.055, 0.055);
    const base = 0.12 + lane * spread + offset;
    const path = (u: number): Vec2 => {
      const progress = calm ? 0.5 + (u - 0.5) * 0.24 + (0.5 - t) * 0.67 : u;
      const x = (progress - 0.5) * 6.65;
      const bend = Math.exp(-Math.pow(x / (1.07 + radius * 0.55), 2));
      const ripple = Math.sin(beat + TAU * turns * u) * (calm ? 0.012 : 0.043);
      const y = base + bend * (radius + size * 0.54 + 0.04 + lane * 0.29) + ripple;
      return [k * x, k * side * y];
    };
    const heading = (u: number) => {
      const [x0, y0] = path(u - 0.02);
      const [x1, y1] = path(u + 0.02);
      return Math.atan2(y1 - y0, x1 - x0);
    };
    if (row === 0) {
      fx.ribbon({ name: 'wakes', at: start, dur: life, color: ['secondary', 'primary', 'core'],
        width: u => wake * k * emerge(u) * (calm ? 0.5 : 1), taper: s => Math.sin(Math.PI * s),
        path: (s, u) => path(u - (0.87 + (1 - s) * 1.5) * length * emerge(u) / (6.65 * k * (calm ? 0.24 : 1))),
        glow: 0.32 });
    }
    fx.shape(caveMinnow, {
      name: side > 0 ? 'upperShoal' : 'lowerShoal', at: start, dur: life,
      pos: path, rot: heading, size: u => length * emerge(u),
      color: row % 3 === 1 ? 'accent' : 'primary', color2: row % 3 === 1 ? 'primary' : 'accent',
      color3: 'core', glow: 0.1, p: { beat: u => Math.sin(beat + TAU * turns * u) },
    });
  }
  fx.sound('splash', { at: 0.16, volume: 0.22, pitch: 0.74 });
  fx.sound('pop', { at: 0.51 * crossing, volume: 0.12, pitch: 1.42 });
}

export default defineEffect({
  id: 'water.cave-fish-split', title: 'Cave fish splitting around a rock', category: 'water',
  use: 'Place at a submerged rock when a startled school divides above and below it and regroups downstream.',
  find: {
    en: ['cave fish splitting around rock', 'shoal parting around a boulder', 'school of fish swimming past an obstacle', 'underground stream minnows'],
    zh: ['洞穴鱼群绕过岩石', '鱼群分流后汇合', '暗河小鱼游过巨石', '鱼群避障'],
  },
  events: ['water.splash'], timing: 'once', duration, extent: 3.85, extentMax: 4.15,
  kind: 'flock', objects: ['rock'], elemental: true,
  params: {
    count: { default: 10, min: 6, max: 12, about: 'Number of fish sharing the two passages.' },
    size: { default: 0.53, min: 0.33, max: 0.62, about: 'Half-length of a swimming fish.' },
    radius: { default: 0.86, min: 0.56, max: 1.19, about: 'Boulder radius and clearance of the inner swimmers.' },
    spread: { default: 0.66, min: 0.38, max: 1.05, about: 'Distance between the inner and outer ranks of fish.' },
    crossing: { default: 2.31, min: 1.94, max: 2.55, about: 'Seconds for a fish to swim across the passage.' },
    stroke: { default: 2.9, min: 1.6, max: 4.2, about: 'Tail strokes per second as the school turns.' },
    wake: { default: 0.052, min: 0.025, max: 0.1, about: 'Width of the slipstreams behind the leading fish.' },
  },
  variants: {
    fry: { about: 'Many tiny fish dart in tight ranks around a small stone.', params: { count: 12, size: 0.33, radius: 0.58, crossing: 2, stroke: 4 } },
    deepPool: { about: 'A few broad fish drift widely apart around a large outcrop.', params: { count: 7, size: 0.56, radius: 1.18, spread: 1, crossing: 2.55, stroke: 1.8 }, speed: 0.75 },
    moonlit: { about: 'Pale luminous minnows leave long bright traces in a blue grotto.', colors: ['#75e9f5', '#293964', '#87a2ff', '#e1ffff'], params: { wake: 0.098, spread: 0.88, count: 10 } },
  },
  build: swim, reduced: swim,
});
