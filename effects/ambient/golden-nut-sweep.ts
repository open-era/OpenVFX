import { defineEffect, clamp01 } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { sweepNut, sweepPaddle } from '../../shapes/golden-nut-sweep.ts';

type Control = 'count' | 'radius' | 'travel' | 'coast' | 'pushTime' | 'fan' | 'blade' | 'streak';
const duration = 1.8;
const smooth = (t: number) => {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
};

function sweep(calm: boolean) {
  return function build(fx: Fx<Control>) {
    const { count, radius, travel, coast, pushTime, fan, blade, streak } = fx.p as Record<Control, number>;
    const k = Math.sqrt(fx.intensity);
    const movement = calm ? 0.18 : 1;
    const push = (u: number) => smooth((u - 0.075) / pushTime);
    const opening = (u: number) => smooth(u / 0.105);
    const front = (u: number) => k * travel * movement * (push(u) - 0.5);
    const wide = k * (0.93 + radius * 0.48);
    const high = k * (0.41 + radius * 2.66) * blade;
    const paddleSize = (u: number) => opening(u) * (1 - smooth((u - 0.68) / 0.22));
    const pivot = (u: number) => front(u) - wide * 0.81 * paddleSize(u) - k * 0.27 * movement * smooth((u - 0.62) / 0.21);
    // Slide the blade and cutting edge together. The top artwork carries the pins, socket and angled grip.
    const paddle = { name: 'paddle', dur: duration, size: paddleSize, radius: pivot, fallback: 'none' } as const;
    const lip = k * radius * 1.19;
    fx.mesh({ ...paddle, color: 'secondary', color2: 'secondary', color3: 'accent', emissive: 0,
      geometry: { kind: 'extrude', depth: high * 1.70, bevel: 0.028 * wide, outline: [
        [0.42 * wide, 0], [0.81 * wide, 0], [0.76 * wide, lip], [0.47 * wide, lip],
      ] },
    });
    fx.mesh({ ...paddle, color: 'accent', color2: 'secondary', color3: 'core', emissive: 0,
      geometry: { kind: 'extrude', depth: high * 1.68, outline: [
        [0.76 * wide, 0], [0.815 * wide, 0], [0.782 * wide, lip], [0.73 * wide, lip],
      ] },
    });
    fx.shape(sweepPaddle, {
      name: 'paddle', dur: duration, color: 'secondary', color2: 'accent', color3: 'core', glow: 0,
      size: [u => wide * paddleSize(u), u => high * paddleSize(u)],
      space: 'ground', pos: u => [pivot(u), 0, lip * paddleSize(u)],
      p: { depth: 0.39 },
    });

    // Three staggered lanes. The outside shells peel away as the blade brakes.
    const n = Math.round(count);
    const shells: Array<() => void> = [];
    const tracks: Array<{ pos: (u: number) => [number, number]; size: (u: number) => number; r: number }> = [];
    for (let i = 0; i < n; i++) {
      const row = Math.floor(i / 3);
      const lane = ((i + 1) % 3) - 1;
      const r = k * radius * fx.rand.range(0.9, 1.06);
      const seed = fx.rand.range(-Math.PI, Math.PI);
      const reach = k * coast * (0.56 + 0.37 * row + fx.rand.range(-0.08, 0.08));
      const drift = lane === 0 ? fx.rand.range(-0.24, 0.24) : lane * fx.rand.range(0.78, 1.1);
      const release = pushTime * 0.58 + 0.04 - row * 0.031;
      const roll = (u: number) => smooth((u - release) / (0.83 - release));
      const size = (u: number) => r * smooth((u - 0.014 * i) / 0.095) * (1 - smooth((u - 0.706 - i * 0.009) / 0.155));
      const stagger = lane === 1 ? 0.48 : lane === -1 ? 0.07 : 0;
      const x0 = (1.07 + 2.08 * row + stagger + fx.rand.range(0, 0.18)) * k * radius;
      const y0 = (lane * 2.02 + (row % 2 ? -0.4 : 0.05) + fx.rand.range(-0.08, 0.08)) * k * radius;
      const pos = (u: number): [number, number] => [
        front(u) + x0 + movement * reach * roll(u),
        y0 + k * drift * fan * (calm ? 0.4 : roll(u)) + 0.065 * r * Math.sin(seed + push(u) * movement * 12),
      ];
      const turn = (u: number) => seed - movement * (travel * k * push(u) + reach * roll(u)) / r;
      tracks.push({ pos, size, r });
      shells.push(() => fx.shape(sweepNut, {
        name: 'nuts', dur: duration, space: 'ground', facing: 'camera', pos: u => [...pos(u), size(u) * 0.92], size: u => size(u) * 1.2, glow: 0,
        color: fx.recoloured('nuts') ? 'primary' : 'gold', color2: fx.recoloured('nuts') ? 'secondary' : 'gold', color3: 'core',
        p: { turn, grain: seed },
      }));
    }
    const trackEnd = 0.8;
    // Pinch the strip to zero between two separate skids so eight nuts still fit in four ribbons.
    for (let i = 0; i < n; i += 2) {
      const a = tracks[i]!, b = tracks[i + 1];
      const local = (s: number) => b ? clamp01((s > 0.5 ? s - 0.5625 : s) / 0.4375) : s;
      fx.ribbon({
        name: 'tracks', dur: duration * trackEnd, space: 'ground', segments: 32,
        color: b ? ['secondary', 'accent', 'core', 'secondary', 'accent', 'core'] : ['secondary', 'accent', 'core'], glow: 0.14,
        path: (s, t) => {
          const u = t * trackEnd, track = b && s > 0.5 ? b : a;
          const [x, y] = track.pos(u);
          const remaining = (1 - local(s)) * (1 - smooth((t - 0.7) / 0.3));
          return [x - (0.25 + remaining * streak * movement) * track.r, y - 0.69 * track.size(u), k * 0.006];
        },
        width: t => a.size(t * trackEnd) * 0.23 * smooth((t - 0.14) / 0.22) * (1 - smooth((t - 0.71) / 0.29)),
        taper: s => 4 * local(s) * (1 - local(s)) * (b && s > 0.5 ? b.r / a.r : 1),
      });
    }
    for (const draw of shells) draw();
    fx.sound('hit', { at: 0.17, pitch: 1.46, volume: 0.25 });
    fx.sound('hit', { at: duration * (pushTime + 0.08), pitch: 1.82, volume: 0.16 });
  };
}

export default defineEffect({
  id: 'ambient.golden-nut-sweep',
  title: 'Paddle rolling golden nuts',
  category: 'ambient',
  use: 'Place at the midpoint of a paddle stroke to push a cluster of golden hazelnuts forward and let them roll free.',
  find: {
    en: ['golden nuts rolling ahead paddle', 'paddle pushing hazelnuts', 'rolling golden nuts', 'sweep nuts forward', 'nut harvest scoop'],
    zh: ['金色坚果在推板前滚动', '木铲推榛子', '坚果向前滚动', '金色榛子收集'],
  },
  events: ['pickup.coin'],
  timing: 'once', duration, extent: 3.6, extentMax: 5.8,
  kind: 'sweep', objects: ['paddle'],
  params: {
    count: { default: 6, min: 3, max: 8, about: 'Number of nuts ahead of the paddle.' },
    radius: { default: 0.31, min: 0.23, max: 0.39, about: 'Shell radius and spacing of the rolling rows.' },
    travel: { default: 2.3, min: 1.2, max: 2.9, about: 'Distance the blade covers on the forward stroke.' },
    coast: { default: 0.82, min: 0.36, max: 1.12, about: 'Free rolling distance after the paddle slows.' },
    pushTime: { default: 0.49, min: 0.34, max: 0.63, about: 'Fraction of the play spent pushing forward.' },
    fan: { default: 0.46, min: 0.14, max: 0.83, about: 'Distance the outside nuts roll away from the middle lane.' },
    blade: { default: 1, min: 0.85, max: 1.32, about: 'Span of the paddle across the moving rows.' },
    streak: { default: 2.1, min: 1.1, max: 3.2, about: 'Length of the skidding tracks in shell radii.' },
  },
  variants: {
    quickScoop: { about: 'A short, fast scoop rolls three big nuts in a tight row.', speed: 1.32, params: { count: 3, radius: 0.38, travel: 1.6, fan: 0.16 } },
    fullHarvest: { about: 'A broad blade pushes a crowded batch of small nuts into a wide fan.', params: { count: 8, radius: 0.25, blade: 1.28, fan: 0.8, coast: 1.09 } },
    chestnuts: { about: 'Copper shells with pale caps roll slowly off a narrow paddle.', colors: ['#c75a23', '#57283b', '#efb35f', '#fff2bf'], speed: 0.8, params: { count: 5, pushTime: 0.61, blade: 0.9 } },
  },
  build: sweep(false), reduced: sweep(true),
});
