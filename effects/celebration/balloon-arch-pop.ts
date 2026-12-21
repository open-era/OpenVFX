import { clamp01, defineEffect, ease, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role, RngLike, SimIo, Vec2 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';

type Params =
  | 'balloons'
  | 'archWidth'
  | 'archHeight'
  | 'balloonSize'
  | 'popSpeed'
  | 'shreds'
  | 'burstSize'
  | 'shredSize'
  | 'burstSpeed';

interface Group {
  at: number;
  x: number;
  y: number;
  away: number;
  r: number;
  role: number;
  j: number;
}

interface Pop {
  at: number;
  x: number;
  y: number;
  away: number;
  r: number;
  role: number;
  group: number;
  side: number;
}

interface BurstPiece {
  /** 0 spark, 1 soft smoke puff. */
  kind: 0 | 1;
  x: number; y: number;
  vx: number; vy: number;
  size: number; aspect: number; rot: number; spin: number;
  born: number; life: number; role: Role; drag: number;
}

interface BurstState {
  pieces: BurstPiece[];
  next: number;
}

interface Shred {
  x: number; y: number;
  vx: number; vy: number;
  size: number; aspect: number; rot: number; spin: number;
  born: number; dieAt: number; role: Role;
  bounces: number; settled: boolean; landAt: number;
}

interface ShredState {
  pieces: Shred[];
  next: number;
}

const ROLES: readonly Role[] = ['primary', 'secondary', 'accent'];
const SHRED_ROLES: readonly Role[] = ['primary', 'secondary', 'accent', 'core'];
const SPARK_ROLES: readonly Role[] = ['core', 'accent', 'primary'];

const DURATION = 2.4;
/** Seconds for the popping ripple to travel from the crown to the feet at popSpeed 1. */
const RIPPLE = 0.62;
/** A mesh height on screen: 0.866 in the 2D floor view and about 0.904 in the 3D camera. */
const VIEW_K = 0.885;
/** The 2D floor view shifts a mesh up the screen by half its depth. */
const AWAY_K = 0.5;
const R0 = 0.3;
const HW0 = 0.84;
const FLASH_DUR = 0.22;
const HARD_DIE = DURATION - 0.2;

const BALLOON_PROFILE: readonly Vec2[] = [
  [0.1, 0], [0.58, 0.3], [0.95, 0.86], [0.92, 1.38], [0.58, 1.82], [0, 2],
];
const POST_PROFILE: readonly Vec2[] = [
  [0.07, 0], [0.07, 0.035], [0.035, 0.075], [0.035, 0.94], [0.055, 1],
];
const BALLOON_SOLID = { kind: 'lathe', profile: BALLOON_PROFILE, segments: 10 } as const;
const POST_SOLID = { kind: 'lathe', profile: POST_PROFILE, segments: 6 } as const;
const ARCH_SEGS = 8;

/** Closed band outline of the doorway arch lintel: outer arc left to right, inner arc back. */
function archOutline(frameW: number, pr: number, springF: number, ryOut: number, ryIn: number): Vec2[] {
  const pts: Vec2[] = [];
  const rxOut = frameW + pr;
  const rxIn = frameW - pr;
  for (let i = 0; i <= ARCH_SEGS; i += 1) {
    const a = Math.PI * (1 - i / ARCH_SEGS);
    pts.push([Math.cos(a) * rxOut, springF + Math.sin(a) * ryOut]);
  }
  for (let i = 0; i <= ARCH_SEGS; i += 1) {
    const a = Math.PI * (i / ARCH_SEGS);
    pts.push([Math.cos(a) * rxIn, springF + Math.sin(a) * ryIn]);
  }
  return pts;
}

/** Shared builder for the full and reduced-motion versions; calm softens sway and thins the shreds and sparks. */
function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const { balloons, archWidth, archHeight, balloonSize, popSpeed, shreds, burstSize, shredSize, burstSpeed } =
    fx.p as Record<Params, number>;

  const count = 2 * Math.round((balloons - 1) / 2) + 1;
  const pairs = (count - 1) / 2;
  const halfW = HW0 * archWidth;
  const rBase = R0 * balloonSize;
  const topY = 1.66 * archHeight;
  const rise = 0.62 * archHeight;
  const springY = topY - rise;
  const footY = Math.max(rBase + 0.03, 0.32 * archHeight);
  const pr = 0.055;
  const frameW = halfW + rBase + 0.12;
  const frameTop = topY + rBase + 0.17;
  const archRy = 0.56 * archHeight;
  const springF = frameTop - archRy;
  const archRyIn = Math.max(archRy * 0.45, archRy - pr * 1.9);

  // Shared seed-driven pop schedule, computed once so every sound, mesh and sim agrees on it.
  const firstAt = 0.12 + fx.rand.range(-0.015, 0.015);
  const ripple = RIPPLE / Math.max(0.35, popSpeed);
  const step = ripple / Math.max(1, pairs);
  const depthPhase = fx.rand.range(0, TAU);
  const turn = fx.rand.angle();
  const archPairs = Math.max(1, Math.round(pairs * 0.62));

  const groups: Group[] = [];
  const crownR = rBase * fx.rand.range(0.98, 1.07);
  groups.push({ at: firstAt, x: 0, y: topY, away: 0.09 * Math.sin(1.3 + depthPhase), r: crownR, role: 0, j: 0 });
  for (let j = 1; j <= pairs; j += 1) {
    let x: number;
    let y: number;
    if (j <= archPairs) {
      const th = (j / (archPairs + 0.35)) * (Math.PI / 2);
      x = halfW * Math.sin(th);
      y = springY + rise * Math.cos(th);
    } else {
      const col = j - archPairs;
      const cols = pairs - archPairs;
      const t = col / (cols + 0.15);
      x = halfW;
      y = springY * (1 - t * (1 - footY / springY));
    }
    const r = rBase * fx.rand.range(0.94, 1.07);
    const away = 0.11 * Math.sin(1.6 + j * 1.7 + depthPhase) + fx.rand.range(-0.012, 0.012);
    groups.push({ at: firstAt + j * step + fx.rand.range(-0.008, 0.008), x, y, away, r, role: j % 3, j });
  }
  const pops: Pop[] = [];
  for (const g of groups) {
    if (g.j === 0) pops.push({ at: g.at, x: 0, y: g.y, away: g.away, r: g.r, role: g.role, group: g.j, side: 0 });
    else {
      pops.push({ at: g.at, x: g.x, y: g.y, away: g.away, r: g.r, role: g.role, group: g.j, side: 1 });
      pops.push({ at: g.at, x: -g.x, y: g.y, away: g.away, r: g.r, role: g.role, group: g.j, side: -1 });
    }
  }
  const lastAt = groups[groups.length - 1]!.at;
  // 2D hosts clip any mark whose world z leaves the ortho box, so the billboards stay in the effect plane and carry
  // their depth as this share of the solid height plus half the depth offset: they meet the balloons on screen.
  const markY = (y: number, away: number): number => VIEW_K * y + AWAY_K * away;
  const popRot = (p: Pop): number => turn + p.group * 1.15 + p.side * 0.55;

  // 1. Ground contact ripple on the floor where the popping wave reaches the doorway feet.
  fx.shape(ring, {
    name: 'floorRing', space: 'ground', at: Math.max(0, lastAt + 0.02), dur: 0.62, pos: [0, 0, 0],
    size: (u: number) => (0.5 + 0.68 * ease.outCubic(u)) * (0.9 + 0.1 * Math.min(2, k))
      * (flat ? 1 - ease.in(clamp01((u - 0.66) / 0.34)) : 1),
    color: 'primary', color2: 'accent',
    alpha: flat ? 1 : keys([0, 1], [0.5, 0.8], [1, 0]),
    glow: flat ? 0 : 0.65,
    p: { radius: ramp(0.5, 0.94, ease.out), width: ramp(0.17, 0.015, ease.out), bloom: 1 },
  });

  // 2. Doorway arch frame: two turned posts and an extruded arch lintel, standing on the floor behind the garland.
  //    It shrinks into the floor over the last half second so the effect ends clean in every theme.
  const shrinkFrame = (u: number): number => 1 - ease.in(clamp01((u - 0.8) / 0.2));
  fx.mesh({
    name: 'doorFrame', geometry: POST_SOLID, at: 0, dur: DURATION, count: 2, radius: frameW, pos: [0, 0, 0],
    size: (u: number) => springF * shrinkFrame(u),
    variation: 0, color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.5, emissive: 0.1, fallback: 'none',
  });
  const lintel = {
    kind: 'extrude', outline: archOutline(frameW, pr, springF, archRy, archRyIn), depth: 0.12,
  } as const;
  fx.mesh({
    name: 'doorFrame', geometry: lintel, at: 0, dur: DURATION, size: (u: number) => shrinkFrame(u),
    variation: 0, color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.55, emissive: 0.12, fallback: 'none',
  });

  // 3. Balloon garland: turned latex balloons in pairs along the arch spine, each group vanishing as it pops.
  const swayAmp = calm ? 0.022 : 0.05;
  groups.forEach((g, gi) => {
    const main = ROLES[g.role]!;
    const shade = ROLES[(g.role + 1) % 3]!;
    const splay = g.j === 0 ? 0 : 0.07;
    fx.mesh({
      name: 'balloons', geometry: BALLOON_SOLID, at: 0, dur: Math.max(0.05, g.at),
      count: g.j === 0 ? 1 : 2, radius: g.x, pos: [0, g.away, g.y - g.r],
      size: (u: number) => {
        const swell = 1 + 0.085 * ease.in(clamp01((u - 0.68) / 0.32));
        const wob = 1 + 0.016 * Math.sin(TAU * 1.5 * u + turn + g.j * 1.3) * (calm ? 0.4 : 1);
        return g.r * swell * wob;
      },
      tilt: (u: number) => splay + swayAmp * Math.sin(TAU * 1.25 * u + turn * 0.7 + gi * 1.1),
      variation: 0, color: main, color2: shade, color3: 'core', rim: 0.48, emissive: 0.12, fallback: 'none',
    });
  });

  // 4. Rubber and paper shreds flung out of each pop, tumbling in space under gravity and settling on the floor.
  fx.sim<ShredState>({
    name: 'shreds',
    init: () => ({ pieces: [], next: 0 }),
    step(state: ShredState, dt: number, t: number, rng: RngLike, io: SimIo) {
      while (state.next < pops.length && t >= pops[state.next]!.at) {
        const pop = pops[state.next]!;
        const n = Math.max(2, Math.round(shreds * (calm ? 0.5 : 1) * io.intensity));
        const my = markY(pop.y, pop.away);
        const outward = pop.side === 0 ? Math.PI / 2 : pop.side > 0 ? 0.25 : Math.PI - 0.25;
        for (let i = 0; i < n; i += 1) {
          const ang = outward + rng.range(-1.35, 1.35);
          const sp = rng.range(0.5, 1.35) * burstSpeed;
          const sz = rng.range(0.075, 0.12) * shredSize * (0.87 + 0.13 * Math.min(3, io.intensity));
          state.pieces.push({
            x: pop.x + rng.range(-0.16, 0.16),
            y: Math.max(0.07, my + rng.range(-0.14, 0.14)),
            vx: Math.cos(ang) * sp,
            vy: Math.sin(ang) * sp * 0.85 + rng.range(0.1, 0.72),
            size: sz, aspect: rng.range(1.35, 2.2), rot: rng.range(0, TAU),
            spin: rng.range(-8.5, 8.5) * (0.7 + 0.3 * burstSpeed),
            born: t, dieAt: HARD_DIE, role: SHRED_ROLES[(i + pop.group + pop.role) % SHRED_ROLES.length]!,
            bounces: 0, settled: false, landAt: Infinity,
          });
        }
        state.next += 1;
      }
      const floorY = io.floor ? io.floor.y : 0;
      const bounce = io.floor ? Math.min(0.75, Math.max(0.05, io.floor.bounce)) : 0.32;
      const friction = io.floor ? Math.min(0.95, Math.max(0.05, io.floor.friction)) : 0.55;
      const g = 2.9 * io.gravity;
      let w = 0;
      for (const p of state.pieces) {
        if (p.settled) {
          if (t < p.dieAt) {
            state.pieces[w] = p;
            w += 1;
          }
        } else {
          const damp = Math.exp(-1.15 * dt);
          p.vx = (p.vx + io.wind * dt) * damp;
          p.vy = (p.vy - g * dt) * damp;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.rot += p.spin * dt;
          const rest = floorY + p.size * 0.14;
          if (p.y <= rest && p.vy <= 0) {
            p.y = rest;
            if (p.bounces < 1 && -p.vy > 0.5) {
              p.vy = -p.vy * bounce;
              p.vx *= friction;
              p.spin *= 0.4;
              p.bounces += 1;
            } else {
              p.vy = 0;
              p.vx = 0;
              p.spin = 0;
              p.settled = true;
              p.landAt = t;
              p.dieAt = Math.min(t + 0.42, HARD_DIE);
            }
          }
          if (t < p.dieAt) {
            state.pieces[w] = p;
            w += 1;
          }
        }
      }
      state.pieces.length = w;
    },
    draw(state: ShredState, pen, t: number) {
      for (const p of state.pieces) {
        if (t >= p.born && t < p.dieAt) {
          const f = clamp01((p.dieAt - t) / 0.26);
          const shrink = p.settled ? f : Math.min(1, 0.55 + 0.45 * f);
          const s = p.size * Math.pow(shrink, 0.75);
          if (s > 0.003) {
            pen.mark({
              x: p.x, y: p.y, size: s, aspect: p.aspect, rot: p.rot,
              sprite: 'shard', color: p.role, alpha: Math.pow(f, 0.7), glow: 0.12,
            });
          }
        }
      }
    },
  });

  // 5. Pop flashes, bright sparks and a small smoke puff at every balloon's bursting moment, spread through space.
  fx.sim<BurstState>({
    name: 'bursts',
    init: () => ({ pieces: [], next: 0 }),
    step(state: BurstState, dt: number, t: number, rng: RngLike, io: SimIo) {
      while (state.next < pops.length && t >= pops[state.next]!.at) {
        const pop = pops[state.next]!;
        const my = markY(pop.y, pop.away);
        const outward = pop.side === 0 ? Math.PI / 2 : pop.side > 0 ? 0.22 : Math.PI - 0.22;
        const nSp = Math.max(2, Math.round((5 + (pop.group === 0 ? 2 : 0)) * (calm ? 0.55 : 1) * io.intensity));
        const szk = burstSize * (0.85 + 0.15 * Math.min(3, io.intensity));
        for (let i = 0; i < nSp; i += 1) {
          const ang = outward + rng.range(-1.15, 1.15);
          const sp = rng.range(1.0, 2.35) * burstSpeed;
          state.pieces.push({
            kind: 0,
            x: pop.x + rng.range(-0.07, 0.07), y: my + rng.range(-0.07, 0.07),
            vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp + 0.25,
            size: rng.range(0.062, 0.1) * szk, aspect: rng.range(1.9, 3.1), rot: ang, spin: rng.range(-2, 2),
            born: t, life: rng.range(0.28, 0.5), role: SPARK_ROLES[i % SPARK_ROLES.length]!, drag: 1.5,
          });
        }
        const nPuff = calm ? 1 : 2;
        for (let i = 0; i < nPuff; i += 1) {
          const ang = outward + rng.range(-0.9, 0.9);
          const sp = rng.range(0.22, 0.55) * burstSpeed;
          state.pieces.push({
            kind: 1,
            x: pop.x + rng.range(-0.1, 0.1), y: my + rng.range(-0.06, 0.06),
            vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp + 0.16,
            size: pop.r * rng.range(0.5, 0.72) * burstSize, aspect: 1, rot: rng.range(0, TAU), spin: rng.range(-0.8, 0.8),
            born: t, life: rng.range(0.44, 0.64), role: i % 2 === 0 ? 'secondary' : 'primary', drag: 2.6,
          });
        }
        state.next += 1;
      }
      let w = 0;
      const g = 2.8 * io.gravity;
      for (const p of state.pieces) {
        if (t - p.born < p.life) {
          const damp = Math.exp(-p.drag * dt);
          p.vx = (p.vx + io.wind * dt) * damp;
          p.vy = (p.kind === 0 ? p.vy - g * dt : p.vy + 0.32 * dt) * damp;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.rot += p.spin * dt;
          if (p.kind === 0 && p.y < 0.03) {
            p.y = 0.03;
            if (p.vy < 0) p.vy = 0;
            p.vx *= 0.85;
          }
          state.pieces[w] = p;
          w += 1;
        }
      }
      state.pieces.length = w;
    },
    draw(state: BurstState, pen, t: number, io: SimIo) {
      const ki = 0.8 + 0.2 * Math.min(3, Math.max(0.25, io.intensity));
      for (const p of pops) {
        const age = t - p.at;
        if (age >= 0 && age < FLASH_DUR) {
          const u = age / FLASH_DUR;
          const grow = ease.outCubic(u);
          const vanish = 1 - ease.in(clamp01((u - 0.35) / 0.65));
          const base = p.r * burstSize * ki * (1.15 + 0.85 * grow) * vanish;
          if (base > 0.004) {
            const my = markY(p.y, p.away);
            const fade = 1 - ease.in(clamp01((u - 0.4) / 0.6));
            pen.mark({
              x: p.x, y: my, size: base * 1.25, aspect: 1, rot: popRot(p),
              sprite: 'flare', color: ROLES[p.role]!, alpha: fade, glow: 0.85,
            });
            pen.mark({
              x: p.x, y: my, size: base * 0.8, aspect: 1, rot: -popRot(p) * 0.7 + 0.5,
              sprite: 'flare', color: 'core', alpha: fade, glow: 1,
            });
          }
        }
      }
      for (const p of state.pieces) {
        const age = t - p.born;
        if (age >= 0 && age < p.life) {
          const u = age / p.life;
          if (p.kind === 0) {
            const fade = Math.pow(1 - u, 1.25);
            const sz = p.size * (1 - 0.45 * u);
            if (sz > 0.003 && fade > 0.004) {
              pen.mark({
                x: p.x, y: p.y, size: sz, aspect: p.aspect, rot: Math.atan2(p.vy, p.vx),
                sprite: 'spark', color: p.role, alpha: fade, glow: 0.85,
              });
            }
          } else {
            const fade = 0.55 * Math.pow(1 - u, 1.4);
            if (fade > 0.004) {
              pen.mark({
                x: p.x, y: p.y, size: p.size * (1 + 0.95 * ease.out(u)), aspect: 1, rot: p.rot,
                sprite: 'puff', color: p.role, alpha: fade, glow: 0.12,
              });
            }
          }
        }
      }
    },
  });

  // 6. Warm light pulsing out from the doorway with each pop.
  fx.light({
    name: 'bursts', dur: DURATION, pos: [0, 1.2 * archHeight],
    color: 'primary', radius: 3.2 * Math.max(halfW, archHeight),
    intensity: (u: number) => {
      const t = u * DURATION;
      let sum = 0;
      for (const g of groups) {
        const dt = t - g.at;
        if (dt >= 0 && dt < 0.5) sum += Math.exp(-dt * 9);
      }
      return sum * (0.55 + 0.25 * fx.intensity) * (calm ? 0.7 : 1);
    },
  });

  // 7. Sounds: one crisp pop per ripple step, plus a bright sparkle as the wave lands at the feet.
  for (const g of groups) {
    fx.sound('pop', { at: Math.max(0, g.at), volume: Math.max(0.28, 0.46 - 0.035 * g.j), pitch: Math.max(0.8, 1.22 - 0.055 * g.j) });
  }
  fx.sound('sparkle', { at: Math.max(0, lastAt + 0.05), volume: 0.32, pitch: 1.12 });

  if (!calm) {
    fx.feel({ at: Math.max(0, firstAt), zoom: 0.018 });
    fx.feel({ at: Math.max(0, lastAt), shake: 0.05 });
  }
}

export default defineEffect({
  id: 'celebration.balloon-arch-pop',
  title: 'Balloon arch pop',
  category: 'celebration',
  use: 'A festive doorway balloon arch whose balloons burst in a ripple from the top centre down to both feet; place the origin on the floor at the middle of the doorway threshold.',
  find: {
    en: [
      'balloon arch popping from center',
      'balloon arch pop',
      'balloons bursting in sequence',
      'popping balloon doorway arch',
      'party balloon garland burst',
      'center-out balloon pop',
      'celebration arch pop',
      'balloon doorway burst',
    ],
    zh: ['气球拱门从中间依次炸开', '气球拱门连续爆裂', '派对气球拱门爆开', '气球从中间向两边爆', '气球门拱爆破'],
  },
  events: ['level.complete', 'victory'],
  timing: 'once',
  duration: DURATION,
  extent: 2.2,
  center: [0, 1.0],
  extentMax: 2.9,
  kind: 'spray',
  objects: ['balloons', 'doorFrame'],
  params: {
    balloons: {
      default: 11, min: 7, max: 13,
      about: 'Balloons around the doorway arch (rounded to an odd number so the crown has one centre balloon).',
    },
    archWidth: {
      default: 1, min: 0.72, max: 1.3,
      about: 'How wide the balloon arch and its doorway frame stand.',
    },
    archHeight: {
      default: 1, min: 0.78, max: 1.28,
      about: 'How tall the balloon arch and its doorway frame stand.',
    },
    balloonSize: {
      default: 1, min: 0.72, max: 1.3,
      about: 'Radius of each plump balloon.',
    },
    popSpeed: {
      default: 1, min: 0.6, max: 1.7,
      about: 'How fast the popping ripple runs from the crown to the feet.',
    },
    shreds: {
      default: 8, min: 3, max: 16,
      about: 'Rubber and paper shreds thrown out by each popped balloon.',
    },
    burstSize: {
      default: 1, min: 0.65, max: 1.4,
      about: 'Size of the pop flash, sparks and smoke puff at each balloon.',
    },
    shredSize: {
      default: 1, min: 0.7, max: 1.5,
      about: 'Size of each flying shred.',
    },
    burstSpeed: {
      default: 1, min: 0.6, max: 1.55,
      about: 'How forcefully the shreds and sparks are flung outward.',
    },
  },
  variants: {
    pastel: {
      about: 'Soft pastel garland popping gently and slowly with a shower of small confetti.',
      colors: ['#ff8fb8', '#7dd3fc', '#ffe27a'],
      params: { archHeight: 1.2, popSpeed: 0.85, shreds: 12, burstSize: 0.9, burstSpeed: 0.85 },
    },
    grand: {
      about: 'A towering, wide ceremonial arch packed with 13 balloons and a huge burst of shreds.',
      params: { balloons: 13, archWidth: 1.22, archHeight: 1.2, balloonSize: 1.15, shreds: 15, burstSize: 1.3, burstSpeed: 1.2, shredSize: 1.2 },
    },
    quick: {
      about: 'A snappy party popper ripple that bursts from the crown to the feet almost at once with fewer shreds.',
      params: { popSpeed: 1.6, shreds: 5, burstSize: 0.85, shredSize: 0.85, burstSpeed: 1.35 },
    },
    golden: {
      about: 'A glittering gold and amber VIP doorway arch bursting in warm light.',
      colors: ['#ffd23f', '#e8871e', '#fff2b0'],
      glow: 1.15,
      params: { balloons: 9, archWidth: 1.08, archHeight: 1.12, shreds: 11, burstSize: 1.15 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
