import { clamp01, defineEffect, ease, fall } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { shellBasket, shellHeap, shellSlide } from '../../shapes/shell-basket-slide.ts';

type Param = 'shells' | 'size' | 'speed' | 'pour' | 'spread' | 'bounce' | 'mound' | 'glints' | 'weave';

const DURATION = 2.9;
const EXIT_START = 2.28;
const EXIT_END = 2.84;
const GRAV = 11.0;
const TOP_Y = 2.04;
const SPLIT_Y = 0.98;
const LIP_X = 0.96;
const LIP_Y = 0.62;
const CATCH_Y = -0.11;
const GROUND_Y = -1.0;
const BASKET_X = 1.14;
const BASKET_Y = -0.488;
const BASKET_W = 0.92;
const BASKET_H = 0.64;
const RIM_HALF = 0.70;
const TRUNK_LEN = TOP_Y - SPLIT_Y;
const B1X = -0.58;
const B1Y = 0.92;
const B2X = -LIP_X;
const B2Y = LIP_Y;

const smooth = ease.smooth;

/** Point of the curved fork branch for one side (-1 left, +1 right) at parameter b 0..1. */
function branchAt(side: number, b: number): [number, number] {
  const s = -side;
  const u = 1 - b;
  return [s * (2 * u * b * B1X + b * b * B2X), u * u * SPLIT_Y + 2 * u * b * B1Y + b * b * B2Y];
}

/** Tangent of the fork branch (not normalised). */
function branchTan(side: number, b: number): [number, number] {
  const s = -side;
  const u = 1 - b;
  return [s * 2 * (u * B1X + b * (B2X - B1X)), 2 * (u * (B1Y - SPLIT_Y) + b * (B2Y - B1Y))];
}

/** Half-length of the curved branch chute, sampled once from its geometry. */
const BRANCH_LEN = (() => {
  let len = 0;
  let px = 0;
  let py = SPLIT_Y;
  for (let i = 1; i <= 24; i += 1) {
    const [x, y] = branchAt(1, i / 24);
    len += Math.hypot(x - px, y - py);
    px = x;
    py = y;
  }
  return len;
})();

/** Half-width of the flared hopper trunk at world height y. */
function trunkHw(y: number): number {
  const t = clamp01((y - SPLIT_Y) / (TOP_Y - SPLIT_Y));
  return 0.235 + (0.44 - 0.235) * t * t * (3 - 2 * t);
}

/** Everything a shell needs for its slide, spill, landing and settle, chosen once from the seed. */
interface ShellPlan {
  index: number;
  side: number;
  lane: number;
  spread: number;
  r: number;
  start: number;
  speed: number;
  tilt: number;
  phase: number;
  spin0: number;
  wobble: number;
  vx0: number;
  vy0: number;
  lipX: number;
  lipY: number;
  lipRot: number;
  role: Role;
  slit: Role;
  bounce: number;
  floor: number;
  catchTime: number;
  catchX: number;
  caught: boolean;
}

interface ShellState extends ShellPlan {
  stage: number;
  x: number;
  y: number;
  rot: number;
  vx: number;
  vy: number;
  spin: number;
  tCatch: number;
  tGround: number;
}

function buildPlan(fx: Fx<Param>, calm: boolean): ShellPlan[] {
  const { shells, size, speed: speedP, pour: pourP, spread, bounce } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const speed = calm ? speedP * 0.72 : speedP;
  const pour = calm ? pourP * 0.6 : pourP;
  const t0 = calm ? 0.06 : 0.08;
  const gEff = GRAV * fx.look.gravity;
  const wind = fx.look.wind;
  const n = Math.max(3, Math.min(36, Math.round(shells * fx.intensity)));
  const tauSlide = TRUNK_LEN / speed + BRANCH_LEN / speed;
  const roles: Role[] = ['primary', 'accent', 'secondary', 'primary', 'accent', 'secondary'];
  const list: ShellPlan[] = [];
  for (let i = 0; i < n; i += 1) {
    const side = i % 2 === 0 ? -1 : 1;
    const r = size * k * fx.rand.range(0.86, 1.12);
    const start = t0 + pour * (i / Math.max(1, n - 1)) + fx.rand.range(-0.012, 0.012);
    const lane = fx.rand.range(-1, 1);
    const jitter = fx.rand.range(0.88, 1.12);
    const tilt = fx.rand.range(-0.4, 0.4);
    const phase = fx.rand.range(0, Math.PI * 2);
    const spin0 = fx.rand.range(-5.5, 5.5) * (calm ? 0.2 : 1);
    const [bx, by] = branchAt(side, 1);
    const [tx, ty] = branchTan(side, 1);
    const tl = Math.hypot(tx, ty) || 1;
    const nx = -ty / tl;
    const ny = tx / tl;
    const off = lane * spread * Math.max(0, 0.175 - r);
    const lipX = bx + nx * off;
    const lipY = by + ny * off;
    const vx0 = side * speed * 0.46 * jitter + side * lane * spread * 0.16;
    const vy0 = -speed * 0.42 * jitter;
    let catchTime = Infinity;
    let catchX = 0;
    let caught = false;
    if (gEff > 0.05 && lipY > CATCH_Y) {
      const v = -vy0;
      const ta = (-v + Math.sqrt(v * v + 2 * gEff * (lipY - CATCH_Y))) / gEff;
      if (ta > 0 && Number.isFinite(ta)) {
        const xa = lipX + vx0 * ta + 0.5 * wind * ta * ta;
        if (Math.abs(xa - side * BASKET_X) <= RIM_HALF) {
          caught = true;
          catchX = xa;
          catchTime = start + tauSlide + ta;
        }
      }
    }
    const role = roles[i % roles.length] as Role;
    const slit: Role = role === 'secondary' ? 'primary' : 'secondary';
    list.push({
      index: i, side, lane, spread, r, start, speed, tilt, phase, spin0, wobble: calm ? 0.25 : 1,
      vx0, vy0, lipX, lipY, lipRot: Math.atan2(ty, tx) + tilt, role, slit,
      bounce: calm ? Math.min(0.13, bounce) : bounce,
      floor: CATCH_Y - 0.055 - fx.rand.range(-0.015, 0.05),
      catchTime, catchX, caught,
    });
  }
  return list;
}

/** Shared builder so the standard and calm (reduced-motion) versions stay aligned. */
function make(fx: Fx<Param>, calm: boolean): void {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const plan = buildPlan(fx, calm);
  const shells = plan;
  const n = Math.max(1, shells.length);
  const leftCatches = shells.filter((s) => s.caught && s.side < 0).map((s) => s.catchTime).sort((a, b) => a - b);
  const rightCatches = shells.filter((s) => s.caught && s.side > 0).map((s) => s.catchTime).sort((a, b) => a - b);

  const tOf = (u: number) => u * DURATION;
  const outro = (t: number) => 1 - smooth(clamp01((t - EXIT_START) / (EXIT_END - EXIT_START)));
  const life = (t: number) => ease.outCubic(clamp01(t / 0.1)) * outro(t);
  const rockK = calm ? 0.32 : 1;
  const rock = (t: number, hits: number[]) => {
    let ang = 0;
    let dip = 0;
    for (const h of hits) {
      const dt = t - h;
      if (dt > 0 && dt < 1.4) {
        ang += Math.exp(-6.0 * dt) * Math.sin(15.0 * dt);
        dip += Math.exp(-8.5 * dt) * (1 - Math.cos(12.0 * dt)) * 0.5;
      }
    }
    return { ang, dip };
  };

  // 1. The wooden fork slide the shells run down.
  fx.shape(shellSlide, {
    name: 'slide',
    pos: [0, 1.0],
    size: (u: number) => 1.5 * life(tOf(u)),
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: 0.2,
  });

  const pileFill = (t: number): number => {
    let acc = 0;
    for (const s of shells) {
      if (s.caught) acc += smooth(clamp01((t - s.catchTime - 0.07) / 0.26));
    }
    return clamp01(acc / n);
  };

  // 2 & 3. The two woven baskets; 4 & 5. The heaps of shells growing inside them.
  for (const side of [-1, 1] as const) {
    const hits = side < 0 ? leftCatches : rightCatches;
    const cx = side * BASKET_X;
    const rockOf = (t: number) => {
      const r = rock(t, hits);
      return { rot: -side * 0.055 * r.ang * rockK, dip: -0.03 * r.dip * rockK };
    };
    const pos = (u: number): [number, number] => {
      const rk = rockOf(tOf(u));
      return [cx, BASKET_Y + rk.dip];
    };
    const rot = (u: number) => rockOf(tOf(u)).rot;
    const sc = (u: number) => life(tOf(u));
    const size: readonly [(u: number) => number, (u: number) => number] = [
      (u: number) => BASKET_W * sc(u),
      (u: number) => BASKET_H * sc(u),
    ];
    fx.shape(shellBasket, {
      name: 'baskets', pos, rot, size,
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { reeds: Math.round(p.weave) + (side > 0 ? 1 : 0) },
    });
    fx.shape(shellHeap, {
      name: 'heaps', pos, rot, size,
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.34,
      p: { fill: (u: number) => pileFill(tOf(u)), heaped: p.mound },
    });
  }

  // 6. The sliding and spilling shells, stepped so the slide, the spill and the basket bounce stay exact.
  fx.sim<ShellState[]>({
    name: 'shells',
    init: () => shells.map((s) => ({
      ...s, stage: 0, x: s.lipX, y: s.lipY, rot: s.lipRot, vx: 0, vy: 0, spin: s.spin0, tCatch: 0, tGround: 0,
    })),
    step(state, dt, t, _rng, io) {
      const g = GRAV * io.gravity;
      const wind = io.wind;
      const groundY = io.floor ? io.floor.y : GROUND_Y;
      for (const s of state) {
        const tau = t - s.start;
        const tau1 = TRUNK_LEN / s.speed;
        const tau2 = BRANCH_LEN / s.speed;
        const wob = 0.15 * Math.sin(tau * 14 + s.phase) * s.wobble;
        if (tau < 0) {
          s.stage = 0;
        } else if (tau < tau1) {
          s.stage = 1;
          const y = TOP_Y - s.speed * tau;
          s.x = s.lane * s.spread * Math.max(0, trunkHw(y) - s.r * 1.05);
          s.y = y;
          s.rot = -Math.PI / 2 + s.tilt + wob;
          s.vx = 0;
          s.vy = -s.speed;
        } else if (tau < tau1 + tau2) {
          s.stage = 2;
          const b = (tau - tau1) / tau2;
          const [bx, by] = branchAt(s.side, b);
          const [tx, ty] = branchTan(s.side, b);
          const tl = Math.hypot(tx, ty) || 1;
          const nx = -ty / tl;
          const ny = tx / tl;
          const hwB = 0.225 + (0.175 - 0.225) * b;
          const off = s.lane * s.spread * Math.max(0, hwB - s.r);
          const px = bx + nx * off;
          const py = by + ny * off;
          if (b < 0.22) {
            const m = smooth(b / 0.22);
            const sx = s.lane * s.spread * Math.max(0, 0.235 - s.r * 1.05);
            s.x = sx + (px - sx) * m;
            s.y = SPLIT_Y + (py - SPLIT_Y) * m;
          } else {
            s.x = px;
            s.y = py;
          }
          s.rot = Math.atan2(ty, tx) + s.tilt + wob;
          s.vx = 0;
          s.vy = 0;
        } else if (s.stage < 3) {
          const tf = tau - tau1 - tau2;
          s.stage = 3;
          s.x = s.lipX + s.vx0 * tf + 0.5 * wind * tf * tf;
          s.y = s.lipY + s.vy0 * tf - 0.5 * g * tf * tf;
          s.vx = s.vx0 + wind * tf;
          s.vy = s.vy0 - g * tf;
          s.rot = s.lipRot + s.spin0 * tf;
          s.spin = s.spin0;
        } else {
          const restY = groundY + s.r * 0.55;
          if (s.stage === 3) {
            s.vy -= g * dt;
            s.vx += wind * dt;
            s.x += s.vx * dt;
            s.y += s.vy * dt;
            s.rot += s.spin0 * dt;
            const bxw = s.side * BASKET_X;
            if (s.y <= CATCH_Y && s.y > restY && Math.abs(s.x - bxw) <= RIM_HALF) {
              s.stage = 4;
              s.tCatch = t;
              s.y = CATCH_Y;
              s.vx *= 0.55;
              s.spin = s.spin0 * 0.35;
            } else if (s.y <= restY) {
              s.stage = 5;
              s.tGround = t;
              s.y = restY;
              s.vy = s.vy < -0.5 ? -s.vy * (io.floor ? io.floor.bounce : 0.28) : 0;
              s.vx *= 0.7;
              s.spin = s.spin0 * 0.3;
            }
          } else if (s.stage === 4) {
            s.vy -= g * dt;
            s.vx *= Math.exp(-5.0 * dt);
            s.x += s.vx * dt;
            s.y += s.vy * dt;
            s.rot += s.spin * dt;
            s.spin *= Math.exp(-3.2 * dt);
            if (s.y < s.floor && s.vy < 0) {
              s.y = s.floor;
              s.vy = s.vy < -0.55 ? -s.vy * s.bounce : 0;
              s.vx *= 0.72;
              s.spin *= 0.5;
            }
          } else if (s.stage === 5) {
            s.vy -= g * dt;
            s.vx += wind * dt;
            s.x += s.vx * dt;
            s.y += s.vy * dt;
            s.rot += s.spin * dt;
            s.spin *= Math.exp(-2.5 * dt);
            if (s.y < restY && s.vy < 0) {
              s.y = restY;
              s.vy = s.vy < -0.5 ? -s.vy * (io.floor ? io.floor.bounce : 0.28) : 0;
              s.vx *= 1 - (io.floor ? io.floor.friction : 0.25);
              s.spin *= 0.5;
            }
          }
        }
      }
    },
    draw(state, pen, t, io) {
      const out = 1 - smooth(clamp01((t - EXIT_START) / (EXIT_END - EXIT_START)));
      if (out <= 0.01) return;
      const dens = Math.min(1, Math.max(0, io.density));
      const visible = Math.round(state.length * dens);
      if (visible <= 0) return;
      for (let i = 0; i < visible; i += 1) {
        const s = state[Math.floor(i * state.length / visible)] as ShellState;
        const tau = t - s.start;
        if (s.stage > 0 && tau >= 0) {
          let f = out;
          if (tau < 0.06) f *= clamp01(tau / 0.06);
          if (s.stage === 4) f *= 1 - smooth(clamp01((t - s.tCatch - 0.22) / 0.22));
          if (s.stage === 5) f *= 1 - smooth(clamp01((t - s.tGround - 0.36) / 0.22));
          if (f > 0.08) {
            const r = s.r * f;
            const c = Math.cos(s.rot);
            const sn = Math.sin(s.rot);
            pen.mark({ x: s.x, y: s.y, sprite: 'disc', size: r, aspect: 1.6, rot: s.rot, color: s.role, glow: 0.32 });
            pen.mark({ x: s.x, y: s.y, sprite: 'disc', size: r * 0.2, aspect: 3.4, rot: s.rot, color: s.slit, glow: 0 });
            if (f > 0.62) {
              pen.mark({
                x: s.x - sn * r * 0.32, y: s.y + c * r * 0.32, sprite: 'disc', size: r * 0.28, aspect: 1.3,
                rot: s.rot, color: 'core', glow: 0.55,
              });
            }
          }
        }
      }
    },
  });

  // 7. Sparkles thrown up and basket clicks as each shell lands.
  let lastCatch = 0;
  for (const s of shells) {
    if (s.caught) {
      lastCatch = Math.max(lastCatch, s.catchTime);
      fx.sound('click', { at: s.catchTime, pitch: 0.88 + 0.075 * (s.index % 9), volume: 0.26 });
      const cnt = Math.max(1, Math.round(p.glints * fx.intensity * (calm ? 0.5 : 1)));
      fx.sprites({
        name: 'glints', at: s.catchTime, count: cnt, sprite: 'spark',
        from: { shape: 'point', at: [s.catchX, -0.03] },
        dir: Math.PI / 2, spread: 2.2,
        speed: [1.1 * k, 2.7 * k], gravity: 5.5, drag: 2.0,
        life: [0.2, 0.34], size: [0.045 * k, 0.095 * k], aspect: [1.3, 2.2],
        sizeOver: fall(0.28), color: ['core', 'accent', 'primary'], glow: 0.75,
      });
    }
  }
  fx.sound('whoosh', { at: 0.02, pitch: 1.25, volume: 0.2 });
  if (lastCatch > 0) fx.sound('sparkle', { at: lastCatch + 0.08, pitch: 1.05, volume: 0.36 });
}

export default defineEffect<Param>({
  id: 'pickup.shell-basket-slide',
  title: 'Shells sliding into baskets',
  category: 'pickup',
  use: 'Play at the foot of a market slide when shells spill down a fork and clatter into two waiting baskets.',
  find: {
    en: [
      'sliding shells spilling into baskets', 'shells slide into baskets', 'shells spill off a slide into baskets',
      'sorting shells into woven baskets', 'cowrie shells sliding down a chute',
    ],
    zh: ['贝壳滑落进篮子', '贝壳滑入藤篮', '贝壳顺着滑道落入篮子', '分拣贝壳入篮', '收集贝壳'],
  },
  events: ['pickup.item', 'pickup.coin'],
  timing: 'once',
  duration: DURATION,
  center: [0, 0.5],
  extent: 2.2,
  extentMax: 2.4,
  kind: 'debris',
  objects: ['slide', 'baskets'],
  params: {
    shells: { default: 12, min: 6, max: 20, about: 'How many shells slide down the fork into the baskets.' },
    size: { default: 0.13, min: 0.09, max: 0.17, about: 'Half-width of each shell in units.' },
    speed: { default: 2.8, min: 2.0, max: 3.8, about: 'Sliding speed along the wooden fork in units per second.' },
    pour: { default: 0.56, min: 0.28, max: 0.62, about: 'Seconds over which the shells enter the top of the slide.' },
    spread: { default: 0.72, min: 0.35, max: 1.0, about: 'How far shells fan across the slide width and baskets.' },
    bounce: { default: 0.34, min: 0.12, max: 0.58, about: 'Rebound height fraction when a shell hits the basket.' },
    mound: { default: 0.72, min: 0.3, max: 1.0, about: 'How high the heap of shells mounds above each rim.' },
    glints: { default: 4, min: 1, max: 8, about: 'Sparkles thrown up by each landing shell.' },
    weave: { default: 11, min: 7, max: 16, about: 'Upright reeds woven across each basket wall.' },
  },
  variants: {
    golden: {
      about: 'A generous load of large honey-gold shells mounds high above the baskets in warm sparkle.',
      colors: ['#d9a441', '#7a4a12', '#ffe9a8', '#fffbe6'],
      params: { shells: 16, size: 0.16, mound: 0.95, glints: 6, weave: 13 },
    },
    quickspill: {
      about: 'A fast flood of shells races down the fork and spills into the baskets in one quick flurry.',
      params: { shells: 18, pour: 0.28, speed: 3.7, bounce: 0.5, glints: 6 }, speed: 1.12,
    },
    fewHeavy: {
      about: 'A handful of plump shells roll slowly down the fork into lightly heaped baskets.',
      params: { shells: 6, size: 0.17, speed: 2.05, pour: 0.6, bounce: 0.15, mound: 0.36, glints: 2 }, speed: 0.86,
    },
    jade: {
      about: 'Pale jade green shells glide into the baskets under cool mint sparkles.',
      colors: ['#2fbf8f', '#0f5c4a', '#b6ffe2', '#ffffff'],
      params: { size: 0.12, spread: 0.45, mound: 0.6, weave: 9, glints: 3 },
    },
  },
  build(fx) {
    make(fx, fx.reduced === true);
  },
  reduced(fx) {
    make(fx, true);
  },
});
