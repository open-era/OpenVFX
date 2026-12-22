import { defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { drawCard } from '../../shapes/ui-card-draw-trail.ts';

const duration = 1.2;
const unit = (x: number) => Math.max(0, Math.min(x, 1));

function build(fx: Fx) {
  const { reach, arch, size, flight, width, depth, count, bank } = fx.p as Record<
    'reach' | 'arch' | 'size' | 'flight' | 'width' | 'depth' | 'count' | 'bank', number>;
  const calm = fx.reduced;
  const slant = 0.1 + fx.rand.next() * 0.09;
  const height = arch * (calm ? 0.36 : 0.94 + 0.12 * fx.rand.next());
  const distance = reach * (calm ? 0.69 : 1);
  const arrival = 0.12 + flight;
  const lift = (s: number) => 4 * s * (1 - s);
  const path = (s: number): Vec3 => [distance * s, height * lift(s) + 0.24 * s, (calm ? 0.14 : 0.42) * lift(s) + 0.18 * s];
  const progress = (u: number) => {
    const t = unit((duration * u - 0.12) / flight);
    return t * t * (3 - 2 * t);
  };
  const enter = (u: number) => ease.outCubic(unit(u / 0.1));
  const leave = (u: number) => ease.inOut(unit((0.94 - u) / 0.18));
  const pile = (u: number) => size * enter(u) * ease.inOut(unit((0.81 - u) / 0.22));

  // Each thread runs between two points on the card's actual trajectory. The
  // trailing ends leave the deck in succession and catch up after the turn.
  for (const lane of [-1, 0, 1]) {
    const lag = (lane === 0 ? 0.58 : lane < 0 ? 0.45 : 0.51) * flight;
    const end = arrival + Math.min(lag, (duration * 0.89 - arrival) * 0.76);
    const head = (u: number) => progress(u * end / duration);
    const tail = (u: number) => progress((u * end - lag + (lag + arrival - end) * ease.inOut(u)) / duration);
    fx.ribbon({
      name: lane === 0 ? 'trail' : 'threads', dur: end, segments: 28,
      path: (t, u) => {
        const s = tail(u) + (head(u) - tail(u)) * t;
        const [x, y, z] = path(s);
        const spread = (0.66 + 0.29 * t) * (1 - ease.inOut(unit((t - 0.67) / 0.33)));
        return [x, y + lane * width * spread * (0.55 + 0.45 * lift(s)), z + lane * width * 0.35 * spread];
      },
      width: u => width * (lane === 0 ? 1 : 0.17) * Math.sqrt(Math.max(0, head(u) - tail(u))) * 1.55,
      taper: s => Math.sqrt(s), color: lane === 0 ? ['secondary', 'primary', 'core'] : lane < 0 ? 'accent' : 'core',
      glow: lane === 0 ? 0.28 : 0.55,
    });
  }

  // The exposed edges compress with the deck rather than being left behind.
  for (let i = 3; i >= 0; i--) {
    fx.shape(drawCard, {
      glow: 0, name: 'deck', dur: duration, size: pile, rot: slant, facing: 'upright',
      pos: u => [-0.46 * i * depth * pile(u), -i * depth * pile(u), -i * depth * 0.9 * pile(u)],
      color: i % 2 === 0 ? 'secondary' : 'primary', color2: 'primary', color3: 'accent',
      p: { detail: i === 0 ? 1 : 0 },
    });
  }

  // Flecks are shed from alternate edges, free to drift after release.
  const flecks = Math.max(1, Math.round(count * fx.intensity));
  for (let i = 0; i < flecks; i++) {
    const t = 0.21 + 0.6 * (i + fx.rand.next()) / flecks;
    const [x, y, z] = path(t * t * (3 - 2 * t));
    const side = i % 2 ? -1 : 1;
    const r = size * (0.088 + 0.085 * fx.rand.next());
    fx.sprites({
      name: 'glints', sprite: 'flare', count: 1, at: 0.12 + flight * t,
      from: { shape: 'point', at: [x, y + side * width * (0.64 + fx.rand.next() * 0.65)] },
      depthOffset: p => z + side * width * 0.35 + (p.r[3]! - 0.5) * width * 0.55,
      life: [0.18, 0.29], speed: calm ? 0.1 : [0.35, 0.82], dir: Math.PI - side * 0.6, spread: 0.4,
      gravity: 1.4, size: r, sizeOver: keys([0, 0.2], [0.25, 1], [1, 0]),
      color: ['core', 'accent', 'primary'], glow: 0.6,
    });
  }

  const scale = (u: number) => size * enter(u) * leave(u) * (1 + 0.15 * progress(u));
  const turn = (u: number) => calm ? 1 : unit((progress(u) - 0.26) / 0.55);
  fx.shape(drawCard, {
    glow: 0, name: 'card', dur: duration, pos: u => path(progress(u)), facing: 'upright',
    rot: u => slant * (1 - progress(u)) - bank * (calm ? 0.08 : 0.28 * progress(u) + lift(progress(u))),
    size: [u => scale(u) * (0.1 + 0.9 * Math.abs(Math.cos(Math.PI * turn(u)))), scale],
    color: 'secondary', color2: 'primary', color3: 'accent',
    p: { gleam: u => calm ? -2 : (duration * u - arrival) * 10, face: turn },
  });
  fx.sound('sweep', { at: 0.12, volume: 0.42 });
  fx.sound('pop', { at: arrival, volume: 0.35 });
  fx.signal('drawn', arrival);
}

export default defineEffect({
  id: 'ui.card-draw-trail', title: 'Card draw trail', category: 'ui',
  use: 'Anchor at the deck when the top card turns face up and arcs right into the player’s hand.',
  find: {
    en: ['card draw trail from deck', 'draw a card', 'deck to hand swoosh', 'deal one card', 'playing card flip trail'],
    zh: ['从牌堆抽牌拖尾', '抽卡轨迹', '发一张牌', '翻牌入手'],
  },
  events: ['ui.select', 'ui.confirm'], timing: 'once', duration, elemental: true,
  center: [1.45, 0.35], extent: 2.58, extentMax: 3.26, kind: 'sweep', objects: ['deck', 'card'],
  params: {
    reach: { default: 2.9, min: 2.4, max: 3.45, about: 'Horizontal distance from deck to hand.' },
    arch: { default: 1.05, min: 0.38, max: 1.6, about: 'Height of the arc above the deal line.' },
    size: { default: 0.89, min: 0.68, max: 1.05, about: 'Half-height of the card stock before the reveal.' },
    flight: { default: 0.59, min: 0.42, max: 0.7, about: 'Seconds between lifting the card and dealing it.' },
    width: { default: 0.35, min: 0.18, max: 0.51, about: 'Width of the ribbon and spacing of the two edge threads.' },
    depth: { default: 0.115, min: 0.07, max: 0.18, about: 'Separation of the visible edges of the pile.' },
    count: { default: 10, min: 4, max: 16, about: 'Number of glints shed by the turning card.' },
    bank: { default: 0.38, min: 0.1, max: 0.66, about: 'Clockwise tilt in radians as the card clears the pile.' },
  },
  variants: {
    quickDeal: { about: 'Slide a small card low and fast for a routine deal.', speed: 1.3, params: { arch: 0.4, flight: 0.44, size: 0.72, count: 4 } },
    rareDraw: { about: 'Lift a rare card high on a broad gold and violet trail.', colors: ['#ffc642', '#5d2788', '#fff2aa'], params: { arch: 1.54, width: 0.49, flight: 0.69, count: 16 } },
    fromPile: { about: 'Draw from an existing pile without painting a second deck.', parts: { deck: { off: true } }, params: { reach: 3.38, bank: 0.6 } },
  },
  build, reduced: build,
});
