import { bump, defineEffect, ease, hash01, keys, Rng, TAU } from '../../core/index.ts';
import type { Fx, Pen, Role, SimIo, Vec3 } from '../../core/index.ts';

type Params = 'count' | 'cloudSize' | 'jitter' | 'bugSize' | 'drift' | 'wingFlutter' | 'trails' | 'scatter';

/** Two seconds: a whole number of drawings in both stepped themes (30 at 15 fps toon, 24 at 12 fps pixel). */
const PERIOD = 2;
/** Seconds the scatter release takes after stop(). */
const RELEASE = 0.55;
/** History positions per insect for short dart streaks. */
const HISTORY = 5;
/** Gentle downward weight on hovering insects, scaled by io.gravity so gravity: 0 lifts the cloud slightly. */
const WEIGHT = 0.45;
/** End the scatter while there is still enough contrast to see individual bugs. */
const SCATTER_TIME = 0.38;

interface Bug {
  rng: Rng;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  homeX: number;
  homeY: number;
  homeZ: number;
  dart: number;
  size: number;
  phase: number;
  freq: number;
  swirl: number;
  role: Role;
  r: number;
  tx: number[];
  ty: number[];
  tz: number[];
}

interface State {
  bugs?: Bug[];
}

/** Collective cloud drift and stretch at time t; repeats seamlessly every PERIOD seconds. */
function cloudMotion(t: number, drift: number, phase: number, calm: boolean): { cx: number; cy: number; cz: number; sx: number; sy: number } {
  if (calm || drift <= 0) return { cx: 0, cy: 0, cz: 0, sx: 1, sy: 1 };
  const w = (t * TAU) / PERIOD;
  const cx = Math.sin(w + phase) * drift;
  const cy = Math.sin(w * 2 + phase * 1.7) * drift * 0.52;
  const cz = Math.cos(w + phase * 1.3) * drift * 0.68;
  const stretch = Math.sin(w + phase * 0.5) * (0.24 * (0.45 + drift));
  return { cx, cy, cz, sx: 1 + stretch, sy: 1 - stretch * 0.72 };
}

/** Shared builder for normal and reduced-motion versions. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { cloudSize, jitter, bugSize, drift, wingFlutter, trails, scatter } = fx.p;
  const n = fx.intensity;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const baseCount = Math.max(4, Math.round(fx.p.count * n));
  const simSeed = fx.rand.int(0x7fffffff);
  const driftPhase = fx.rand.next() * TAU;
  const eddyPhaseA = fx.rand.next() * TAU;
  const eddyPhaseB = eddyPhaseA + 2.15;

  const visibleCount = (io: SimIo): number =>
    io.density > 0 ? Math.max(1, Math.round(baseCount * io.density)) : 0;

  // The play and part densities arrive with SimIo. Build just that many insects, even on the first drawing.
  // Each insect has its own dart sequence so thinning wings or trails cannot change the survivors' paths.
  const init = (): State => ({});
  const swarm = (io: SimIo): Bug[] => {
    const count = visibleCount(io);
    const rng = new Rng(simSeed);
    const bugs: Bug[] = [];
    const sizeBoost = (soft ? 1.3 : 1) * (calm ? 1.15 : 1);
    for (let i = 0; i < count; i += 1) {
      const a = rng.angle();
      // Tight cluster with bugs throughout the core and edges so it never hollows into a ring.
      const dist = cloudSize * (0.08 + 0.92 * Math.sqrt(rng.next())) * rng.range(0.45, 0.98);
      const hx = Math.cos(a) * dist;
      const hy = Math.sin(a) * dist * 0.84;
      const speed = calm ? rng.range(0.22, 0.48) : rng.range(1.4, 3.2) * Math.sqrt(jitter);
      const va = rng.angle();
      const bug: Bug = {
        rng: new Rng(rng.int(0x7fffffff)),
        x: hx,
        y: hy,
        z: 0,
        vx: Math.cos(va) * speed,
        vy: Math.sin(va) * speed,
        vz: 0,
        homeX: hx,
        homeY: hy,
        homeZ: 0,
        dart: rng.range(0.03, 0.14) / Math.max(0.4, Math.sqrt(jitter)),
        size: rng.range(0.052, 0.082) * bugSize * sizeBoost,
        phase: rng.angle(),
        freq: rng.range(28, 44),
        swirl: rng.sign(),
        role: i % 2 === 0 ? 'primary' : 'secondary',
        r: rng.next(),
        tx: [hx],
        ty: [hy],
        tz: [0],
      };
      bug.homeZ = Math.sin(bug.phase * 1.7 + bug.r * TAU) * cloudSize * 0.72;
      bug.z = bug.homeZ;
      bug.vz = Math.cos(bug.phase * 2.3 + bug.r * 5.1) * speed * 0.65;
      bug.tz[0] = bug.homeZ;
      bugs.push(bug);
    }
    return bugs;
  };

  const step = (s: State, dt: number, t: number, _rng: Rng, io: SimIo): void => {
    const floor = io.floor;
    const cloud = cloudMotion(t, drift, driftPhase, calm);

    if (!s.bugs) {
      s.bugs = swarm(io);
      if (floor) {
        for (const b of s.bugs) {
          if (b.y < floor.y) {
            b.y = floor.y + Math.abs(b.y - floor.y) * 0.35;
            b.homeY = Math.max(b.homeY, floor.y + 0.05);
          }
        }
      }
    }

    const fall = WEIGHT * io.gravity;
    // Hovering insects steer back into the wind. A gust can displace the
    // cloud within its home radius. Free flight on release feels all of it.
    const windX = io.wind / (1 + Math.abs(io.wind) / (8 * cloudSize));
    const liftY = fx.look.lift / (1 + Math.abs(fx.look.lift) / (8 * cloudSize));
    const leash = cloudSize * 1.12;
    const jSpeed = (1.7 + 1.85 * jitter) * (0.7 + 0.35 * cloudSize);

    for (const b of s.bugs) {
      const rng = b.rng;
      if (io.stopped) {
        // Sudden radial flee burst away from the cloud centre when stopped, with slight erratic flutter.
        const dx = b.x - cloud.cx;
        const dy = b.y - cloud.cy;
        const dist = Math.hypot(dx, dy);
        const ux = dist > 0.02 ? dx / dist : Math.cos(b.phase);
        const uy = dist > 0.02 ? dy / dist : Math.sin(b.phase);
        const kick = (1.25 + 1.45 * b.r) * scatter;
        const flutter = calm ? 0 : Math.sin(t * 22 + b.phase) * 0.75 * jitter;
        const dz = b.z - cloud.cz;
        const uz = Math.sin(b.phase + b.r * TAU) * 0.55 + (dz / Math.max(0.35, Math.abs(dz) + dist)) * 0.65;
        b.vx += (6 * (ux * kick - uy * flutter) + io.wind) * dt;
        b.vy += (6 * (uy * kick + ux * flutter - fall) + fx.look.lift) * dt;
        b.vz += 6 * uz * kick * dt;
        const drag = Math.max(0, 1 - 3.1 * dt);
        b.vx *= drag;
        b.vy *= drag;
        b.vz *= drag;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.z += b.vz * dt;
      } else if (calm) {
        // Calm reduced-motion mode: gentle slow figure-8 hover around each bug's home spot, still feeling gravity/wind.
        const targetX = b.homeX + Math.sin(t * 1.5 + b.phase) * cloudSize * 0.14 + windX * 0.05;
        const targetY = b.homeY + Math.sin(t * 3.0 + b.phase * 1.3) * cloudSize * 0.08 - fall * 0.18 + liftY * 0.05;
        const targetZ = b.homeZ + Math.cos(t * 1.5 + b.phase * 1.7) * cloudSize * 0.14;
        b.vx = (targetX - b.x) * 4.5;
        b.vy = (targetY - b.y) * 4.5;
        b.vz = (targetZ - b.z) * 4.5;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.z += b.vz * dt;
      } else {
        // Fast, erratic insect darting: short direction snaps criss-crossing the drifting, stretching cloud.
        b.dart -= dt;
        const ox = b.x - cloud.cx;
        const oy = b.y - cloud.cy;
        const oz = b.z - cloud.cz;
        const nx = ox / Math.max(0.2, cloud.sx);
        const ny = oy / Math.max(0.2, cloud.sy);
        const dist = Math.hypot(nx, ny);

        if (b.dart <= 0) {
          b.dart = rng.range(0.05, 0.15) / Math.max(0.35, Math.sqrt(jitter));
          // Pick a fresh sharp dart direction, steering back across the cloud centre when near the rim.
          let aim = rng.angle();
          if (dist > cloudSize * 0.58) {
            const inward = Math.atan2(-oy, -ox);
            aim = inward + rng.range(-0.95, 0.95);
          }
          const burst = jSpeed * rng.range(0.5, 1.15);
          b.vx = b.vx * 0.22 + Math.cos(aim) * burst;
          b.vy = b.vy * 0.22 + Math.sin(aim) * burst * 0.86;
          const dartZ = Math.sin(t * 19.3 + b.phase * 2.7 + b.r * 13.7);
          const pullZ = Math.abs(oz) > cloudSize * 0.58 ? -Math.sign(oz) * 0.65 : 0;
          b.vz = b.vz * 0.22 + (dartZ * 0.72 + pullZ) * burst * 0.75;
        }

        // Elastic pull toward the drifting cloud and gentle home anchor + bidirectional buzz swirl so the core stays full.
        const hx = cloud.cx + b.homeX * cloud.sx * 0.55;
        const hy = cloud.cy + b.homeY * cloud.sy * 0.55;
        const hz = cloud.cz + b.homeZ * 0.55;
        const pull = 2.6 + (dist > leash ? 18 * (dist - leash) : 0);
        const ax = -nx * pull + (hx - b.x) * 1.4 - oy * 0.85 * b.swirl + windX;
        const ay = -ny * pull + (hy - b.y) * 1.4 + ox * 0.85 * b.swirl + liftY - fall;
        const az = -oz * 2.6 + (hz - b.z) * 1.4 + ox * 0.5 * b.swirl;
        b.vx += ax * dt;
        b.vy += ay * dt;
        b.vz += az * dt;
        const drag = Math.max(0, 1 - 2.35 * dt);
        b.vx *= drag;
        b.vy *= drag;
        b.vz *= drag;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.z += b.vz * dt;
      }

      if (floor && b.y < floor.y) {
        b.y = floor.y;
        if (b.vy < 0) b.vy = -b.vy * Math.max(0.25, floor.bounce);
        b.vx *= 1 - floor.friction;
        b.vz *= 1 - floor.friction;
      }

      b.tx.unshift(b.x);
      b.ty.unshift(b.y);
      b.tz.unshift(b.z);
      if (b.tx.length > HISTORY) {
        b.tx.pop();
        b.ty.pop();
        b.tz.pop();
      }
    }
  };

  /** All styles scatter the same live insects, including their wings and trails. */
  const handoff = (io: SimIo): number => {
    if (!io.stopped) return 1;
    const p = io.sinceStop / SCATTER_TIME;
    return p >= 1 ? 0 : 1 - ease.in(p);
  };

  /** Quick settle from 0.65 to 1 over the first 0.08s so bugs are already visible on frame 0 without popping. */
  const popIn = (t: number, r: number): number => Math.min(1, 0.65 + 0.35 * Math.max(0, (t + r * 0.04) / 0.08));

  // ---- Part 1: dart streaks behind fast-zipping insects
  // Bodies, wings and trails sample the same keyed displacement, even if
  // one part is disabled. The next steering step starts from the true path.
  const position = (b: Bug, t: number): Vec3 => {
    const tick = Math.floor(t * 24 + 1e-6);
    const key = Math.floor(b.r * 0x7fffffff);
    const amount = fx.look.jitter * 0.24;
    return [
      b.x + (amount ? amount * (hash01(simSeed, key, 0, tick) - 0.5) : 0),
      b.y + (amount ? amount * (hash01(simSeed, key, 1, tick) - 0.5) : 0),
      b.z + (amount ? amount * (hash01(simSeed, key, 2, tick) - 0.5) : 0),
    ];
  };

  const drawTrails = (s: State, pen: Pen, t: number, io: SimIo): void => {
    if (trails <= 0) return;
    const leave = handoff(io);
    if (leave <= 0) return;
    const floorY = io.floor ? io.floor.y : -Infinity;
    const minSpeed = calm ? 0.14 : 0.95;
    for (const b of s.bugs ?? swarm(io)) {
      const [bodyX, bodyY, bodyZ] = position(b, t);
      const grow = popIn(t, b.r) * leave;
      const spd = Math.hypot(b.vx, b.vy);
      if (grow > 0.05 && b.tx.length >= 2 && spd >= minSpeed) {
        const tailIdx = Math.min(b.tx.length - 1, Math.max(1, Math.round(1.4 + trails * 1.4)));
        const qx = b.tx[tailIdx]!;
        const qy = Math.max(floorY, b.ty[tailIdx]!);
        const qz = b.tz[tailIdx]!;
        const len = Math.hypot(bodyX - qx, bodyY - qy);
        if (len >= 0.025) {
          const streakLen = Math.min(len * (0.58 + 0.35 * trails), 0.3 * trails * bugSize);
          const ux = (bodyX - qx) / len;
          const uy = (bodyY - qy) / len;
          const mx = bodyX - ux * streakLen * 0.55;
          const my = Math.max(floorY, bodyY - uy * streakLen * 0.55);
          const mz = bodyZ - (bodyZ - qz) * Math.min(1, (streakLen * 0.55) / len);
          const rot = Math.atan2(uy, ux);
          const w = (pixel ? 0.024 : soft ? 0.036 : 0.026) * bugSize * grow;
          pen.mark({
            x: mx,
            y: my,
            z: mz,
            size: w,
            aspect: pixel ? 1.4 : Math.max(1.6, streakLen / Math.max(0.01, w * 2)),
            rot,
            sprite: 'spark',
            color: b.role === 'secondary' ? 'primary' : 'secondary',
            alpha: flat ? 1 : 0.78 * grow,
            glow: soft ? 0.58 : 0,
            rand: b.r,
          });
        }
      }
    }
  };

  // ---- Part 2: rapid fluttering wing glints beside each buzzing insect (accent colour)
  const drawWings = (s: State, pen: Pen, t: number, io: SimIo): void => {
    if (wingFlutter <= 0) return;
    const leave = handoff(io);
    if (leave <= 0) return;
    const floorY = io.floor ? io.floor.y : -Infinity;
    for (const b of s.bugs ?? swarm(io)) {
      const [bodyX, bodyY, bodyZ] = position(b, t);
      const grow = popIn(t, b.r) * leave;
      if (grow > 0.05) {
        const heading = Math.hypot(b.vx, b.vy) > 0.05 ? Math.atan2(b.vy, b.vx) : b.phase;
        const beat = calm ? 0.85 : 0.5 + 0.5 * Math.sin(t * b.freq + b.phase);
        const wingReach = b.size * (0.86 + 0.42 * wingFlutter) * (0.72 + 0.28 * beat);
        const px = -Math.sin(heading);
        const py = Math.cos(heading);
        const wSize = b.size * (pixel ? 0.55 : soft ? 0.62 : 0.56) * Math.sqrt(wingFlutter) * (0.7 + 0.3 * beat) * grow;
        if (wSize > 0.004) {
          if (pixel) {
            // Pixel art: one crisp side-flutter glint per bug alternating sides so tiny insects stay legible blocks.
            const side = Math.sin(t * b.freq + b.phase) >= 0 ? 1 : -1;
            pen.mark({
              x: bodyX + px * wingReach * side * 0.85,
              y: Math.max(floorY, bodyY + py * wingReach * side * 0.85),
              z: bodyZ + side * 0.006,
              size: wSize,
              aspect: 1,
              rot: 0,
              sprite: 'mote',
              color: 'accent',
              alpha: 1,
              glow: 0,
              rand: b.r,
            });
          } else {
            for (const side of [-1, 1] as const) {
              const wx = bodyX + px * wingReach * side * 0.72 - Math.cos(heading) * b.size * 0.22;
              const wy = Math.max(floorY, bodyY + py * wingReach * side * 0.72 - Math.sin(heading) * b.size * 0.22);
              pen.mark({
                x: wx,
                y: wy,
                z: bodyZ + side * 0.006,
                size: wSize,
                aspect: soft ? 2.0 : 1.45,
                rot: heading + side * (0.9 + 0.35 * beat),
                sprite: soft ? 'spark' : 'mote',
                color: 'accent',
                alpha: flat ? 1 : 0.94 * grow,
                glow: soft ? 0.78 : 0,
                rand: b.r,
              });
            }
          }
        }
      }
    }
  };

  // ---- Part 3: the buzzing insect bodies (tight darting specks in primary & secondary)
  const drawBugs = (s: State, pen: Pen, t: number, io: SimIo): void => {
    const leave = handoff(io);
    if (leave <= 0) return;
    const floorY = io.floor ? io.floor.y : -Infinity;
    for (const b of s.bugs ?? swarm(io)) {
      const [bodyX, bodyY, bodyZ] = position(b, t);
      const grow = popIn(t, b.r) * leave;
      if (grow > 0.05) {
        const spd = Math.hypot(b.vx, b.vy);
        const rot = spd > 0.05 ? Math.atan2(b.vy, b.vx) : b.phase;
        // Sharp diamond/triangle/square insect silhouette stretched slightly along its dart velocity.
        const aspect = pixel ? 1 : 1.25 + Math.min(0.42, spd * 0.075);
        pen.mark({
          x: bodyX,
          y: Math.max(floorY, bodyY),
          z: bodyZ + 0.002,
          size: b.size * grow,
          aspect,
          rot,
          sprite: 'shard',
          color: b.role,
          alpha: flat ? 1 : Math.min(1, 0.98 * leave + 0.02),
          glow: soft ? 0.65 : 0,
          rand: b.r,
        });
      }
    }
  };

  // ---- Part 4: quick curling buzz-path arcs weaving through the cloud (fx.ribbon)
  if (trails > 0) {
    const eddyDefs = [
      { at: 0, phase: eddyPhaseA, dir: 1, rx: 0.78, ry: 0.56, curl: 2 },
      { at: 0.5, phase: eddyPhaseB, dir: -1, rx: 0.68, ry: 0.72, curl: -2 },
    ] as const;
    const widthScale = (calm ? 0.028 : 0.044) * Math.sqrt(trails) * (0.75 + 0.25 * bugSize) * (flat ? 1.1 : 1.08);
    for (const e of eddyDefs) {
      const path = (s: number, u: number): Vec3 => {
        const t = e.at + u;
        const cloud = cloudMotion(t, drift, driftPhase, calm);
        const angle = e.phase + e.dir * (s * TAU * 0.95 + (calm ? 0 : u * 0.6));
        const lobe = 0.68 + 0.32 * Math.cos(s * TAU * e.curl + e.phase);
        const x = cloud.cx + Math.cos(angle) * cloudSize * e.rx * lobe * cloud.sx;
        const y = cloud.cy + Math.sin(angle) * cloudSize * e.ry * lobe * cloud.sy;
        const z = cloud.cz + Math.sin(angle * 1.5 + e.phase) * cloudSize * 0.52 * lobe;
        return [x, y, z];
      };
      fx.ribbon({
        name: 'eddies',
        at: e.at,
        dur: 1,
        path,
        head: (u) => ease.out(Math.min(1, u * 1.45)),
        tail: (u) => ease.in(Math.max(0, (u - 0.26) / 0.74)),
        width: (u) => widthScale * bump(0.42)(u),
        taper: (s) => Math.sin(Math.PI * s) ** 0.75,
        color: ['secondary', 'primary', 'accent'],
        alpha: flat ? 1 : 0.62,
        glow: soft ? 0.52 : 0,
        segments: 20,
        // Width thins to 0 while alpha stays 1 (no flat-theme ghost), then alpha cuts to 0 so no ribbon vertices remain.
        close: { size: keys([0, 1], [0.22, 0]), alpha: keys([0, 1], [0.22, 1], [0.24, 0]) },
      });
    }
  }

  fx.sim<State>({ name: 'trails', facing: 'upright', init, step, draw: drawTrails });
  fx.sim<State>({ name: 'wings', facing: 'upright', init, step, draw: drawWings });
  fx.sim<State>({ name: 'bugs', facing: 'upright', init, step, draw: drawBugs });

  // ---- Sound: a faint buzzing hum while hovering, and a quick scatter flutter on stop
  fx.sound('charge', { loop: true, volume: 0.24, pitch: 1.4 });
  fx.sound('whoosh', { when: 'stop', volume: 0.35, pitch: 1.55 });
}

export default defineEffect({
  id: 'ambient.bugs',
  title: 'Insect swarm',
  category: 'ambient',
  use: 'A tight cloud of gnats or flies hovers and darts erratically over a swamp, carcass or lamp; place it where the swarm buzzes and stop it to scatter them.',
  find: {
    en: ['insect swarm', 'bugs', 'gnats', 'flies', 'swarm', 'midges', 'mosquitos', 'buzzing', 'wasps', 'moths'],
    zh: ['虫群', '飞虫', '苍蝇', '蚊虫', '昆虫', '嗡嗡飞虫'],
  },
  events: [],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0,
  extent: 1.7,
  extentMax: 4,
  elemental: true,
  params: {
    count: { default: 22, min: 6, max: 54, about: 'Number of insects buzzing in the cloud.' },
    cloudSize: { default: 0.85, min: 0.35, max: 1.8, about: 'Radius of the hovering insect cloud, in units.' },
    jitter: { default: 1, min: 0.25, max: 2.4, about: 'How fast and abruptly each insect darts and changes direction.' },
    bugSize: { default: 1, min: 0.6, max: 1.8, about: 'Size of each insect speck and its fluttering wings.' },
    drift: { default: 0.22, min: 0, max: 0.6, about: 'How far the cloud as a whole drifts and stretches as it hovers; 0 holds the cloud centred.' },
    wingFlutter: { default: 1, min: 0, max: 2, about: 'Prominence of the fluttering wing glints beside each insect; 0 for none.' },
    trails: { default: 1, min: 0, max: 2.2, about: 'Length of the quick dart streaks and curling buzz lines; 0 for none.' },
    scatter: { default: 1, min: 0.4, max: 2, about: 'How fast and far the insects scatter outward when stopped.' },
  },
  variants: {
    gnats: {
      about: 'A tight, frantic cloud of tiny swamp gnats darting rapidly with crisp buzz trails.',
      colors: ['#7d8c52', '#3a4224', '#c5d68a'],
      params: { count: 38, cloudSize: 0.55, jitter: 2, bugSize: 0.7, drift: 0.15 },
    },
    flies: {
      about: 'Heavy buzzing blowflies hovering over a carcass, larger and slower with bold wings.',
      colors: ['#5c6b78', '#2a343d', '#8fd3ff'],
      params: { count: 14, cloudSize: 0.95, jitter: 0.65, bugSize: 1.5, wingFlutter: 1.6, trails: 0.7 },
      speed: 0.85,
    },
    wasps: {
      about: 'An aggressive yellow-and-amber swarm of stinging wasps zipping widely with long dart streaks.',
      colors: ['#ffd026', '#9e4700', '#fff0a6'],
      params: { count: 28, cloudSize: 1.35, jitter: 1.85, bugSize: 1.3, trails: 1.8, scatter: 1.6 },
    },
    locusts: {
      about: 'A dense, wide plague cloud drifting strongly with no curling buzz lines.',
      colors: ['#a3843c', '#544018', '#e3c878'],
      params: { count: 48, cloudSize: 1.65, jitter: 1.3, drift: 0.5, trails: 0 },
      parts: { eddies: { off: true } },
    },
    moths: {
      about: 'Pale nocturnal moths fluttering gently around a lamp with large wings and soft darts.',
      colors: ['#e8dfc5', '#8c7a5b', '#fff6dc'],
      params: { count: 16, cloudSize: 1.1, jitter: 0.45, bugSize: 1.55, wingFlutter: 1.9, trails: 0.5 },
      speed: 0.75,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
