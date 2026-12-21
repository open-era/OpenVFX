import { clamp01, defineEffect, keys } from '../../core/index.ts';
import type { Fx, Pen, RngLike, Role, SimIo, SimSpec } from '../../core/index.ts';
import { pastryShadow, powderPatch, tumblingPastry } from '../../shapes/tumbling-pastries.ts';

const DURATION = 2.25;
type Control = 'radius' | 'travel' | 'bounce' | 'count' | 'puffs' | 'billow' | 'powder' | 'linger' | 'spin';

const CONTACTS = [0, 0.30, 0.53, 0.72];
const HEIGHTS = [1, 0.58, 1.14, 0.34];

const PUFF_ROLES: readonly Role[] = ['core', 'accent', 'accent', 'accent', 'primary', 'secondary'];
const POWDER_ROLES: readonly Role[] = ['core', 'core', 'core', 'accent', 'accent', 'primary'];
const CRUMB_ROLES: readonly Role[] = ['primary', 'primary', 'secondary', 'accent'];

const BODY = keys([0, 0.45], [0.055, 1], [0.86, 1], [0.93, 0.56], [1, 0]);
const PATCH_SIZE = keys([0, 0.08], [0.2, 1], [0.68, 0.92], [1, 0]);
const PATCH_ALPHA = keys([0, 0.9], [0.5, 0.76], [1, 0]);
const PUFF_SIZE = keys([0, 0.16], [0.28, 1], [0.62, 0.88], [1, 0]);
const PUFF_ALPHA = keys([0, 1], [0.58, 0.86], [1, 0]);
const POWDER_SIZE = keys([0, 0.16], [0.28, 1], [0.72, 0.82], [1, 0]);
const POWDER_ALPHA = keys([0, 1], [0.55, 0.9], [1, 0]);
const CRUMB_SIZE = keys([0, 0.7], [0.14, 1], [0.75, 0.9], [1, 0]);
const CRUMB_ALPHA = keys([0, 1], [0.6, 0.95], [1, 0]);

interface Run {
  i: number;
  delay: number;
  dur: number;
  s: number;
  r: number;
  start: number;
  seed: number;
  folds: number;
  x: (u: number) => number;
  hop: (u: number) => number;
}

interface Site {
  at: number;
  x: number;
  w: number;
  pScale: number;
  seed: number;
  lead: boolean;
}

interface Dust {
  kind: number;
  role: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  life: number;
  size: number;
  aspect: number;
  rot: number;
  spin: number;
  drag: number;
  g: number;
  bounce: number;
  friction: number;
  rand: number;
}

interface Launch {
  t: number;
  /** A fixed 0..1 priority: the game's density keeps the low ones, so a thinner play is a subset. */
  keep: number;
  d: Dust;
}

interface DustState {
  launches: Launch[];
  next: number;
  dust: Dust[];
}

/** A unit direction, uniformly on the sphere. */
function sphereDir(rng: RngLike): [number, number, number] {
  const z = rng.range(-1, 1);
  const a = rng.angle();
  const s = Math.sqrt(Math.max(0, 1 - z * z));
  return [Math.cos(a) * s, z, Math.sin(a) * s];
}

/**
 * Shared builder for the normal and calm versions: a few golden pastries skip across the floor along decelerating
 * arcs, shedding a powder puff, fine powder grains, crumbs and a powder splash on the ground at each touch down.
 */
function roll(fx: Fx<Control>, calm: boolean): void {
  const { radius, travel, bounce, count, puffs, billow, powder, linger, spin } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const n = Math.max(1, Math.round(count));
  const range = travel * (calm ? 0.46 : 1);
  const hopScale = bounce * (calm ? 0.2 : 1);
  const bloom = billow * k;
  const ground = 0.02;
  const runs: Run[] = [];
  const sites: Site[] = [];

  for (let i = 0; i < n; ++i) {
    const delay = i * 0.16;
    const sizeJ = fx.rand.range(0.94, 1.05);
    const s = radius * k * sizeJ * (i === 0 ? 1 : 0.86 - 0.055 * i);
    const r = s / 0.86;
    const lane = i === 0 ? 1 : 0.94 * Math.max(0.55, 1 - 0.065 * i);
    const run = range * lane;
    const start = fx.rand.angle();
    const seed = fx.rand.range(0.6, 7.4);
    const folds = fx.rand.range(0.86, 1.14);
    const x = (u: number): number => run * u * (1.56 - 0.56 * u);
    const hop = (u: number): number => {
      let h = 0;
      for (let j = 1; j < CONTACTS.length; j++) {
        if (u > CONTACTS[j - 1]! && u <= CONTACTS[j]!) {
          const v = (u - CONTACTS[j - 1]!) / (CONTACTS[j]! - CONTACTS[j - 1]!);
          const spread = i === 0 ? 1 : 0.93 - 0.055 * i;
          h = hopScale * s * 1.85 * spread * HEIGHTS[j]! * 4 * v * (1 - v) * Math.pow(0.52, j - 1);
        }
      }
      return h;
    };
    const dur = Math.max(0.3, 1.43 - delay);
    runs.push({ i, delay, dur, s, r, start, seed, folds, x, hop });

    const pScale = bloom * (s / 0.46) * (calm ? 0.82 : 1);
    for (let j = 0; j < CONTACTS.length; j++) {
      const at = delay + dur * CONTACTS[j]!;
      const hit = i === 0 ? 1 : 0.64 - 0.045 * i;
      const w = hit * (1 - 0.13 * j);
      sites.push({ at, x: x(CONTACTS[j]!), w, pScale, seed: seed + j * 1.7, lead: i === 0 });
    }
  }

  // ---- Ground contact first: soft shadows under each pastry and powder splashes where the leader lands.
  for (const run of runs) {
    fx.shape(pastryShadow, {
      name: 'shadow', space: 'ground', at: run.delay, dur: run.dur, pos: u => [run.x(u), ground],
      color: 'dark', glow: 0, alpha: soft ? 1 : 0.6,
      size: u => run.r * 1.24 * BODY(u) / (1 + 0.62 * run.hop(u) / run.s),
    });
  }
  for (const site of sites) {
    if (site.lead && site.at <= DURATION - 0.2) {
      fx.shape(powderPatch, {
        name: 'groundPowder', space: 'ground', at: site.at + 0.015, dur: linger * 1.08,
        pos: [site.x, ground], color: 'core', color2: 'secondary', color3: 'accent', glow: 0,
        size: u => site.pScale * 0.9 * site.w * PATCH_SIZE(u),
        alpha: u => PATCH_ALPHA(u),
        p: { seed: site.seed },
      });
    }
  }

  // ---- Airborne dust: the puffs, the fine powder and the crumbs travel as real 3D marks.
  const dustSim = (kind: number): SimSpec<DustState> => ({
    name: kind === 0 ? 'puffs' : kind === 1 ? 'powder' : 'crumbs',
    init(rng: RngLike): DustState {
      const launches: Launch[] = [];
      const y0 = ground + 0.045;
      for (const site of sites) {
        const sp = site.pScale;
        if (kind === 0) {
          const total = Math.max(1, Math.round(puffs * fx.intensity * 0.4 * site.w));
          for (let j = 0; j < total; j++) {
            const az = rng.angle();
            const hz = rng.range(-1, 1);
            const rr = Math.sqrt(Math.max(0, 1 - hz * hz));
            const r0 = 0.16 * sp * Math.cbrt(rng.next());
            const ang = Math.PI / 2 + rng.range(-1.3, 1.3);
            const speed = rng.range(0.3 + 0.55 * sp, 0.65 + 1.7 * sp);
            const lean = rng.range(-0.5, 0.5);
            launches.push({ t: site.at + rng.next() * 0.055, keep: rng.next(), d: {
              kind, role: rng.int(PUFF_ROLES.length),
              x: site.x + Math.cos(az) * rr * r0, y: y0 + hz * r0, z: 0.03 + Math.sin(az) * rr * r0,
              vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed, vz: Math.sin(lean) * speed * 0.6,
              age: 0, life: rng.range(linger * 0.52, linger),
              size: rng.range(0.065, 0.16) * sp, aspect: 1,
              rot: rng.range(-0.8, 0.8), spin: rng.range(-1.2, 1.2),
              drag: 2.4, g: -0.9, bounce: 0, friction: 0, rand: rng.next(),
            } });
          }
        } else if (kind === 1) {
          const total = Math.max(1, Math.round(powder * fx.intensity * 0.5 * site.w));
          for (let j = 0; j < total; j++) {
            const off = sphereDir(rng);
            const r0 = 0.13 * sp * Math.cbrt(rng.next());
            const out = sphereDir(rng);
            const speed = rng.range(0.45 + 0.35 * sp, 0.65 + 1.8 * sp);
            launches.push({ t: site.at + rng.next() * 0.06, keep: rng.next(), d: {
              kind, role: rng.int(POWDER_ROLES.length),
              x: site.x + off[0] * r0, y: y0 + off[1] * r0 + 0.02, z: off[2] * r0,
              vx: out[0] * speed, vy: (0.15 + Math.abs(out[1]) * 0.9) * speed, vz: out[2] * speed,
              age: 0, life: rng.range(linger * 0.6, Math.min(0.95, linger * 1.15)),
              size: rng.range(0.022, 0.05) * bloom, aspect: 1,
              rot: rng.angle(), spin: rng.range(-3, 3),
              drag: 1.9, g: 0.35, bounce: 0.12, friction: 0.72, rand: rng.next(),
            } });
          }
        } else {
          const total = Math.max(1, Math.round((2 + puffs * 0.25) * fx.intensity * site.w));
          for (let j = 0; j < total; j++) {
            const off = sphereDir(rng);
            const r0 = 0.1 * sp * Math.cbrt(rng.next());
            const az = rng.angle();
            const elev = rng.range(0.15, 1.35);
            const speed = rng.range(0.6 + 0.8 * sp, 1.1 + 2.2 * sp);
            const ce = Math.cos(elev);
            launches.push({ t: site.at + rng.next() * 0.04, keep: rng.next(), d: {
              kind, role: rng.int(CRUMB_ROLES.length),
              x: site.x + off[0] * r0, y: y0 + off[1] * r0 + 0.03, z: off[2] * r0,
              vx: Math.cos(az) * ce * speed, vy: Math.sin(elev) * speed, vz: Math.sin(az) * ce * speed,
              age: 0, life: rng.range(0.2, 0.4),
              size: rng.range(0.026, 0.056) * bloom, aspect: rng.range(1, 1.5),
              rot: rng.angle(), spin: rng.range(-8, 8),
              drag: 1.1, g: 8.5, bounce: 0.42, friction: 0.55, rand: rng.next(),
            } });
          }
        }
      }
      launches.sort((a, b) => a.t - b.t);
      return { launches, next: 0, dust: [] };
    },
    step(state: DustState, dt: number, t: number, _rng: RngLike, io: SimIo): void {
      while (state.next < state.launches.length && state.launches[state.next]!.t <= t + 1e-9) {
        const l = state.launches[state.next++]!;
        if (io.density >= 1 || l.keep < io.density) state.dust.push(l.d);
      }
      const gm = io.gravity;
      const wind = io.wind;
      const floorY = io.floor ? io.floor.y : 0;
      const bounceIn = io.floor ? io.floor.bounce : 0;
      const frictionIn = io.floor ? io.floor.friction : 0;
      const useFloor = io.floor !== null;
      for (let i = state.dust.length - 1; i >= 0; i--) {
        const p = state.dust[i]!;
        p.age += dt;
        if (p.age >= p.life) {
          state.dust[i] = state.dust[state.dust.length - 1]!;
          state.dust.pop();
        } else {
          p.vx += wind * dt;
          p.vy -= p.g * gm * dt;
          const damp = Math.exp(-p.drag * dt);
          p.vx *= damp;
          p.vy *= damp;
          p.vz *= damp;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.z += p.vz * dt;
          p.rot += p.spin * dt;
          if (p.kind !== 0 && p.y < floorY) {
            p.y = floorY;
            const e = useFloor ? bounceIn : p.bounce;
            const f = useFloor ? frictionIn : p.friction;
            p.vy = Math.max(0, -p.vy) * e;
            p.vx *= 1 - f;
            p.vz *= 1 - f;
            if (p.vy < 0.2) p.vy = 0;
          }
        }
      }
    },
    draw(state: DustState, pen: Pen): void {
      for (const p of state.dust) {
        const u = clamp01(p.age / p.life);
        if (p.kind === 0) {
          const size = p.size * PUFF_SIZE(u);
          if (size > 0.0005) {
            pen.mark({ x: p.x, y: p.y, z: p.z, size, sprite: 'puff', color: PUFF_ROLES[p.role]!,
              alpha: soft ? 0.8 * PUFF_ALPHA(u) : 1, rot: p.rot, glow: 0.16, rand: p.rand });
          }
        } else if (p.kind === 1) {
          const size = p.size * POWDER_SIZE(u);
          if (size > 0.0005) {
            pen.mark({ x: p.x, y: p.y, z: p.z, size, sprite: 'mote', color: POWDER_ROLES[p.role]!,
              alpha: soft ? POWDER_ALPHA(u) : 1, rot: p.rot, glow: 0.32, rand: p.rand });
          }
        } else {
          const size = p.size * CRUMB_SIZE(u);
          if (size > 0.0005) {
            pen.mark({ x: p.x, y: p.y, z: p.z, size, sprite: 'shard', color: CRUMB_ROLES[p.role]!,
              alpha: soft ? CRUMB_ALPHA(u) : 1, rot: p.rot, aspect: p.aspect, glow: 0.06, rand: p.rand });
          }
        }
      }
    },
  });
  fx.sim(dustSim(0));

  // ---- The tumbling pastries roll and skip along decelerating arcs, turning as they go.
  for (const run of runs) {
    const { i, delay, dur, s, r, start, seed, folds, x, hop } = run;
    if (i === 0) {
      for (let j = 0; j < CONTACTS.length; j++) {
        const at = delay + dur * CONTACTS[j]!;
        if (at <= DURATION - 0.25) {
          fx.sound('hit', { at, volume: 0.34 * (1 - 0.14 * j), pitch: 0.7 + j * 0.15 });
          fx.feel({ at, shake: 0.07 * (1 - 0.14 * j) });
        }
      }
    }
    fx.shape(tumblingPastry, {
      name: 'pastries', at: delay, dur, pos: u => [x(u), ground + s * BODY(u) + hop(u)],
      size: u => r * BODY(u), rot: u => start + spin * (x(u) / Math.max(s, 0.05)) * (calm ? 0.35 : 1),
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { seed, folds, sugar: 1 },
    });
  }

  // ---- Fine powder grains and pastry crumbs in front at each touch down.
  fx.sim(dustSim(1));
  fx.sim(dustSim(2));
}

export default defineEffect({
  id: 'ambient.tumbling-pastries',
  title: 'Tumbling pastries with powder puffs',
  category: 'ambient',
  use: 'Place at a kitchen spill or bakery counter where a few golden pastries skip across the floor and dust everything with powdered sugar.',
  find: {
    en: ['tumbling pastries with powder puffs', 'bouncing pastries powdered sugar', 'rolling cinnamon rolls', 'croissants skipping with flour dust', 'spilled baked goods dust cloud'],
    zh: ['糕点翻滚扬起粉末', '面包滚落糖粉', '牛角包弹跳', '糕点撒粉', '烘焙糕点翻滚'],
  },
  events: ['pickup.item', 'hit.light'],
  timing: 'once', duration: DURATION,
  kind: 'debris', objects: [],
  extent: 2.6, extentMax: 3.75, center: [1.55, 0.55],
  params: {
    radius: { default: 0.46, min: 0.22, max: 0.68, about: 'Size of the leading pastry in units.' },
    travel: { default: 3.4, min: 2.3, max: 4.5, about: 'Distance the leading pastry rolls out from the first touch.' },
    bounce: { default: 1, min: 0.28, max: 1.4, about: 'Height of the first skip; later skips shrink.' },
    count: { default: 3, min: 1, max: 4, about: 'Number of pastries tumbling out in succession.' },
    puffs: { default: 15, min: 5, max: 24, about: 'Number of powder puffs and crumbs shed at each touch down.' },
    billow: { default: 1, min: 0.55, max: 1.4, about: 'Size of the powder puffs, grains and ground powder splashes.' },
    powder: { default: 60, min: 16, max: 90, about: 'Number of fine powder grains per touch down.' },
    linger: { default: 0.62, min: 0.36, max: 0.82, about: 'Seconds the longest powder puff hangs in the air.' },
    spin: { default: 1.2, min: 0.5, max: 1.8, about: 'Tumbling turns per unit of travel relative to a free roll.' },
  },
  variants: {
    croissants: {
      about: 'Pale golden croissants skip high with a heavy shower of powdered sugar.',
      colors: ['#e9a54d', '#8a4a20', '#f8ddb0', '#fff8ec'],
      params: { puffs: 20, powder: 82, bounce: 1.16, billow: 1.08, spin: 1.35 },
    },
    brioche: {
      about: 'Two plump brioche buns thump low across the floor in thick flour dust.',
      colors: ['#d9923f', '#6e3c1d', '#f2cc92', '#fff4dc'],
      speed: 0.9,
      params: { radius: 0.62, count: 2, bounce: 0.68, travel: 3.0, billow: 1.28, puffs: 18, powder: 72 },
    },
    mini: {
      about: 'A scatter of bite-sized pastries skips quickly across the floor with light powder puffs.',
      speed: 1.15,
      params: { count: 4, radius: 0.33, travel: 4.2, bounce: 0.82, puffs: 18, powder: 72, linger: 0.56, billow: 1.08 },
    },
  },
  build(fx) { roll(fx, false); },
  reduced(fx) { roll(fx, true); },
});
