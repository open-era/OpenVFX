import { defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { spinningTicket } from '../../shapes/spinning-ticket.ts';

type Params = 'count' | 'size' | 'reach' | 'slide' | 'stack' | 'fan' | 'curl' | 'dust' | 'pace';

const DURATION = 2.9;
const CLOSE = 0.42;

const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (x: number): number => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};

/** Paper, ink and stub roles for each ticket: every role the tickets paint carries a real share. */
const INKS: readonly (readonly [Role, Role, Role])[] = [
  ['primary', 'secondary', 'accent'],
  ['accent', 'primary', 'secondary'],
  ['secondary', 'primary', 'accent'],
  ['core', 'secondary', 'accent'],
  ['primary', 'accent', 'secondary'],
  ['accent', 'secondary', 'primary'],
];

interface Card {
  ground: boolean;
  startX: number;
  startY: number;
  startRot: number;
  restX: number;
  restY: number;
  restRot: number;
  at: number;
  ink: readonly [Role, Role, Role];
}

/** Shared builder for the full and reduced-motion versions. */
function pile(calm: boolean) {
  return function build(fx: Fx<Params>) {
  const { count, size, reach, slide, stack, fan, curl, dust, pace } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const n = Math.max(5, Math.min(22, Math.round(count * Math.pow(fx.intensity, 0.22))));
  const baseCount = Math.max(2, Math.min(n - 1, Math.round(n * 0.52)));
  const s = size * k;
  const reachX = reach * k;
  const slideT = Math.max(0.2, slide * (calm ? 0.82 : 1));
  const fade = Math.min(CLOSE, Math.max(0.12, DURATION * 0.16));
  const lastStart = Math.max(0.12, DURATION - slideT - fade - 0.12);
  const span = Math.max(0.12, lastStart - 0.06);
  const arriveAt = (i: number): number => 0.06 + (n > 1 ? (i / (n - 1)) * pace * span : 0);
  const lastLand = arriveAt(n - 1) + slideT;
  const pileTime = Math.max(0.25, Math.min(DURATION - fade - 0.1, lastLand));

  // Lay out each ticket's resting place in the pile and the point on the floor it starts its skid from.
  // Early tickets lie flat on the floor (ground space) and fan out as the pile's foot; later ones are
  // camera-facing cards that rise and lean over the stack as the heap grows.
  const cards: Card[] = [];
  for (let i = 0; i < n; i++) {
    const ground = i < baseCount;
    const side = ground ? (i % 2 === 0 ? -1 : 1) : ((i - baseCount) % 2 === 0 ? 1 : -1);
    const at = arriveAt(i);
    const ink = INKS[i % INKS.length]!;
    if (ground) {
      const fx1 = (i * 0.618 + 0.31) % 1;
      const fx2 = (i * 0.382 + 0.52) % 1;
      const frac = (i * 0.73 + 0.17) % 1;
      const restX = side * (0.2 + 1.05 * fx1) * s;
      const restY = (-0.28 + 1.15 * fx2) * s;
      const restRot = side * (0.1 + fan * 0.9 * frac) + fx.rand.range(-0.06, 0.06);
      const startX = calm ? restX + side * reachX * 0.35 : side * reachX * fx.rand.range(0.86, 1);
      const startY = restY + fx.rand.range(-0.22, 0.22) * s + (calm ? 0 : 0.05 * s);
      const startRot = side * (0.16 + fx.rand.range(-0.06, 0.06));
      cards.push({ ground, startX, startY, startRot, restX, restY, restRot, at, ink });
    } else {
      const t = (i - baseCount) / Math.max(1, n - 1 - baseCount);
      const frac = (i * 0.618 + 0.27) % 1;
      const lift = (i * 0.37 + 0.1) % 1;
      const lean = (i * 0.71 + 0.13) % 1;
      const restX = side * (0.12 + 0.78 * frac) * s;
      const restY = (0.58 + stack * (1.55 * t + 0.3 * lift)) * s;
      const restRot = side * fan * (0.45 + 0.55 * lean) + fx.rand.range(-0.05, 0.05);
      const startX = calm ? restX + side * reachX * 0.35 : side * reachX * fx.rand.range(0.86, 1);
      const startY = Math.max(0.16 * k, restY * (calm ? 0.74 : 0.42));
      const startRot = calm ? restRot * 0.62 : side * 0.08;
      cards.push({ ground, startX, startY, startRot, restX, restY, restRot, at, ink });
    }
  }

  const closeAll = (u: number): number => 1 - smooth((u * DURATION - (DURATION - fade)) / fade);
  const grow = (u: number): number => 0.3 + 0.7 * smooth(clamp01((u * DURATION) / pileTime));

  // 1. Contact shadow on the floor, widening and darkening as each ticket lands and the heap grows.
  fx.shape(disc, {
    name: 'shadow', space: 'ground', dur: DURATION, glow: 0,
    pos: [0, 0.12 * s],
    size: [(u): number => 1.85 * s * grow(u) * closeAll(u), (u): number => (0.72 * s * grow(u) + 0.1 * s) * closeAll(u)],
    color: 'secondary', color2: 'secondary',
    alpha: (u): number => 0.34 * grow(u) * closeAll(u),
    p: { radius: 0.86, hole: -0.1, bloom: 0.25 },
  });

  // 2. Skid streaks left on the floor by the two outer lanes of the foot of the pile.
  for (let j = 0; j < 2; j++) {
    const c = cards[j]!;
    fx.ribbon({
      name: 'skids', space: 'ground', at: c.at, dur: slideT + 0.3, segments: 12,
      color: ['secondary', 'primary', 'core'], alpha: 1, glow: 0.16,
      path: (q) => [
        c.startX + (c.restX - c.startX) * q,
        c.startY + (c.restY - c.startY) * q,
      ],
      head: (u) => (calm ? ease.inOut(clamp01(u * 1.3)) : ease.outCubic(clamp01(u * 1.3))),
      tail: (u) => smooth(clamp01((u - 0.32) / 0.68)),
      width: (u) => 0.17 * s * Math.pow(Math.sin(Math.PI * u), 1.1),
      taper: (q) => 0.45 + 0.55 * q,
    });
  }

  // 3. The tickets themselves. Ground-space cards settle first; the camera-facing cards stack on top.
  for (const c of cards) {
    const dur = DURATION - c.at;
    const close = (u: number): number => 1 - smooth((u * dur - (dur - fade)) / fade);
    const sp = (u: number): number => clamp01((u * dur) / slideT);
    const move = (q: number): number => (calm ? ease.inOut(q) : ease.outCubic(q));
    const pop = (u: number): number => 0.78 + 0.22 * smooth(clamp01((u * dur) / 0.08));
    const climb = (u: number): number => smooth(clamp01((sp(u) - 0.3) / 0.7));
    fx.shape(spinningTicket, {
      name: 'tickets', ...(c.ground ? { space: 'ground' } : {}), at: c.at, dur, glow: 0,
      pos: (u) => {
        const q = move(sp(u));
        const rise = c.ground ? q : climb(u);
        const hop = calm ? 0 : (c.ground ? 0.06 * s * Math.sin(Math.PI * sp(u)) : 0.07 * s * Math.sin(Math.PI * clamp01((sp(u) - 0.35) / 0.65)));
        return [
          c.startX + (c.restX - c.startX) * q,
          c.startY + (c.restY - c.startY) * rise + hop,
        ];
      },
      rot: (u) => c.startRot + (c.restRot - c.startRot) * (c.ground ? smooth(sp(u)) : climb(u)),
      size: [(u) => s * pop(u) * close(u), (u) => s * pop(u) * close(u)],
      alpha: (u) => close(u),
      color: c.ink[0], color2: c.ink[1], color3: c.ink[2],
      p: {
        face: 1,
        bend: (u) => curl * (0.22 + (calm ? 0 : 0.85 * Math.sin(Math.PI * sp(u)))),
        gleam: (u) => (calm ? 0.35 : -1.35 + 2.7 * ease.outCubic(sp(u))),
      },
    });
  }

  // 4. Paper dust and torn flecks kicked up from the floor in 3D as tickets land.
  const dustAt = 0.1;
  const dustEnd = Math.max(dustAt + 0.08, Math.min(lastLand, DURATION - 0.62));
  const dustEmit = Math.max(0.06, dustEnd - dustAt);
  const dustAmt = dust * fx.intensity * (calm ? 0.55 : 1);
  fx.field({
    name: 'dust', sprite: 'mote',
    count: Math.max(2, Math.round(dustAmt * 0.8)),
    at: dustAt, emit: dustEmit, life: [0.28, 0.5],
    from3d: { shape: 'box', at: [0, 0.07 * k, 0.05 * s], w: 1.7 * s, h: 0.12 * s, d: 0.95 * s },
    dir: Math.PI / 2, spread: 1.45, tilt: 0.3,
    speed: [(calm ? 0.12 : 0.22) * k, (calm ? 0.4 : 0.78) * k],
    gravity: 0.8 * k, drag: 1.5, dragZ: 1.25,
    size: [0.06 * k, 0.11 * k],
    sizeOver: keys([0, 0.35], [0.16, 1], [0.78, 0.86], [1, 0]),
    alphaOver: keys([0, 0], [0.12, 1], [0.7, 0.72], [1, 0]),
    color: ['core', 'secondary', 'primary'], glow: 0.2,
    flow: { strength: 0.05 * k, scale: 0.5, scroll: 0.8, z: 0.06 * k },
  });
  fx.field({
    name: 'flecks', sprite: 'shard',
    count: Math.max(2, Math.round(dustAmt * 0.68)),
    at: dustAt + 0.02, emit: dustEmit, life: [0.32, 0.52],
    from3d: { shape: 'box', at: [0, 0.2 * s, 0.05 * s], w: 1.5 * s, h: 0.36 * s, d: 0.85 * s },
    dir: Math.PI / 2, spread: 2.0, tilt: 0.3,
    speed: [(calm ? 0.2 : 0.4) * k, (calm ? 0.7 : 1.25) * k],
    gravity: 2.2 * k, drag: 0.9, dragZ: 0.85,
    size: [0.055 * k, 0.1 * k], aspect: [1.5, 2.3],
    rot: [0, Math.PI * 2], spin: [calm ? 0 : -7, calm ? 0 : 7],
    sizeOver: keys([0, 0], [0.08, 1], [0.74, 0.9], [1, 0]),
    alphaOver: keys([0, 0], [0.06, 1], [0.68, 0.82], [1, 0]),
    color: ['core', 'primary', 'accent'], glow: 0.12,
  });

  // 5. Soft paper sounds timed to the skids and to a few of the landings.
  fx.sound('whoosh', { at: 0.04, volume: calm ? 0.12 : 0.22, pitch: 1.4 });
  const taps = [0, Math.floor(n * 0.5), n - 1];
  for (let j = 0; j < taps.length; j++) {
    const c = cards[Math.min(n - 1, taps[j]!)]!;
    fx.sound('hit', { at: c.at + slideT, volume: calm ? 0.1 : 0.17, pitch: 1.42 + 0.16 * j });
  }
  };
}

export default defineEffect({
  id: 'ambient.ticket-pile-slide',
  title: 'Tickets sliding onto growing pile',
  category: 'ambient',
  use: 'Place on a counter or floor where raffle tickets should skid in from both sides and stack into a growing pile.',
  find: {
    en: ['tickets sliding onto growing pile', 'ticket pile growing', 'papers sliding into a heap', 'stubs stacking up'],
    zh: ['票根滑入堆叠', '纸票堆越积越高', '门票滑成一堆'],
  },
  events: ['pickup.item', 'item.drop'],
  timing: 'once',
  duration: DURATION,
  extent: 2.9,
  extentMax: 3.8,
  center: [0, 0.35],
  kind: 'debris',
  objects: [],
  params: {
    count: { default: 11, min: 7, max: 13, about: 'Number of tickets that slide in to build the pile.' },
    size: { default: 0.62, min: 0.46, max: 0.76, about: 'Half-size of each ticket card.' },
    reach: { default: 2.15, min: 1.5, max: 2.75, about: 'Distance from the pile centre to where the outermost tickets start sliding.' },
    slide: { default: 0.55, min: 0.36, max: 0.78, about: 'Seconds a ticket takes to slide into its place.' },
    stack: { default: 0.78, min: 0.35, max: 0.95, about: 'How high the stacked cards rise above the ground tickets.' },
    fan: { default: 0.46, min: 0.18, max: 0.8, about: 'Lean angle in radians of the tickets fanned over the pile.' },
    curl: { default: 0.2, min: 0.05, max: 0.38, about: 'How much each ticket bows as it skids and settles.' },
    dust: { default: 18, min: 4, max: 32, about: 'Number of paper flecks and dust motes kicked up at the landings.' },
    pace: { default: 0.85, min: 0.4, max: 1, about: 'Spread of arrivals over the play: lower lets the pile grow all at once.' },
  },
  variants: {
    prizeDraw: {
      about: 'A quick shower of bright raffle tickets piles up in a tall fan.',
      speed: 1.25, colors: ['#ffca4d', '#df5340', '#fff2bd'],
      params: { count: 13, size: 0.54, slide: 0.42, stack: 0.86, fan: 0.6, pace: 0.95 },
    },
    boxOffice: {
      about: 'A few large tickets slide in slowly and lean wide over the pile.',
      speed: 0.82,
      params: { count: 8, size: 0.7, reach: 2.3, slide: 0.72, stack: 0.62, fan: 0.74, curl: 0.24 },
    },
    rush: {
      about: 'Many small stubs rush in fast from far away and build a low pile.',
      speed: 1.2, colors: ['#8ff7ff', '#3a59d1', '#f2fbff'],
      params: { count: 13, size: 0.47, reach: 2.6, slide: 0.36, stack: 0.42, fan: 0.3, curl: 0.3, pace: 0.5 },
    },
    confetti: {
      about: 'A slow, dusty heap of multicoloured tickets flutters in and settles.',
      speed: 0.8, colors: ['#ff6f91', '#7d5fff', '#ffe66d'],
      params: { count: 11, size: 0.6, slide: 0.7, curl: 0.36, fan: 0.55, dust: 30, pace: 0.6 },
    },
  },
  build: pile(false),
  reduced: pile(true),
});
