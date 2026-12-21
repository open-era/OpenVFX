import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx, Role, Sprite } from '../../core/index.ts';
import { groundDust, stoneSlab } from '../../shapes/ambient-breadcrumbs-off-slab.ts';

type Param = 'count' | 'size' | 'length' | 'thick' | 'depth' | 'roll' | 'hop' | 'spin' | 'stagger' | 'dust';

// One fixed orthographic camera turns the 3D design onto the effect's upright plane: x right, y up, z away.
// A point (x, y, z) lands at (x + YAW_S * z, PITCH_C * y + PITCH_S * z); the slab shape draws in the same camera.
const PITCH_C = 0.94;
const PITCH_S = 0.34;
const YAW_S = 0.42;
const GRAVITY = 10.5;

type Crumb = {
  wx: number; wy: number; wz: number;
  vx: number; vy: number; vmax: number; acc: number;
  r: number; aspect: number;
  angle: number; spin: number;
  start: number; end: number;
  onSlab: boolean; resting: boolean;
  color: Role; sprite: Sprite;
};

type Kind = {
  name: string;
  amount: number;
  scale: number;
  sprite: Sprite;
  colors: readonly Role[];
  aspect: readonly [number, number];
};

type Slab = { L: number; H: number; D: number; roll: number; hop: number; spin: number; stagger: number; size: number };

function crumbLayer(fx: Fx<Param>, calm: boolean, kind: Kind, slab: Slab, soft: boolean) {
  const sizeMul = (1 + 0.45 * fx.look.edge) * (calm ? 1.22 : 1);
  const motion = calm ? 0.55 : 1;
  const duration = fx.duration;
  fx.sim<Crumb[]>({
    name: kind.name,
    init: () => [],
    step(bits, dt, t, rng, io) {
      if (!bits.length) {
        const n = Math.max(1, Math.round(kind.amount * fx.p.count * io.density * io.intensity));
        for (let i = 0; i < n; i++) {
          const r = slab.size * kind.scale * sizeMul * rng.range(0.68, 1);
          const wz = rng.range(-0.5, 0.5) * Math.max(0.05, slab.D - 2 * r);
          const lip = slab.roll * motion * rng.range(0.82, 1.08);
          const v0 = lip * rng.range(0.5, 0.78);
          const dist = Math.min(slab.L - r - 0.06, rng.range(0.28, 0.56) * slab.L);
          const wx0 = -Math.max(r + 0.06, dist);
          const acc = (lip * lip - v0 * v0) / (2 * -wx0);
          bits.push({
            wx: wx0, wy: slab.H + r, wz, vx: v0, vy: 0, vmax: lip, acc,
            r, aspect: rng.range(kind.aspect[0], kind.aspect[1]),
            angle: rng.angle(), spin: -Math.abs(slab.spin * motion * rng.range(0.65, 1.15)),
            start: rng.range(0, slab.stagger) + rng.range(0, 0.05),
            end: duration - rng.range(0.03, 0.09),
            onSlab: true, resting: false,
            color: kind.colors[i % kind.colors.length] ?? 'primary',
            sprite: kind.sprite,
          });
        }
      }
      const floor = io.floor?.y ?? 0;
      const bounce = io.floor?.bounce ?? slab.hop * motion;
      const friction = io.floor?.friction ?? 0.34;
      for (const c of bits) {
        if (t < c.start) {
          // Still sitting on the slab, not loose yet.
        } else if (c.onSlab) {
          c.vx = Math.min(c.vmax, c.vx + (c.acc + io.wind) * dt);
          c.wx += c.vx * dt;
          c.wy = slab.H + c.r;
          c.angle += c.spin * dt;
          if (c.wx >= 0) {
            c.wx = 0;
            c.onSlab = false;
            c.vy = -0.2;
          }
        } else if (c.resting) {
          // Friction wins over the breeze: the crumb creeps to a stop unless a game's wind is strong.
          c.vx = (c.vx + io.wind * 0.6 * dt) * Math.exp(-6.5 * dt);
          if (Math.abs(io.wind) < 0.2 && Math.abs(c.vx) < 0.05) c.vx = 0;
          c.wx += c.vx * dt;
          c.spin *= Math.exp(-9 * dt);
          c.angle += c.spin * dt;
          c.wy = floor + c.r;
        } else {
          c.vx = (c.vx + io.wind * dt) * Math.exp(-0.26 * dt);
          c.vy -= GRAVITY * io.gravity * dt;
          c.wx += c.vx * dt;
          c.wy += c.vy * dt;
          c.angle += c.spin * dt;
          if (c.wy <= floor + c.r && c.vy < 0) {
            const impact = -c.vy;
            c.wy = floor + c.r;
            const up = impact * bounce;
            c.vx *= 1 - friction;
            c.spin *= -0.55;
            if (up < 0.75 * motion) {
              c.vy = 0;
              c.resting = true;
            } else {
              c.vy = up;
            }
          }
        }
      }
    },
    draw(bits, pen, t) {
      for (const c of bits) {
        const rNow = c.r * clamp01((c.end - t) / 0.2);
        if (t >= c.start && rNow > 0.004) {
          // The sim runs in the slab's own 3D frame (wx right, wy up, wz away); the mark is placed where our fixed
          // orthographic camera projects it onto the effect plane.
          pen.mark({
            x: c.wx + YAW_S * c.wz,
            y: PITCH_C * (c.wy - (c.r - rNow)) + PITCH_S * c.wz,
            size: rNow, sprite: c.sprite,
            aspect: c.aspect, rot: c.angle, color: c.color, glow: soft ? 0.12 : 0,
          });
        }
      }
    },
  });
}

function roll(fx: Fx<Param>, calm: boolean) {
  const { size, length, thick, depth, roll: rollSpeed, hop, spin, stagger, dust } = fx.p;
  const soft = fx.look.edge > 0.2;
  const motion = calm ? 0.55 : 1;
  const grain = fx.rand.range(0, 12);
  const Hh = PITCH_C * 0.5 * thick + PITCH_S * 0.5 * depth;
  const W = 0.5 * length + YAW_S * 0.5 * depth;
  // A margin inside the slab's quad, so its soft edge is never cut by the edge of the quad.
  const margin = 1.12;
  const quadH = Hh * margin;

  // 1. The floor: the slab's shadow and the dusty landing patch lie flat on the ground.
  fx.shape(groundDust, {
    name: 'slab', space: 'ground', pos: [-0.5 * length, 0], size: [0.5 * length + 0.34, 0.5 * depth + 0.26],
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
    alpha: keys([0, 0], [0.07, 0.36], [0.9, 0.36], [1, 0]), p: { ragged: 0.32 },
  });
  fx.shape(groundDust, {
    name: 'ground', space: 'ground', at: 0.4, pos: u => [0.24 + 0.86 * ease.outCubic(u), 0],
    size: [u => 0.18 + 0.95 * ease.outCubic(u), u => 0.1 + 0.25 * ease.outCubic(u)],
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
    alpha: keys([0, 0], [0.14, 0.44], [0.8, 0.36], [1, 0]), p: { ragged: 0.45 },
  });

  // 2. The thick stone slab in three-quarter view.
  fx.shape(stoneSlab, {
    name: 'slab', pos: [-0.5 * length, PITCH_C * 0.5 * thick], size: [W * margin, quadH],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    alpha: keys([0, 0], [0.045, 1], [0.92, 1], [1, 0]),
    p: {
      hx: 0.5 * length / quadH, hy: PITCH_C * 0.5 * thick / quadH,
      sx: YAW_S * 0.5 * depth / quadH, sy: PITCH_S * 0.5 * depth / quadH, grain,
    },
  });

  // 3. The crumbs tumble off the lip, bounce on the floor and settle in place, each at its own depth.
  const kinds: readonly Kind[] = [
    { name: 'chunks', amount: 0.3, scale: 1, sprite: 'shard', colors: ['accent', 'core', 'secondary'], aspect: [0.92, 1.28] },
    { name: 'flakes', amount: 0.62, scale: 0.74, sprite: 'shard', colors: ['core', 'accent', 'primary'], aspect: [1.32, 1.85] },
    { name: 'grains', amount: 1.5, scale: 0.44, sprite: 'disc', colors: ['core', 'primary', 'accent'], aspect: [0.9, 1.2] },
  ];
  const slab: Slab = { L: length, H: thick, D: depth, roll: rollSpeed, hop, spin, stagger, size };
  for (const kind of kinds) crumbLayer(fx, calm, kind, slab, soft);

  // 4. Flour dust lifts where the crumbs roll off and land, streaming in depth from a volume.
  fx.field({
    name: 'dust',
    sprite: soft ? 'mote' : 'puff',
    at: 0.14,
    emit: 1.15,
    count: Math.max(2, Math.round(32 * dust * fx.intensity)),
    from: { shape: 'box', at: [0.72, 0.06], w: Math.min(1.8, length * 0.95), h: 0.1 },
    from3d: { shape: 'box', at: [0.72, 0.06, 0], w: Math.min(1.8, length * 0.95), h: 0.1, d: depth * 0.72 },
    dir: Math.PI / 2,
    spread: 1.9,
    speed: [0.28 * motion, 0.95 * motion],
    gravity: 0.85,
    drag: 2,
    life: [0.45, 0.95],
    size: [size * 0.42, size * 0.86],
    sizeOver: keys([0, 0.35], [0.18, 1], [0.55, 0.95], [1, 0.25]),
    alphaOver: keys([0, 0], [0.12, 1], [0.52, 0.82], [1, 0]),
    rot: [0, 6.28],
    spin: [-1.6, 1.6],
    color: ['core', 'accent', 'primary'],
    glow: soft ? 0.3 : 0,
  });

  // 5. Sound: a quiet roll, a few crumbs landing and the last ones settling.
  fx.sound('whoosh', { at: 0.06, pitch: 1.36, volume: 0.16 });
  fx.sound('pop', { at: 0.62 + stagger * 0.7, pitch: 1.6, volume: 0.18 });
  fx.sound('tick', { at: 0.72 + stagger * 0.85, pitch: 1.8, volume: 0.24 });
  fx.sound('tick', { at: 1.05 + stagger * 0.8, pitch: 2.15, volume: 0.15 });
}

export default defineEffect({
  id: 'ambient.breadcrumbs-off-slab',
  title: 'Breadcrumbs rolling off a stone slab',
  category: 'ambient',
  use: 'Place at the lip of a thick stone slab when breadcrumbs roll off its top, drop to the floor and bounce to rest.',
  find: {
    en: [
      'breadcrumbs rolling off a thick stone slab',
      'crumbs tumbling off slab and settling',
      'bread crust crumbs bouncing to rest',
      'crumbs rolling over a stone board edge',
      'loose crumbs drop and bounce on the floor',
    ],
    zh: ['面包屑从厚石板滚落', '碎屑滚下石板后弹跳落定', '面包屑滚落弹跳'],
  },
  events: ['hit.light'],
  timing: 'once',
  duration: 3.1,
  extent: 2,
  extentMax: 2.6,
  center: [0.04, 0.35],
  kind: 'debris',
  objects: ['slab'],
  params: {
    count: { default: 14, min: 6, max: 26, about: 'Crumbs that roll off the slab, with chunks, flakes and grains in proportion.' },
    size: { default: 0.115, min: 0.08, max: 0.155, about: 'Radius of the largest crumb in units.' },
    length: { default: 1.7, min: 1.25, max: 1.95, about: 'Length of the stone slab.' },
    thick: { default: 0.62, min: 0.42, max: 0.74, about: 'Thickness of the stone slab in units.' },
    depth: { default: 0.82, min: 0.58, max: 0.98, about: 'Depth of the slab, how far the crumbs spread in space.' },
    roll: { default: 2, min: 1.7, max: 2.7, about: 'Speed at which crumbs roll off the lip in units per second.' },
    hop: { default: 0.5, min: 0.26, max: 0.58, about: 'Fraction of the landing speed kept on each bounce.' },
    spin: { default: 10, min: 3, max: 18, about: 'Tumbling speed of a crumb in radians per second.' },
    stagger: { default: 0.42, min: 0.12, max: 0.46, about: 'Seconds over which the crumbs start rolling.' },
    dust: { default: 0.65, min: 0.25, max: 1.15, about: 'Amount of flour dust kicked up where the crumbs land.' },
  },
  variants: {
    crust: {
      about: 'Fewer, bigger toasted crusts roll slowly off a dark slab.',
      colors: ['#c9853b', '#6a3a1b', '#f4c678', '#fff0d2'],
      params: { count: 10, size: 0.132, roll: 1.78, hop: 0.4, dust: 0.35, spin: 7, stagger: 0.46 },
    },
    crumbs: {
      about: 'Many small pale breadcrumbs scatter wide and bounce lightly across the floor.',
      colors: ['#f4dfb4', '#b58f60', '#fff5dd', '#fffdf5'],
      params: { count: 26, size: 0.083, roll: 2.6, hop: 0.56, spin: 15, stagger: 0.16, dust: 1.05 },
    },
    brisk: {
      about: 'A quick hard tumble sends golden crumbs skipping far across the floor.',
      colors: ['#e6b25e', '#8c5a2c', '#ffe29a', '#fff4d4'],
      speed: 1.2,
      params: { count: 18, size: 0.12, roll: 2.65, hop: 0.58, spin: 18, stagger: 0.14 },
    },
    bare: {
      about: 'Only the tumbling crumbs and their dust, for a game that draws its own slab.',
      objects: false,
      params: { count: 16, roll: 2.2, dust: 0.8 },
    },
  },
  build(fx) { roll(fx, false); },
  reduced(fx) { roll(fx, true); },
});
