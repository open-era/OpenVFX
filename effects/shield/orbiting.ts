import { clamp01, defineEffect, ease, fall, keys, lerp, Rng, TAU } from '../../core/index.ts';
import type { Fx, Pen, SimIo } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { hullLine } from '../../shapes/hull.ts';

type Params = 'count' | 'radius' | 'plateSize' | 'spin' | 'tilt' | 'trail' | 'sparks' | 'rim';

/** Two seconds per full orbit: 30 frames at 15 fps (toon) and 24 frames at 12 fps (pixel) for stutter-free loops. */
const PERIOD = 2;
/** Release time after stop(): remaining plates fly outward along their orbit tangent and fade away. */
const RELEASE = 0.55;
/** Slight roll angle of the waist-height orbit plane (radians). */
const ROLL = 0.14;
const COS_R = Math.cos(ROLL);
const SIN_R = Math.sin(ROLL);
/** Record a trail sample every 2 sim steps (1/30 s) so trails sweep a readable curved arc behind each plate. */
const TRAIL_STEP = 2;
/** Ring radius inside its quad so the soft glow never touches the quad edge. */
const TRACK_R = 0.78;
const zFrac = (v: number): number => v - Math.floor(v);

/** Thin rigid 3D hoop on the exact tilted and rolled plane of the orbiting plates. */
function trackHoop(rad: number, tilt: number, tiltDepth: number, tube: number) {
  const seg = 40;
  const ringSeg = 5;
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  const nx = -SIN_R * tiltDepth;
  const ny = COS_R * tiltDepth;
  const nz = tilt;
  for (let i = 0; i < seg; i += 1) {
    const a = (i / seg) * TAU;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const rx = ca * COS_R - sa * tilt * SIN_R;
    const ry = ca * SIN_R + sa * tilt * COS_R;
    const rz = -sa * tiltDepth;
    for (let j = 0; j < ringSeg; j += 1) {
      const b = (j / ringSeg) * TAU;
      const cb = Math.cos(b);
      const sb = Math.sin(b);
      const ox = cb * rx + sb * nx;
      const oy = cb * ry + sb * ny;
      const oz = cb * rz + sb * nz;
      positions.push(rad * rx + tube * ox, rad * ry + tube * oy, rad * rz + tube * oz);
      normals.push(ox, oy, oz);
    }
  }
  for (let i = 0; i < seg; i += 1) {
    const ni = (i + 1) % seg;
    for (let j = 0; j < ringSeg; j += 1) {
      const nj = (j + 1) % ringSeg;
      const a0 = i * ringSeg + j;
      const a1 = i * ringSeg + nj;
      const b0 = ni * ringSeg + j;
      const b1 = ni * ringSeg + nj;
      indices.push(a0, a1, b1, a0, b1, b0);
    }
  }
  return { kind: 'custom' as const, positions, normals, indices };
}

interface Plate {
  index: number;
  active: boolean;
  /** Orbit angle in radians, updated continuously. */
  angle: number;
  /** Radial multiplier (1 on orbit, expands outward on stop). */
  radScale: number;
  /** Current position and depth (-1 behind character .. +1 in front). */
  x: number;
  y: number;
  z: number;
  depth: number;
  /** Appear pop 0..1. */
  pop: number;
  /** Trail history (most recent first). */
  tx: number[];
  ty: number[];
  tz: number[];
  rand: number;
}

interface Spark {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  life: number;
  size: number;
  rand: number;
}

interface State {
  rng: Rng;
  plates: Plate[];
  sparks: Spark[];
  lastCount: number;
  ticks: number;
  ready: boolean;
  stopBurstDone: boolean;
}

/** Shared builder for the normal and reduced-motion versions. */
function make(fx: Fx<Params>, calm: boolean): void {
  const maxPlates = Math.max(1, Math.min(6, Math.round(fx.p.count)));
  const R = fx.p.radius;
  const plateSize = fx.p.plateSize;
  const turns = calm ? 0 : Math.round(fx.p.spin);
  const tilt = fx.p.tilt;
  const trailLen = Math.max(0, Math.round(fx.p.trail));
  const sparkCount = Math.round(fx.p.sparks * Math.sqrt(fx.intensity));
  const rimAmt = fx.p.rim;
  const chunk = fx.look.chunk;
  const soft = fx.look.edge > 0.2;
  const pixel = fx.look.theme.pixel > 0;
  const darkBg = fx.look.backdrop === 'dark';

  // ---- 1. Subtle tilted orbital guide track at waist height, sharing the exact 3D plane of the plates.
  const tiltDepth = Math.sqrt(Math.max(0.04, 1 - tilt * tilt));
  const project = (angle: number, rad: number): { x: number; y: number; z: number; depth: number } => {
    const ex = Math.cos(angle) * rad;
    const ey = Math.sin(angle) * rad * tilt;
    const ez = -Math.sin(angle) * rad * tiltDepth;
    return {
      x: ex * COS_R - ey * SIN_R,
      y: ex * SIN_R + ey * COS_R,
      z: ez,
      depth: -Math.sin(angle),
    };
  };
  const trackW = R / TRACK_R;
  const trackH = trackW * tilt;
  const trackClose = soft
    ? {
        size: keys([0, 1], [0.55, 1.18], [0.7, 0]),
        alpha: keys([0, 1], [0.35, 0.85], [0.62, 0]),
        p: { width: keys([0, 1], [0.55, 0]) },
      }
    : {
        size: keys([0, 1], [0.46, 1.14], [0.56, 0]),
        alpha: keys([0, 1], [0.44, 1], [0.52, 0]),
        p: { width: keys([0, 1], [0.46, 0]) },
      };
  // Compensate width for vertical squash so the tilted ellipse stays continuous in stepped/pixel themes.
  const flatW = Math.min(0.11, (pixel ? 0.048 : 0.028) * chunk / Math.sqrt(tilt));
  const trackTube = Math.max(0.014, (soft ? 0.022 : flatW * 0.55) * trackW);
  const meshTrack = {
    name: 'track',
    space: 'view' as const,
    geometry: trackHoop(R, tilt, tiltDepth, trackTube),
    size: 1,
    color: 'secondary' as const,
    color2: 'primary' as const,
    color3: 'secondary' as const,
    alpha: soft ? (darkBg ? 0.48 : 0.6) : pixel ? 1 : 0.58,
    emissive: soft ? (darkBg ? 0.55 : 0.18) : 0,
    rim: soft ? 0.5 : 0.25,
    close: {
      size: trackClose.size,
      alpha: trackClose.alpha,
    },
  };
  if (soft) {
    fx.mesh({
      ...meshTrack,
      fallback: {
        shape: ring,
        spec: {
          name: 'track',
          size: [trackW, trackH],
          rot: ROLL,
          color: 'secondary',
          color2: 'primary',
          alpha: darkBg ? 0.48 : 0.6,
          glow: darkBg ? 0.55 : 0.18,
          p: { radius: TRACK_R, width: 0.036, bloom: 0.45 },
          close: trackClose,
        },
      },
    });
  } else {
    fx.mesh({
      ...meshTrack,
      fallback: {
        shape: hullLine,
        spec: {
          name: 'track',
          size: [trackW, trackH],
          rot: ROLL,
          color: 'secondary',
          alpha: pixel ? 1 : 0.58,
          glow: 0,
          p: { radius: TRACK_R, width: flatW, dim: 0.45 },
          close: trackClose,
        },
      },
    });
  }

  // ---- 2. Shared deterministic simulation for orbiting plates, fading trails, and break/dispersion sparks.
  // Three sims share one seed drawn from fx.rand so `trails`, `plates`, and `sparks` are independent named parts.
  const simSeed = fx.rand.int(0x7fffffff);
  const startPhase = fx.rand.angle();
  const omega = (TAU * turns) / PERIOD;

  const spawnBurst = (s: State, x: number, y: number, z: number, n: number, speedScale: number): void => {
    for (let j = 0; j < n; j += 1) {
      const a = s.rng.angle();
      const sp = s.rng.range(1.2, 3.2) * speedScale;
      const life = s.rng.range(0.18, 0.36);
      const size = s.rng.range(0.045, 0.08);
      const rand = s.rng.next();
      const zDir = zFrac(Math.sin(rand * 127.1 + 311.7) * 43758.5453) * 2 - 1;
      s.sparks.push({
        x,
        y,
        z,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        vz: zDir * sp * 0.65,
        age: 0,
        life,
        size,
        rand,
      });
    }
  };

  const init = (): State => ({
    rng: new Rng(simSeed),
    plates: [],
    sparks: [],
    lastCount: maxPlates,
    ticks: 0,
    ready: false,
    stopBurstDone: false,
  });

  const step = (s: State, dt: number, t: number, io: SimIo): void => {
    const want = Math.max(0, Math.min(maxPlates, Math.round(io.input('count', maxPlates))));

    if (!s.ready) {
      s.ready = true;
      s.lastCount = want;
      for (let i = 0; i < maxPlates; i += 1) {
        const angle = startPhase + (i / maxPlates) * TAU;
        const pos = project(angle, R);
        s.plates.push({
          index: i,
          active: i < want,
          angle,
          radScale: 1,
          x: pos.x,
          y: pos.y,
          z: pos.z,
          depth: pos.depth,
          pop: 0,
          tx: [],
          ty: [],
          tz: [],
          rand: s.rng.next(),
        });
      }
      // Opening snap of sparks around the ring when the shield activates.
      if (sparkCount > 0) {
        const openPer = Math.max(1, Math.round((sparkCount * 0.45 * io.density) / Math.max(1, want)));
        for (let i = 0; i < s.plates.length; i += 1) {
          const pl = s.plates[i]!;
          if (pl.active) spawnBurst(s, pl.x, pl.y, pl.z, openPer, 0.65);
        }
      }
    }

    // Reactive countdown: when the game lowers `count`, each lost plate bursts into sparks on the spot.
    if (!io.stopped && want !== s.lastCount) {
      for (let i = 0; i < s.plates.length; i += 1) {
        const pl = s.plates[i]!;
        const shouldBeActive = i < want;
        if (pl.active && !shouldBeActive) {
          pl.active = false;
          if (sparkCount > 0) {
            spawnBurst(s, pl.x, pl.y, pl.z, Math.max(4, Math.round(sparkCount * io.density)), 1.0);
          }
        } else if (!pl.active && shouldBeActive) {
          pl.active = true;
          pl.pop = 0;
          pl.tx.length = 0;
          pl.ty.length = 0;
          pl.tz.length = 0;
        }
      }
      s.lastCount = want;
    }

    // On stop: remaining plates fly outward and shed a burst of sparks.
    if (io.stopped && !s.stopBurstDone) {
      s.stopBurstDone = true;
      if (sparkCount > 0) {
        const perPlate = Math.max(2, Math.round((sparkCount * 0.65 * io.density) / Math.max(1, s.lastCount)));
        for (let i = 0; i < s.plates.length; i += 1) {
          const pl = s.plates[i]!;
          if (pl.active) spawnBurst(s, pl.x, pl.y, pl.z, perPlate, 0.85);
        }
      }
    }

    s.ticks += 1;
    const record = s.ticks % TRAIL_STEP === 0;
    const stopU = io.stopped ? clamp01(io.sinceStop / RELEASE) : 0;
    const flyRad = io.stopped ? 1 + 0.62 * ease.outCubic(stopU) : 1;
    const openScale = clamp01(t / 0.18);

    for (let i = 0; i < s.plates.length; i += 1) {
      const pl = s.plates[i]!;
      if (pl.active) {
        const speedMult = io.stopped ? 1 + 0.45 * stopU : 1;
        pl.angle += omega * speedMult * dt;
        pl.radScale = flyRad;
        pl.pop = Math.min(1, pl.pop + dt / 0.16);
        const rad = R * (0.45 + 0.55 * ease.outBack(Math.min(1, openScale))) * pl.radScale;
        const pos = project(pl.angle, rad);
        pl.x = pos.x;
        pl.y = io.floor ? Math.max(pos.y, io.floor.y) : pos.y;
        pl.z = pos.z;
        pl.depth = pos.depth;
        if (record && trailLen > 0) {
          pl.tx.unshift(pl.x);
          pl.ty.unshift(pl.y);
          pl.tz.unshift(pl.z);
          if (pl.tx.length > trailLen + 1) {
            pl.tx.pop();
            pl.ty.pop();
            pl.tz.pop();
          }
        }
      } else if (pl.tx.length > 0) {
        pl.tx.pop();
        pl.ty.pop();
        pl.tz.pop();
      }
    }

    // Step sparks with real gravity, wind, and floor bounce so top-down games (`gravity: 0`), wind, and floors all work.
    const gravY = -4.2 * io.gravity;
    for (let i = s.sparks.length - 1; i >= 0; i -= 1) {
      const sp = s.sparks[i]!;
      sp.age += dt;
      sp.vx += io.wind * dt;
      sp.vy += gravY * dt;
      sp.vx *= Math.max(0, 1 - 4.2 * dt);
      sp.vy *= Math.max(0, 1 - 4.2 * dt);
      sp.vz *= Math.max(0, 1 - 4.2 * dt);
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.z += sp.vz * dt;
      if (io.floor && sp.y < io.floor.y) {
        sp.y = io.floor.y;
        sp.vy = Math.abs(sp.vy) * io.floor.bounce;
        sp.vx *= 1 - io.floor.friction;
      }
      if (sp.age >= sp.life) s.sparks.splice(i, 1);
    }
  };

  /** Release fade/shrink multiplier for plates & trails so flat themes shrink solidly with zero ghosting. */
  const releaseFade = (io: SimIo): { alpha: number; size: number } => {
    if (!io.stopped) return { alpha: 1, size: 1 };
    const e = clamp01(io.sinceStop / RELEASE);
    if (soft) {
      return { alpha: keys([0, 1], [0.45, 0.72], [0.84, 0])(e), size: keys([0, 1], [0.84, 0.55])(e) };
    }
    const sz = keys([0, 1], [0.44, 0.68], [0.6, 0])(e);
    return { alpha: sz > 0.01 ? 1 : 0, size: sz };
  };

  // Draw short fading curved trails behind each orbiting plate.
  const drawTrails = (s: State, pen: Pen, _t: number, io: SimIo): void => {
    if (trailLen <= 0) return;
    const rel = releaseFade(io);
    if (rel.alpha <= 0.004 || rel.size <= 0.004) return;

    for (let i = 0; i < s.plates.length; i += 1) {
      const pl = s.plates[i]!;
      const len = pl.tx.length;
      if (len >= 2) {
        const depthScale = 0.88 + 0.14 * pl.depth;
        const limit = pixel && len > 2 ? len - 1 : len;
        for (let k = 1; k < limit; k += 1) {
          const f = 1 - k / (trailLen + 1);
          const x = pl.tx[k]!;
          const y = pl.ty[k]!;
          const z = pl.tz[k]!;
          const px = pl.tx[k - 1]!;
          const py = pl.ty[k - 1]!;
          const segRot = Math.atan2(py - y, px - x);
          if (soft) {
            pen.mark({
              x,
              y,
              z,
              size: plateSize * 0.66 * f * depthScale * rel.size,
              aspect: 2.1,
              rot: segRot,
              sprite: 'mote',
              color: k <= 4 ? 'accent' : 'secondary',
              alpha: (darkBg ? 0.86 : 0.9) * Math.pow(f, 1.35) * rel.alpha,
              glow: darkBg ? 0.88 : 0.2,
              rand: pl.rand,
            });
          } else if (pixel) {
            pen.mark({
              x,
              y,
              z,
              size: Math.max(0.036, plateSize * 0.34 * f * depthScale) * rel.size,
              sprite: 'mote',
              color: k <= 4 ? 'accent' : 'secondary',
              alpha: 1,
              glow: 0,
              rand: pl.rand,
            });
          } else {
            pen.mark({
              x,
              y,
              z,
              size: plateSize * 0.38 * f * depthScale * rel.size,
              aspect: 1.4,
              rot: segRot,
              sprite: 'mote',
              color: k <= 4 ? 'accent' : 'secondary',
              alpha: 1,
              glow: 0,
              rand: pl.rand,
            });
          }
        }
      }
    }
  };

  // Draw glowing shield plates sorted back-to-front by orbit depth, each with a bright rim around a soft centre.
  const drawPlates = (s: State, pen: Pen, t: number, io: SimIo): void => {
    const rel = releaseFade(io);
    if (rel.alpha <= 0.004 || rel.size <= 0.004) return;

    const sorted = s.plates.filter((pl) => pl.active).sort((a, b) => a.depth - b.depth);
    for (let i = 0; i < sorted.length; i += 1) {
      const pl = sorted[i]!;
      const pop = ease.outBack(pl.pop);
      const depthScale = 0.86 + 0.16 * pl.depth;
      const pulseR = calm ? 1 : 0.96 + 0.04 * Math.sin(t * 4.5 + pl.index * 1.7);
      const sz = plateSize * depthScale * pop * pulseR * rel.size;
      const depthAlpha = lerp(0.76, 1, (pl.depth + 1) * 0.5);
      const a = depthAlpha * rel.alpha;
      const rimScale = 0.9 + 0.12 * rimAmt;

      if (soft) {
        // Outer soft halo
        pen.mark({
          x: pl.x,
          y: pl.y,
          z: pl.z,
          size: sz * 1.9,
          sprite: 'glow',
          color: 'primary',
          alpha: (darkBg ? 0.48 : 0.48) * a,
          glow: darkBg ? 0.9 : 0.22,
          rand: pl.rand,
        });
        // Soft translucent shield centre
        pen.mark({
          x: pl.x,
          y: pl.y,
          z: pl.z,
          size: sz * 0.94,
          sprite: 'disc',
          color: 'secondary',
          alpha: (darkBg ? 0.76 : 0.82) * a,
          glow: darkBg ? 0.42 : 0.12,
          rand: pl.rand,
        });
        // Bright coloured outer rim
        pen.mark({
          x: pl.x,
          y: pl.y,
          z: pl.z,
          size: sz * rimScale,
          sprite: 'ring',
          color: 'primary',
          alpha: Math.min(1, 0.94 * rimAmt) * a,
          glow: darkBg ? 0.95 : 0.25,
          rand: pl.rand,
        });
        // Crisp accented inner rim glint + bright centre facet
        pen.mark({
          x: pl.x,
          y: pl.y,
          z: pl.z,
          size: sz * (rimScale * 0.76),
          sprite: 'ring',
          color: 'accent',
          alpha: Math.min(1, 0.88 * rimAmt) * a,
          glow: darkBg ? 0.92 : 0.2,
          rand: pl.rand,
        });
        pen.mark({
          x: pl.x,
          y: pl.y,
          z: pl.z,
          size: sz * 0.46,
          sprite: 'diamond',
          color: 'accent',
          alpha: (darkBg ? 0.94 : 0.94) * a,
          glow: darkBg ? 0.95 : 0.18,
          rand: pl.rand,
        });
      } else if (pixel) {
        // Pixel art: bold bright outer rim ring, deeper shaded centre, bright accent gem.
        pen.mark({
          x: pl.x,
          y: pl.y,
          z: pl.z,
          size: sz * 0.88 * (0.86 + 0.14 * rimAmt),
          sprite: 'disc',
          color: 'primary',
          alpha: 1,
          glow: 0,
          rand: pl.rand,
        });
        pen.mark({
          x: pl.x,
          y: pl.y,
          z: pl.z,
          size: sz * 0.62,
          sprite: 'disc',
          color: 'secondary',
          alpha: 1,
          glow: 0,
          rand: pl.rand,
        });
        pen.mark({
          x: pl.x,
          y: pl.y,
          z: pl.z,
          size: sz * 0.4,
          sprite: 'square',
          color: 'accent',
          alpha: 1,
          glow: 0,
          rand: pl.rand,
        });
      } else {
        // Toon: bold bright inked outer rim surrounding a deeper shaded centre and crisp accent diamond.
        pen.mark({
          x: pl.x,
          y: pl.y,
          z: pl.z,
          size: sz * 0.92 * (0.86 + 0.14 * rimAmt),
          sprite: 'disc',
          color: 'primary',
          alpha: 1,
          glow: 0,
          rand: pl.rand,
        });
        pen.mark({
          x: pl.x,
          y: pl.y,
          z: pl.z,
          size: sz * 0.66,
          sprite: 'disc',
          color: 'secondary',
          alpha: 1,
          glow: 0,
          rand: pl.rand,
        });
        pen.mark({
          x: pl.x,
          y: pl.y,
          z: pl.z,
          size: sz * 0.48,
          sprite: 'diamond',
          color: 'accent',
          alpha: 1,
          glow: 0,
          rand: pl.rand,
        });
      }
    }
  };

  // Draw sparks from activation, lost plates (`count` drop), and stop dispersion.
  const drawSparks = (s: State, pen: Pen, _t: number, io: SimIo): void => {
    const stopCut = io.stopped && !soft ? keys([0, 1], [0.7, 1], [0.88, 0])(clamp01(io.sinceStop / RELEASE)) : 1;
    if (stopCut <= 0.004) return;
    for (let i = 0; i < s.sparks.length; i += 1) {
      const sp = s.sparks[i]!;
      const u = clamp01(sp.age / sp.life);
      const shrink = (1 - ease.in(u)) * stopCut;
      if (shrink > 0.01) {
        const rot = Math.atan2(sp.vy, sp.vx);
        pen.mark({
          x: sp.x,
          y: sp.y,
          z: sp.z,
          size: sp.size * (soft ? 1 : 0.72) * shrink,
          aspect: pixel ? 1 : 2.6,
          rot,
          sprite: 'spark',
          color: u < 0.55 ? 'accent' : 'primary',
          alpha: soft ? fall(0.25)(u) : 1,
          glow: soft ? (darkBg ? 0.95 : 0.3) : 0,
          rand: sp.rand,
        });
      }
    }
  };

  fx.sim<State>({ name: 'trails', facing: 'upright', init, step: (s, dt, t, _r, io) => step(s, dt, t, io), draw: (s, pen, t, io) => drawTrails(s, pen, t, io) });
  fx.sim<State>({ name: 'plates', facing: 'upright', init, step: (s, dt, t, _r, io) => step(s, dt, t, io), draw: (s, pen, t, io) => drawPlates(s, pen, t, io) });
  fx.sim<State>({ name: 'sparks', facing: 'upright', init, step: (s, dt, t, _r, io) => step(s, dt, t, io), draw: (s, pen, t, io) => drawSparks(s, pen, t, io) });

  // ---- 3. Soft light for 3D / lit hosts.
  fx.light({
    name: 'light',
    color: 'primary',
    intensity: (u) => 0.55 + 0.1 * Math.cos(u * TAU),
    radius: R * 2.4 + 0.8,
    close: { alpha: keys([0, 1], [0.78, 0]) },
  });

  // ---- 4. Sound & subtle tactile feel.
  fx.sound('shield', { volume: 0.65, pitch: 1.08 });
  fx.sound('whoosh', { when: 'stop', volume: 0.45, pitch: 1.15 });
  fx.sound('pop', { when: 'stop', at: 0.04, volume: 0.4, pitch: 1.25 });
  if (!calm) {
    fx.feel({ shake: 0.03, zoom: 0.01 });
  }
}

export default defineEffect({
  id: 'shield.orbiting',
  title: 'Orbiting shields',
  category: 'shield',
  kind: 'orbit',
  objects: [],
  use: 'Small glowing shield plates orbit a character at waist height and soak up hits: lower the "count" input as plates break, and stop when the shield ends.',
  find: {
    en: ['orbiting shields', 'shield plates', 'orbit shields', 'guard orbs', 'rotating shields', 'barrier plates', 'charge shield', 'orbiting guard'],
    zh: ['环绕护盾', '旋转护盾', '护盾板', '环绕光盾', '防御光球', '护身盾'],
  },
  events: ['shield.on', 'buff.defense'],
  timing: 'reactive',
  duration: PERIOD,
  attack: 0.16,
  release: RELEASE,
  extent: 2.25,
  extentMax: 4.2,
  params: {
    count: { default: 3, min: 1, max: 6, about: 'Number of orbiting shield plates; rounded to a whole number. Lower live with handle.set("count", n).' },
    radius: { default: 1.15, min: 0.55, max: 2.2, about: 'Radius of the waist-height orbit ring in units; 1.15 fits round one character.' },
    plateSize: { default: 0.29, min: 0.16, max: 0.46, about: 'Radius of each glowing shield plate in units.' },
    spin: { default: 1, min: -2, max: 2, about: 'Whole orbits every 2 s; negative turns the other way, 0 holds plates poised. Rounded to a whole number.' },
    tilt: { default: 0.44, min: 0.18, max: 0.92, about: 'Perspective squash of the tilted orbit ring: 0.44 suits a side or three-quarter view, 0.92 top-down.' },
    trail: { default: 9, min: 0, max: 14, about: 'Length of each plate\'s fading orbit trail in samples; 0 leaves out the trail, 14 draws a long sweeping arc.' },
    sparks: { default: 10, min: 0, max: 24, about: 'Sparks thrown when a plate breaks or when the shield activates and disperses; 0 leaves out all sparks.' },
    rim: { default: 1, min: 0.5, max: 1.8, about: 'Brightness and weight of each plate\'s glowing outer rim.' },
  },
  variants: {
    aegis: {
      about: 'Five broad golden holy shield plates sweeping majestically on a wide luminous ring with long trails.',
      colors: ['#ffd84a', '#d97a16', '#fff8d4'],
      params: { count: 5, radius: 1.55, plateSize: 0.34, trail: 12, rim: 1.5 },
    },
    arcane: {
      about: 'Four violet mystic runestones orbiting briskly in reverse on a steep top-down circle.',
      colors: ['#a855ff', '#4b1d96', '#ebd4ff'],
      params: { count: 4, spin: -2, tilt: 0.85, trail: 12, plateSize: 0.26 },
    },
    frost: {
      about: 'Three sharp cyan-ice guard plates with thick glowing rims, crisp sparks and no orbit guide track.',
      colors: ['#6be8ff', '#1c78c8', '#eefcff'],
      params: { count: 3, plateSize: 0.32, rim: 1.6, trail: 5, sparks: 18 },
      parts: { track: { off: true } },
    },
    bastion: {
      about: 'Six heavy emerald fortress plates holding still and poised on a wide waist ring with no trails.',
      colors: ['#45f28a', '#16854c', '#e0ffec'],
      params: { count: 6, radius: 1.75, plateSize: 0.38, spin: 0, trail: 0 },
    },
    mini: {
      about: 'Two compact crimson-gold plates on a tight, swift orbit with brisk glowing trails, for a small nimble ward.',
      colors: ['#f02d5e', '#8c0f3c', '#f59e0b'],
      params: { count: 2, radius: 0.88, plateSize: 0.26, spin: 2, tilt: 0.62, trail: 9, rim: 1.6, sparks: 8 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
