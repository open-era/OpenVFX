import { defineEffect, ease, keys, ramp, TAU } from '../../core/index.ts';
import type { MeshSpec, Pen, RngLike, Role, SimIo } from '../../core/index.ts';
import { gustRings } from '../../shapes/crop-downwash.ts';

type Params = 'count' | 'length' | 'bend' | 'gust' | 'spread' | 'twist' | 'chaff';

// 2 s: a whole number of drawings in both stepped themes (30 at 15 fps toon, 24 at 12 fps pixel).
const PERIOD = 2;
// Release after stop(): the gust rings thin away, the chaff settles and the drone lifts out.
const RELEASE = 0.7;
// Downward pull on loose chaff in units/s^2, always scaled by the game's gravity option.
const CHAFF_GRAVITY = 3.4;

/** Rooted stalks in the stand: side, radial x share, depth share, height share, bow share. */
const STALKS = [
  { side: -1, rx: 0.62, rz: 0.1, h: 0.96, b: 1.04 },
  { side: 1, rx: 0.72, rz: -0.24, h: 1.06, b: 0.96 },
  { side: -1, rx: 0.92, rz: -0.4, h: 1.1, b: 0.9 },
  { side: 1, rx: 0.5, rz: 0.34, h: 0.88, b: 1.1 },
  { side: -1, rx: 0.47, rz: 0.46, h: 0.85, b: 1.12 },
  { side: 1, rx: 0.97, rz: 0.3, h: 1.08, b: 0.92 },
  { side: -1, rx: 0.78, rz: -0.54, h: 1.02, b: 1.0 },
  { side: 1, rx: 0.58, rz: -0.5, h: 0.92, b: 1.06 },
  { side: -1, rx: 0.4, rz: -0.2, h: 0.84, b: 1.14 },
  { side: 1, rx: 0.4, rz: -0.06, h: 0.86, b: 1.12 },
] as const;

// Drone body: a small lathe-turned pod, profile [radius, height], standing bottom at its origin.
const DRONE_BODY: MeshSpec['geometry'] = {
  kind: 'lathe',
  profile: [[0, 0], [0.34, 0.045], [0.62, 0.16], [0.78, 0.36], [0.8, 0.56], [0.64, 0.76], [0.38, 0.88], [0, 0.94]],
  segments: 14,
};

// A thin rotor blur disc, one lathe profile drawn four times around the hub.
const ROTOR_DISC: MeshSpec['geometry'] = {
  kind: 'lathe',
  profile: [[0, 0], [1, 0], [1, 0.14], [0, 0.14]],
  segments: 10,
};

const ROLES: readonly Role[] = ['accent', 'primary', 'secondary'];

const sstep = (x: number): number => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};

/** Stalk ribbon taper: slim stem, a fuller grain ear near the tip, then a pointed end. */
const taperStalk = (s: number): number => {
  const stem = 0.6 + 0.26 * s;
  const ear = 1.1 * Math.exp(-(((s - 0.84) / 0.08) ** 2));
  return (stem + ear) * (1 - 0.9 * sstep((s - 0.9) / 0.1));
};

interface Chaff {
  /** Birth phase inside the loop period, seconds. */
  ph: number;
  life: number;
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  drag: number;
  rot: number; spin: number;
  size: number; aspect: number;
  role: number;
  /** Birth cycle index, so a particle is reborn once per period with fresh numbers. */
  k: number;
  alive: boolean;
  landed: boolean;
}

export default defineEffect({
  id: 'nature.crop-downwash',
  title: 'Downwash through crops',
  category: 'nature',
  use: 'Play on the ground in a crop field under a hovering drone as its rotor downwash bows the rooted stalks outward and whips loose chaff away.',
  find: {
    en: [
      'drone downwash bends crops outward', 'drone downwash on crops', 'rotor wash bends wheat',
      'hovering drone bends stalks', 'helicopter wind through crop field', 'downwash flattens grain',
      'drone blowing crops away', 'crop stand bowing outward',
    ],
    zh: ['无人机下洗气流吹弯庄稼', '旋翼气流吹弯麦田', '无人机吹弯作物', '下洗气流压弯农田', '麦田被气流吹开', '无人机低空掠过农田'],
  },
  events: [],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.16,
  extent: 3.0,
  // With spread 2.1, length 1.75 and bend 1.35 together, bowing tips stay inside about 3.6 units of the centre.
  extentMax: 3.7,
  center: [0, 1.0],
  kind: 'strips',
  objects: ['drone'],
  params: {
    count: { default: 9, min: 5, max: 10, about: 'Rooted stalks standing in the crop stand; rounded to a whole number.' },
    length: { default: 1.45, min: 1.15, max: 1.75, about: 'Height of an unbent stalk in effect units.' },
    bend: { default: 1.05, min: 0.6, max: 1.35, about: 'How far the downwash bows the stalks outward, in radians at full gust.' },
    gust: { default: 0.45, min: 0.15, max: 0.8, about: 'How strongly the rotor pulses swell and ease the bow on each stalk.' },
    spread: { default: 1.8, min: 1.35, max: 2.1, about: 'Radius of the crop stand around the drone in effect units.' },
    twist: { default: 1.0, min: 0.5, max: 1.6, about: 'Turns the downwash spiral makes from the rotor to the ground.' },
    chaff: { default: 40, min: 0, max: 80, about: 'Torn husks and leaf bits whirling outward per second; 0 for none.' },
  },
  variants: {
    gust: {
      about: 'A hard squall flattens the stand almost to the soil and throws a thick swirl of golden chaff.',
      colors: ['#f0b23c', '#9a5a16', '#fff0a8'],
      params: { bend: 1.32, gust: 0.76, chaff: 74, twist: 1.35 },
    },
    mild: {
      about: 'A light hover only leans the stalks and lifts a few drifting husks.',
      colors: ['#7fcf5a', '#2c7337', '#d8f58a'],
      params: { bend: 0.66, gust: 0.22, chaff: 12, twist: 0.6 },
      speed: 0.85,
    },
    mini: {
      about: 'A small close stand of short crops under a tight low funnel.',
      params: { count: 5, length: 1.18, spread: 1.4, bend: 0.95, chaff: 26 },
      scale: 0.8,
    },
    whirl: {
      about: 'A tight fast-twisting icy funnel spins the chaff in a tall helix around the field.',
      colors: ['#8fd8ff', '#2f74a8', '#f0ffff'],
      params: { twist: 1.6, gust: 0.62, chaff: 78, bend: 1.2 },
      speed: 1.25,
    },
  },
  build(fx) {
    const p = fx.p as Record<Params, number>;
    const bend = p.bend;
    const gust = p.gust;
    const length = p.length;
    const spread = p.spread;
    const twist = p.twist;
    const chaff = p.chaff;
    const k = Math.sqrt(fx.intensity);
    const calm = fx.reduced === true;
    const soft = fx.look.edge > 0.2;
    const flat = fx.look.solid > 0;

    const phase = fx.rand.next() * TAU;
    const groundPhase = fx.rand.next();
    const jitX = STALKS.map(() => fx.rand.range(-0.05, 0.05));
    const jitZ = STALKS.map(() => fx.rand.range(-0.06, 0.06));
    const jitH = STALKS.map(() => fx.rand.range(0.93, 1.09));
    const stalkPhase = STALKS.map(() => fx.rand.range(-0.5, 0.5));
    const nStalks = Math.max(1, Math.min(STALKS.length, Math.round(p.count)));
    const hover = (length * 1.16 + 0.42) * k;
    const bobAmp = 0.045 * k * (calm ? 0.25 : 1);
    const bobAt = (u: number): number => hover + Math.sin(TAU * u + phase) * bobAmp;

    const ribbonClose = {
      size: flat ? keys([0, 1], [0.5, 0.86], [0.54, 0]) : ramp(1, 0.86, ease.out),
      alpha: flat ? keys([0, 1], [0.55, 1], [0.58, 0]) : keys([0, 1], [0.7, 0]),
    };

    // ---- 1. Rooted crop stalks bowing outward from the drone, set in 3D around it ----
    const stalkW = 0.18 * k * (flat ? 1.25 : 1);
    const bowAmp = calm ? 0.1 : gust;
    for (let i = 0; i < nStalks; i += 1) {
      const slot = STALKS[i]!;
      const x0 = slot.side * spread * slot.rx + (jitX[i] ?? 0);
      const z0 = spread * slot.rz + (jitZ[i] ?? 0);
      const r0 = Math.hypot(x0, z0) || 1;
      const dx = x0 / r0;
      const dz = z0 / r0;
      const L = length * slot.h * (jitH[i] ?? 1) * k;
      const sp = stalkPhase[i] ?? 0;
      const thetaAt = (u: number): number => {
        const wave = Math.sin(TAU * u + phase + sp + (r0 / Math.max(spread, 0.001)) * 1.9);
        return bend * slot.b * ((1 - 0.5 * bowAmp) + 0.5 * bowAmp * wave);
      };
      fx.ribbon({
        name: 'crops',
        path: (s, u): [number, number, number] => {
          const theta = thetaAt(u);
          const out = L * 0.82 * Math.sin(theta);
          const tipH = L * (0.96 - 0.5 * (1 - Math.cos(theta)));
          const q = 1 - s;
          const w0 = q * q;
          const w1 = 2 * q * s;
          const w2 = s * s;
          return [
            w0 * x0 + w1 * (x0 + dx * out * 0.1) + w2 * (x0 + dx * out),
            w1 * L * 0.6 + w2 * tipH,
            w0 * z0 + w1 * (z0 + dz * out * 0.1) + w2 * (z0 + dz * out),
          ];
        },
        head: 1,
        tail: 0,
        width: stalkW,
        taper: taperStalk,
        color: ['secondary', 'primary', 'primary', 'accent', 'core'],
        glow: soft ? 0.22 : 0,
        segments: 10,
        close: ribbonClose,
      });
    }

    // ---- 2. Two twisting downwash streams spiralling from the rotor down through the stand ----
    const funnelR = spread * 0.82 * k;
    const topY = hover + 0.44 * k;
    const spinU = calm ? 0 : 1;
    for (const arm of [0, Math.PI]) {
      const armPhase = phase + arm;
      fx.ribbon({
        name: 'downwash',
        path: (s, u): [number, number, number] => {
          const rr = 0.14 * k + funnelR * Math.pow(s, 1.55);
          const yy = topY * Math.pow(1 - s, 1.18);
          const ang = armPhase + TAU * twist * s + TAU * spinU * u;
          return [Math.cos(ang) * rr, yy, Math.sin(ang) * rr];
        },
        head: 1,
        tail: 0,
        width: (u) => 0.12 * k * (0.82 + 0.18 * Math.cos(TAU * 2 * u + armPhase)),
        taper: (s) => 0.3 + 0.9 * Math.pow(s, 1.3),
        color: ['secondary', 'primary', 'accent'],
        glow: soft ? 0.36 : 0,
        segments: 18,
        close: ribbonClose,
      });
    }

    // ---- 3. Wind and dust rings rushing outward over the floor from the clear centre ----
    fx.shape(gustRings, {
      name: 'ground',
      space: 'ground',
      size: spread * 1.3 * k,
      color: 'primary',
      color2: 'accent',
      color3: 'secondary',
      glow: flat ? 0 : 0.5,
      alpha: 1,
      p: {
        eye: 0.14,
        waves: 2,
        beats: calm ? 1 : 2,
        width: 0.36,
        swirl: 0.55,
        gust: calm ? 0.42 : 0.82,
        phase: groundPhase,
      },
      close: {
        size: flat ? keys([0, 1], [0.52, 0.88], [0.6, 0]) : ramp(1, 0.88, ease.out),
        p: { width: keys([0, 1], [0.54, 0]) },
        alpha: flat ? keys([0, 1], [0.6, 1], [0.64, 0]) : keys([0, 1], [0.7, 0]),
      },
    });

    // ---- 4. Loose chaff torn from the ears, whirling outward and settling in 3D ----
    if (chaff > 0) {
      const total = Math.max(1, Math.round(chaff * fx.intensity * PERIOD));
      const motionK = k * (calm ? 0.62 : 1);
      const spinK = calm ? 0.28 : 1;
      const torque = 0.5 * (calm ? 0.25 : 1);
      const spawn = (c: Chaff, kCycle: number, t: number, rng: RngLike, io: SimIo): void => {
        c.k = kCycle;
        const ang = rng.next() * TAU;
        const cosA = Math.cos(ang);
        const sinA = Math.sin(ang);
        const rad = spread * k * rng.range(0.42, 0.95);
        c.x = cosA * rad;
        c.z = sinA * rad;
        c.y = length * k * rng.range(0.55, 0.95);
        const outSpeed = motionK * rng.range(1.15, 2.55);
        const lift = motionK * rng.range(0.9, 2.2);
        const swirl = motionK * rng.range(0.25, 1.25);
        c.vx = cosA * outSpeed - sinA * swirl;
        c.vz = sinA * outSpeed + cosA * swirl;
        c.vy = lift;
        c.drag = rng.range(1.1, 1.9);
        c.rot = rng.next() * TAU;
        c.spin = rng.range(-7, 7) * spinK;
        c.size = k * rng.range(0.048, 0.098);
        c.aspect = rng.range(1.3, 2.2);
        c.life = rng.range(PERIOD * 0.44, PERIOD * 0.9);
        c.alive = true;
        c.landed = false;
        // Catch the particle up from its birth inside this step (at most one frame).
        const age = Math.max(0, t - (c.ph + kCycle * PERIOD));
        if (age > 0) {
          const decay = Math.exp(-c.drag * age);
          const d = (1 - decay) / c.drag;
          c.x += c.vx * d + 0.5 * io.wind * age * age;
          c.z += c.vz * d;
          c.y += c.vy * d - 0.5 * CHAFF_GRAVITY * io.gravity * age * age;
          c.vx = c.vx * decay + io.wind * age;
          c.vy = c.vy * decay - CHAFF_GRAVITY * io.gravity * age;
          c.vz *= decay;
          c.rot += c.spin * age;
        }
      };
      fx.sim({
        name: 'chaff',
        facing: 'upright',
        init(rng) {
          return Array.from({ length: total }, (_, i) => ({
            // Golden-ratio phases keep any prefix (density thinning) spread evenly through the period.
            ph: ((((i * 0.61803398875) % 1) + rng.range(-0.01, 0.01) + 1) % 1) * PERIOD,
            life: rng.range(PERIOD * 0.44, PERIOD * 0.9),
            x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, drag: 1.5,
            rot: 0, spin: 0, size: 0.1, aspect: 2, role: i % 3,
            k: -2, alive: false, landed: false,
          }));
        },
        step(state, dt, t, rng, io) {
          const floorY = io.floor ? io.floor.y : 0.02;
          const bounce = io.floor ? io.floor.bounce : 0.26;
          const friction = io.floor ? io.floor.friction : 0.42;
          for (const c of state) {
            const kCycle = Math.floor((t - c.ph) / PERIOD);
            if (kCycle !== c.k) {
              if (!io.stopped) spawn(c, kCycle, t, rng, io);
              else { c.alive = false; c.k = kCycle; }
            }
            const age = t - (c.ph + c.k * PERIOD);
            if (c.alive && age >= c.life) c.alive = false;
            if (c.alive) {
              if (!c.landed) {
                // Rotor torque keeps the chaff circling as it is thrown outward and drops under gravity.
                c.vx += (-c.z * torque + io.wind) * dt;
                c.vz += c.x * torque * dt;
                c.vy -= CHAFF_GRAVITY * io.gravity * dt;
                const damp = Math.exp(-c.drag * dt);
                c.vx *= damp; c.vz *= damp; c.vy *= Math.exp(-c.drag * 0.55 * dt);
              } else {
                const groundDrag = Math.exp(-friction * 5 * dt);
                c.vx *= groundDrag; c.vz *= groundDrag;
                c.spin *= Math.exp(-3 * dt);
              }
              c.x += c.vx * dt;
              c.y += c.vy * dt;
              c.z += c.vz * dt;
              c.rot += c.spin * dt;
              if (c.y < floorY) {
                c.y = floorY;
                if (!c.landed && c.vy < -0.55) {
                  c.vy = -c.vy * bounce;
                  c.vx *= 0.78; c.vz *= 0.78;
                } else {
                  c.vy = 0;
                  c.landed = true;
                }
              }
            }
          }
        },
        draw(state, pen: Pen, t: number, io: SimIo) {
          if (!state.length) return;
          const shown = Math.min(state.length, Math.max(1, Math.round(state.length * io.density)));
          for (let i = 0; i < shown; i += 1) {
            const c = state[i]!;
            if (c.alive) {
              const age = t - (c.ph + c.k * PERIOD);
              const fadeIn = Math.min(1, age / 0.09);
              const fadeOut = Math.min(1, Math.max(0, (c.life - age) / 0.24));
              const alpha = Math.min(fadeIn, fadeOut) * (c.landed ? 0.86 : 1);
              const edge = 0.58 + 0.42 * Math.abs(Math.cos(c.rot));
              if (alpha > 0.01) {
                pen.mark({
                  x: c.x,
                  y: c.y,
                  z: c.z,
                  size: c.size,
                  aspect: c.aspect * edge,
                  rot: c.rot,
                  sprite: 'shard',
                  color: ROLES[c.role] ?? 'accent',
                  alpha,
                  glow: soft ? 0.24 : 0,
                });
              }
            }
          }
        },
      });
    }

    // ---- 5. The hovering drone above the stand: lathe-turned pod and four spinning rotor blur discs ----
    const droneClose = {
      size: flat ? keys([0, 1], [0.68, 0.92], [0.76, 0]) : keys([0, 1], [0.7, 0.88], [1, 0]),
      alpha: flat ? keys([0, 1], [0.78, 1], [0.82, 0]) : keys([0, 1], [0.78, 0]),
    };
    fx.mesh({
      name: 'drone',
      geometry: DRONE_BODY,
      size: 0.5 * k,
      pos: (u) => [0, 0, bobAt(u)],
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      rim: 0.7,
      emissive: 0.35,
      fallback: 'none',
      close: droneClose,
    });
    fx.mesh({
      name: 'drone',
      geometry: ROTOR_DISC,
      size: 0.16 * k,
      count: 4,
      radius: 0.44 * k,
      pos: (u) => [0, 0, bobAt(u) + 0.44 * k],
      rot: Math.PI / 4,
      variation: 0.06,
      color: 'primary',
      color2: 'secondary',
      color3: 'core',
      rim: 0.85,
      emissive: 0.65,
      fallback: 'none',
      close: droneClose,
    });

    // ---- 6. Rotor rumble and rushing air ----
    fx.feel({ shake: 0.07 });
    fx.sound('whoosh', {
      loop: true,
      pitch: Math.max(0.55, 0.86 - 0.1 * (twist - 0.55) + 0.08 * (bend - 0.6)),
      volume: Math.min(1, 0.42 + 0.16 * (bend - 0.6) + 0.08 * (chaff / 90)),
    });
    fx.sound('sweep', { when: 'stop', pitch: 0.62, volume: 0.34 });
  },
});
