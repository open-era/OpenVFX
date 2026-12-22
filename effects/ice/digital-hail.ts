import { clamp01, defineEffect, ease, Rng, TAU } from '../../core/index.ts';
import type { Fx, Pen, Role, SimIo } from '../../core/index.ts';

type Params = 'count' | 'area' | 'dropSize' | 'fallSpeed' | 'craterSize' | 'linger' | 'splash' | 'rimFrost';

/** Seconds the volley and its lingering craters play for. */
const DURATION = 2.6;
/** Fall distance in units from the top of the drop to the impact strip. */
const DROP = 2.1;
/** Base downward launch speed and gravity, both multiplied by the fallSpeed parameter. */
const V0 = 3.5;
const G0 = 20;
/** Latest start time of the staggered volley, in seconds. */
const STAGGER = 0.55;
/** Vertical reach of the impact scatter around the origin, in units. */
const STRIP = 0.27;
/** Seconds an expanding blocky frost ring takes after a strike. */
const RING_LIFE = 0.34;
/** Fixed simulation step, matching core/sim.ts. */
const STEP = 1 / 60;

interface PelletSeed {
  /** Spot on the impact strip where the pellet is aimed. */
  x: number;
  groundY: number;
  start: number;
  /** Half-width of the falling cube, in units. */
  size: number;
  rot: number;
  spin: number;
  /** Random 0..1 fixed per pellet. */
  r: number;
  /** Outer radius of the crater it leaves when it lands. */
  craterR: number;
}

interface Pellet {
  seed: PelletSeed;
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  launched: boolean;
  landed: boolean;
}

interface Crater {
  x: number;
  y: number;
  born: number;
  radius: number;
  /** Horizontal stretch of the crater ellipse, for the angled view of the ground. */
  asp: number;
  rot: number;
  r: number;
}

type ChipKind = 'shard' | 'bit';

interface Chip {
  kind: ChipKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  born: number;
  life: number;
  size: number;
  rot: number;
  spin: number;
  groundY: number;
  r: number;
  shade: number;
  bounces: number;
}

interface State {
  rng: Rng;
  t: number;
  pellets: Pellet[];
  craters: Crater[];
  chips: Chip[];
}

/** A repeatable pseudo-random 0..1 from two small numbers (never Math.random). */
function rnd(a: number, b: number): number {
  const v = Math.sin(a * 127.1 + b * 311.7 + 0.37) * 43758.5453;
  return v - Math.floor(v);
}

/**
 * Shared builder for the full and reduced-motion versions. One deterministic simulation is replayed by each named
 * part so pellets, craters, frost rings, shards and digital pixel bits all agree while staying separately stylable:
 * a switched-off part leaves the others drawing the same picture. The falling pellets and their landed craters use
 * real gravity and wind (io.gravity, io.wind), and the craters land where each pellet actually comes down.
 */
function make(fx: Fx<Params>, calm: boolean): void {
  const { count, area, dropSize, fallSpeed, craterSize, linger, splash, rimFrost } = fx.p;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const chunk = Math.max(0.5, fx.look.chunk);
  // Sim marks are always multiplied by the theme's chunk; scale back so craters read the same size everywhere,
  // with just a touch more weight in flat themes.
  const sizeAdj = (flat ? 1.07 : 1) / chunk;
  /** Mark size for a filled disc whose drawn radius is r units. */
  const discS = (r: number): number => (r / 0.86) * sizeAdj;
  /** Mark size for a square whose drawn half-width is w units. */
  const squareS = (w: number): number => (w / 0.7224) * sizeAdj;

  const kI = Math.sqrt(fx.intensity);
  const n = Math.max(1, Math.round(count * fx.intensity));
  const Rbase = craterSize * kI;
  const Pbase = 0.16 * dropSize * kI;

  // ---- Volley layout: one spot along the strip per pellet, landing order shuffled, all seeded from fx.rand.
  const simSeed = fx.rand.int(0x7fffffff);
  const order = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i -= 1) {
    const j = fx.rand.int(i + 1);
    const swap = order[i]!;
    order[i] = order[j]!;
    order[j] = swap;
  }
  const seeds: PelletSeed[] = [];
  const rows = n >= 14 ? 3 : n >= 4 ? 2 : 1;
  const cols = Math.ceil(n / rows);
  const colSpan = 2 * area * 0.82;
  for (let i = 0; i < n; i += 1) {
    const row = i % rows;
    const col = Math.floor(i / rows);
    const spacing = colSpan / Math.max(1, cols);
    // Two or three staggered rows read as a scatter of craters rather than one ruler-straight chain.
    const x = -area * 0.82 + (col + 0.5 + 0.5 * (row % 2) - 0.25) * spacing + fx.rand.range(-0.16, 0.16) * spacing;
    const rowY = rows === 1 ? 0 : -STRIP + (2 * STRIP * row) / (rows - 1);
    const groundY = rowY + fx.rand.range(-0.08, 0.08);
    const start = Math.max(0, (order[i]! / Math.max(1, n - 1)) * STAGGER + fx.rand.range(-0.02, 0.02));
    const size = Pbase * fx.rand.range(0.8, 1.18);
    const rot = fx.rand.angle();
    const spin = calm ? 0 : fx.rand.range(-2.6, 2.6);
    const r = fx.rand.next();
    const craterR = Rbase * fx.rand.range(0.84, 1.16);
    seeds.push({ x, groundY, start, size, rot, spin, r, craterR });
  }

  // Expected landing time of each pellet (gravity 1), used to time the sounds and the central shake.
  const fs = fallSpeed;
  const v0 = V0 * fs;
  const g1 = G0 * fs;
  const flight = (-v0 + Math.sqrt(v0 * v0 + 2 * g1 * DROP)) / g1;
  let firstLand = Infinity;
  const lands: number[] = [];
  for (const sd of seeds) {
    const land = sd.start + flight;
    lands.push(land);
    if (land < firstLand) firstLand = land;
  }

  const init = (): State => {
    const rng = new Rng(simSeed);
    return {
      rng,
      t: 0,
      craters: [],
      chips: [],
      pellets: seeds.map((sd) => ({
        seed: sd, x: sd.x, y: sd.groundY + DROP, vx: 0, vy: -v0, rot: sd.rot, launched: false, landed: false,
      })),
    };
  };

  const step = (s: State, dt: number, t: number, _rng: unknown, io: SimIo): void => {
    s.t = t + dt;
    const g = G0 * fs * io.gravity;
    const wind = io.wind;
    const dens = io.density;
    for (const p of s.pellets) {
      const sd = p.seed;
      if (!p.launched && t + 1e-9 >= sd.start) {
        p.launched = true;
        p.vx = 0;
        p.vy = -v0;
        p.x = sd.x;
        p.y = sd.groundY + DROP + p.vy * Math.max(0, t - sd.start);
        p.rot = sd.rot + sd.spin * Math.max(0, t - sd.start);
      }
      if (p.launched && !p.landed) {
        p.vx += wind * dt;
        p.vy -= g * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += sd.spin * dt;
        if (p.y <= sd.groundY) {
          p.y = sd.groundY;
          p.landed = true;
          const born = s.t;
          const cx = p.x;
          const cy = sd.groundY;
          s.craters.push({ x: cx, y: cy, born, radius: sd.craterR, asp: 1.1 + 0.12 * sd.r, rot: sd.r * TAU, r: s.rng.next() });

          // Ice splinters thrown up by the stone.
          const shardCount = Math.max(1, Math.round(splash * (0.75 + 0.5 * s.rng.next()) * io.intensity * dens));
          for (let i = 0; i < shardCount; i += 1) {
            const side = s.rng.sign();
            const ang = Math.PI * 0.5 + side * s.rng.range(0.18, 1.0);
            const spd = s.rng.range(1.1, 2.5) * (0.75 + 0.35 * dropSize);
            s.chips.push({
              kind: 'shard',
              x: cx + s.rng.range(-0.06, 0.06) * sd.craterR,
              y: cy + 0.05 * sd.craterR,
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd,
              born,
              life: s.rng.range(0.22, 0.4),
              size: sd.craterR * s.rng.range(0.12, 0.2),
              rot: s.rng.angle(),
              spin: calm ? 0 : s.rng.range(-9, 9),
              groundY: cy,
              r: s.rng.next(),
              shade: s.rng.next(),
              bounces: 0,
            });
          }
          // Digital pixel crumbs scattered from the pit.
          const bitCount = Math.max(1, Math.round(3 * io.intensity * dens));
          for (let i = 0; i < bitCount; i += 1) {
            const ang = Math.PI * 0.5 + s.rng.range(-1.25, 1.25);
            const spd = s.rng.range(0.9, 2.7) * (0.78 + 0.3 * dropSize);
            s.chips.push({
              kind: 'bit',
              x: cx + s.rng.range(-0.12, 0.12) * sd.craterR,
              y: cy + 0.06 * sd.craterR,
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd,
              born,
              life: s.rng.range(0.28, 0.54),
              size: sd.craterR * s.rng.range(0.08, 0.13),
              rot: s.rng.next() < 0.35 ? Math.PI / 4 : 0,
              spin: 0,
              groundY: cy,
              r: s.rng.next(),
              shade: s.rng.next(),
              bounces: 0,
            });
          }
        }
      }
    }
    for (let i = s.chips.length - 1; i >= 0; i -= 1) {
      const c = s.chips[i]!;
      c.vx += wind * dt;
      c.vy -= g * (c.kind === 'shard' ? 0.88 : 0.72) * dt;
      const drag = c.kind === 'shard' ? 2.0 : 1.1;
      c.vx *= 1 - Math.min(1, drag * dt);
      c.vy *= 1 - Math.min(1, drag * 0.35 * dt);
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.rot += c.spin * dt;
      const fy = io.floor ? Math.max(c.groundY, io.floor.y) : c.groundY;
      if (c.y <= fy && c.vy < 0) {
        c.y = fy;
        if (c.kind === 'shard' && c.bounces < 1) {
          c.vy = -c.vy * 0.32;
          c.vx *= 0.55;
          c.bounces += 1;
        } else {
          c.vy = 0;
          c.vx *= 0.7;
        }
      }
      if (s.t - c.born >= c.life) s.chips.splice(i, 1);
    }
  };

  // ---- Drawing helpers shared by the parts.
  const extrap = (s: State, lt: number): number => Math.max(0, Math.min(STEP, lt - s.t));

  // Keep frost rings and craters on space: 'ground' without m.z (core/sim.ts clips non-zero m.z in gl2 ortho2d).
  const drawRings = (s: State, pen: Pen, lt: number): void => {
    for (const c of s.craters) {
      const age = lt - c.born;
      if (age >= 0 && age < RING_LIFE) {
        const u = age / RING_LIFE;
        const fade = 1 - u;
        const rad = c.radius * (0.55 + 1.2 * ease.outCubic(u));
        const hw = c.radius * 0.14 * (flat ? Math.pow(fade, 0.55) : 0.55 + 0.45 * fade);
        if (hw > 0.004) {
          const al = flat ? 1 : Math.pow(fade, 0.8);
          for (let k = 0; k < 10; k += 1) {
            const a = c.rot + k * (TAU / 10) + 0.21;
            const color: Role = k % 2 === 0 ? 'core' : 'accent';
            pen.mark({
              x: c.x + Math.cos(a) * rad * c.asp,
              y: c.y + Math.sin(a) * rad,
              size: squareS(hw),
              sprite: 'square',
              color,
              alpha: al,
              rot: a,
              glow: 0.5,
              rand: c.r,
            });
          }
        }
      }
    }
  };

  const drawCraters = (s: State, pen: Pen, lt: number): void => {
    for (const c of s.craters) {
      const age = lt - c.born;
      if (age >= 0) {
        const life = Math.min(linger, Math.max(0.3, DURATION - c.born - 0.04));
        if (age <= life) {
          const u = age / life;
          const grow = clamp01(age / 0.075);
          const close = u < 0.76 ? 1 : clamp01((1 - u) / 0.24);
          const pop = 1 + 0.09 * Math.sin(Math.PI * grow);
          const R = c.radius * (0.4 + 0.6 * ease.outCubic(grow)) * pop * close;
          if (R > 0.004) {
            const x = c.x;
            const y = c.y;
            // Soft frosted bloom behind the pit, only in the soft themes (a flat theme has no see-through paint).
            if (soft) {
              pen.mark({ x, y, size: discS(R * 1.45), aspect: c.asp, sprite: 'glow', color: 'accent', alpha: 0.16 * close, glow: 1, rand: c.r });
            }
            // Frost cracks running out past the rim, under the rim so only their outer lengths show.
            for (let k = 0; k < 3; k += 1) {
              const a = c.rot + k * (TAU / 3) + (rnd(k + 51, c.r) - 0.5) * 0.6;
              const halfLen = R * (0.55 + 0.3 * rnd(k + 61, c.r));
              const dist = R * 0.94 + halfLen * 0.35;
              const hw = Math.max(0.012, R * 0.05);
              pen.mark({
                x: x + Math.cos(a) * dist * c.asp,
                y: y + Math.sin(a) * dist,
                size: hw * sizeAdj,
                aspect: halfLen / (hw * 1.15),
                sprite: 'streak',
                color: 'accent',
                alpha: 1,
                rot: a,
                glow: 0.15,
                rand: rnd(k, c.r),
              });
            }
            // Frost rim: a wide accent ice disc on the ground, flattened a little like an ellipse seen at an angle.
            pen.mark({ x, y, size: discS(R), aspect: c.asp, sprite: 'disc', color: 'accent', alpha: 1, glow: 0.05, rand: c.r });
            // Deep bowl cut into the rim, offset a touch up-left so the frost rim shows thickest below and to the right.
            pen.mark({
              x: x - R * 0.05,
              y: y + R * 0.04,
              size: discS(R * 0.7),
              aspect: c.asp,
              sprite: 'disc',
              color: 'secondary',
              alpha: 1,
              glow: 0,
              rand: c.r,
            });
            // Lit ice floor of the bowl, shifted towards the lower right inside the shadowed pit.
            pen.mark({
              x: x + R * 0.08,
              y: y - R * 0.07,
              size: discS(R * 0.44),
              aspect: c.asp,
              sprite: 'disc',
              color: 'primary',
              alpha: 1,
              glow: 0.1,
              rand: c.r,
            });
            // Ice crystals: a small cluster of axis-aligned data pixels glinting in the pit floor.
            const grid = [[-0.2, 0.11], [0.17, 0.13], [-0.1, -0.15], [0.22, -0.11]] as const;
            for (let k = 0; k < 4; k += 1) {
              const cell = grid[k]!;
              const hw = R * (0.075 + 0.035 * rnd(k + 3, c.r)) * (0.78 + 0.22 * Math.sin(age * 8 + k * 1.7 + c.r * 12));
              pen.mark({
                x: x + (cell[0] + (rnd(k + 9, c.r) - 0.5) * 0.07) * R * c.asp,
                y: y + (cell[1] + (rnd(k + 13, c.r) - 0.5) * 0.07) * R,
                size: squareS(Math.max(0.005, hw)),
                sprite: 'square',
                color: 'core',
                alpha: 1,
                rot: 0,
                glow: 0.65,
                rand: rnd(k + 5, c.r),
              });
            }
            // Digital frost teeth: chunky blocks studded round the rim, pushed out by rimFrost.
            for (let k = 0; k < 8; k += 1) {
              const a = c.rot + k * (TAU / 8) + (rnd(k + 21, c.r) - 0.5) * 0.32;
              const spike = rimFrost * (0.52 + 0.62 * rnd(k + 31, c.r));
              const rad = R * (0.84 + 0.16 * spike);
              const hw = R * (0.11 + 0.08 * rnd(k + 41, c.r)) * (0.55 + 0.45 * Math.min(1, spike * 1.2));
              const color: Role = k % 2 === 0 ? 'core' : 'primary';
              pen.mark({
                x: x + Math.cos(a) * rad * c.asp,
                y: y + Math.sin(a) * rad,
                size: squareS(Math.max(0.006, hw)),
                sprite: 'square',
                color,
                alpha: 1,
                rot: a,
                glow: 0.25,
                rand: rnd(k + 17, c.r),
              });
            }
          }
        }
      }
    }
  };

  const drawPellets = (s: State, pen: Pen, lt: number): void => {
    const since = extrap(s, lt);
    for (const p of s.pellets) {
      const sd = p.seed;
      const age = lt - sd.start;
      if ((p.launched || age >= 0) && !p.landed) {
        const x = p.x + p.vx * since;
        const y = p.y + p.vy * since;
        const grow = clamp01(Math.max(0, age) / 0.05);
        const hw = sd.size * (0.55 + 0.45 * ease.outCubic(grow)) * (calm ? 0.85 : 1);
        const rot = p.launched ? p.rot + sd.spin * since : sd.rot + sd.spin * Math.max(0, age);
        const vx = p.launched ? p.vx : 0;
        const vy = p.launched ? p.vy : -v0;

        // Pixel crumbs trailing up the fall line, shrinking away in the flat themes and fading in soft ones.
        for (let k = 0; k < 3; k += 1) {
          const back = 0.022 * (k + 1) * (calm ? 0.7 : 1);
          const tx = x - vx * back;
          const ty = y - vy * back;
          const fsz = hw * (k === 0 ? 0.62 : k === 1 ? 0.44 : 0.28);
          if (flat) {
            const keep = k === 0 ? 0.85 : k === 1 ? 0.6 : 0.38;
            pen.mark({ x: tx, y: ty, size: squareS(fsz * keep), sprite: 'square', color: 'accent', alpha: 1, glow: 0.2, rot, rand: sd.r });
          } else {
            const alpha = k === 0 ? 0.55 : k === 1 ? 0.34 : 0.18;
            pen.mark({ x: tx, y: ty, size: squareS(fsz), sprite: 'square', color: 'accent', alpha, glow: 0.35, rot, rand: sd.r });
          }
        }
        // The falling cube: a primary block with a pale core face and a tiny turned accent chip.
        pen.mark({ x, y, size: squareS(hw), sprite: 'square', color: 'primary', alpha: 1, glow: 0.3, rot, rand: sd.r });
        pen.mark({
          x: x - hw * 0.14,
          y: y + hw * 0.14,
          size: squareS(hw * 0.58),
          sprite: 'square',
          color: 'core',
          alpha: 1,
          glow: 0.5,
          rot,
          rand: sd.r,
        });
        pen.mark({
          x: x + hw * 0.42,
          y: y - hw * 0.38,
          size: squareS(Math.max(0.004, hw * 0.22)),
          sprite: 'square',
          color: 'accent',
          alpha: 1,
          glow: 0.45,
          rot: rot + 0.785,
          rand: sd.r,
        });
      }
    }
  };

  const drawChips = (kind: ChipKind) => (s: State, pen: Pen, lt: number): void => {
    const since = extrap(s, lt);
    for (const c of s.chips) {
      const age = lt - c.born;
      if (c.kind === kind && age >= 0 && age < c.life) {
        const u = age / c.life;
        const fade = 1 - u;
        const x = c.x + c.vx * since;
        const y = c.y + c.vy * since;
        const rot = c.rot + c.spin * since;
        if (kind === 'shard') {
          const sMul = flat ? Math.sqrt(fade) : 0.4 + 0.6 * fade;
          const alpha = flat ? 1 : Math.pow(fade, 1.1);
          const color: Role = c.shade < 0.4 ? 'accent' : c.shade < 0.75 ? 'primary' : 'core';
          pen.mark({
            x,
            y,
            size: c.size * sizeAdj * sMul,
            aspect: 1.35 + c.r * 0.55,
            sprite: 'shard',
            color,
            alpha,
            rot,
            glow: 0.25,
            rand: c.r,
          });
        } else {
          const sMul = flat ? 1 - u * u : 0.45 + 0.55 * fade;
          const alpha = flat ? 1 : fade;
          const color: Role = c.shade < 0.35 ? 'core' : c.shade < 0.7 ? 'accent' : 'primary';
          pen.mark({
            x,
            y,
            size: squareS(Math.max(0.004, c.size * sMul)),
            sprite: 'square',
            color,
            alpha,
            rot,
            glow: 0.55,
            rand: c.r,
          });
        }
      }
    }
  };

  // ---- Parts, drawn ground first: expanding frost rings under the craters, then the falling stones and debris.
  fx.sim<State>({ name: 'frostRings', space: 'ground', init, step: (s, dt, t, _rng, io) => step(s, dt, t, _rng, io), draw: (s, pen, lt) => drawRings(s, pen, lt) });
  fx.sim<State>({ name: 'craters', space: 'ground', init, step: (s, dt, t, _rng, io) => step(s, dt, t, _rng, io), draw: (s, pen, lt) => drawCraters(s, pen, lt) });
  fx.sim<State>({ name: 'pellets', init, step: (s, dt, t, _rng, io) => step(s, dt, t, _rng, io), draw: (s, pen, lt) => drawPellets(s, pen, lt) });
  fx.sim<State>({ name: 'shards', init, step: (s, dt, t, _rng, io) => step(s, dt, t, _rng, io), draw: (s, pen, lt) => drawChips('shard')(s, pen, lt) });
  fx.sim<State>({ name: 'bits', init, step: (s, dt, t, _rng, io) => step(s, dt, t, _rng, io), draw: (s, pen, lt) => drawChips('bit')(s, pen, lt) });

  // ---- Sound and feel: a crisp high clack for every stone, an icy shimmer at the onset, a light tremor at landfall.
  fx.sound('sparkle', { at: 0.02, pitch: 1.5, volume: 0.24 });
  for (let i = 0; i < seeds.length; i += 1) {
    const sd = seeds[i]!;
    fx.sound('hit', { at: lands[i]!, pitch: 1.35 + 0.7 * sd.r, volume: 0.17 + 0.07 * sd.r });
  }
  fx.feel({ at: Math.min(DURATION - 0.1, firstLand), shake: 0.06 * Math.min(1.6, fx.intensity) });
}

export default defineEffect({
  id: 'ice.digital-hail',
  title: 'Digital hail',
  category: 'ice',
  use: 'Play over a patch of ground when a volley of hard digital ice pellets falls and leaves frost-rimmed craters that linger and fade.',
  find: {
    en: [
      'digital hail',
      'hail craters',
      'ice pellets leaving craters',
      'frost-rimmed craters',
      'cyber hail',
      'data hail',
      'frozen impact craters',
      'hailstone impacts',
      'ice volley',
    ],
    zh: ['数字冰雹', '冰雹弹坑', '冰粒撞击留坑', '霜边冰坑', '数据冰雹', '冰坑', '冰粒', '冰雹轰击'],
  },
  events: ['hit.light'],
  timing: 'once',
  duration: DURATION,
  center: [0, 1.05],
  extent: 2.2,
  extentMax: 2.4,
  kind: 'drops',
  objects: [],
  params: {
    count: { default: 8, min: 5, max: 20, about: 'Number of digital ice pellets in the volley.' },
    area: { default: 1.75, min: 0.9, max: 2.15, about: 'Half-width of the strip of ground the volley strikes.' },
    dropSize: { default: 1, min: 0.6, max: 1.4, about: 'Size of each falling ice cube and the length of its pixel trail.' },
    fallSpeed: { default: 1, min: 0.65, max: 1.5, about: 'How fast the pellets plunge and how quickly the strikes come.' },
    craterSize: { default: 0.23, min: 0.18, max: 0.4, about: 'Outer radius of each frost-rimmed crater.' },
    linger: { default: 1.4, min: 0.5, max: 1.7, about: 'Seconds each crater stays before it shrinks away.' },
    splash: { default: 4, min: 1, max: 8, about: 'Ice splinters thrown up by each strike.' },
    rimFrost: { default: 1, min: 0.35, max: 1.3, about: 'How far the chunky frost teeth spread around each crater rim.' },
  },
  variants: {
    hailstorm: {
      about: 'A dense, fast volley of midsize pellets that packs the strip with frost craters and splinters.',
      params: { count: 18, area: 1.95, dropSize: 1.1, fallSpeed: 1.35, craterSize: 0.26, splash: 6, linger: 1.3, rimFrost: 1.15 },
      volume: 1.2,
    },
    sleet: {
      about: 'Fine quick sleet: many tiny pellets and small shallow craters that clear away fast.',
      params: { count: 20, area: 1.8, dropSize: 0.62, fallSpeed: 1.5, craterSize: 0.18, linger: 0.7, splash: 2, rimFrost: 0.55 },
      pitch: 1.35,
    },
    glacier: {
      about: 'A few heavy slow ice blocks that punch huge craters with wide frost crowns that linger.',
      params: { count: 6, area: 1.45, dropSize: 1.38, fallSpeed: 0.7, craterSize: 0.35, linger: 1.65, splash: 7, rimFrost: 1.3 },
      pitch: 0.7,
      glow: 1.1,
    },
    glitch: {
      about: 'Colour-split digital hail in electric cyan, magenta and acid yellow with square shards and fast craters.',
      colors: ['#00f0ff', '#ff2bd6', '#eaff5a'],
      params: { count: 14, fallSpeed: 1.5, craterSize: 0.27, linger: 0.85, rimFrost: 1.25, splash: 5 },
      shapes: { shard: 'square' },
      glow: 1.2,
      pitch: 1.25,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
