import { clamp01, defineEffect, keys } from '../../core/index.ts';
import type { Fx, Pen, Role, SimIo, Sprite } from '../../core/index.ts';
import { windBelt, windBeltSlab } from '../../shapes/wind-belt.ts';

type Params = 'beltSpeed' | 'beltLength' | 'flow' | 'jetSpacing' | 'laneGap' | 'beltWidth' | 'itemSize' | 'tumble' | 'puffs';

/** One period of the looping parts: the belt's ticks and the air puffs repeat every PERIOD seconds. */
const PERIOD = 3;
/** Height of the solid belt slab above the floor, in effect units. */
const BELT_H = 0.22;
/** Heights above the floor: the belt's drawn top surface, the lane lines on it and the centre of the riding litter. */
const BELT_TOP = BELT_H + 0.005;
const LANE_Z = BELT_H + 0.012;
const LITTER_Z = BELT_H + 0.02;
/** Margin at each end by which the solid slab stops inside the belt's painted top, so its 2D front silhouette stays
 * covered by the body and the belt reads as fading over its end. */
const END_INSET = 0.2;
/** The three kinds of litter, in lane order from top to bottom: paper, bottles, cans. */
const KINDS: readonly { sprite: Sprite; role: Role; aspect: number; scale: number }[] = [
  { sprite: 'shard', role: 'primary', aspect: 1.35, scale: 1 },
  { sprite: 'spark', role: 'secondary', aspect: 2.3, scale: 0.85 },
  { sprite: 'mote', role: 'accent', aspect: 1, scale: 0.9 },
];
/** How far toward its lane an item has been knocked once it has passed jet 0, 1 and 2. */
const KNOCK = [0.45, 0.8, 1] as const;
/** Spring of the sideways knock: frequency in 1/s. */
const OMEGA = 11;

interface Item { x: number; y: number; vy: number; y0: number; goal: number; kind: number; rot: number; spin: number; size: number; passed: number; vx: number }
interface State { items: Item[]; owed: number }

function make(fx: Fx<Params>, calm: boolean): void {
  const { beltSpeed, beltLength, flow, jetSpacing, laneGap, beltWidth, itemSize, tumble, puffs } = fx.p;
  const L = beltLength;
  const x0 = -L / 2;
  const xEnd = L / 2;
  const hh0 = beltWidth / 2;
  const hh1 = laneGap + 0.4;
  // The three jets sit side by side in the first part of the belt, after the jumble has had room to build.
  const jetX = [0, 1, 2].map((k) => x0 + 0.34 * L + k * jetSpacing);
  const forkA = jetX[0] ?? 0;
  const forkB = (jetX[2] ?? 0) + 0.6;
  const shut = keys([0, 1], [0.45, 0]);
  const Q = L / 2 + 0.3;

  // ---- the belt as a solid slab standing on the floor: the sorting table the litter rides on.
  fx.mesh({
    name: 'belt', size: 1, color: 'secondary', color2: 'primary', color3: 'accent',
    geometry: windBeltSlab(L / 2 - END_INSET, hh0, hh1, forkA, forkB, BELT_H),
    pos: [0, 0, 0], variation: 0, rim: 0.5, emissive: 0.06, close: { size: shut }, fallback: 'none',
  });

  // ---- the belt, widening into three lanes after the jets.
  fx.shape(windBelt, {
    name: 'belt', space: 'ground', pos: [0, 0, BELT_TOP], size: Q, color: 'secondary', color2: 'accent', color3: 'core', alpha: 1, glow: 0,
    p: {
      hl: L / 2, hh0, hh1, fork0: forkA, fork1: forkB, pitch: 0.8,
      turns: Math.max(1, Math.round((beltSpeed * PERIOD) / 0.8)), ticks: 0.85, shade: 0.45,
    },
    close: { alpha: shut, p: { hh0: shut, hh1: shut } },
  });

  // ---- lane lines: where the three streams end up, lit once the jets are behind them.
  KINDS.forEach((kd, i) => {
    const y = (1 - i) * laneGap;
    fx.ribbon({
      name: 'lanes', space: 'ground', path: (s) => [forkB + (xEnd - forkB) * s, y, LANE_Z], head: (u) => Math.min(1, u * 1.35), tail: (u) => Math.max(0, u * 1.35 - 0.35), width: 0.06, color: kd.role, alpha: 0.9, glow: 0.4,
      close: { size: shut, alpha: shut },
    });
  });

  // ---- the air jets: puffs from both sides of the belt at each nozzle, knocking toward the lanes.
  if (puffs > 0) {
    for (const side of [1, -1]) {
      jetX.forEach((jx) => {
        fx.sprites({
          name: 'puffs', space: 'ground', sprite: 'puff', rate: puffs * 0.5 * fx.intensity, life: [0.15, 0.3],
          from: { shape: 'line', from: [jx - 0.12, side * (hh0 + 0.25)], to: [jx + 0.12, side * (hh0 + 0.25)] },
          dir: -side * (Math.PI / 2), spread: 0.35, speed: [2.2, 3.6], drag: 3, size: [0.06, 0.12], sizeOver: keys([0, 0.6], [0.5, 1], [1, 0]),
          alphaOver: keys([0, 0.8], [1, 0]), color: ['core', 'core', 'primary'], glow: 0.7,
          depthOffset: (p) => BELT_TOP + 0.07 + (p.r[3] - 0.5) * 0.12 + p.u * 0.05,
        });
      });
    }
  }

  // ---- the litter: paper, bottles and cans ride in at random across the belt, tumbling; each jet nudges an item
  // part of the way to its lane (paper up, bottles straight on, cans down); after the last it rides clean.
  const half = (size: number): number => Math.max(0.02, hh0 - size * 1.2);
  fx.sim<State>({
    name: 'litter', space: 'ground',
    init: () => ({ items: [], owed: 0 }),
    step(s, dt, _t, r, io: SimIo) {
      if (!io.stopped) s.owed += flow * fx.intensity * io.density * dt;
      while (s.owed >= 1 && s.items.length < 120) {
        s.owed -= 1;
        const kind = r.int(3);
        const kd = KINDS[kind] ?? KINDS[0]!;
        const size = itemSize * kd.scale * r.range(0.8, 1.2);
        const y = r.range(-1, 1) * half(size);
        s.items.push({
          x: x0, y, vy: 0, y0: y, goal: y, kind, rot: r.angle(), spin: calm ? 0 : r.range(-1, 1) * 4 * tumble, size, passed: 0,
          vx: beltSpeed * r.range(0.92, 1.0),
        });
      }
      const lane = (kind: number): number => (1 - kind) * laneGap;
      for (let i = s.items.length - 1; i >= 0; i -= 1) {
        const it = s.items[i]!;
        it.vx += (beltSpeed - it.vx) * Math.min(1, 3 * dt) + io.wind * dt;
        it.x += it.vx * dt;
        while (it.passed < 3 && it.x >= (jetX[it.passed] ?? Infinity)) {
          it.goal = it.y0 + (lane(it.kind) - it.y0) * (KNOCK[it.passed] ?? 1);
          it.vy += (lane(it.kind) - it.y0) * 2.2;
          it.spin += (lane(it.kind) >= it.y0 ? 1 : -1) * 3 * (calm ? 0 : tumble);
          it.passed += 1;
        }
        if (it.passed > 0) {
          const ay = OMEGA * OMEGA * (it.goal - it.y) - 2 * OMEGA * it.vy;
          it.vy += ay * dt;
          it.y += it.vy * dt;
        }
        if (it.passed >= 3) {
          it.spin *= Math.exp(-5 * dt);
          const turn = Math.PI * 2;
          it.rot = it.rot - Math.round(it.rot / turn) * turn;
          it.rot *= Math.exp(-4 * dt);
        }
        it.rot += it.spin * dt;
        if (it.x > xEnd) s.items.splice(i, 1);
      }
    },
    draw(s: State, pen: Pen) {
      for (const it of s.items) {
        const kd = KINDS[it.kind] ?? KINDS[0]!;
        const edge = clamp01((xEnd - it.x) / 0.5) * clamp01((it.x - x0) / 0.3 + 0.2);
        const hop = it.size * (0.12 + 0.42 * Math.abs(Math.sin(it.rot)));
        pen.mark({ x: it.x, y: it.y, z: LITTER_Z + hop, size: it.size * edge, sprite: kd.sprite, color: kd.role, aspect: kd.aspect, rot: it.rot, alpha: 1, glow: 0.35 });
      }
    },
  });
  fx.sound('whoosh', { volume: 0.35, loop: true });
}

export default defineEffect({
  id: 'wind.recycling',
  title: 'Sorting belt',
  category: 'wind',
  kind: 'debris',
  objects: ['belt'],
  use: 'Mixed litter rides a conveyor past three air jets that knock paper, bottles and cans into three clean lanes. Play it on a sorting station or a recycling scene.',
  find: {
    en: ['sorting belt', 'conveyor', 'recycling', 'air jet', 'waste sorting', 'separate', 'assembly line', 'machine'],
    zh: ['分拣传送带', '传送带', '回收', '气流分选', '垃圾分类', '流水线'],
  },
  events: [],
  timing: 'sustained',
  duration: PERIOD,
  release: 0.5,
  attack: 0.3,
  extent: 3.6,
  extentMax: 5.4,
  params: {
    beltSpeed: { default: 2.6, min: 1.2, max: 5, about: 'How fast the belt carries the litter, in units per second.' },
    beltLength: { default: 6, min: 4, max: 9, about: 'Length of the belt in units, from where the litter comes on to where it drops off.' },
    flow: { default: 6, min: 2, max: 14, about: 'Items put on the belt each second.' },
    jetSpacing: { default: 0.7, min: 0.3, max: 1.2, about: 'Distance in units between the three air jets: close jets sort in one sharp shove, wide ones in three slow nudges.' },
    laneGap: { default: 0.7, min: 0.35, max: 1.1, about: 'Distance in units between the three clean lanes.' },
    beltWidth: { default: 1.4, min: 0.9, max: 2, about: 'Width of the belt where the litter is still mixed, in units.' },
    itemSize: { default: 0.2, min: 0.1, max: 0.32, about: 'Size of the litter: half the width of a piece of paper, in units.' },
    tumble: { default: 1, min: 0, max: 2.5, about: 'How much the litter tumbles before the jets: 0 rides flat, 2.5 spins wildly.' },
    puffs: { default: 10, min: 0, max: 20, about: 'Puffs of air blown from each jet per second; 0 for none.' },
  },
  variants: {
    fast: {
      about: 'A fast belt with a heavy load, for a busy plant.',
      params: { beltSpeed: 4.4, flow: 12, tumble: 1.6 }, speed: 1.1,
    },
    gentle: {
      about: 'A slow, quiet belt with a light load and wide, gentle jets.',
      params: { beltSpeed: 1.5, flow: 3, jetSpacing: 1.1, puffs: 5, tumble: 0.4 }, volume: 0.6,
    },
    wide: {
      about: 'A broad belt that sorts into three widely separated lanes.',
      params: { beltWidth: 1.9, laneGap: 1.05, beltLength: 7.5, itemSize: 0.2 },
    },
    neon: {
      about: 'A bright cyan and magenta belt, for a sci-fi sorting station.',
      colors: ['#3cf0ff', '#7a5cff', '#ff4fd8', '#e6fdff'],
    },
    bare: {
      about: 'Large litter on a plain belt: no jets of air and no lane lines.',
      params: { itemSize: 0.3, flow: 9 }, parts: { puffs: { off: true }, lanes: { off: true } },
    },
  },
  source: 'recycling/belt-splits-in-three',
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
