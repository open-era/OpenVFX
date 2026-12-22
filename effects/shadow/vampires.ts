import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Pen, RngLike, Role, SimIo } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';
import { watchTower } from '../../shapes/shadow-tower.ts';

type Params =
  | 'flockSize' | 'turnRadius' | 'ridgeHeight' | 'squash' | 'bulk' | 'wingSpan' | 'roll' | 'laps' | 'stream' | 'feathers';

/** One wheel round the tower. 3 s is a whole number of drawings at 12 and 15 a second, so stepped themes loop exactly. */
const PERIOD = 3;
/** Seconds the swarm takes to scatter into the night after stop(). */
const RELEASE = 0.8;
/** Height of the battlements, in units above the tower's feet's origin: the flock wheels above this line. */
const TOP = 0.7;
/** The tower's feet. */
const FOOT = -2.4;
/** Most bats the sim keeps; the flock size parameter and the game's density pick how many of them are drawn. */
const MOST = 150;
/** Seconds over which the flock pours out of the tower when the play starts, and the flight each bat then takes. */
const POUR = 1.1;
const FLIGHT = 0.9;

/** Roles the bats are painted with, in a fixed order, so a game's colour list reaches a real share of the flock. */
const COATS: readonly (readonly [Role, Role])[] = [
  ['secondary', 'primary'], ['accent', 'primary'], ['primary', 'accent'], ['secondary', 'primary'], ['accent', 'core'],
  ['secondary', 'primary'], ['primary', 'accent'], ['secondary', 'primary'], ['accent', 'core'], ['primary', 'accent'],
  ['secondary', 'primary'], ['accent', 'core'], ['secondary', 'primary'], ['primary', 'accent'], ['accent', 'core'],
  ['secondary', 'primary'], ['secondary', 'primary'], ['primary', 'accent'], ['accent', 'core'], ['secondary', 'primary'],
];

interface Bat {
  /** A point in the unit ball: where this bat sits in the mass. */
  ux: number;
  uy: number;
  uz: number;
  /** Four fixed random numbers. */
  r: number;
  /** Wingbeats and wobbles per period, whole numbers so the loop closes. */
  beats: number;
  wobbles: number;
  phase: number;
  wphase: number;
  /** Its wings and its body. */
  coat: readonly [Role, Role];
  /** When it leaves the tower, and where from, on the first wheel. */
  out: number;
  mouth: number;
  bulk: number;
}

interface Mass {
  bats: Bat[];
  order: number[];
  depth: number[];
}

function makeMass(rng: RngLike): Mass {
  const bats: Bat[] = [];
  for (let i = 0; i < MOST; i += 1) {
    // Uniform in a ball by rejection, then pulled slightly toward the middle: a tight mass.
    let x = 0;
    let y = 0;
    let z = 0;
    do {
      x = rng.range(-1, 1);
      y = rng.range(-1, 1);
      z = rng.range(-1, 1);
    } while (x * x + y * y + z * z > 1);
    const pull = 0.9;
    bats.push({
      ux: x * pull, uy: y * pull, uz: z * pull, r: rng.next(),
      beats: 13 + rng.int(7), wobbles: 2 + rng.int(3), phase: rng.next() * TAU, wphase: rng.next() * TAU,
      coat: COATS[i % COATS.length] ?? COATS[0]!,
      out: rng.next() * POUR, mouth: rng.range(-0.35, 0.35), bulk: rng.range(0.85, 1.15),
    });
  }
  return { bats, order: bats.map((_, i) => i), depth: bats.map(() => 0) };
}

function build(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const chunk = fx.look.chunk;
  // Marks are enlarged by `chunk` in flat themes. Bats are built from their size in units, so they grow by its square
  // root in layout and the rest is taken back off the mark's own size: wings meet at the body in every theme.
  const grow = Math.sqrt(chunk);
  const laps = Math.max(1, Math.round(p.laps));
  const rolls = calm ? 0 : Math.round(p.roll);
  const squash = calm ? p.squash * 0.35 : p.squash;
  const A = p.turnRadius;
  const B = 0.3 * A;
  const bulk = p.bulk;
  const cy = TOP + p.ridgeHeight + bulk + B;
  const span = 0.42 * p.wingSpan;
  const THETA0 = -Math.PI / 2;

  // ---- the tower, under everything
  const mid = (FOOT + TOP) / 2;
  const half = (TOP - FOOT) / 2 + 0.1;
  fx.shape(watchTower, {
    name: 'tower', pos: [0, mid], size: [1.1, half], color: 'secondary', color2: 'accent', color3: 'primary', glow: 0.35,
    alpha: 1, p: { merlons: 5, lit: 1, moon: 1 },
    close: { size: keys([0, 1], [0.55, 1], [1, 0]) },
  });

  // ---- the moon, behind the wheel
  const moon: readonly [number, number] = [A * 0.55, cy + 0.15 * B];
  if (soft) {
    fx.shape(glow, {
      name: 'moon', pos: moon, size: 1.6, color: 'accent', color2: 'core', glow: 1, alpha: 0.32, p: { power: 1.7 },
      close: { alpha: fade(0, 1) },
    });
  }
  fx.shape(disc, {
    name: 'moon', pos: moon, size: 0.62, color: 'primary', color2: 'core', glow: 0.8, alpha: soft ? 0.8 : 1,
    p: { radius: 0.72, hole: -1, bloom: 0.5 }, close: { size: keys([0, 1], [0.6, 1], [1, 0]) },
  });
  fx.light({ name: 'moon', color: 'primary', intensity: 0.7, radius: 4 + A, pos: [moon[0], moon[1] - 1] });

  // ---- the flight line the mass follows round the tower, a thin band that trails it
  const lag = 1.1;
  fx.ribbon({
    name: 'flightLine',
    path: (s, u) => {
      const th = THETA0 + TAU * laps * u - (1 - s) * lag;
      return [A * Math.cos(th), cy + B * Math.sin(th)];
    },
    width: soft ? 0.1 : 0.13, taper: (s) => 0.25 + 0.75 * s, color: ['accent', 'primary'], alpha: soft ? 0.55 : 1, glow: 0.8,
    close: { size: keys([0, 1], [0.5, 0]), alpha: keys([0, 1], [0.5, 0]) },
  });

  // ---- bats pouring out of the battlements, rising to join the mass
  if (p.stream > 0) {
    fx.sprites({
      name: 'pour', sprite: 'spark', rate: 7 * p.stream * fx.intensity, life: [1, 1.5],
      from: { shape: 'box', w: 0.8, h: 0.12, at: [0, TOP + 0.05] }, dir: Math.PI / 2, spread: 0.7, speed: [1.6, 2.8], drag: 0.7,
      size: [0.035, 0.055], aspect: [2.2, 3.4], rot: 'velocity', sizeOver: keys([0, 0.4], [0.2, 1], [0.7, 1], [1, 0]),
      alphaOver: flat ? undefined : fade(0.1, 0.4), wobble: { amp: 0.25, freq: 1.4 },
      color: ['secondary', 'primary', 'secondary', 'accent'], glow: 0.7, close: { size: keys([0, 1], [0.35, 0]) },
    });
  }

  // ---- ash and torn feathers shaken loose by the wheel, drifting down
  if (p.feathers > 0) {
    fx.sprites({
      name: 'feathers', sprite: 'mote', rate: 5 * p.feathers * fx.intensity, life: [1.5, 3],
      from: { shape: 'box', w: 2 * A, h: 2 * B, at: [0, cy] }, speed: [0, 0.3], gravity: [0, 0.9], drag: 0.4,
      size: [0.035, 0.06], sizeOver: keys([0, 0.5], [0.15, 1], [0.8, 1], [1, 0]),
      alphaOver: flat ? undefined : fade(0.2, 0.4), wobble: { amp: 0.2, freq: 0.7 },
      color: ['secondary', 'accent', 'primary'], glow: 0.4, close: { size: keys([0, 1], [0.35, 0]) },
    });
  }

  // ---- the swarm itself: a rolling ball of bats that flattens into a ribbon at every turn and springs back
  fx.sim<Mass>({
    name: 'swarm',
    init: makeMass,
    step: () => {},
    draw: (m, pen, lt, io) => drawSwarm(m, pen, lt, io),
  });

  function drawSwarm(m: Mass, pen: Pen, lt: number, io: SimIo): void {
    const count = Math.min(MOST, Math.max(1, Math.round(p.flockSize * Math.sqrt(io.intensity) * io.density)));
    const tt = lt - PERIOD * Math.floor(lt / PERIOD);
    const th = THETA0 + (TAU * laps * tt) / PERIOD;
    const cx = A * Math.cos(th) + io.wind * 0.03;
    const cyy = cy + B * Math.sin(th);
    const heading = Math.atan2(B * Math.cos(th), -A * Math.sin(th));
    const ch = Math.cos(heading);
    const sh = Math.sin(heading);
    // How sharp the turn is: 1 at both ends of the oval, 0 along its straight run.
    const turn = ((1 + Math.cos(2 * th)) / 2) ** 1.5;
    // Springing back: the ribbon's width overshoots a little once the turn has passed.
    const back = Math.max(0, Math.sin(2 * th + 0.5)) * (1 - turn) * 0.12;
    const L = 1 + 0.8 * squash * turn;
    const W = Math.max(0.1, 1 - 0.78 * squash * turn + back * squash);
    const phi = (TAU * rolls * tt) / PERIOD;
    const cp = Math.cos(phi);
    const sp = Math.sin(phi);
    const scatter = io.stopped ? io.sinceStop : 0;
    const floorY = io.floor ? io.floor.y : -Infinity;
    const xs: number[] = [];
    const ys: number[] = [];
    for (let k = 0; k < count; k += 1) {
      const b = m.bats[k]!;
      const a = b.ux * cp + b.uz * sp;
      const z = -b.ux * sp + b.uz * cp;
      const wob = TAU * b.wobbles * tt / PERIOD + b.wphase;
      const la = (a + 0.08 * Math.sin(wob)) * bulk * L * b.bulk;
      const lb = (b.uy + 0.08 * Math.cos(wob)) * bulk * W * b.bulk;
      let x = cx + la * ch - lb * sh;
      let y = cyy + la * sh + lb * ch;
      m.depth[k] = z;
      // Leaving the tower on the first wheel: out of the battlements, arcing up to its place in the mass.
      const w = clamp01((lt - b.out) / FLIGHT);
      if (w < 1) {
        const e = ease.outCubic(w);
        x = b.mouth + (x - b.mouth) * e + Math.sin(w * Math.PI) * 0.35 * (b.r - 0.5);
        y = TOP + 0.05 + (y - TOP - 0.05) * e;
      }
      if (scatter > 0) {
        x = cx + (x - cx) * (1 + 0.7 * scatter) + 0.6 * scatter * (b.r - 0.5);
        y = cyy + (y - cyy) * (1 + 0.7 * scatter) + 1.0 * scatter;
      }
      xs[k] = x;
      ys[k] = y;
    }
    m.order.length = 0;
    for (let k = 0; k < count; k += 1) if (lt >= m.bats[k]!.out) m.order.push(k);
    // Far bats first, so near ones draw over them.
    m.order.sort((i, j) => (m.depth[i] ?? 0) - (m.depth[j] ?? 0) || i - j);
    const tilt = 0.3 * Math.sin(heading);
    for (const k of m.order) {
      const b = m.bats[k]!;
      const z = m.depth[k] ?? 0;
      const near = 0.5 + 0.5 * z;
      const grown = (0.82 + 0.36 * near) * (0.9 + 0.2 * b.r) * clamp01(0.35 + (lt - b.out) / 0.25);
      const s = span * grown * grow;
      const flap = Math.sin((TAU * b.beats * tt) / PERIOD + b.phase);
      // Wingbeats lift the bat a little: how much, the game's gravity decides.
      const x = xs[k]!;
      const y = Math.max(floorY, (ys[k] ?? 0) + 0.05 * io.gravity * flap * span / 0.42);
      const alpha = soft ? 0.5 + 0.5 * near : 1;
      const ang = 0.15 + 0.62 * flap;
      const hw = s * 0.42;
      const mark = {
        sprite: 'shard' as const, color: b.coat[0], alpha, glow: 0.6, rand: b.r, size: hw / chunk, aspect: s / hw,
      };
      pen.mark({ ...mark, x: x + Math.cos(tilt + ang) * s * 0.95, y: y + Math.sin(tilt + ang) * s * 0.95, rot: tilt + ang });
      pen.mark({ ...mark, x: x - Math.cos(tilt - ang) * s * 0.95, y: y + Math.sin(tilt - ang) * s * 0.95, rot: Math.PI - (tilt - ang) });
      pen.mark({ ...mark, color: b.coat[1], sprite: 'mote', x, y: y - s * 0.05, size: (s * 0.3) / chunk, aspect: 1, rot: 0 });
    }
  }

  fx.sound('whoosh', { loop: true, volume: calm ? 0.2 : 0.3, pitch: 0.7 });
}

export default defineEffect({
  id: 'shadow.vampires',
  title: 'Bat murmur',
  category: 'shadow',
  kind: 'flock',
  objects: ['tower', 'moon'],
  use: 'A swarm of bats pours from a stone tower and wheels over its battlements: play it at the foot of the tower and stop it when the night is over.',
  find: {
    en: ['bats', 'bat swarm', 'vampire', 'flock', 'murmuration', 'gothic night', 'haunted tower', 'castle', 'dracula', 'night sky'],
    zh: ['蝙蝠', '蝙蝠群', '吸血鬼', '哥特之夜', '城堡', '鸟群', '夜空'],
  },
  events: ['spawn.portal'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.2,
  extent: 4.8,
  center: [0, 1.3],
  extentMax: 8,
  params: {
    flockSize: { default: 32, min: 16, max: 140, about: 'How many bats are in the flock.' },
    turnRadius: { default: 2.4, min: 1.4, max: 4, about: 'Half the width of the wheel the flock flies over the tower, in units.' },
    ridgeHeight: { default: 0.5, min: 0.3, max: 2.2, about: 'How high the flock passes above the battlements at the lowest point of its wheel, in units.' },
    squash: { default: 1, min: 0, max: 1.5, about: 'How far the flock flattens into a thin ribbon at each turn before springing back; 0 keeps a plain rolling ball.' },
    bulk: { default: 0.9, min: 0.6, max: 1.4, about: 'Radius of the mass, in units: a tight knot or a loose cloud.' },
    wingSpan: { default: 1, min: 0.6, max: 1.8, about: 'Size of each bat: 0.6 small swifts, 1.8 big fruit bats.' },
    roll: { default: 2, min: 0, max: 5, about: 'Times the mass rolls over itself on each wheel, rounded to a whole number; 0 for no roll.' },
    laps: { default: 1, min: 1, max: 3, about: 'Wheels flown round the tower in each loop, rounded to a whole number: more is faster.' },
    stream: { default: 1, min: 0, max: 2.5, about: 'How many bats pour out of the battlements; 0 for none.' },
    feathers: { default: 1, min: 0, max: 3, about: 'How much ash and torn feather rains down from the wheel; 0 for none.' },
  },
  variants: {
    crimson: {
      about: 'A blood-red dusk: a thick, tight flock in deep reds.',
      colors: ['#c0142f', '#5c0a1f', '#ff6a4d', '#ffe3d6'], params: { flockSize: 100, bulk: 0.65 },
    },
    colony: {
      about: 'A whole colony: a vast loose cloud of small bats circling wide.',
      params: { flockSize: 140, bulk: 1.1, wingSpan: 0.7, turnRadius: 3.4, stream: 2 },
    },
    scouts: {
      about: 'A few big bats flying a lazy wide circle, with no pouring and no rolling.',
      params: { flockSize: 16, wingSpan: 1.7, turnRadius: 3.2, squash: 0.2, roll: 0, stream: 0 },
    },
    thread: {
      about: 'A tight thread: a small dense mass that flattens to a hair-thin ribbon at every turn.',
      params: { flockSize: 110, bulk: 0.6, squash: 1.5, roll: 4, feathers: 0 },
    },
    frenzy: {
      about: 'A frenzy: three fast wheels with a hard-rolling mass and a storm of feathers.',
      params: { laps: 3, roll: 5, feathers: 3, stream: 2 },
    },
    serpent: {
      about: 'A luminous emerald serpent: a tight, glowing coil of bats winding twice round the tower with a drifting shimmer.',
      colors: ['#34f5a0', '#0a6b55', '#e8ffe0', '#ffffff'],
      glow: 2.2, speed: 0.7,
      params: { flockSize: 140, bulk: 0.6, squash: 1.5, laps: 2, turnRadius: 1.7, ridgeHeight: 0.4, wingSpan: 0.85, feathers: 3, roll: 2 },
    },
  },
  build(fx) {
    build(fx, false);
  },
  // Reduced motion: the same wheel, but the mass keeps its shape, does not roll and flattens only slightly.
  reduced(fx) {
    build(fx, true);
  },
});
