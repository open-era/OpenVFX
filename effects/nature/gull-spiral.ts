import { clamp01, defineEffect } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { bankingGull } from '../../shapes/banking-gull.ts';

type Params = 'count' | 'span' | 'radius' | 'height' | 'turns' | 'flapRate' | 'bank' | 'trail';
const tau = Math.PI * 2;

function build(fx: Fx<Params>) {
  const { count, span, radius, height, turns, flapRate, bank, trail } = fx.p as Record<Params, number>;
  const calm = fx.reduced;
  const n = Math.max(2, Math.min(10, Math.round(count * Math.sqrt(fx.intensity))));
  const start = fx.rand.angle();
  const sweep = tau * turns * (calm ? 0.18 : 1);
  const climb = height * (calm ? 0.45 : 1);
  const size = span * 0.5 * Math.pow(fx.intensity, 0.2);
  for (let i = n - 1; i >= 0; --i) {
    const rank = i / (n - 1);
    const phase = start + tau * i / n + 0.13 * Math.sin(fx.rand.angle());
    const wing = fx.rand.angle();
    const r = radius * (0.94 + 0.1 * Math.sin(fx.rand.angle()));
    const turn = (u: number) => phase + sweep * (u - 0.025 * Math.sin(tau * u));
    const pos = (u: number): [number, number] => {
      const a = turn(u);
      return [r * Math.cos(a), climb * (u - 0.5) + (0.5 - rank) * 1.38 + r * 0.47 * Math.sin(a)];
    };
    const exit = 0.985 - (1 - rank) * 0.085;
    const open = (u: number) => clamp01((u - 0.065 * rank) / 0.105) * clamp01((exit - u) / 0.16);
    const beat = (u: number) => wing + tau * flapRate * (calm ? 1.2 : 4) * u;
    const scale = (u: number) => size * open(u) * (1.04 - 0.22 * rank - 0.16 * Math.sin(turn(u)));
    if (trail > 0) {
      fx.ribbon({
        name: 'slipstreams', dur: fx.duration * exit, segments: 20,
        path: (s, u) => pos(Math.max(0, u * exit - (1 - s) * trail * open(u * exit) / turns)),
        width: u => 0.125 * scale(u * exit) * (calm ? 0.55 : 1), taper: s => Math.sin(Math.PI * s),
        color: ['secondary', 'accent', 'primary'], glow: 0.16,
      });
    }
    fx.shape(bankingGull, {
      name: i === 0 ? 'leader' : 'flock', dur: fx.duration, pos, size: scale,
      rot: u => -bank * Math.cos(turn(u)) * (calm ? 0.35 : 1),
      color: 'primary', color2: 'secondary', color3: i === 0 ? 'core' : 'accent', glow: 0,
      p: {
        heading: u => -Math.sin(turn(u)),
        beat: u => (calm ? 0.16 : 0.64) * Math.sin(beat(u)),
        flex: u => (calm ? 0.12 : 0.72) * Math.sin(beat(u) - 0.88),
      },
    });
  }
  fx.sound('wind', { volume: 0.22 });
}

export default defineEffect({
  id: 'nature.gull-spiral', title: 'Gulls climbing in tight loops', category: 'nature',
  use: 'Place at the midpoint of a coastal updraft as a flock of gulls catches it and circles upward.',
  find: {
    en: ['gulls climbing in tight loops', 'seagulls spiraling upward', 'seabirds circling a thermal', 'gull flock banking', 'birds riding an updraft'],
    zh: ['海鸥小圈盘旋上升', '海鸟群盘旋', '海鸥乘上升气流', '群鸟螺旋升空'],
  },
  events: ['spawn'], timing: 'once', duration: 4, extent: 2.85, extentMax: 3.85,
  kind: 'flock', objects: [],
  params: {
    count: { default: 5, min: 2, max: 8, about: 'Number of gulls sharing the updraft.' },
    span: { default: 1.42, min: 1, max: 1.8, about: 'Wingspan of the lead gull in units.' },
    radius: { default: 1.32, min: 0.95, max: 1.95, about: 'Radius of the circle in units.' },
    height: { default: 3.05, min: 1.8, max: 4.35, about: 'Height gained during the climb in units.' },
    turns: { default: 2.15, min: 1.2, max: 3, about: 'Number of turns around the rising air column.' },
    flapRate: { default: 1.55, min: 0.5, max: 2.6, about: 'Wing beats per second on the climb.' },
    bank: { default: 0.46, min: 0.12, max: 0.79, about: 'Maximum inward roll on each turn in radians.' },
    trail: { default: 0.17, min: 0, max: 0.32, about: 'Fraction of a turn traced in the air behind each bird, 0 for none.' },
  },
  variants: {
    pair: { about: 'Two large gulls take a slow, wide turn together.', params: { count: 2, span: 1.8, radius: 1.7, turns: 1.3, flapRate: 0.8 } },
    squall: { about: 'A dense flock banks steeply in a fast gust.', params: { count: 8, span: 1.15, turns: 2.85, bank: 0.75, height: 4.2 }, speed: 1.18 },
    seaMist: { about: 'Pale gulls glide through sea mist with no visible slipstreams.', colors: ['#b9d7e2', '#365474', '#fff4da'], params: { trail: 0, flapRate: 0.55, bank: 0.22, radius: 1.84 }, speed: 0.78 },
    hoopoeClimb: { about: 'A single warm cinnamon-and-cream hoopoe beats a tight, high circle up the rising air.', colors: ['#c97f47', '#3a2a23', '#f4e2bd'], scale: 1.12, params: { span: 1.76, radius: 1.2, height: 4.35, turns: 2.6, flapRate: 2.1, bank: 0.6, trail: 0.24 }, parts: { flock: { off: true } } },
  },
  build, reduced: build,
});
