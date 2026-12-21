import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, RngLike, SimIo } from '../../core/index.ts';
import { metalChute, metalLoop } from '../../shapes/metal-chute.ts';
import { chuteShadow } from '../../shapes/ambient-metal-loops-chute-depth.ts';

type Params =
  | 'count'
  | 'size'
  | 'loopAspect'
  | 'bounce'
  | 'spin'
  | 'gravity'
  | 'friction'
  | 'steepness'
  | 'drop'
  | 'sparks'
  | 'landingDust';

/** Total length in seconds: every loop has bounced down, settled and faded by the end. */
const DURATION = 2.2;
/** Base slope of the chute (dy/dx); the `steepness` parameter multiplies it. */
const SLOPE = -0.4;
/** Half-height of the chute shape's quad in units (the shape's uv y spans -1..1). */
const CHUTE_H = 0.46;
/** Outer radius of the hoop in the loop shape's own uv (the quad's half-size is 1). */
const LOOP_OUTER = 0.71;
/** Bed line horizontal span of the chute, in effect units. */
const X_L = -1.05;
const X_R = 0.95;
const CENTRE_X = 0.5 * (X_L + X_R);
/** Where the raised stop at the foot of the chute catches the loops. */
const X_STOP = 0.67;
/** Integration step of the closed-form loop simulation run when the layers are built. */
const STEP = 1 / 60;
/** How much of a loop's rolling speed a bounce turns back up off the chute. */
const KICK = 0.62;
/** Half-width across depth of the chute's trough: the hoops roll in lanes within it. */
const TROUGH_HALF = 0.3;
/** Small gap left between the chute's lowest edge and the floor it stands on. */
const FLOOR_GAP = 0.02;
/** How far the chute's near-side plate hangs below its bed line (uv y), and how far its body reaches sideways (uv x). */
const CHUTE_DROP = 0.84;
const CHUTE_SPAN = 0.92;

interface Geo {
  s: number;
  tx: number;
  ty: number;
  nx: number;
  ny: number;
}

/** The chute's slope, unit tangent down-slope and unit normal up from the bed. */
function geoOf(steep: number): Geo {
  const s = SLOPE * steep;
  const L = Math.hypot(1, s);
  return { s, tx: 1 / L, ty: s / L, nx: -s / L, ny: 1 / L };
}

/** Lift that sets the chute's lowest corner (its near-side plate at the low foot) on the floor at y = 0. */
function liftOf(geo: Geo): number {
  const halfW = (X_R - X_L) * 0.5 * Math.hypot(1, geo.s);
  const low = geo.s * CENTRE_X + CHUTE_SPAN * halfW * geo.ty - CHUTE_DROP * CHUTE_H * geo.tx;
  return FLOOR_GAP - low;
}

/** Centre of the effect's declared square when the chute stands on the floor at default steepness. */
const CENTER_Y = Math.round(liftOf(geoOf(1)) * 100) / 100;

/** A loop's launch data, drawn once per play from fx.rand so every layer agrees on where it falls. */
interface Launch {
  born: number;
  x0: number;
  y0: number;
  vx0: number;
  vy0: number;
  r: number;
  rot0: number;
  spin0: number;
  tone: boolean;
  rand: number;
  stopX: number;
  /** Depth lane the loop drops into, across the trough. */
  z0: number;
  /** Depth speed as it falls into its lane. */
  vz0: number;
}

interface TrackPt {
  x: number;
  y: number;
  z: number;
  rot: number;
}

interface Hit {
  t: number;
  x: number;
  y: number;
  z: number;
  nx: number;
  ny: number;
  impact: number;
  r: number;
}

/** One loop's whole headless run down the chute, sampled at build time. */
interface LoopPath {
  born: number;
  r: number;
  tone: boolean;
  rand: number;
  pts: TrackPt[];
  hits: Hit[];
  /** Local seconds when the loop settled against the foot stop, or -1 if it never did. */
  rest: number;
}

interface Env {
  geo: Geo;
  lift: number;
  gravity: number;
  wind: number;
  bounce: number;
  friction: number;
  floor: { y: number; bounce: number; friction: number } | null;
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
  core: boolean;
  rand: number;
}

interface SparksState {
  sparks: Spark[];
  cursor: number;
}

interface Puff {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  life: number;
  size: number;
  rot: number;
  spin: number;
  rand: number;
}

interface DustState {
  puffs: Puff[];
  cursor: number;
}

function launchesOf(fx: Fx<Params>, calm: boolean, geo: Geo): Launch[] {
  const k = Math.sqrt(fx.intensity);
  const lift = liftOf(geo);
  const wanted = Math.max(2, Math.round(fx.p.count * (calm ? 0.5 : 1) * Math.sqrt(fx.intensity)));
  const rBase = fx.p.size * k;
  const span = calm ? 0.8 : 1.12;
  const out: Launch[] = [];
  for (let i = 0; i < wanted; i += 1) {
    const jx = fx.rand.next();
    const jt = fx.rand.next();
    const jv = fx.rand.next();
    const jr = fx.rand.next();
    const js = fx.rand.next();
    const jp = fx.rand.next();
    const jm = fx.rand.next();
    const r = rBase * (0.88 + 0.24 * jm);
    const xs = X_L + 0.38 + jx * 0.18;
    const drop = fx.p.drop * (0.88 + 0.24 * jr);
    const speed = 0.85 + 0.045 * fx.p.gravity + 0.25 * jv;
    const born = 0.02 + ((i + 0.5 * jt) / wanted) * span;
    const spinMul = fx.p.spin * (calm ? 1.6 : 7.0) * (0.75 + 0.5 * js) * (js < 0.5 ? -1 : 1);
    const slot = Math.min(1.15 * r, 1.2 / Math.max(1, wanted - 1));
    out.push({
      born,
      x0: xs + geo.nx * r,
      y0: geo.s * xs + geo.ny * r + drop + lift,
      vx0: geo.tx * speed,
      vy0: geo.ty * speed - 0.35,
      r,
      rot0: jp * TAU,
      spin0: spinMul,
      tone: i % 2 === 0,
      rand: jt,
      stopX: X_STOP - r * 0.92 - i * slot,
      // Each hoop drops into its own lane across the trough's depth, slightly drifting as it falls in.
      z0: ((jm - 0.5) * 0.3 + (jp - 0.5) * 0.08) * k,
      vz0: (js - 0.5) * 0.45 * k,
    });
  }
  return out;
}

/** Run one loop from its launch to the end of the effect, bouncing it on the bed, the stop and the game's floor. */
function simulate(l: Launch, env: Env): LoopPath {
  const { geo, lift, gravity, wind, bounce, friction, floor } = env;
  let x = l.x0;
  let y = l.y0;
  let z = l.z0;
  let vx = l.vx0;
  let vy = l.vy0;
  let vz = l.vz0;
  let rot = l.rot0;
  let spin = l.spin0;
  let rest = -1;
  const pts: TrackPt[] = [{ x, y, z, rot }];
  const hits: Hit[] = [];
  const total = DURATION - l.born;
  const steps = Math.max(1, Math.ceil(total / STEP));
  const dt = total / steps;
  const drag = Math.exp(-0.16 * dt);
  for (let k = 1; k <= steps; k += 1) {
    const tl = k * dt;
    vx += wind * dt;
    vy -= gravity * dt;
    vx *= drag;
    vy *= drag;
    vz *= drag;
    x += vx * dt;
    y += vy * dt;
    z += vz * dt;
    // The trough's side rails keep the hoop in its lane; a hoop that clips a rail rebounds across depth.
    if (z > TROUGH_HALF || z < -TROUGH_HALF) {
      z = z > TROUGH_HALF ? TROUGH_HALF : -TROUGH_HALF;
      vz = -vz * bounce * 0.5;
    }
    rot += spin * dt;
    // The sloped bed: distance above its line is (y - s x) * ny.
    const dist = (y - (geo.s * x + lift)) * geo.ny;
    if (x > X_L - 0.15 && x < X_R + 0.2 && dist < l.r) {
      const push = l.r - dist;
      x += geo.nx * push;
      y += geo.ny * push;
      const vn = vx * geo.nx + vy * geo.ny;
      const vt = vx * geo.tx + vy * geo.ty;
      if (vn < 0) {
        const impact = -vn;
        if (impact > 0.34) {
          const vt2 = vt * (1 - 0.18 * friction);
          const vn2 = impact * bounce + KICK * bounce * Math.max(0, vt2);
          vx = vt2 * geo.tx + vn2 * geo.nx;
          vy = vt2 * geo.ty + vn2 * geo.ny;
          spin = -spin * 0.6 - (vt2 / Math.max(l.r, 0.05)) * 0.35;
          hits.push({ t: l.born + tl, x: x - geo.nx * l.r, y: y - geo.ny * l.r, z, nx: geo.nx, ny: geo.ny, impact, r: l.r });
        } else {
          const vt2 = vt * Math.max(0, 1 - (0.5 + 1.6 * friction) * dt);
          vx = vt2 * geo.tx;
          vy = vt2 * geo.ty;
          const roll = -vt2 / Math.max(l.r, 0.05);
          spin += (roll - spin) * Math.min(1, 9 * dt);
        }
      }
    }
    // The raised stop at the foot of the chute.
    if (x > l.stopX && vx > 0) {
      x = l.stopX;
      const impact = vx;
      if (impact > 0.35) {
        vx = -impact * bounce * 0.7;
        spin *= -0.55;
        if (impact > 0.5) hits.push({ t: l.born + tl, x: l.stopX + l.r * 0.92, y, z, nx: -1, ny: 0, impact, r: l.r });
      } else {
        vx = 0;
      }
    }
    // The floor the game gave (Styling.floor), when there is one.
    if (floor) {
      const fy = floor.y + l.r;
      if (y < fy && vy < 0) {
        const impact = -vy;
        y = fy;
        if (impact > 0.45 && floor.bounce > 0.02) {
          vy = impact * clamp01(floor.bounce) * 0.7;
          vx *= Math.max(0, 1 - floor.friction * 0.5);
          if (impact > 0.8) hits.push({ t: l.born + tl, x, y: floor.y, z, nx: 0, ny: 1, impact, r: l.r });
        } else {
          vy = 0;
          vx *= Math.max(0, 1 - (0.6 + floor.friction) * dt * 3);
        }
      }
    }
    if (rest < 0 && x >= l.stopX - 0.03 && Math.abs(vx) < 0.2 && Math.abs(vy) < 0.32) rest = tl;
    pts.push({ x, y, z, rot });
  }
  return { born: l.born, r: l.r, tone: l.tone, rand: l.rand, pts, hits, rest };
}

function samplePos(path: LoopPath, u: number): [number, number, number] {
  const n = path.pts.length;
  const first = path.pts[0]!; // simulate always records the launch before stepping.
  if (n <= 1) return [first.x, first.y, first.z];
  const f = clamp01(u) * (n - 1);
  const i0 = Math.floor(f);
  const a = path.pts[i0] ?? first;
  const b = path.pts[Math.min(n - 1, i0 + 1)] ?? a;
  const t = f - i0;
  return [a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t];
}

function sampleRot(path: LoopPath, u: number): number {
  const n = path.pts.length;
  const first = path.pts[0];
  if (!first) return 0;
  if (n <= 1) return first.rot;
  const f = clamp01(u) * (n - 1);
  const i0 = Math.floor(f);
  const a = path.pts[i0] ?? first;
  const b = path.pts[Math.min(n - 1, i0 + 1)] ?? a;
  const t = f - i0;
  return a.rot + (b.rot - a.rot) * t;
}

/** Half-size of the loop's quad at layer time u, including its grow-in, settle fade and end shrink. */
function loopSize(path: LoopPath, u: number): number {
  const total = DURATION - path.born;
  const tl = clamp01(u) * total;
  const rise = clamp01(tl / 0.09);
  const restFade = path.rest >= 0 ? clamp01((path.rest + 0.42 - tl) / 0.32) : 1;
  const endFade = clamp01((DURATION - 0.1 - path.born - tl) / 0.34);
  return (path.r * rise * restFade * endFade) / LOOP_OUTER;
}

/** How solid the loop is at layer time u: it scales in, and fades as it shrinks away. */
function loopAlpha(path: LoopPath, u: number): number {
  const total = DURATION - path.born;
  const tl = clamp01(u) * total;
  const rise = clamp01(tl / 0.09);
  const restFade = path.rest >= 0 ? clamp01((path.rest + 0.42 - tl) / 0.32) : 1;
  const endFade = clamp01((DURATION - 0.1 - path.born - tl) / 0.34);
  return clamp01((Math.min(rise, restFade, endFade) - 0.14) / 0.32);
}

function make(fx: Fx<Params>, calm: boolean): void {
  const geo = geoOf(fx.p.steepness);
  const lift = liftOf(geo);
  const env: Env = {
    geo,
    lift,
    wind: fx.look.wind,
    bounce: fx.p.bounce,
    friction: fx.p.friction,
    gravity: fx.p.gravity * fx.look.gravity,
    floor: fx.look.floor ?? null,
  };
  const paths = launchesOf(fx, calm, geo).map((l) => simulate(l, env));
  const hits: Hit[] = [];
  for (const p of paths) for (const h of p.hits) hits.push(h);
  hits.sort((a, b) => a.t - b.t);
  const k = Math.sqrt(fx.intensity);
  const rBase = fx.p.size * k;
  const oval = fx.p.loopAspect;
  const flat = fx.look.solid > 0;
  const sparkBase = fx.p.sparks * k * (calm ? 0.35 : 1);
  const dustBase = fx.p.landingDust * (calm ? 0.6 : 1);

  const fade = keys([0, 1], [0.84, 1], [1, 0]);
  const scale = (u: number) => flat ? fade(u) : 1;
  const opacity = flat ? 1 : fade;
  // ---- 1. The chute's cast shadow pooled on the floor (`space: 'ground'`), so the prop stands on the ground.
  fx.shape(chuteShadow, {
    name: 'chute',
    space: 'ground',
    pos: [CENTRE_X + 0.04, 0],
    size: [u => 1.26 * scale(u), u => 0.5 * scale(u)],
    color: 'primary',
    color2: 'secondary',
    alpha: opacity,
    glow: 0,
    p: { soft: 0.6, foot: 0.55 },
  });

  // ---- 2. The chute (the object): slanted steel channel with raised stops, fading out before the end.
  const halfW = (X_R - X_L) * 0.5 * Math.hypot(1, geo.s);
  const centreY = geo.s * CENTRE_X + lift;
  const angle = Math.atan(geo.s);
  const panel = {
    name: 'chute', rot: angle, size: [(u: number) => halfW * scale(u), (u: number) => CHUTE_H * scale(u)] as const,
    color: 'primary', color2: 'secondary', color3: 'accent', alpha: opacity, glow: 0.15,
  } as const;
  fx.shape(metalChute, {
    ...panel, facing: 'upright', pos: u => [CENTRE_X, centreY, -TROUGH_HALF * scale(u)], p: { section: -1 },
  });
  const end = CHUTE_SPAN * halfW;
  const stop = end - 0.14 * halfW;
  const top = 0.9 * CHUTE_H;
  const bottom = -CHUTE_DROP * CHUTE_H;
  fx.mesh({
    name: 'chute', pos: [CENTRE_X, 0, centreY], tilt: -angle, size: scale,
    geometry: { kind: 'extrude', depth: 2 * TROUGH_HALF, bevel: 0.014,
      outline: [[-end, bottom], [end, bottom], [end, top], [stop, top], [stop, 0],
        [-stop, 0], [-stop, top], [-end, top]] },
    color: 'secondary', color2: 'primary', color3: 'accent', alpha: opacity, rim: 0.38,
    fallback: { shape: metalChute, spec: { ...panel, pos: [CENTRE_X, centreY], p: { section: 2 } } },
  });
  fx.shape(metalChute, {
    ...panel, facing: 'upright', pos: u => [CENTRE_X, centreY, (TROUGH_HALF + 0.003) * scale(u)], p: { section: 1, stopW: 0.07 },
  });

  // ---- 3. The metal loops: one shape per loop riding its recorded bounce path down the chute.
  for (const path of paths) {
    fx.shape(metalLoop, {
      name: 'loops',
      at: path.born,
      facing: [0.06 + path.rand * 0.22, 0, 1],
      pos: (u: number) => samplePos(path, u),
      rot: (u: number) => sampleRot(path, u),
      size: [(u: number) => loopSize(path, u) * oval, (u: number) => loopSize(path, u)],
      alpha: (u: number) => loopAlpha(path, u),
      color: 'primary',
      color2: 'secondary',
      color3: 'core',
      glow: 0.3,
    });
  }

  // ---- 4. Sparks that snap off at each hard bounce, leaving in depth from the hoop's lane.
  fx.sim<SparksState>({
    name: 'sparks',
    init() {
      return { sparks: [] as Spark[], cursor: 0 };
    },
    step(state: SparksState, dt: number, t: number, rng: RngLike, io: SimIo) {
      const fl = io.floor;
      if (sparkBase > 0) {
        for (let i = state.cursor; i < hits.length; i += 1) {
          const h = hits[i];
          if (h && h.t <= t && h.t > t - dt && h.impact > 0.45) {
            const n = Math.max(1, Math.round(sparkBase * 0.5 * (0.4 + 0.6 * Math.min(1, h.impact / 4)) * io.density));
            const base = Math.atan2(h.ny, h.nx);
            const power = 0.85 + 0.45 * Math.min(h.impact, 4.5);
            for (let j = 0; j < n; j += 1) {
              const life = Math.min(rng.range(0.15, 0.3), DURATION - 0.14 - t);
              if (life > 0.05) {
                const ang = base + rng.range(-1.1, 1.1);
                const sp = power * rng.range(0.7, 1.35);
                const size = rBase * rng.range(0.18, 0.32);
                const core = rng.next() < 0.3;
                const rand = rng.next();
                state.sparks.push({
                  x: h.x + h.nx * 0.02, y: h.y + h.ny * 0.02, z: h.z + (rand - 0.5) * 0.06,
                  vx: Math.cos(ang) * sp + 0.6, vy: Math.sin(ang) * sp + 0.3,
                  vz: (rand * 2 - 1) * sp * 0.9,
                  age: 0, life, size,
                  core, rand,
                });
              }
            }
          }
        }
        for (let i = state.cursor; i < hits.length; i += 1) {
          const h = hits[i];
          if (h && h.t <= t) state.cursor = i + 1;
        }
      }
      const arr = state.sparks;
      let w = 0;
      for (let i = 0; i < arr.length; i += 1) {
        const s = arr[i];
        if (s) {
          s.age += dt;
          if (s.age < s.life) {
            s.vx = (s.vx + io.wind * dt) * Math.exp(-2.2 * dt);
            s.vy = (s.vy - 9 * io.gravity * dt) * Math.exp(-1.0 * dt);
            s.vz *= Math.exp(-2.2 * dt);
            s.x += s.vx * dt;
            s.y += s.vy * dt;
            s.z += s.vz * dt;
            if (fl && s.y < fl.y + 0.015) {
              s.y = fl.y + 0.015;
              if (s.vy < 0) s.vy = -s.vy * clamp01(fl.bounce) * 0.5;
              s.vx *= 0.82;
            }
            arr[w] = s;
            w += 1;
          }
        }
      }
      arr.length = w;
    },
    draw(state: SparksState, pen, t: number) {
      const out = clamp01((DURATION - 0.06 - t) / 0.26);
      if (out <= 0) return;
      for (const s of state.sparks) {
        const u = clamp01(s.age / s.life);
        const grow = flat ? keys([0, 0.15], [0.16, 1], [0.72, 0.9], [1, 0])(u) : 1 - 0.5 * u;
        const sz = s.size * grow * (flat ? out : 1);
        const alpha = flat ? 1 : (1 - ease.in(u)) * out;
        if (sz > 0.008 && alpha > 0.004) {
          pen.mark({
            x: s.x, y: s.y, z: s.z, size: sz, aspect: 2.1, rot: Math.atan2(s.vy, s.vx), sprite: 'spark',
            color: s.core ? 'core' : 'accent', alpha, glow: 1, rand: s.rand,
          });
        }
      }
    },
  });

  // ---- 5. Dust motes kicked up off the chute at every bounce, spreading across depth from the impact lane.
  fx.sim<DustState>({
    name: 'dust',
    init() {
      return { puffs: [] as Puff[], cursor: 0 };
    },
    step(state: DustState, dt: number, t: number, rng: RngLike, io: SimIo) {
      const fl = io.floor;
      if (dustBase > 0) {
        for (let i = state.cursor; i < hits.length; i += 1) {
          const h = hits[i];
          if (h && h.t <= t && h.t > t - dt && h.impact > 0.5) {
            const n = Math.max(1, Math.round(dustBase * 1.4 * io.density));
            const tx = -h.ny;
            const ty = h.nx;
            for (let j = 0; j < n; j += 1) {
              const life = Math.min(rng.range(0.26, 0.44), DURATION - 0.14 - t);
              if (life > 0.05) {
                const along = rng.range(-0.5, 0.5);
                const outN = rng.range(0.22, 0.65);
                const size = rBase * rng.range(0.36, 0.62);
                const rot = rng.angle();
                const spin = rng.range(-2, 2);
                const rand = rng.next();
                state.puffs.push({
                  x: h.x + h.nx * 0.02, y: h.y + h.ny * 0.02, z: h.z + (rand - 0.5) * 0.1,
                  vx: h.nx * outN + tx * along, vy: h.ny * outN + ty * along + 0.1,
                  vz: (rand * 2 - 1) * (0.55 + 1.15 * outN),
                  age: 0, life, size,
                  rot, spin, rand,
                });
              }
            }
          }
        }
        for (let i = state.cursor; i < hits.length; i += 1) {
          const h = hits[i];
          if (h && h.t <= t) state.cursor = i + 1;
        }
      }
      const arr = state.puffs;
      let w = 0;
      for (let i = 0; i < arr.length; i += 1) {
        const p = arr[i];
        if (p) {
          p.age += dt;
          if (p.age < p.life) {
            const d = Math.exp(-2.4 * dt);
            p.vx = (p.vx + io.wind * dt) * d;
            p.vy = (p.vy - 1.2 * io.gravity * dt) * d;
            p.vz *= d;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.z += p.vz * dt;
            p.rot += p.spin * dt;
            if (fl && p.y < fl.y + 0.02) {
              p.y = fl.y + 0.02;
              if (p.vy < 0) p.vy = -p.vy * clamp01(fl.bounce) * 0.4;
              p.vx *= 0.8;
            }
            arr[w] = p;
            w += 1;
          }
        }
      }
      arr.length = w;
    },
    draw(state: DustState, pen, t: number) {
      const out = clamp01((DURATION - 0.06 - t) / 0.26);
      if (out <= 0) return;
      for (const p of state.puffs) {
        const u = clamp01(p.age / p.life);
        const grow = flat ? keys([0, 0.3], [0.22, 1], [0.62, 0.9], [0.84, 0.45], [1, 0])(u) : 0.55 + 0.7 * ease.out(u);
        const sz = p.size * grow * (flat ? out : 1);
        const alpha = flat ? 1 : 0.75 * (1 - u * u) * out;
        if (sz > 0.01 && alpha > 0.004) {
          pen.mark({
            x: p.x, y: p.y, z: p.z, size: sz, sprite: 'puff', color: 'secondary',
            alpha, glow: 0.35, rot: p.rot, rand: p.rand,
          });
        }
      }
    },
  });

  // ---- sound: the metal hoops ring as they drop in and clink down the chute.
  fx.sound('shimmer', { volume: 0.4, pitch: 0.95 });
  fx.sound('click', { at: 0.28, volume: 0.5, pitch: 1.1 });
  fx.sound('click', { at: 0.62, volume: 0.4, pitch: 1.0 });
  fx.sound('click', { at: 0.98, volume: 0.32, pitch: 0.9 });
  fx.sound('tick', { at: 1.34, volume: 0.28, pitch: 0.85 });
}

export default defineEffect({
  id: 'ambient.metal-loops-chute',
  title: 'Metal loops chute',
  category: 'ambient',
  use: 'A slanted metal chute with hoops of metal dropping in and bouncing down to its foot, for a scrapyard, factory or machine prop.',
  find: {
    en: ['metal loops bouncing chute', 'metal loops chute', 'bouncing loops', 'hoops down a chute', 'metal rings bouncing', 'chute'],
    zh: ['金属环弹跳滑槽', '金属圈跳水槽', '金属环沿槽滚落'],
  },
  events: ['item.drop'],
  timing: 'once',
  duration: DURATION,
  extent: 1.5,
  extentMax: 2.3,
  center: [0, CENTER_Y],
  kind: 'debris',
  objects: ['chute'],
  params: {
    count: { default: 5, min: 3, max: 8, about: 'How many metal loops tumble down the chute.' },
    size: { default: 0.28, min: 0.2, max: 0.34, about: 'Outer radius of each metal loop in units.' },
    loopAspect: { default: 1.2, min: 1, max: 1.5, about: 'How elongated each loop is: 1 a round ring, 1.5 a long oval hoop.' },
    bounce: { default: 0.55, min: 0.25, max: 0.75, about: 'Share of speed a loop keeps when it bounces off the chute.' },
    spin: { default: 1, min: 0.4, max: 2, about: 'How fast the loops tumble as they fall and roll.' },
    gravity: { default: 9, min: 6, max: 14, about: 'Downward pull on the loops in units per second squared.' },
    friction: { default: 0.35, min: 0, max: 1, about: 'Grip of the chute surface: 0 for a slick chute, 1 for a rough one.' },
    steepness: { default: 1, min: 0.6, max: 1.3, about: 'Tilt of the chute, multiplying its slope; higher sends loops down faster.' },
    drop: { default: 0.32, min: 0.12, max: 0.45, about: 'How far above the chute each loop drops in before its first bounce.' },
    sparks: { default: 7, min: 0, max: 16, about: 'Sparks that fly off at each hard bounce; 0 for none.' },
    landingDust: { default: 0.6, min: 0, max: 1, about: 'Dust motes kicked up at each bounce; 0 for none.' },
  },
  variants: {
    heavy: {
      about: 'A few big iron hoops that drop hard and bounce high down a steeper chute.',
      params: { count: 4, size: 0.33, loopAspect: 1.1, bounce: 0.7, spin: 0.7, gravity: 11, drop: 0.4, steepness: 1.1 },
      colors: ['#aebccc', '#59697a', '#ffb347', '#f2f7ff'],
    },
    tiny: {
      about: 'Many small rings skittering quickly down the chute in a busy cascade.',
      params: { count: 8, size: 0.2, loopAspect: 1.35, bounce: 0.48, spin: 1.7, gravity: 10, drop: 0.2, sparks: 9 },
    },
    slick: {
      about: 'A slick low-bounce chute where the loops slide and roll down with almost no sparks.',
      params: { bounce: 0.26, friction: 0.05, sparks: 0, landingDust: 0.1, spin: 1.4 },
      colors: ['#8ff5c8', '#2a9d8f', '#ffd166', '#ffffff'],
    },
    cascade: {
      about: 'A steep long drop with loops pouring down in a rapid tumbling stream.',
      params: { count: 8, steepness: 1.28, drop: 0.44, bounce: 0.62, spin: 1.5, sparks: 10, landingDust: 0.9 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
