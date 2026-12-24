import { bump, clamp01, defineEffect, ease, keys, ramp, Rng, TAU } from '../../core/index.ts';
import type { Fx, Pen, Rgb, Role, SimIo, Vec3 } from '../../core/index.ts';
import { burst, glow } from '../../shapes/basic.ts';
import { chargeCore, chargePip, chargeTiers } from '../../shapes/charge-levels.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params = 'ringSize' | 'sparkRate' | 'coreSize' | 'burstCount' | 'riseSpeed' | 'snapDuration' | 'shimmer' | 'stepTime';

// 2 s is a whole number of drawings in both stepped themes (30 at 15 fps in toon, 24 at 12 fps in pixel).
const PERIOD = 2;
const RELEASE = 0.45;
// Flat themes shrink lingering sim marks away quickly after stop so they never end as stray blocks.
const SIM_SHRINK = 0.22;
// Quad multipliers: core leaves generous room for shimmer rays/halo; tiers orbit cleanly outside the orb.
const CORE_QUAD = 1.65;
const TIER_QUAD = 1.62;

const lum = (c: Rgb): number => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];

/** Normal in effect axes [right, up, toward the viewer] for an upright plate turned by yaw and pitch. */
function facing(yaw: number, pitch: number): Vec3 {
  const c = Math.cos(pitch);
  return [Math.sin(yaw) * c, Math.sin(pitch), Math.cos(yaw) * c];
}

interface SnapRing { age: number; dur: number; level: number }
interface BurstSpark { x: number; y: number; vx: number; vy: number; age: number; life: number; level: number; r: number }
interface StreamSpark { x: number; y: number; vx: number; vy: number; age: number; life: number; r: number }

interface RingState { prevLevel: number; rings: SnapRing[] }
interface BurstState { rng: Rng; prevLevel: number; sparks: BurstSpark[] }
interface StreamState { rng: Rng; owed: number; sparks: StreamSpark[] }

/** Current discrete charge level (0..3): live `level` input when set by the game, else automatic steps over time. */
function levelAt(t: number, readInput: (name: string, fallback: number) => number, stepTime: number): number {
  const raw = readInput('level', -1);
  if (raw >= 0) return Math.min(3, Math.max(0, Math.floor(raw + 1e-6)));
  return Math.min(3, Math.floor(t / Math.max(0.05, stepTime)));
}

/** Role for each discrete level: primary at L0-1, secondary at L2, and gold (or accent when recoloured) at full L3. */
function roleOf(level: number, recoloured: boolean): Role {
  if (level >= 3) return recoloured ? 'accent' : 'gold';
  if (level >= 2) return 'secondary';
  return 'primary';
}

/** Integrate spark height after drag. A hard landing sheds horizontal speed too. */
function advanceSpark(p: StreamSpark, dt: number, io: SimIo): void {
  p.y += p.vy * dt;
  if (io.floor && p.y < io.floor.y) {
    p.y = io.floor.y;
    p.vy = Math.abs(p.vy) * io.floor.bounce;
    p.vx *= 1 - io.floor.friction;
  }
}

/** Visual orb radius in units for a given discrete level, matching chargeCore. */
function orbRadius(level: number, coreSize: number): number {
  const share = level <= 0 ? 0.17 : level === 1 ? 0.25 : level === 2 ? 0.33 : 0.41;
  return coreSize * CORE_QUAD * share;
}

function make(fx: Fx<Params>, calm: boolean): void {
  const { ringSize, sparkRate, coreSize, burstCount, riseSpeed, snapDuration, shimmer, stepTime } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const chunk = fx.look.chunk;
  const soft = fx.look.edge > 0.2;
  const pixel = fx.look.theme.pixel > 0;
  const flat = fx.look.solid > 0;
  // Over a light background some themes darken `core` into deep ink, which would put a dark smudge inside a gold orb.
  // Pick `core` when it is genuinely lighter than `gold`, otherwise `gold` itself stays bright and follows recolours.
  const hot: Role = lum(fx.look.rgb.core) > lum(fx.look.rgb.gold) ? 'core' : 'gold';

  const recoloured = fx.recoloured();
  const tier3: Role = recoloured ? 'accent' : 'gold';

  const liveLevel = (): number => fx.input('level', -1);
  const coreQuad = coreSize * CORE_QUAD;
  const tierQuad = coreSize * TIER_QUAD;

  // 3D-first: the charge stands in space. The orb core and its hot pip are upright plates fixed in the scene
  // at different depths, the tier gauge leans in its own plane around them, the stop flash lands on the orb
  // plane, and the rings and sparks orbit the tilted assembly. The 0 degree view looks along the pitch the
  // orb faces, so its drawing keeps its exact shape while 45 degrees shows the whole assembly turned in
  // space. Only z and facing add depth: a 2D host ignores both, so its projection is unchanged.
  const ORB_FACE = facing(0, 0.441);
  const PIP_FACE = facing(0.26, 0.34);
  const TIER_FACE = facing(-0.22, 0.30);
  const TIER_Z = 0.04;

  // Release replaces the entire gauge with the flash. Independently retimed
  // layers must never advance or lose a tier after the player lets go.
  const gaugeClose = { size: 0, alpha: 0 };

  // ---- Central orb (`core`): grows discretely from level 0 to 3, stepping primary -> secondary -> gold/accent and shimmering at L3.
  fx.shape(chargeCore, {
    name: 'core', size: coreQuad, color: 'primary', color2: 'secondary', color3: tier3, glow: soft ? 0.85 : 0.15,
    pos: [0, 0, 0], facing: ORB_FACE,
    p: { level: liveLevel, step: stepTime, shimmer, calm: calm ? 1 : 0 },
    close: gaugeClose,
  });
  fx.shape(chargePip, {
    name: 'core', size: coreQuad, color: hot, color2: hot, glow: soft ? 0.95 : 0.2,
    pos: [0, 0, 0.05], facing: PIP_FACE,
    p: { level: liveLevel, step: stepTime, shimmer, calm: calm ? 1 : 0 },
    close: gaugeClose,
  });

  // ---- Three countable level arcs (`tiers`): 0..3 lit segments orbiting cleanly outside the orb so players can count steps.
  fx.shape(chargeTiers, {
    name: 'tiers', size: tierQuad, color: 'primary', color2: 'secondary', color3: tier3, glow: soft ? 0.78 : 0.1,
    pos: [0, 0, TIER_Z], facing: TIER_FACE,
    p: {
      level: liveLevel, step: stepTime, radius: 0.76, width: flat ? 0.072 * chunk : 0.068,
      spin: calm ? 0 : 0.42, gap: 0.42, shimmer,
    },
    close: gaugeClose,
  });

  // ---- Reactive snap-in rings (`rings`): every time `level` rises, a crisp ring snaps in from `ringSize` onto the core.
  const left = (io: SimIo): number => (soft || !io.stopped ? 1 : Math.max(0, 1 - io.sinceStop / SIM_SHRINK));
  fx.sim<RingState>({
    name: 'rings',
    init: () => ({ prevLevel: 0, rings: [] }),
    step(s, dt, t, _rng, io) {
      const lvl = levelAt(t, io.input, stepTime);
      if (!io.stopped && lvl > s.prevLevel) {
        s.rings.push({ age: 0, dur: snapDuration, level: lvl });
      }
      s.prevLevel = lvl;
      for (let i = s.rings.length - 1; i >= 0; i -= 1) {
        const ring = s.rings[i]!;
        ring.age += dt;
        if (ring.age >= ring.dur) s.rings.splice(i, 1);
      }
    },
    draw(s, pen: Pen, _t, io) {
      const gone = left(io);
      if (gone <= 0) return;
      const segs = soft ? (calm ? 28 : 34) : pixel ? 26 : 12;
      for (const ring of s.rings) {
        const u = clamp01(ring.age / ring.dur);
        const startR = ringSize;
        const endR = orbRadius(ring.level, coreSize) * 0.72;
        // Accelerating inward snap: starts clearly outside and whips hard onto the origin.
        const snap = 0.3 * u + 0.7 * u * u;
        const r = startR + (endR - startR) * snap;
        const col = roleOf(ring.level, recoloured);
        const fadeOut = u > 0.82 ? 1 - (u - 0.82) / 0.18 : 1;
        const fadeIn = Math.min(1, u / 0.08);
        const alpha = soft ? fadeIn * fadeOut : 1;
        const scale = soft ? 1 : fadeOut * gone;
        if (scale > 0.05 && alpha > 0.01) {
          // Overlapping tangent segments form a seamless glowing ring in neon/pixel and crisp inked lock-on arcs in toon.
          const thick = (soft ? 0.072 : pixel ? 0.058 : 0.078) * (0.72 + 0.38 * u) * scale;
          const segLen = (TAU * r) / segs;
          const gapFactor = soft ? 2.0 : pixel ? 1.45 : 0.78;
          const aspect = Math.max(1.25, (segLen * gapFactor) / Math.max(0.02, 2 * thick));
          const markSize = thick / chunk;
          for (let i = 0; i < segs; i += 1) {
            const a = (i / segs) * TAU;
            const x = Math.cos(a) * r;
            const y = Math.sin(a) * r;
            const rot = a + Math.PI / 2;
            pen.mark({
              x, y, size: markSize, aspect, rot, sprite: soft ? 'streak' : pixel ? 'square' : 'diamond',
              color: col, alpha, glow: soft ? 0.92 : 0, rand: i / segs,
            });
            if (soft && hot === 'core') {
              pen.mark({
                x, y, size: markSize * 0.5, aspect: aspect * 0.95, rot, sprite: 'streak',
                color: 'core', alpha: alpha * 0.72, glow: 1, rand: i / segs,
              });
            }
          }
        }
      }
    },
  });

  // ---- Reactive level-up spark bursts (`burst`): radial sparks fire each time the charge steps up a level.
  const burstSeed = fx.rand.int(0x7fffffff);
  fx.sim<BurstState>({
    name: 'burst',
    init: () => ({ rng: new Rng(burstSeed), prevLevel: 0, sparks: [] }),
    step(s, dt, t, _rng, io) {
      const lvl = levelAt(t, io.input, stepTime);
      if (!io.stopped && lvl > s.prevLevel) {
        const count = io.density <= 0 ? 0 : Math.max(1, Math.round(burstCount * (0.78 + 0.2 * lvl) * io.intensity * io.density));
        const r0 = orbRadius(lvl, coreSize) * 0.95;
        for (let i = 0; i < count && s.sparks.length < 160; i += 1) {
          const a = (i / count) * TAU + s.rng.range(-0.18, 0.18);
          const spd = s.rng.range(2.8, 5.4) * (0.8 + 0.14 * lvl) * (calm ? 0.55 : 1);
          s.sparks.push({
            x: Math.cos(a) * r0, y: Math.sin(a) * r0, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
            age: 0, life: s.rng.range(0.28, 0.48), level: lvl, r: s.rng.next(),
          });
        }
      }
      s.prevLevel = lvl;
      const drag = 3.8;
      const grav = 1.6 * io.gravity - fx.look.lift;
      for (let i = s.sparks.length - 1; i >= 0; i -= 1) {
        const p = s.sparks[i]!;
        p.age += dt;
        if (p.age >= p.life) {
          s.sparks.splice(i, 1);
        } else {
          p.vx += io.wind * dt;
          p.vy -= grav * dt;
          const damp = Math.max(0, 1 - drag * dt);
          p.vx *= damp;
          p.vy *= damp;
          p.x += p.vx * dt;
          advanceSpark(p, dt, io);
        }
      }
    },
    draw(s, pen: Pen, _t, io) {
      const gone = left(io);
      if (gone <= 0) return;
      for (const p of s.sparks) {
        const u = clamp01(p.age / p.life);
        const speed = Math.hypot(p.vx, p.vy);
        const rot = Math.atan2(p.vy, p.vx);
        const col: Role = u < 0.22 ? hot : roleOf(p.level, recoloured);
        const shrink = (1 - ease.in(u)) * gone;
        if (shrink > 0.05) {
          if (soft) {
            pen.mark({
              x: p.x, y: p.y, size: (0.06 + 0.038 * p.r) * (0.45 + 0.55 * shrink),
              aspect: Math.min(4.2, 1.4 + speed * 0.72), rot, sprite: 'spark', color: col,
              alpha: 1 - u * u, glow: 1, rand: p.r,
            });
          } else if (pixel) {
            pen.mark({
              x: p.x, y: p.y, size: (0.055 + 0.025 * p.r) * shrink, sprite: 'spark', color: col,
              alpha: 1, glow: 0, rand: p.r,
            });
          } else {
            pen.mark({
              x: p.x, y: p.y, size: (0.068 + 0.03 * p.r) * shrink, aspect: Math.min(2.4, 1.25 + speed * 0.35), rot,
              sprite: 'spark', color: col, alpha: 1, glow: 0, rand: p.r,
            });
          }
        }
      }
    },
  });

  // ---- Full-level rising spark stream (`sparks`): steady stream of sparks shed upward once the charge hits level 3.
  const streamSeed = fx.rand.int(0x7fffffff);
  fx.sim<StreamState>({
    name: 'sparks',
    init: () => ({ rng: new Rng(streamSeed), owed: 0, sparks: [] }),
    step(s, dt, t, _rng, io) {
      const lvl = levelAt(t, io.input, stepTime);
      if (!io.stopped && lvl >= 3) {
        s.owed += sparkRate * io.intensity * io.density * dt;
        const rBase = coreSize * 0.95;
        while (s.owed >= 1 && s.sparks.length < 180) {
          s.owed -= 1;
          const life = s.rng.range(0.66, 0.96);
          const x = s.rng.range(-rBase * 1.05, rBase * 1.05);
          // Spawn around the orb's sides and upper rim so sparks clear the tier ring and stream visibly upward.
          const y = s.rng.range(0, rBase * 0.65);
          s.sparks.push({
            x, y,
            vx: s.rng.range(-0.32, 0.32) + (x > 0 ? 0.06 : -0.06),
            vy: riseSpeed * s.rng.range(0.85, 1.3) * (calm ? 0.55 : 1),
            age: 0, life, r: s.rng.next(),
          });
        }
      }
      // Buoyancy rises against gravity (scaled by io.gravity so a top-down game with gravity: 0 leaves gentle drift).
      const buoyancy = riseSpeed * 0.95 * io.gravity * (calm ? 0.45 : 1) + fx.look.lift;
      for (let i = s.sparks.length - 1; i >= 0; i -= 1) {
        const p = s.sparks[i]!;
        p.age += dt;
        if (p.age >= p.life) {
          s.sparks.splice(i, 1);
        } else {
          p.vx += io.wind * dt;
          p.vy += buoyancy * dt;
          p.vx *= Math.max(0, 1 - 1.05 * dt);
          p.vy *= Math.max(0, 1 - 0.55 * dt);
          p.x += p.vx * dt + (calm ? 0 : Math.sin(p.age * 7.5 + p.r * TAU) * 0.25 * dt);
          advanceSpark(p, dt, io);
        }
      }
    },
    draw(s, pen: Pen, _t, io) {
      const gone = left(io);
      if (gone <= 0) return;
      for (const p of s.sparks) {
        const u = clamp01(p.age / p.life);
        const grow = Math.min(1, u / 0.1);
        const fadeEnd = 1 - ease.in(Math.max(0, (u - 0.65) / 0.35));
        const sz = grow * fadeEnd * gone;
        if (sz > 0.05) {
          const rot = Math.atan2(p.vy, p.vx);
          const speed = Math.hypot(p.vx, p.vy);
          const sparkRole: Role = p.r < 0.36 ? 'secondary' : tier3;
          const col: Role = u < 0.22 ? hot : sparkRole;
          if (soft) {
            pen.mark({
              x: p.x, y: p.y, size: (0.16 + 0.08 * p.r) * sz, sprite: 'glow', color: sparkRole,
              alpha: 0.42 * grow * (1 - u * u), rand: p.r,
            });
            pen.mark({
              x: p.x, y: p.y, size: (0.075 + 0.042 * p.r) * (0.55 + 0.45 * sz),
              aspect: Math.min(3.8, 1.6 + speed * 0.45), rot, sprite: 'spark', color: col,
              alpha: grow * (1 - u * u), glow: 1, rand: p.r,
            });
          } else if (pixel) {
            pen.mark({
              x: p.x, y: p.y, size: (0.068 + 0.03 * p.r) * sz, sprite: 'spark', color: col,
              alpha: 1, glow: 0, rand: p.r,
            });
          } else {
            pen.mark({
              x: p.x, y: p.y, size: (0.08 + 0.036 * p.r) * sz, aspect: Math.min(2.4, 1.35 + speed * 0.25), rot,
              sprite: 'spark', color: col, alpha: 1, glow: 0, rand: p.r,
            });
          }
        }
      }
    },
  });

  // ---- Stop flash (`flash`): on stop, everything flashes once cleanly and fades/shrinks to empty.
  fx.shape(burst, {
    name: 'flash', when: 'stop', dur: RELEASE * 0.72,
    size: (u) => coreSize * (1.1 + 1.1 * bump(0.2)(u)) * k,
    pos: [0, 0, 0], facing: ORB_FACE,
    rot: calm ? 0 : ramp(0, 0.35, ease.out),
    color: tier3, color2: hot, glow: soft ? 1 : 0.2,
    alpha: soft ? keys([0, 0.25], [0.16, 1], [1, 0]) : 1,
    p: { radius: flat ? keys([0, 0.55], [0.2, 0.92], [0.85, 0.02], [1, 0]) : 0.9, spikes: 8, sharp: 1.7, inner: 0.3, jitter: 0.28 },
  });
  if (soft) {
    fx.shape(glow, {
      name: 'flash', when: 'stop', dur: RELEASE * 0.82, size: coreSize * 2.35 * k, color: 'secondary', color2: tier3, glow: 1,
      pos: [0, 0, 0], facing: ORB_FACE,
      alpha: keys([0, 0.35], [0.15, 0.95], [1, 0]), p: { radius: 0.9, power: 1.8 },
    });
  } else {
    fx.shape(solidRing, {
      name: 'flash', when: 'stop', dur: RELEASE * 0.72, size: coreSize * 2.15 * k, color: 'secondary', color2: tier3, glow: 0,
      pos: [0, 0, 0], facing: ORB_FACE,
      p: { radius: ramp(0.28, 0.88, ease.outCubic), width: ramp(0.16, 0) },
    });
  }

  // The base light reads a live level on every draw. Automatic steps each add one
  // increment, disabled as soon as the game supplies a level (including zero).
  const light = {
    name: 'light', color: tier3, radius: coreSize * 4.5,
    close: { alpha: 0 },
  };
  const flicker = (u: number): number => calm ? 0 : 0.15 * shimmer * Math.sin(u * TAU * 3);
  fx.light({
    ...light,
    intensity: (u) => {
      const lvl = levelAt(0, liveLevel, stepTime);
      return 0.25 + 0.35 * lvl + (lvl === 3 ? flicker(u) : 0);
    },
  });
  for (let stage = 1; stage <= 3; stage += 1) {
    fx.light({
      ...light, at: stage * stepTime,
      intensity: (u) => liveLevel() >= 0 ? 0 : 0.35 + (stage === 3 ? flicker(u) : 0),
    });
  }

  // The flash replaces the gauge light as soon as the charge is released.
  // No future automatic steps can add their light during the release.
  fx.light({
    name: 'light', color: tier3, radius: coreSize * 4.5, when: 'stop', dur: RELEASE * 0.85,
    intensity: keys([0, 0.66], [0.18, calm ? 0.98 : 1.65], [0.62, 0.34], [1, 0]),
  });

  // Snap rings and bursts respond to actual level changes. Keep the hum and
  // release cue independent of how long the player takes to charge.
  fx.sound('charge', { loop: true, volume: 0.45 });
  fx.sound('sparkle', { when: 'stop', pitch: 1.2, volume: 0.75 });
  if (!calm) {
    fx.feel({ when: 'stop', shake: 0.09, zoom: 0.02 });
  }
}

export default defineEffect({
  id: 'charge.levels',
  title: 'Charge levels',
  category: 'charge',
  kind: 'rings',
  objects: [],
  use: 'A weapon or ability charges through three countable levels via the live "level" input (0 to 3), snapping a ring and sparks on each step and flashing on release.',
  find: {
    en: ['charge levels', 'tiered charge', 'power charge', 'charge ring', 'charged shot', 'level charge', 'step charge', 'weapon charge'],
    zh: ['多段蓄力', '蓄力等级', '充能阶段', '分段蓄能', '蓄力环', '武器蓄力'],
  },
  events: ['charge.gather'],
  timing: 'reactive',
  duration: PERIOD,
  release: RELEASE,
  attack: 0,
  // The spark plume rises past the ring, particularly under elemental lift.
  extent: 2.75,
  center: [0, 0.6],
  extentMax: 5.85,
  elemental: true,
  params: {
    ringSize: { default: 1.5, min: 0.7, max: 2.8, about: 'Starting radius of each snap-in ring outside the origin, in units.' },
    sparkRate: { default: 22, min: 4, max: 60, about: 'Sparks shed upward per second once the charge reaches full level.' },
    coreSize: { default: 0.7, min: 0.35, max: 1.3, about: 'Size of the central charge orb and tier ring, in units.' },
    burstCount: { default: 14, min: 4, max: 32, about: 'Sparks fired outward in a burst each time the charge steps up a level.' },
    riseSpeed: { default: 1.8, min: 0.7, max: 3.2, about: 'Upward speed of the steady spark stream at full level, in units per second.' },
    snapDuration: { default: 0.28, min: 0.12, max: 0.5, about: 'Seconds each level-up ring takes to snap inward onto the origin.' },
    shimmer: { default: 1, min: 0.2, max: 2.2, about: 'Strength of the full-level corona shimmer and pulse.' },
    stepTime: { default: 0.52, min: 0.3, max: 0.9, about: 'Seconds between automatic level steps when the game does not drive the "level" input live.' },
  },
  variants: {
    overcharge: {
      about: 'A volatile crimson-orange overload with wide fast rings, a dense rising spark fountain and heavy shimmer.',
      colors: ['#ff5722', '#b71c1c', '#ffe066'],
      params: { ringSize: 2.2, sparkRate: 48, burstCount: 26, shimmer: 2.0, riseSpeed: 2.5 },
      shake: 1.8, pitch: 0.85,
    },
    arcana: {
      about: 'A mystical violet-cyan spell charge with a larger core, slow graceful snap rings and diamond sparks.',
      colors: ['#9b5cff', '#3d24a8', '#8cf6ff'],
      shapes: { spark: 'diamond' },
      params: { coreSize: 1.05, ringSize: 2.0, snapDuration: 0.45, riseSpeed: 1.1, sparkRate: 16 },
      speed: 0.8,
    },
    compact: {
      about: 'A tight, snappy charge for a small weapon or reticle with half-size rings and lighter feedback.',
      params: { ringSize: 0.85, coreSize: 0.45, burstCount: 8, sparkRate: 12, riseSpeed: 1.1, snapDuration: 0.16 },
      volume: 0.7, shake: 0.4,
    },
    frost: {
      about: 'A crystalline ice charge with diamond bursts and rising shards and no segmented tier gauge.',
      colors: ['#63e6ff', '#1c6bd6', '#e6fcff'],
      shapes: { spark: 'diamond', mote: 'star' },
      params: { shimmer: 1.6, burstCount: 20, sparkRate: 28 },
      parts: { tiers: { off: true } },
    },
    minimal: {
      about: 'A bare, uncluttered charge with only the growing core, snap-in rings and stop flash.',
      params: { coreSize: 0.6, ringSize: 1.2, sparkRate: 6, shimmer: 0.5 },
      parts: { burst: { off: true }, sparks: { off: true }, tiers: { off: true } },
      shake: 0, volume: 0.6,
    },
  },
  source: 'energy-weapons/charge-ring-sequence',
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
