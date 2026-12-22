import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Pen, RngLike, SimIo } from '../../core/index.ts';
import { furTrimRow } from '../../shapes/fur-trim-roll-off.ts';

type Params =
  | 'span'
  | 'furLen'
  | 'depth'
  | 'rate'
  | 'dropSize'
  | 'rollTime'
  | 'fallSpeed'
  | 'curl'
  | 'splash';

const PERIOD = 3;
const RELEASE = 0.55;
const TOP_Y = 0.62;
const ROW_SEED = [0.13, 0.51, 0.87];
const ROW_N = [7, 6, 5];
const GOLDEN = 0.6180339887;
const SILVER = 0.7548776662;
const FALL_LIFE = 0.55;
const MAX_DROPS = 140;

const frac = (x: number): number => x - Math.floor(x);
const smooth = (a: number, b: number, x: number): number => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

interface Lock {
  xa: number;
  xb: number;
  topY: number;
  rowLen: number;
  z0: number;
  lenS: number;
  cell: number;
}

interface Row {
  n: number;
  seed: number;
  topY: number;
  rowLen: number;
  z: number;
  locks: Lock[];
}

interface Drop {
  stage: number;
  t: number;
  xa: number;
  xb: number;
  topY: number;
  rowLen: number;
  z0: number;
  v0: number;
  vEnd: number;
  wig: number;
  cell: number;
  r: number;
  formDur: number;
  rollDur: number;
  hangDur: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
}

interface SimState {
  drops: Drop[];
  acc: number;
}

function make(fx: Fx<Params>, calm: boolean): void {
  const { span, furLen, depth, rate, dropSize, rollTime, fallSpeed, curl, splash } = fx.p;
  const soft = fx.look.edge > 0.2;
  const M = span * 1.08;
  const tierStep = 0.04 + depth * 0.2;
  const lenF = [1 - 0.36 * (depth - 0.18), 1.0, 1 + 0.3 * (depth - 0.18)];
  const rows: Row[] = [];
  for (let r = 0; r < 3; r++) {
    const topY = TOP_Y;
    const rowLen = (furLen * lenF[r]!) / 0.94;
    const z = (r - 1) * depth;
    const n = ROW_N[r]!;
    const seed = ROW_SEED[r]!;
    const A = 1 - 1.8 / n;
    const locks: Lock[] = [];
    for (let i = 0; i < n; i++) {
      const h1 = frac((i + 1) * GOLDEN + seed * 0.37);
      const h2 = frac((i + 1) * SILVER + seed * 0.61);
      const ux0 = -A + (2 * A * (i + 0.5)) / n;
      const dir = ux0 >= 0 ? 1 : -1;
      const sweep = dir * (0.35 + 0.65 * h2);
      const len = 0.70 + 0.28 * h1;
      const hs1 = frac((i * 3 + 2) * GOLDEN + seed * 0.37);
      const lenS = len * (0.68 + 0.28 * hs1);
      locks.push({ xa: M * ux0, xb: M * curl * sweep, topY, rowLen, z0: z + 0.06, lenS, cell: (2 / n) * M });
    }
    rows.push({ n, seed, topY, rowLen, z, locks });
  }

  // 1. Three tiers of hung fur under one hem, the back tier shorter, the front one nearer and longest.
  const trimClose = { size: keys([0, 1], [0.28, 1], [1, 0]) };
  for (const row of rows) {
    fx.shape(furTrimRow, {
      name: 'furTrim',
      pos: [0, row.topY - row.rowLen * 0.5, row.z],
      size: [M / 0.94, (row.rowLen * 0.5) / 0.94],
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      glow: 0,
      p: { count: row.n, sway: curl, seed: row.seed },
      close: trimClose,
    });
  }

  // 2. Rain streaks falling onto the top of the trim, spread across its width and depth.
  fx.field({
    name: 'rain',
    sprite: 'mote',
    rate: rate * 3.0 * fx.intensity * (calm ? 0.45 : 1),
    life: [0.32, 0.5],
    from: { shape: 'box', w: span * 2.1, h: 0.04, at: [0, TOP_Y + 0.72] },
    flow: { strength: 0, scale: 1, scroll: 1, z: 0.8 + depth * 1.6 },
    dir: -Math.PI / 2,
    spread: 0.06,
    speed: [0.2, 0.6],
    gravity: 7.4,
    drag: 0,
    size: [0.032, 0.058],
    aspect: [2.6, 4.6],
    rot: -Math.PI / 2,
    sizeOver: keys([0, 0.2], [0.16, 1], [0.82, 1], [1, 0]),
    alphaOver: keys([0, 0], [0.14, 1], [0.78, 1], [1, 0]),
    color: ['core', 'accent', 'primary'],
    glow: soft ? 0.55 : 0.18,
  });

  // 3. Fine spray kicked up where the drops land on the top of the fur.
  fx.field({
    name: 'spray',
    sprite: 'mote',
    rate: splash * 8 * fx.intensity * (calm ? 0.35 : 1),
    life: [0.25, 0.5],
    from: { shape: 'box', w: span * 2.0, h: 0.16, at: [0, TOP_Y + tierStep * 0.1] },
    flow: { strength: 0, scale: 1, scroll: 1, z: 0.5 + depth },
    dir: Math.PI / 2,
    spread: 2.1,
    speed: [0.35, 0.75 + 0.16 * splash],
    gravity: 6.5,
    drag: 0.35,
    size: [0.024 + 0.005 * splash, 0.04 + 0.01 * splash],
    aspect: [1.1, 2.0],
    rot: 'velocity',
    sizeOver: keys([0, 0.4], [0.18, 1], [1, 0]),
    alphaOver: keys([0, 0.2], [0.14, 1], [0.72, 1], [1, 0]),
    color: ['core', 'accent', 'primary'],
    glow: soft ? 0.6 : 0.18,
  });

  // 4. Beads: each lands near the roots of a lock, gathers, rolls down along the strands to the tip and lets go.
  const calmSlow = calm ? 1.55 : 1;
  const xAt = (d: Drop, V: number): number =>
    d.xa + d.xb * V * V + d.cell * 0.14 * (1 - 0.45 * V) * Math.sin(V * 9.5 + d.wig);
  const yAt = (d: Drop, V: number): number => d.topY - d.rowLen * V;
  const zAt = (d: Drop, V: number): number => d.z0 + 0.09 * V * V;

  const spawn = (s: SimState, rng: RngLike): void => {
    const row = rows[rng.int(3)]!;
    const lock = row.locks[rng.int(row.n)]!;
    s.drops.push({
      stage: 0,
      t: 0,
      xa: lock.xa,
      xb: lock.xb,
      topY: lock.topY,
      rowLen: lock.rowLen,
      z0: lock.z0,
      v0: rng.range(0.025, 0.12),
      vEnd: lock.lenS * rng.range(0.93, 0.985),
      wig: rng.range(0, TAU),
      cell: lock.cell,
      r: dropSize * rng.range(0.82, 1.14),
      formDur: rng.range(0.06, 0.16) * (calm ? 1.4 : 1),
      rollDur: rollTime * rng.range(0.8, 1.25) * calmSlow,
      hangDur: rng.range(0.05, 0.13) * (calm ? 1.5 : 1),
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
    });
  };

  const step = (s: SimState, dt: number, t: number, rng: RngLike, io: SimIo): void => {
    if (!io.stopped) {
      const r = rate * io.intensity * io.density * (calm ? 0.55 : 1);
      s.acc += r * dt;
      let guard = 0;
      while (s.acc >= 1 && guard < 8) {
        s.acc -= 1;
        guard++;
        if (s.drops.length < MAX_DROPS) spawn(s, rng);
      }
      if (s.acc > 2) s.acc = 0;
    } else {
      s.acc = 0;
    }
    for (let k = s.drops.length - 1; k >= 0; k--) {
      const d = s.drops[k]!;
      d.t += dt;
      if (d.stage === 0) {
        if (d.t >= d.formDur) { d.stage = 1; d.t = 0; }
      } else if (d.stage === 1) {
        if (d.t >= d.rollDur) { d.stage = 2; d.t = 0; }
      } else if (d.stage === 2) {
        if (d.t >= d.hangDur) {
          d.stage = 3;
          d.t = 0;
          const V = d.vEnd;
          d.x = xAt(d, V);
          d.y = yAt(d, V) - d.r * 0.5;
          d.z = zAt(d, V);
          const rollV = (d.vEnd - d.v0) / d.rollDur;
          d.vx = (d.xb * 2 * V + d.cell * 0.12 * Math.cos(V * 9.5 + d.wig)) * rollV * 0.35;
          d.vy = -0.3;
        }
      } else if (d.stage === 3) {
        d.vy -= fallSpeed * io.gravity * dt;
        d.vx += io.wind * dt;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        const floor = io.floor;
        if (floor && d.vy < 0 && d.y - d.r * 0.3 <= floor.y) {
          d.y = floor.y + d.r * 0.35;
          if (floor.bounce > 0.05 && Math.abs(d.vy) > 0.7) {
            d.vy = -d.vy * floor.bounce * 0.5;
            d.vx *= 0.6;
          } else {
            d.stage = 4;
            d.t = 0;
            d.vx = 0;
            d.vy = 0;
            d.y = floor.y + d.r * 0.3;
          }
        }
        if (d.stage === 3 && d.t >= FALL_LIFE) d.stage = 5;
      } else if (d.stage === 4) {
        if (io.floor) d.y = io.floor.y + d.r * 0.3;
        if (d.t >= 0.22) d.stage = 5;
      }
      if (d.stage === 5) s.drops.splice(k, 1);
    }
  };

  const bead = (pen: Pen, x: number, y: number, z: number, r: number, aspect: number): void => {
    pen.mark({ x, y, z, size: r, sprite: 'mote', color: 'accent', aspect, rot: -Math.PI / 2, glow: soft ? 0.4 : 0.12 });
    pen.mark({ x: x - r * 0.3, y: y + r * 0.32, z: z + 0.03, size: r * 0.36, sprite: 'disc', color: 'core', aspect: 1.3, rot: 0.7, glow: soft ? 0.72 : 0.2 });
  };

  const draw = (s: SimState, pen: Pen, t: number, io: SimIo): void => {
    for (const d of s.drops) {
      if (d.stage === 0) {
        const V = d.v0;
        const e = ease.outCubic(clamp01(d.t / d.formDur));
        bead(pen, xAt(d, V), yAt(d, V), zAt(d, V), d.r * (0.3 + 0.7 * e), 1.15);
      } else if (d.stage === 1) {
        const u = clamp01(d.t / d.rollDur);
        const V = d.v0 + (d.vEnd - d.v0) * (0.38 * u + 0.62 * u * u);
        const speed = ((d.vEnd - d.v0) * (0.38 + 1.24 * u)) / d.rollDur;
        const stretch = 1.0 + Math.min(0.45, speed * 0.22);
        bead(pen, xAt(d, V), yAt(d, V), zAt(d, V), d.r * (0.92 + 0.08 * Math.min(1, u * 4)), 1.12 * stretch);
        if (V - d.v0 > 0.07) {
          const V1 = V - 0.055;
          pen.mark({ x: xAt(d, V1), y: yAt(d, V1), z: zAt(d, V1), size: d.r * 0.42, sprite: 'mote', color: 'secondary', aspect: 1.4, rot: -Math.PI / 2, glow: 0 });
          if (V - d.v0 > 0.15) {
            const V2 = V - 0.11;
            pen.mark({ x: xAt(d, V2), y: yAt(d, V2), z: zAt(d, V2), size: d.r * 0.26, sprite: 'mote', color: 'secondary', aspect: 1.5, rot: -Math.PI / 2, glow: 0 });
          }
        }
      } else if (d.stage === 2) {
        const e = clamp01(d.t / d.hangDur);
        const V = d.vEnd;
        const x = xAt(d, V);
        const y = yAt(d, V);
        const z = zAt(d, V);
        const r = d.r * (1 + 0.14 * e);
        const aspect = 1.15 + 0.9 * e;
        pen.mark({ x, y: y - r * 0.2, z, size: r * (0.55 - 0.22 * e), sprite: 'mote', color: 'accent', aspect: 1.8 + 1.1 * e, rot: -Math.PI / 2, glow: soft ? 0.36 : 0.1 });
        bead(pen, x, y - r * (aspect - 1) * 0.52, z, r, aspect);
      } else if (d.stage === 3) {
        const u = clamp01(d.t / FALL_LIFE);
        const speedY = Math.abs(d.vy);
        const aspect = 1.1 + Math.min(1.5, speedY * 0.24);
        const shrink = 1 - smooth(0.72, 0.98, u);
        const r = d.r * shrink * (1 - 0.1 * (aspect - 1));
        const floor = io.floor;
        const y = floor ? Math.max(d.y, floor.y + r * 0.5) : d.y;
        if (r > 0.004) bead(pen, d.x, y, d.z, r, aspect);
      } else if (d.stage === 4) {
        const floor = io.floor;
        if (floor) {
          const u = clamp01(d.t / 0.22);
          const r = d.r * (0.82 - 0.78 * u);
          if (r > 0.004) pen.mark({ x: d.x, y: floor.y + r * 0.4, z: d.z, size: r, sprite: 'mote', color: 'accent', aspect: 1, glow: soft ? 0.36 : 0.1 });
        }
      }
    }
  };

  fx.sim<SimState>({
    name: 'drops',
    facing: 'upright',
    init: () => ({ drops: [], acc: 0 }),
    step,
    draw,
  });

  fx.sound('rain', { loop: true, volume: calm ? 0.22 : 0.3, pitch: 0.92 });
}

export default defineEffect<Params>({
  id: 'water.fur-trim-roll-off',
  title: 'Raindrops rolling off fur trim',
  category: 'water',
  use: 'Place on a fur-trimmed hem or collar in the rain to show drops landing on the hairs, rolling down the locks and dripping off the tips.',
  find: {
    en: ['raindrops rolling off fur trim', 'rain running down a fur hem', 'wet fur trim dripping', 'drops sliding off fur locks', 'rain beading on a fur collar'],
    zh: ['雨滴从毛边滚落', '毛边滴雨', '毛发上的雨珠滚落', '湿润毛边滴水'],
  },
  events: ['weather.rain', 'weather.storm'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.2,
  extent: 1.9,
  center: [0, 0.02],
  extentMax: 2.85,
  kind: 'drops',
  objects: ['furTrim'],
  elemental: true,
  params: {
    span: { default: 1.45, min: 1.0, max: 1.95, about: 'Half width of the fur trim, in units.' },
    furLen: { default: 0.95, min: 0.65, max: 1.25, about: 'Hanging length of the fur locks, in units.' },
    depth: { default: 0.5, min: 0.18, max: 0.8, about: 'Front-to-back thickness of the trim and how far its tiers step apart.' },
    rate: { default: 12, min: 5, max: 26, about: 'Raindrops that land and start rolling down the fur per second.' },
    dropSize: { default: 0.11, min: 0.06, max: 0.15, about: 'Radius of the largest rolling bead, in units.' },
    rollTime: { default: 0.6, min: 0.32, max: 0.95, about: 'Seconds a bead takes to roll from the roots to a lock tip.' },
    fallSpeed: { default: 7, min: 4, max: 11, about: 'Downward acceleration of a drip once it lets go, in units per second squared.' },
    curl: { default: 0.14, min: 0, max: 0.26, about: 'How far the lock tips swing sideways, 0 for straight hanging locks.' },
    splash: { default: 2.2, min: 0.5, max: 5, about: 'Size and pace of the fine spray kicked up where drops land on the fur.' },
  },
  variants: {
    downpour: {
      about: 'A dense cold shower hammers the trim and sends fat beads racing down and long drips falling.',
      colors: ['#5b8fd6', '#1c2f5c', '#c6efff'],
      speed: 1.12,
      params: { rate: 26, dropSize: 0.145, rollTime: 0.4, fallSpeed: 10, splash: 4.6 },
    },
    drizzle: {
      about: 'A light drizzle leaves tiny beads that gather slowly and trickle off the trim in a pale mist.',
      colors: ['#9fc7c9', '#3d5763', '#e8ffff'],
      speed: 0.85,
      params: { rate: 5, dropSize: 0.065, rollTime: 0.95, fallSpeed: 4.5, splash: 0.6 },
    },
    shaggyCollar: {
      about: 'A deep warm shaggy collar hangs in thick tiers and sheds big slow beads in a few long drips.',
      colors: ['#c07a3e', '#4a2718', '#ffd99a'],
      params: { span: 1.9, furLen: 1.24, depth: 0.78, rate: 9, dropSize: 0.135, rollTime: 0.9, fallSpeed: 6, curl: 0.24, splash: 1.4 },
    },
    afterRain: {
      about: 'The rain has stopped and only the beads caught in the fur are left to roll out and drip away.',
      parts: { rain: { off: true } },
      speed: 0.86,
      params: { rate: 7, rollTime: 0.85, splash: 0.8, dropSize: 0.11 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
