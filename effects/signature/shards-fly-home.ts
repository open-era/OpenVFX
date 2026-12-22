import { defineEffect, ease, fall, keys, ramp, Rng, TAU } from '../../core/index.ts';
import type { Fx, Pen, Role, SimIo } from '../../core/index.ts';
import { burst, glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';

type Param = 'shards' | 'hang' | 'rewind' | 'throw' | 'spin' | 'weight' | 'fireball' | 'fireSize' | 'shock';

/** Seconds the blast runs forward before everything stops dead: the brief's 0.4 s. */
const BLAST = 0.4;
/** Seconds over which the shards leave, first to last. The last one thrown is the first one home. */
const EMIT = 0.07;
/** Sim steps per second: the shards' outward paths are recorded at this rate and played back in reverse. */
const RATE = 60;
/** Seconds a shard's snap spark lasts once it is home. */
const SNAP = 0.1;
/** Share of the rewind each shard takes to fly home; the rest staggers their starts, last thrown first. */
const TRIP = 0.62;

interface Shard {
  /** Where it came from, and where it returns. */
  hx: number;
  hy: number;
  vx: number;
  vy: number;
  /** Seconds after the start it was thrown. */
  launch: number;
  /** Its recorded path, one point per sim step from its launch until everything froze. */
  px: number[];
  py: number[];
  rot: number;
  spin: number;
  size: number;
  aspect: number;
  r: number;
  /** Seconds after the start its rewind begins. */
  back: number;
}
/** Per-shard random values, drawn once from the same seeded order the simulation used. */
interface Seed {
  hx: number; hy: number; hz: number;
  vx: number; vy: number; vz: number;
  rot: number; spin: number; size: number; aspect: number; r: number;
}
interface State { rng: Rng; shards: Shard[]; ready: boolean }

/**
 * The blast and its rewind share one builder; `calm` is the reduced-motion version: no flash and no shake, the
 * shards thrown less far and barely tumbling, and the same rewind home.
 */
function make(fx: Fx<Param>, calm: boolean): void {
  const n = fx.intensity;
  const k = Math.sqrt(n);
  const H = fx.p.hang;
  const R = fx.p.rewind;
  // When the rewind starts and when the fireball goes out.
  const FREEZE = BLAST + H;
  const END = FREEZE + R;
  const trip = R * TRIP;
  const stagger = R - trip;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const throwSpeed = fx.p.throw * (calm ? 0.6 : 1);
  const spinRate = fx.p.spin * (calm ? 0.3 : 1);
  const weight = fx.p.weight;
  const fire = fx.p.fireSize * k;

  // ---- the flash: a white-hot pop as the blast goes off, and a pinpoint as the fireball goes out.
  if (!calm) {
    if (soft) {
      fx.shape(glow, { name: 'flash', dur: 0.09, size: ramp(1.1 * fire, 1.5 * fire, ease.outExpo), color: 'core', color2: 'core', alpha: fall(0.2), glow: 1 });
    }
    fx.shape(burst, {
      name: 'flash', dur: 0.12,
      size: flat ? keys([0, 0.55 * fire], [0.45, 1.15 * fire], [1, 0]) : ramp(0.45 * fire, 1.15 * fire, ease.outExpo),
      rot: fx.rand.angle(), color: 'primary', color2: 'core',
      alpha: flat ? 1 : fall(0.35), glow: flat ? 0 : 0.9, p: { spikes: 9, sharp: 1.8, inner: ramp(0.4, 0.15), jitter: 0.5 },
    });
  }
  if (soft) {
    fx.shape(glow, { name: 'flash', at: END - 0.03, dur: 0.1, size: 0.45 * fire, color: 'core', color2: 'core', alpha: keys([0, 0], [0.3, 0.9], [1, 0]), glow: 1 });
  }
  fx.shape(burst, {
    name: 'flash', at: END - 0.02, dur: 0.09, size: keys([0, 0.12 * fire], [0.4, 0.32 * fire], [1, 0]), rot: fx.rand.angle(), color: 'core', color2: 'core',
    alpha: 1, glow: flat ? 0 : 1, p: { spikes: 4, sharp: 3, inner: 0.12, jitter: 0 },
  });

  // ---- the shock: a ring that races out with the blast, and comes back in with the rewind, in the highlight colour.
  const S = fx.p.shock * k;
  if (flat) {
    fx.shape(solidRing, {
      name: 'shock', at: 0.02, dur: 0.28, size: S, color: 'primary', color2: 'core', glow: 0,
      p: { radius: ramp(0.12, 0.92, ease.outCubic), width: ramp(0.16, 0) },
    });
    fx.shape(solidRing, {
      name: 'shock', at: FREEZE, dur: R, size: S, color: 'accent', color2: 'core', glow: 0,
      p: { radius: ramp(0.92, 0.08, ease.in), width: keys([0, 0], [0.25, 0.1], [0.8, 0.14], [1, 0]) },
    });
  } else {
    fx.shape(ring, {
      name: 'shock', at: 0.02, dur: 0.28, size: S, color: 'primary', color2: 'core', alpha: fall(0.2, ease.out), glow: 0.8,
      p: { radius: ramp(0.12, 0.92, ease.outCubic), width: ramp(0.16, 0.02, ease.out) },
    });
    fx.shape(ring, {
      name: 'shock', at: FREEZE, dur: R, size: S, color: 'accent', color2: 'core', alpha: keys([0, 0], [0.3, 0.8], [0.85, 0.85], [1, 0]), glow: 0.8,
      p: { radius: ramp(0.92, 0.08, ease.in), width: keys([0, 0.02], [0.8, 0.12], [1, 0.02]) },
    });
  }

  // ---- the fireball: puffs that billow out and slow almost to a stop by the freeze, hang there, then are drawn back
  // to the centre as they shrink to a point. Their colour runs hot to deep and back again, as if the film ran
  // backward. They live exactly as long as the blast and its rewind, so they end with it.
  const puffs = Math.round(fx.p.fireball);
  if (puffs > 0) {
    const P = fire / Math.sqrt(fx.look.chunk);
    const steps = 12;
    const roles: Role[] = [];
    for (let i = 0; i <= steps; i += 1) {
      const t = (i / steps) * END;
      if (t < BLAST) roles.push(t < 0.06 ? 'core' : t < 0.22 ? 'primary' : 'secondary');
      else if (t < FREEZE) roles.push('secondary');
      else {
        const q = (t - FREEZE) / R;
        roles.push(q < 0.4 ? 'secondary' : q < 0.85 ? 'primary' : 'core');
      }
    }
    const uB = BLAST / END;
    const uF = FREEZE / END;
    fx.sprites({
      name: 'fireball', sprite: 'puff', count: puffs * n, emit: 0, life: END, from: { shape: 'disc', r: 0.15 * fire },
      speed: calm ? [0.6 * fire, 1.6 * fire] : [1.2 * fire, 3 * fire], drag: 6, size: [0.26 * P, 0.42 * P],
      sizeOver: keys([0, 0.52], [uB * 0.5, 1], [uB, 1.05], [uF, 1.05], [uF + (1 - uF) * 0.5, 0.75], [1, 0]),
      rot: [0, 6.28], color: roles, glow: flat ? 0 : 0.85,
      // Depth: the puffs swell out through a ball, not a disc, and gather back to the centre as the rewind pulls.
      depthOffset: (p) => {
        const q = p.u <= uF ? 0 : ease.in((p.u - uF) / (1 - uF));
        return (p.r[3] - 0.5) * 1.5 * fire * (1 - q);
      },
      pull: { to: [0, 0], over: (u) => (u <= uF ? 0 : ease.in((u - uF) / (1 - uF))) },
    });
  }

  // ---- the shards: each shard's flight is recorded (under the game's gravity, wind and floor) and then played back
  // in reverse, every shard retracing its own path home. A sim runs it for the spark each one snaps home with.
  const seed = fx.rand.int(0x7fffffff);
  const init = (): State => ({ rng: new Rng(seed), shards: [], ready: false });
  const setup = (s: State, io: SimIo): void => {
    const rng = s.rng;
    const count = Math.max(1, Math.round(fx.p.shards * io.intensity * io.density));
    for (let i = 0; i < count; i += 1) {
      const a = rng.angle();
      const v = throwSpeed * rng.range(0.45, 1);
      const h = 0.12 * fire * Math.sqrt(rng.next());
      let hy = Math.sin(a) * h;
      if (io.floor && hy < io.floor.y) hy = io.floor.y;
      const order = count === 1 ? 0 : i / (count - 1);
      s.shards.push({
        hx: Math.cos(a) * h, hy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, launch: EMIT * order, px: [], py: [],
        rot: rng.angle(), spin: spinRate * rng.range(6, 14) * rng.sign(), size: rng.range(0.085, 0.13), aspect: rng.range(1.4, 2.1), r: rng.next(),
        // The last one thrown is the first to start home.
        back: FREEZE + stagger * (1 - order),
      });
    }
    s.ready = true;
  };
  const step = (s: State, dt: number, t: number, io: SimIo): void => {
    if (!s.ready) setup(s, io);
    if (t > BLAST + dt) return;
    const g = weight * io.gravity;
    for (const p of s.shards) {
      if (t >= p.launch) {
        if (p.px.length === 0) {
          p.px.push(p.hx);
          p.py.push(p.hy);
        } else if (t <= BLAST) {
          p.vx += io.wind * dt;
          p.vy -= g * dt;
          p.vx *= 1 - 1.2 * dt;
          p.vy *= 1 - 1.2 * dt;
          const x = p.px[p.px.length - 1]! + p.vx * dt;
          let y = p.py[p.py.length - 1]! + p.vy * dt;
          if (io.floor && y < io.floor.y) {
            y = io.floor.y;
            p.vx *= 1 - io.floor.friction;
            p.vy = p.vy < 0 ? -p.vy * io.floor.bounce : p.vy;
          }
          p.px.push(x);
          p.py.push(y);
        }
      }
    }
  };

  // ---- depth: the same seeded flights are replayed through sprites with `each` and `depthOffset`, so the spatial
  // view gets real per-shard depth while flat hosts land on the exact 2D marks they always drew.
  const maxShards = Math.max(1, Math.round(fx.p.shards * fx.intensity));
  const seeds: Seed[] = [];
  {
    const rng = new Rng(seed);
    for (let i = 0; i < maxShards; i += 1) {
      const a = rng.angle();
      const v = throwSpeed * rng.range(0.45, 1);
      const h = 0.12 * fire * Math.sqrt(rng.next());
      let hy = Math.sin(a) * h;
      if (fx.look.floor && hy < fx.look.floor.y) hy = fx.look.floor.y;
      seeds.push({
        hx: Math.cos(a) * h, hy, hz: 0, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: 0,
        rot: rng.angle(), spin: spinRate * rng.range(6, 14) * rng.sign(), size: rng.range(0.085, 0.13), aspect: rng.range(1.4, 2.1), r: rng.next(),
      });
    }
    // Depth for the spatial view, drawn after the planar values: the blast opens out into a ball around the origin.
    // The z speed is kept modest so the ball stays inside the host's framed extent.
    for (const q of seeds) {
      q.hz = (rng.next() * 2 - 1) * 0.12 * fire;
      q.vz = Math.hypot(q.vx, q.vy) * rng.range(-0.9, 0.9) * 0.35;
    }
  }
  const SIM = 1 / 60;
  const K_FREEZE = 24;
  const firstStep = (launch: number): number => {
    let k = 0;
    while (k * SIM < launch) k += 1;
    return k;
  };
  /** One shard's recorded path up to its freeze, integrated exactly as the snap simulation integrates it. */
  const record = (q: Seed, launch: number, len: number): { px: number[]; py: number[]; pz: number[] } | null => {
    if (len <= 0) return null;
    const px: number[] = [], py: number[] = [], pz: number[] = [];
    let vx = q.vx, vy = q.vy, vz = q.vz;
    // Fixed base gravity and no wind here: the game's own wind, lift and gravity styling reaches these sprites
    // through the engine's particle place, which each() adds onto.
    const g = weight;
    const floor = fx.look.floor ?? null;
    for (let k = 0; k <= K_FREEZE && px.length < len; k += 1) {
      const tt = k * SIM;
      if (tt >= launch) {
      if (px.length === 0) {
        px.push(q.hx); py.push(q.hy); pz.push(q.hz);
      } else if (tt <= BLAST) {
        vy -= g * SIM;
        vx *= 1 - 1.2 * SIM;
        vy *= 1 - 1.2 * SIM;
        vz *= 1 - 1.2 * SIM;
        const x = px[px.length - 1]! + vx * SIM;
        let y = py[py.length - 1]! + vy * SIM;
        const z = pz[pz.length - 1]! + vz * SIM;
        if (floor && y < floor.y) {
          y = floor.y;
          vx *= 1 - floor.friction;
          vy = vy < 0 ? -vy * floor.bounce : vy;
        }
        px.push(x); py.push(y); pz.push(z);
      }
      }
    }
    return { px, py, pz };
  };
  const stateAt = (i: number, n: number, t: number) => {
    const q = seeds[Math.min(i, seeds.length - 1)]!;
    const order = n === 1 ? 0 : i / (n - 1);
    const launch = EMIT * order;
    const back = FREEZE + stagger * (1 - order);
    const k0 = firstStep(launch);
    const kmax = Math.min(Math.floor(t / SIM + 1e-6) - 1, K_FREEZE);
    return { q, launch, back, len: kmax >= k0 ? kmax - k0 + 1 : 0 };
  };
  /** Where a shard is at time t on its recorded path, its clock value, or null when it is not on screen. */
  const at = (st: { q: Seed; launch: number; back: number; len: number }, t: number): { x: number; y: number; z: number; tau: number } | null => {
    if (st.len <= 0 || t < st.launch) return null;
    const path = record(st.q, st.launch, st.len);
    if (!path) return null;
    const last = (st.len - 1) / RATE;
    let tau: number;
    if (t <= st.back) tau = Math.min(t - st.launch, last);
    else {
      const u = (t - st.back) / trip;
      if (u >= 1) return null;
      tau = last * (1 - u ** 1.4);
    }
    const f = Math.min(st.len - 1, Math.max(0, tau * RATE));
    const i = Math.floor(f);
    const j = Math.min(st.len - 1, i + 1);
    const w = f - i;
    return {
      x: path.px[i]! + (path.px[j]! - path.px[i]!) * w,
      y: path.py[i]! + (path.py[j]! - path.py[i]!) * w,
      z: path.pz[i]! + (path.pz[j]! - path.pz[i]!) * w,
      tau,
    };
  };
  const flightOf = (p: Readonly<{ i: number; n: number; age: number }>, t: number) => {
    const st = stateAt(p.i, p.n, t);
    return { st, cur: at(st, t) };
  };

  const roleOf = (q: Seed): Role => (q.r < 0.32 ? 'secondary' : q.r < 0.64 ? 'accent' : 'primary');
  const shardCount = fx.p.shards * fx.intensity;
  // The shards are drawn from those recorded paths as depth-fanned sprites: streaks, frozen glow, and the shards.
  // Each role is its own layer, so a game's recolour and a part's own tone reach every one of them.
  for (const role of ['core', 'secondary', 'accent', 'primary'] as const) {
    fx.sprites({
      name: 'shards', sprite: 'spark', count: shardCount, emit: 0, life: [END, END], alpha: 1, alphaOver: () => 1,
      size: [1, 1], aspect: [1, 1], rot: [0, 0], from: { shape: 'point' }, color: role, glow: flat ? 0 : 1,
      depthOffset: (p) => {
        const { st, cur } = flightOf(p, p.age);
        const before = at(st, p.age - 0.035);
        return cur && before ? (cur.z + before.z) / 2 : 0;
      },
      each: (p) => {
        const t = p.age;
        const { st, cur } = flightOf(p, t);
        const before = at(st, t - 0.035);
        if (!cur || !before || pix || (t > BLAST && t <= st.back) || (soft ? 'core' : roleOf(st.q)) !== role) { p.alpha = 0; p.size = 0; return; }
        const len = Math.hypot(cur.x - before.x, cur.y - before.y);
        if (!(len > 0.08)) { p.alpha = 0; p.size = 0; return; }
        const w = soft ? 0.035 : 0.04;
        p.x += (cur.x + before.x) / 2;
        p.y += (cur.y + before.y) / 2;
        p.size = w * fx.look.chunk;
        p.aspect = len / 2 / w;
        p.rot = Math.atan2(cur.y - before.y, cur.x - before.x);
        p.alpha = soft ? 0.7 : 1;
      },
    });
  }
  fx.sprites({
    name: 'shards', sprite: 'glow', count: shardCount, emit: 0, life: [END, END], alpha: 1, alphaOver: () => 1,
    size: [1, 1], aspect: [1, 1], rot: [0, 0], from: { shape: 'point' }, color: 'accent',
    depthOffset: (p) => {
      const cur = flightOf(p, p.age).cur;
      return cur ? cur.z : 0;
    },
    each: (p) => {
      const t = p.age;
      const { st, cur } = flightOf(p, t);
      if (!cur || !soft || !(t > BLAST && t <= st.back)) { p.alpha = 0; p.size = 0; return; }
      p.x += cur.x;
      p.y += cur.y;
      p.size = st.q.size * 2.6 * fx.look.chunk;
      p.alpha = 0.45;
    },
  });
  for (const role of ['secondary', 'accent', 'primary'] as const) {
    fx.sprites({
      name: 'shards', sprite: 'shard', count: shardCount, emit: 0, life: [END, END], alpha: 1, alphaOver: () => 1,
      size: [1, 1], aspect: [1, 1], rot: [0, 0], from: { shape: 'point' }, color: role, glow: flat ? 0 : 0.75,
      depthOffset: (p) => {
        const cur = flightOf(p, p.age).cur;
        return cur ? cur.z : 0;
      },
      each: (p) => {
        const t = p.age;
        const { st, cur } = flightOf(p, t);
        const frozen = t > BLAST && t <= st.back;
        const want: Role = frozen && flat ? 'accent' : roleOf(st.q);
        if (!cur || want !== role) { p.alpha = 0; p.size = 0; return; }
        p.x += cur.x;
        p.y += cur.y;
        p.size = st.q.size * Math.min(1, (t - st.launch) / 0.05) * fx.look.chunk;
        p.aspect = st.q.aspect;
        p.rot = st.q.rot + st.q.spin * cur.tau;
        p.alpha = 1;
      },
    });
  }

  // Each shard snaps home with a tiny spark: four short streaks and a hot dot that shrink away in an eighth of a second.
  const drawSnaps = (s: State, pen: Pen, t: number): void => {
    for (const p of s.shards) {
      const since = t - (p.back + trip);
      if (p.px.length > 0 && since >= 0 && since <= SNAP) {
        const left = 1 - since / SNAP;
        const out = 0.05 + 0.2 * ease.outCubic(since / SNAP);
        for (let j = 0; j < 4; j += 1) {
          const a = p.r * TAU + (j * TAU) / 4;
          pen.mark({
            x: p.hx + Math.cos(a) * out, y: p.hy + Math.sin(a) * out, size: 0.04 * left, aspect: pix ? 1 : 2.6, rot: a,
            sprite: 'spark', color: j % 2 === 0 ? 'accent' : 'core', alpha: 1, glow: flat ? 0 : 1, rand: p.r,
          });
        }
        pen.mark({ x: p.hx, y: p.hy, size: 0.06 * left, sprite: 'mote', color: 'core', alpha: 1, glow: flat ? 0 : 1, rand: p.r });
      }
    }
  };

  fx.sim<State>({ name: 'snaps', init, step: (s, dt, t, _rng, io) => step(s, dt, t, io), draw: (s, pen, t) => drawSnaps(s, pen, t) });

  fx.light({
    name: 'light', dur: END + 0.08, color: 'primary', radius: 3 + 2 * fire,
    intensity: keys([0, 2], [BLAST / (END + 0.08), 0.7], [FREEZE / (END + 0.08), 0.7], [END / (END + 0.08), 1.1], [1, 0]),
  });

  fx.feel(calm ? { hitstop: 30 } : { shake: 0.22, hitstop: 30 });
  fx.feel({ at: END, zoom: calm ? 0 : 0.02 });
  fx.sound('explosion', { volume: 0.55 });
  fx.sound('rise', { at: FREEZE, volume: 0.5 });
  fx.sound('pop', { at: END, volume: 0.45, pitch: 1.4 });
}

export default defineEffect({
  id: 'signature.shards-fly-home',
  title: 'Rewound blast',
  category: 'signature',
  kind: 'debris',
  objects: [],
  use: 'A blast that takes itself back, for rewinding time, a dud or a dream: play it where the explosion happens and everything flies home.',
  find: {
    en: ['rewind', 'rewound explosion', 'reverse explosion', 'time rewind', 'undo blast', 'dud', 'reassemble', 'time reverse'],
    zh: ['倒放爆炸', '时间倒流', '回溯', '逆转爆炸', '哑弹', '碎片复原'],
  },
  events: [],
  timing: 'once',
  duration: 1.45,
  extent: 2,
  extentMax: 3.3,
  elemental: true,
  params: {
    shards: { default: 16, min: 4, max: 36, about: 'How many shards are flung out and fly home.' },
    hang: { default: 0.26, min: 0.1, max: 0.38, about: 'Seconds everything hangs frozen in the air before the rewind begins.' },
    rewind: { default: 0.42, min: 0.28, max: 0.48, about: 'Seconds the rewind takes, from the first shard leaving its frozen spot to the fireball going out.' },
    throw: { default: 6, min: 3, max: 9, about: 'Top speed the shards are flung at, in units per second: how far they fly before they freeze.' },
    spin: { default: 1, min: 0, max: 2.5, about: 'How fast the shards tumble as they fly; the rewind turns them back. 0 keeps them from turning.' },
    weight: { default: 3, min: 0.5, max: 8, about: 'How fast flung shards sag under the game\'s gravity, in units per second squared; the rewind lifts them back.' },
    fireball: { default: 12, min: 0, max: 26, about: 'Puffs in the fireball that billows out, freezes and shrinks back to a point; 0 for none.' },
    fireSize: { default: 1, min: 0.5, max: 1.6, about: 'Size of the fireball and the flashes, as a share of the usual size.' },
    shock: { default: 1.6, min: 0.8, max: 2.4, about: 'Radius in units of the shock ring that leaves with the blast and comes back with the rewind.' },
  },
  variants: {
    dud: {
      about: 'A fizzling dud: a small, weak pop whose few shards barely leave before snapping home.',
      params: { shards: 7, throw: 3, fireSize: 0.6, fireball: 6, shock: 0.9, hang: 0.12 },
    },
    dream: {
      about: 'A dreamy rewind in soft violet: a long frozen hang and a slow, gentle drift home.',
      colors: ['#b9a0ff', '#5a3dc8', '#9ffcff'], params: { hang: 0.38, rewind: 0.48, spin: 0.4, weight: 0.5 },
    },
    glass: {
      about: 'A shattered pane putting itself back: a storm of icy shards and no fireball.',
      colors: ['#bff4ff', '#3a9bd9', '#ffffff'], params: { shards: 34, throw: 7.5 }, parts: { fireball: { off: true } },
    },
    gilded: {
      about: 'Shards of a gilded vase fly apart and draw back together along slow glowing gold seams.',
      colors: ['#ffd400', '#9a5600', '#ffae1a'],
      params: { shards: 30, throw: 4.2, spin: 0.5, hang: 0.3, rewind: 0.48, fireball: 4, fireSize: 0.65, shock: 1.3 },
    },
    inferno: {
      about: 'A big fiery blast thrown wide before it all pulls back together, with a heavier shake.',
      colors: ['#ff8a1f', '#c4260b', '#ffe066'], params: { fireball: 22, fireSize: 1.45, throw: 8, shock: 2.2 }, shake: 1.5,
    },
  },
  source: 'explosions/shards-fly-home',
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
