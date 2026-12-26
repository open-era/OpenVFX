import { clamp01, defineEffect, ease, fall, keys, lerp, ramp, Rng, TAU } from '../../core/index.ts';
import type { Fx, Pen, Rgb, Role, SimIo, Vec2, Vec3 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params = 'count' | 'scatterRadius' | 'pullDelay' | 'distance' | 'orbSize' | 'arc' | 'tail' | 'ringSize';

/** Total effect length in seconds: orbs arrive between 0.42 s and 0.86 s, final ring clears cleanly by 1.09 s. */
const DURATION = 1.15;
/** Seconds spent scattering outward from the origin before hanging. */
const SCATTER_TIME = 0.14;
/** Record one comet-tail sample every sim step of 1/60 s. */
const TAIL_STEP = 1;

const lum = (c: Rgb): number => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];

interface Orb {
  /** Stable tint slot, even if another part is more densely populated. */
  slot: number;
  /** Scatter destination offset from origin (units). */
  sx: number;
  sy: number;
  /** Position when the magnetic pull begins (includes gentle gravity/wind drift during hang). */
  hx: number;
  hy: number;
  pullStarted: boolean;
  rebounding: boolean;
  /** Current position and velocity. */
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Time when this orb starts curving toward the target, and when it lands. */
  pullAt: number;
  arriveAt: number;
  /** Signed arc curvature magnitude, perpendicular to flight path. */
  curve: number;
  /** Per-orb size variation and random phase. */
  scale: number;
  rand: number;
  /** Recent positions for the comet tail. */
  tx: number[];
  ty: number[];
  /** Whether this orb has already landed on the target. */
  landed: boolean;
}

interface Blink {
  x: number;
  y: number;
  age: number;
  life: number;
  rand: number;
  size: number;
}

interface State {
  rng: Rng;
  orbs: Orb[];
  blinks: Blink[];
  ticks: number;
  ready: boolean;
}

/** Shared builder for the normal and reduced-motion versions. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { scatterRadius, pullDelay, distance, orbSize, ringSize } = fx.p;
  const arcAmt = fx.p.arc * (calm ? 0.22 : 1);
  const tailLen = fx.p.tail > 0 ? Math.max(1, Math.round(fx.p.tail)) : 0;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const darkBg = fx.look.backdrop === 'dark';

  // Luminance guard: on light backgrounds `core` can darken to ink; keep `good` as the bright highlight there.
  const hot: Role = lum(fx.look.rgb.core) > lum(fx.look.rgb.good) ? 'core' : 'good';

  // Repeat all three swatches even in the smallest pickup. Keep the same tint on each orb in flight.
  const tint = (part: string, i: number, fallback: Role): Role =>
    fx.recoloured(part) ? (i % 3 === 0 ? 'primary' : i % 3 === 1 ? 'secondary' : 'accent') : fallback;

  // Live target in effect units: follows handle.aim() / PlayOptions.target, falling back to +x at `distance`.
  const targetPos = (): Vec2 => fx.target ?? [distance, 0];

  // Arrival window: orbs arrive staggered between ~0.42 s and ~0.86 s; last orb lands right at `latestArrive`.
  const earliestArrive = Math.max(0.42, SCATTER_TIME + pullDelay + 0.16);
  const latestArrive = Math.min(0.87, Math.max(earliestArrive + 0.26, 0.85));

  // ---- 1. Soft pop at the origin where the defeated enemy drops the XP orbs.
  const popQuad = Math.max(0.55, scatterRadius * 0.78);
  if (flat) {
    fx.shape(solidRing, {
      name: 'pop',
      facing: 'floor',
      dur: 0.2,
      size: popQuad,
      color: 'good',
      color2: hot,
      glow: 0,
      p: { radius: ramp(0.12, 0.86, ease.outCubic), width: keys([0, 0.22], [0.75, 0.08], [0.92, 0]) },
    });
  } else {
    fx.shape(ring, {
      name: 'pop',
      facing: 'floor',
      dur: 0.22,
      size: popQuad,
      color: 'good',
      color2: hot,
      alpha: fall(0.2, ease.out),
      glow: 0.8,
      p: { radius: ramp(0.12, 0.88, ease.outCubic), width: ramp(0.16, 0.03), bloom: 0.7 },
    });
    fx.sprites({
      name: 'pop',
      sprite: 'glow',
      count: 1,
      life: 0.18,
      size: popQuad * 0.75,
      sizeOver: ramp(0.35, 1, ease.out),
      color: 'good',
      alpha: darkBg ? 0.58 : 0.42,
      alphaOver: fall(0),
    });
  }

  // ---- 2. Shared deterministic simulation for orbs, comet tails, and per-arrival blinks.
  // Three sims share one seed drawn from fx.rand so `orbs`, `tails`, and `blinks` are independent named parts.
  const simSeed = fx.rand.int(0x7fffffff);
  const orbCount = Math.max(3, Math.round(fx.p.count * Math.sqrt(fx.intensity)));
  // Choose a nested subset of paths. Keep the final arrival, then the first, and
  // subdivide the intervening gaps to cover both sides of the scatter at low density.
  const priority = [orbCount - 1, 0];
  for (let divisions = 2; priority.length < orbCount; divisions *= 2) {
    for (let j = 1; j < divisions; j += 2) {
      const slot = Math.round(j * (orbCount - 1) / divisions);
      if (!priority.includes(slot)) priority.push(slot);
    }
  }

  const init = (): State => ({ rng: new Rng(simSeed), orbs: [], blinks: [], ticks: 0, ready: false });

  const step = (s: State, dt: number, t: number, io: SimIo): void => {
    const tgt = targetPos();
    const tgx = tgt[0];
    const tgy = tgt[1];

    if (!s.ready) {
      s.ready = true;
      if (io.density <= 0) return;
      const count = Math.max(1, Math.round(orbCount * io.density));
      // Sample whole batches so changing the tail budget cannot move a single head.
      const n = orbCount * Math.ceil(count / orbCount);
      const baseAngle = s.rng.angle();
      for (let i = 0; i < n; i += 1) {
        // Organic scatter around the origin: varied radii and angles so it reads as a lively burst, not a stiff ring.
        const slot = i % orbCount;
        const frac = slot / (orbCount - 1);
        const a = baseAngle + (slot / orbCount) * TAU + s.rng.range(-0.42, 0.42);
        const rad = scatterRadius * (0.26 + 0.78 * s.rng.next());
        const sx = Math.cos(a) * rad;
        const sy = Math.sin(a) * rad;

        // Stagger pull start and arrival cleanly across the 0.42..0.86 s arrival window; last orb hits latestArrive.
        const order = slot === orbCount - 1 ? 1 : clamp01(frac * 0.88 + s.rng.range(0, 0.12));
        const pullAt = SCATTER_TIME + pullDelay * (0.68 + 0.55 * order);
        const arriveAt = lerp(earliestArrive, latestArrive, order);

        // Curve outward to whichever side of the origin->target line the orb scattered onto.
        const txLen = Math.hypot(tgx, tgy) || 1;
        const perp = (-tgy * sx + tgx * sy) / txLen;
        const side = perp >= 0 ? 1 : -1;
        const curve = side * (0.45 + 0.58 * s.rng.next()) * Math.max(0.55, txLen * 0.36) * arcAmt;

        const scale = s.rng.range(0.76, 1.22);
        const rand = s.rng.next();
        if (i - slot + priority.indexOf(slot) < count) {
          s.orbs.push({
            slot: i,
            sx,
            sy,
            hx: sx,
            hy: sy,
            pullStarted: false,
            rebounding: false,
            x: 0,
            y: 0,
            vx: 0,
            vy: 0,
            pullAt,
            arriveAt,
            curve,
            scale,
            rand,
            tx: [],
            ty: [],
            landed: false,
          });
        }
      }
    }

    s.ticks += 1;
    const recordTail = s.ticks % TAIL_STEP === 0;
    // Gentle real-world gravity sag and wind drift while orbs scatter and hang (zeroed cleanly when gravity: 0).
    const gravY = -0.38 * io.gravity;
    const windX = 0.28 * io.wind;
    const drag = Math.exp(-3 * dt / SCATTER_TIME);

    for (let i = 0; i < s.orbs.length; i += 1) {
      const o = s.orbs[i]!;
      if (!o.landed) {
        const prevX = o.x;
        const prevY = o.y;

        const floor = io.floor;
        if (o.rebounding && t < o.pullAt) {
          // Once the outward throw hits the floor, carry its remaining momentum into the hang.
          o.x += (o.vx * drag + windX * dt) * dt;
          o.y += (o.vy * drag + gravY * dt) * dt;
        } else if (t < SCATTER_TIME) {
          const u = ease.outCubic(clamp01(t / SCATTER_TIME));
          o.x = o.sx * u + 0.5 * windX * t * t;
          o.y = o.sy * u + 0.5 * gravY * t * t;
        } else if (t < o.pullAt) {
          // Hang in the air with subtle float and gentle real gravity/wind drift.
          const ht = t - SCATTER_TIME;
          const bob = calm ? 0 : Math.sin(ht * 9 + o.rand * TAU) * 0.035;
          o.x = o.sx + 0.5 * windX * t * t;
          o.y = o.sy + bob + 0.5 * gravY * t * t;
        } else {
          if (!o.pullStarted) {
            o.pullStarted = true;
            o.hx = o.x;
            o.hy = o.y;
          }
          const flight = Math.max(0.08, o.arriveAt - o.pullAt);
          const u = clamp01((t - o.pullAt) / flight);
          // Smooth magnetic acceleration: gentle pull into a brisk snap onto the player.
          const prog = u * u * (0.32 + 0.68 * u);
          const dx = tgx - o.hx;
          const dy = tgy - o.hy;
          const dist = Math.hypot(dx, dy) || 1;
          const nx = -dy / dist;
          const ny = dx / dist;
          // Curve back into the playable half-plane. An explicit target beneath the floor still wins.
          let bend = Math.sin(prog * Math.PI) * o.curve;
          if (floor && tgy >= floor.y && ny * bend < 0) {
            const clearance = lerp(o.hy, tgy, prog) - floor.y;
            bend *= Math.min(1, Math.max(0, clearance) / (-ny * bend));
          }
          o.x = lerp(o.hx, tgx, prog) + nx * bend;
          o.y = lerp(o.hy, tgy, prog) + ny * bend;

          if (u >= 1) {
            o.landed = true;
            const ang = o.rand * TAU;
            const jit = 0.1 * orbSize;
            s.blinks.push({
              x: tgx + Math.cos(ang) * jit,
              y: tgy + Math.sin(ang) * jit,
              age: 0,
              life: 0.14,
              rand: o.rand,
              size: o.scale * orbSize,
            });
          }
        }

        o.vx = (o.x - prevX) / dt;
        o.vy = (o.y - prevY) / dt;

        if (!o.pullStarted && floor && o.y < floor.y) {
          o.rebounding = true;
          o.y = floor.y;
          o.vx *= 1 - floor.friction;
          o.vy = Math.max(0, -o.vy * floor.bounce);
        }

        if (recordTail && o.pullStarted && !o.landed) {
          // Keep prior positions only. A one-sample tail belongs behind the head, even in pixel art.
          o.tx.unshift(prevX);
          o.ty.unshift(prevY);
          if (o.tx.length > tailLen) {
            o.tx.pop();
            o.ty.pop();
          }
        }
      } else if (o.tx.length > 0) {
        // Zip the comet tail cleanly into the player right after landing so zero trail dots linger.
        o.tx.pop();
        o.ty.pop();
      }
    }

    for (let i = s.blinks.length - 1; i >= 0; i -= 1) {
      const b = s.blinks[i]!;
      b.age += dt;
      if (b.age >= b.life) s.blinks.splice(i, 1);
    }
  };

  // Draw comet tails behind accelerating orbs.
  const drawTails = (s: State, pen: Pen, t: number): void => {
    if (tailLen === 0) return;
    const endFade = clamp01((DURATION - 0.06 - t) / 0.08);
    if (endFade <= 0.01) return;
    for (let i = 0; i < s.orbs.length; i += 1) {
      const o = s.orbs[i]!;
      const len = o.tx.length;
      if (len > 0) {
        const speed = Math.hypot(o.vx, o.vy);
        const rot = Math.atan2(o.vy, o.vx);
        const drawCount = pixel ? Math.max(1, len - 1) : len;
        for (let k = 0; k < drawCount; k += 1) {
          const f = 1 - (k + 1) / (tailLen + 1);
          const x = o.tx[k]!;
          const y = o.ty[k]!;
          if (soft) {
            pen.mark({
              x,
              y,
              size: 0.092 * o.scale * orbSize * f * endFade,
              aspect: Math.min(2.8, 1.2 + speed * 0.15),
              rot,
              sprite: 'mote',
              color: tint('tails', o.slot, k === 0 ? hot : 'good'),
              alpha: 0.78 * f * f * endFade,
              glow: 0.92,
              rand: o.rand,
            });
          } else if (pixel) {
            pen.mark({
              x,
              y,
              size: Math.max(0.032, 0.056 * o.scale * orbSize * f) * endFade,
              sprite: 'mote',
              color: tint('tails', o.slot, 'good'),
              alpha: 1,
              glow: 0,
              rand: o.rand,
            });
          } else {
            pen.mark({
              x,
              y,
              size: 0.072 * o.scale * orbSize * f * endFade,
              sprite: 'mote',
              color: tint('tails', o.slot, 'good'),
              alpha: 1,
              glow: 0,
              rand: o.rand,
            });
          }
        }
      }
    }
  };

  // Draw bright experience orbs (with glow halo in soft themes, crisp inked orbs in toon, solid squares in pixel).
  const drawOrbs = (s: State, pen: Pen, t: number): void => {
    for (let i = 0; i < s.orbs.length; i += 1) {
      const o = s.orbs[i]!;
      if (!o.landed) {
        const appear = ease.outBack(clamp01(t / 0.08));
        const speed = Math.hypot(o.vx, o.vy);
        const rot = Math.atan2(o.vy, o.vx);
        const hangTwinkle = !o.pullStarted && !calm ? 0.88 + 0.12 * Math.sin(t * 22 + o.rand * TAU) : 1;
        const baseR = 0.098 * o.scale * orbSize * Math.max(0.15, appear) * hangTwinkle;

        if (soft) {
          pen.mark({
            x: o.x,
            y: o.y,
            size: baseR * 2.55,
            sprite: 'glow',
            color: tint('orbs', o.slot, 'good'),
            alpha: (darkBg ? 0.66 : 0.5) * clamp01(t / 0.05),
            glow: 0.9,
            rand: o.rand,
          });
          pen.mark({
            x: o.x,
            y: o.y,
            size: baseR * 0.9,
            aspect: o.pullStarted ? Math.min(2.5, 1 + speed * 0.12) : 1,
            rot,
            sprite: 'disc',
            color: tint('orbs', o.slot, hot),
            alpha: 0.98,
            glow: 1,
            rand: o.rand,
          });
        } else if (pixel) {
          pen.mark({
            x: o.x,
            y: o.y,
            size: baseR * 0.82,
            sprite: 'mote',
            color: tint('orbs', o.slot, o.pullStarted ? hot : 'good'),
            alpha: 1,
            glow: 0,
            rand: o.rand,
          });
        } else {
          pen.mark({
            x: o.x,
            y: o.y,
            size: baseR * 0.95,
            aspect: o.pullStarted ? Math.min(1.7, 1 + speed * 0.06) : 1,
            rot,
            sprite: 'mote',
            color: tint('orbs', o.slot, 'good'),
            alpha: 1,
            glow: 0,
            rand: o.rand,
          });
          pen.mark({
            x: o.x,
            y: o.y,
            size: baseR * 0.44,
            sprite: 'disc',
            color: tint('orbs', o.slot, hot),
            alpha: 1,
            glow: 0,
            rand: o.rand,
          });
        }
      }
    }
  };

  // Draw crisp little blinks on the player as each orb arrives.
  const drawBlinks = (s: State, pen: Pen): void => {
    for (let i = 0; i < s.blinks.length; i += 1) {
      const b = s.blinks[i]!;
      const u = clamp01(b.age / b.life);
      const shrink = 1 - ease.in(u);
      const pop = ease.out(Math.min(1, u / 0.22)) * shrink;
      if (soft) {
        pen.mark({
          x: b.x,
          y: b.y,
          size: 0.28 * b.size * (0.45 + 0.55 * u),
          sprite: 'glow',
          color: 'good',
          alpha: 0.72 * shrink,
          glow: 1,
          rand: b.rand,
        });
        pen.mark({
          x: b.x,
          y: b.y,
          size: 0.22 * b.size * pop,
          sprite: 'flare',
          color: hot,
          rot: b.rand * TAU,
          alpha: 0.98 * shrink,
          glow: 1,
          rand: b.rand,
        });
      } else {
        pen.mark({
          x: b.x,
          y: b.y,
          size: (pixel ? 0.13 : 0.18) * b.size * pop,
          sprite: 'flare',
          color: u < 0.5 ? hot : 'good',
          rot: pixel ? 0 : b.rand * TAU,
          alpha: 1,
          glow: 0,
          rand: b.rand,
        });
      }
    }
  };

  fx.sim<State>({ name: 'tails', init, step: (s, dt, t, _r, io) => step(s, dt, t, io), draw: (s, pen, t) => drawTails(s, pen, t) });
  fx.sim<State>({ name: 'orbs', init, step: (s, dt, t, _r, io) => step(s, dt, t, io), draw: (s, pen, t) => drawOrbs(s, pen, t) });
  fx.sim<State>({ name: 'blinks', init, step: (s, dt, t, _r, io) => step(s, dt, t, io), draw: (s, pen) => drawBlinks(s, pen) });

  // Spatial 3D stream arcs and depth-distributed motes (auto-flattened on 2D so sim orbs stay unclipped at z = 0).
  const streamSeed = new Rng(simSeed ^ 0x51a7);
  const streamZ = Math.max(0.65, distance * 0.36) * (calm ? 0.35 : 1);
  if (tailLen > 0) {
    const streamCount = 4;
    for (let i = 0; i < streamCount; i += 1) {
      const a = streamSeed.angle() + (i / streamCount) * TAU * 0.25;
      const rad = scatterRadius * (0.42 + 0.44 * streamSeed.next());
      const sx = Math.cos(a) * rad;
      const sy = Math.sin(a) * rad;
      const at = SCATTER_TIME + pullDelay * (0.58 + 0.44 * (i / (streamCount - 1)));
      const arrive = lerp(earliestArrive * 0.96, latestArrive * 0.92, i / (streamCount - 1));
      const dur = Math.max(0.12, arrive - at);
      const side = i % 2 === 0 ? 1 : -1;
      const zAmp = streamZ * (0.78 + 0.55 * streamSeed.next()) * (i < 2 ? 1 : -1);
      const arcCurve = side * Math.max(0.45, distance * 0.28) * arcAmt * (0.55 + 0.38 * streamSeed.next());
      fx.ribbon({
        name: 'tails', at, dur, segments: 20,
        color: [tint('tails', i, 'good'), tint('tails', i + 1, hot)],
        glow: soft ? 0.9 : 0,
        alpha: keys([0, 0], [0.16, soft ? 0.68 : 0.78], [0.72, soft ? 0.58 : 0.66], [0.95, 0], [1, 0]),
        width: (soft ? 0.145 : 0.088) * orbSize * Math.min(1, 0.42 + tailLen * 0.1),
        head: (u) => u * u * (0.32 + 0.68 * u),
        tail: (u) => Math.max(0, u * u * (0.32 + 0.68 * u) - 0.28 - Math.min(0.26, tailLen * 0.036)),
        taper: (q) => 0.15 + 0.85 * q,
        path: (q): Vec3 => {
          const tgt = targetPos();
          const dx = tgt[0] - sx;
          const dy = tgt[1] - sy;
          const len = Math.hypot(dx, dy) || 1;
          const bend = Math.sin(q * Math.PI) * arcCurve;
          return [
            lerp(sx, tgt[0], q) + (-dy / len) * bend,
            lerp(sy, tgt[1], q) + (dx / len) * bend,
            Math.sin(q * Math.PI) * zAmp,
          ];
        },
      });
    }
  }
  fx.sprites({
    name: 'orbs', sprite: soft ? 'glow' : 'mote',
    count: Math.max(6, Math.min(12, Math.round(orbCount * 0.72))),
    emit: 0.05, life: [Math.max(0.32, earliestArrive * 0.85), Math.max(0.45, latestArrive * 0.9)],
    from: { shape: 'ring', r: scatterRadius * 0.76 },
    depthOffset: (p) => (p.r[1] * 2 - 1) * scatterRadius * 0.98 * (calm ? 0.4 : 1),
    speed: [0.18, 0.5], drag: 2.2,
    pull: { get to() { return targetPos(); }, over: ease.inCubic },
    size: (soft ? 0.2 : 0.105) * orbSize,
    sizeOver: keys([0, 0.2], [0.2, 1], [0.78, 0.82], [1, 0]),
    alpha: soft ? 0.72 : 0.88,
    color: [tint('orbs', 0, 'good'), tint('orbs', 1, hot)],
    glow: soft ? 0.92 : 0,
  });

  // ---- 3. Final arrival ring on the player when the last orb lands (finishes cleanly before DURATION).
  const ringAt = latestArrive;
  const ringDur = 0.24;
  const ringQuad = ringSize * (pixel ? 1.45 : 1.18);

  if (flat) {
    fx.shape(solidRing, {
      name: 'ring',
      facing: 'floor',
      at: ringAt,
      dur: ringDur,
      pos: targetPos,
      size: ringQuad,
      color: 'good',
      color2: hot,
      glow: 0,
      p: { radius: ramp(0.14, 0.84, ease.outCubic), width: pixel ? keys([0, 0.36], [0.62, 0.24], [0.9, 0]) : keys([0, 0.26], [0.55, 0.16], [0.84, 0]) },
    });
  } else {
    fx.shape(ring, {
      name: 'ring',
      facing: 'floor',
      at: ringAt,
      dur: ringDur,
      pos: targetPos,
      size: ringQuad,
      color: 'good',
      color2: hot,
      alpha: keys([0, 0.95], [0.45, 0.72], [0.78, 0]),
      glow: 0.9,
      p: { radius: ramp(0.14, 0.86, ease.outCubic), width: ramp(0.22, 0.06), bloom: 0.8 },
    });
    fx.sprites({
      name: 'ring',
      at: ringAt,
      sprite: 'glow',
      count: 1,
      life: ringDur * 0.82,
      from: { shape: 'point', get at() { return targetPos(); } },
      size: ringSize * 0.98,
      sizeOver: ramp(0.4, 1, ease.out),
      color: 'good',
      alpha: darkBg ? 0.68 : 0.48,
      alphaOver: fall(0),
    });
  }

  // ---- 4. Soft light at the player as orbs arrive.
  fx.light({
    name: 'light',
    at: earliestArrive * 0.85,
    dur: DURATION - earliestArrive * 0.85 - 0.05,
    get pos() { return targetPos(); },
    color: 'good',
    intensity: keys([0, 0], [0.25, 0.45], [0.72, 1.05], [1, 0]),
    radius: ringSize * 2.8 + 1.2,
  });

  // ---- 5. Sounds: soft scatter pop, staggered rising sparkle chimes as orbs land, crisp final ring chime.
  fx.sound('pop', { at: 0, volume: 0.48, pitch: 1.22 });
  fx.sound('sparkle', { at: earliestArrive, volume: 0.34, pitch: 1.06 });
  fx.sound('sparkle', { at: lerp(earliestArrive, latestArrive, 0.48), volume: 0.38, pitch: 1.24 });
  fx.sound('coin', { at: latestArrive, volume: 0.55, pitch: 1.28 });
}

export default defineEffect({
  id: 'pickup.xp-orbs',
  title: 'XP orbs',
  category: 'pickup',
  kind: 'trail',
  objects: [],
  use: 'Experience orbs pop out from a defeated enemy, hang briefly, then curve and accelerate with comet tails into the player: play it at the enemy with target set to the player.',
  find: {
    en: ['xp orbs', 'xp orbs vacuum pickup', 'xp vacuum', 'experience orbs', 'exp', 'xp', 'magnet pickup', 'orb gather', 'soul orbs', 'loot orbs', 'homing pickup'],
    zh: ['经验球', '经验珠', '经验拾取', '吸收经验', '磁吸拾取', '光球吸收'],
  },
  events: ['score.gain'],
  timing: 'once',
  duration: DURATION,
  extent: 2.35,
  center: [1.05, 0],
  extentMax: 4.3,
  source: 'bullet-hell/magnet-pull',
  params: {
    count: { default: 14, min: 8, max: 24, about: 'Number of experience orbs that scatter from the origin and fly to the player.' },
    scatterRadius: { default: 0.95, min: 0.4, max: 1.7, about: 'How far outward the orbs scatter from the origin before hanging, in units.' },
    pullDelay: { default: 0.24, min: 0.08, max: 0.42, about: 'Seconds the orbs hang in the air before curving toward the player.' },
    distance: { default: 2.3, min: 1.0, max: 3.8, about: 'Distance along +x to the player when the game passes no target, in units.' },
    orbSize: { default: 1, min: 0.6, max: 1.7, about: 'Size of each experience orb and its arrival blink.' },
    arc: { default: 1, min: 0.2, max: 2, about: 'How widely the orbs swing in curved arcs toward the player: 0.2 flies nearly straight, 2 swings wide loops.' },
    tail: { default: 5, min: 0, max: 8, about: 'Length of each orb\'s comet tail: 0 for none, 1 for a short trail and 8 for a long glowing streak.' },
    ringSize: { default: 0.72, min: 0.35, max: 1.3, about: 'Radius of the small ring that pops on the player when the last orb arrives, in units.' },
  },
  variants: {
    soul: {
      about: 'Ethereal violet soul wisps: fewer, larger orbs hanging longer and sweeping wide arcs with long comet tails.',
      colors: ['#8a6bff', '#3b24a8', '#e6dcff'],
      params: { count: 9, orbSize: 1.4, pullDelay: 0.38, arc: 1.7, tail: 8, ringSize: 1.0 },
    },
    gold: {
      about: 'A shower of twenty crisp golden orbs snapping swiftly into the player with short tails.',
      colors: ['#ffd84a', '#e88b12', '#fff7cc'],
      params: { count: 20, orbSize: 0.85, pullDelay: 0.12, scatterRadius: 1.25, tail: 3 },
    },
    emerald: {
      about: 'A rich emerald XP surge: eighteen luminous green orbs scattering wide with glowing trails and a bold final ring.',
      colors: ['#4eff7c', '#139c4b', '#e6ffec'],
      glow: 1.25,
      params: { count: 18, scatterRadius: 1.15, tail: 6, ringSize: 0.95 },
    },
    crimson: {
      about: 'Aggressive crimson essence orbs snapping nearly straight into the player with no origin pop.',
      colors: ['#ff4757', '#a81228', '#ffd2b8'],
      params: { count: 12, pullDelay: 0.1, arc: 0.3, tail: 6, orbSize: 1.15 },
      parts: { pop: { off: true } },
    },
    mini: {
      about: 'A small trickle of eight small orbs for a weak enemy, with no comet tails and a compact final ring.',
      params: { count: 8, scatterRadius: 0.78, orbSize: 0.89, ringSize: 0.54 },
      parts: { tails: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
