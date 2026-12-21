import { clamp01, defineEffect, ease, fall, keys, ramp } from '../../core/index.ts';
import type { Fx, RngLike, SimIo, Vec2 } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';

type Params = 'count' | 'throwHeight' | 'backSpeed' | 'drop' | 'bounce' | 'casingSize' | 'smoke' | 'dust';

const DURATION = 1.0;
const GRAVITY = 38;
const ASPECT = 2.35;
const SIM_STEP = 1 / 60;
// The effect is built in space: the old 2D frame is shifted up by SHIFT so the default bounce floor sits on the
// 3D ground (height 0) and the resting solid casing lies on it. The 2D picture is unchanged because center moves too.
const SHIFT = 0.903;
// Square sprite marks fill this share of their quad (core/glsl.ts sdMark); solids match that rendered size.
const SQUARE_FILL = 0.7224;
// Far ground-origin for the polar radius/rot mesh placement, so one mesh curve can carry any (x, away) path.
const FAR = 50;
// Flat hosts draw ground-mesh height foreshortened by cos(30 deg); the size is scaled so its projected area matches.
const FLOOR_K = Math.sqrt(0.75);
const RAD_K = 1 / Math.sqrt(FLOOR_K);
// The solid casing rides slightly higher than the flat marks so its centre stays above the floor and near the smoke.
const H_K = 1.05;
// A turned brass casing centred on its own middle: rear base at -ASPECT, tapered mouth at +ASPECT, maximum radius 1.
const BODY_PROFILE: readonly Vec2[] = [
  [0.86, -2.35], [0.96, -2.28], [1.0, -1.9], [1.0, 0.5], [0.96, 1.4], [0.9, 2.1], [0.86, 2.35],
];
const BODY_SOLID = { kind: 'lathe' as const, profile: BODY_PROFILE, segments: 12 };

interface Launch {
  delay: number;
  vx: number;
  vy: number;
  rot: number;
  spin: number;
  sizeMul: number;
}

interface Casing {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  spin: number;
  size: number;
  delay: number;
  bounces: number;
  resting: boolean;
}

interface Puff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  size: number;
  rot: number;
  spin: number;
  spark: boolean;
}

function initCasings(launches: readonly Launch[], baseSize: number): Casing[] {
  return launches.map((l) => ({
    x: 0,
    y: 0,
    vx: l.vx,
    vy: l.vy,
    rot: l.rot,
    spin: l.spin,
    size: baseSize * l.sizeMul,
    delay: l.delay,
    bounces: 0,
    resting: false,
  }));
}

/** Advance casings by one fixed step, respecting io.gravity, io.wind and io.floor. Calls onBounce on each floor hit. */
function stepCasings(
  casings: Casing[],
  dt: number,
  t: number,
  io: SimIo,
  drop: number,
  bounceParam: number,
  onBounce?: (c: Casing, impactSpeed: number, floorY: number) => void,
): number {
  const floorY = io.floor ? Math.max(-drop, io.floor.y) : -drop;
  const bounceK = io.floor ? Math.min(0.85, Math.max(0.1, io.floor.bounce)) : bounceParam;
  const fric = io.floor ? Math.min(0.95, Math.max(0.3, 1 - io.floor.friction * 0.4)) : 0.72;
  for (let i = 0; i < casings.length; i += 1) {
    const c = casings[i];
    if (c && t >= c.delay) {
      if (!c.resting) {
        c.vx += io.wind * dt;
        c.vy -= GRAVITY * io.gravity * dt;
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        c.rot += c.spin * dt;
        if (c.y <= floorY && c.vy < 0) {
          const impact = Math.abs(c.vy);
          c.y = floorY;
          c.bounces += 1;
          if (onBounce) onBounce(c, impact, floorY);
          if (c.bounces <= 2 && impact * bounceK > 0.7) {
            c.vy = impact * bounceK;
            c.vx *= fric;
            c.spin *= -0.56;
          } else {
            c.vy = 0;
            c.vx *= 0.25;
            c.resting = true;
          }
        }
      } else {
        c.vx *= Math.max(0, 1 - 12 * dt);
        c.x += c.vx * dt;
        c.y = floorY;
        const flatRot = Math.round(c.rot / Math.PI) * Math.PI;
        c.rot += (flatRot - c.rot) * Math.min(1, 18 * dt);
      }
    }
  }
  return floorY;
}

interface CasingOpts {
  launch: Launch;
  drop: number;
  bounce: number;
  gravity: number;
  wind: number;
  floor: { y: number; bounce: number; friction: number } | null;
}

interface CasingStep {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  spin: number;
  bounces: number;
  resting: boolean;
}

/** One fixed-step advance identical to stepCasings, for a single casing (the 3D solid replay). */
function advanceCasing(c: CasingStep, o: CasingOpts, tk: number, dt: number, floorY: number, bounceK: number, fric: number): boolean {
  if (tk < o.launch.delay) return false;
  if (!c.resting) {
    c.vx += o.wind * dt;
    c.vy -= GRAVITY * o.gravity * dt;
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.rot += c.spin * dt;
    if (c.y <= floorY && c.vy < 0) {
      const impact = Math.abs(c.vy);
      c.y = floorY;
      c.bounces += 1;
      if (c.bounces <= 2 && impact * bounceK > 0.7) {
        c.vy = impact * bounceK;
        c.vx *= fric;
        c.spin *= -0.56;
      } else {
        c.vy = 0;
        c.vx *= 0.25;
        c.resting = true;
      }
      return true;
    }
  } else {
    c.vx *= Math.max(0, 1 - 12 * dt);
    c.x += c.vx * dt;
    c.y = floorY;
    const flatRot = Math.round(c.rot / Math.PI) * Math.PI;
    c.rot += (flatRot - c.rot) * Math.min(1, 18 * dt);
  }
  return false;
}

function casingFloor(o: CasingOpts): number {
  return o.floor ? Math.max(-o.drop, o.floor.y) : -o.drop;
}

interface Replay {
  x: number;
  y: number;
  rot: number;
  floorY: number;
}

/** The exact casing state the simulation holds at time t (replayed from launch, fixed steps). */
function replayCasing(o: CasingOpts, t: number): Replay {
  const floorY = casingFloor(o);
  const bounceK = o.floor ? Math.min(0.85, Math.max(0.1, o.floor.bounce)) : o.bounce;
  const fric = o.floor ? Math.min(0.95, Math.max(0.3, 1 - o.floor.friction * 0.4)) : 0.72;
  const c: CasingStep = { x: 0, y: 0, vx: o.launch.vx, vy: o.launch.vy, rot: o.launch.rot, spin: o.launch.spin, bounces: 0, resting: false };
  const n = Math.floor(t / SIM_STEP + 1e-6);
  for (let k = 0; k < n; k += 1) advanceCasing(c, o, k * SIM_STEP, SIM_STEP, floorY, bounceK, fric);
  return { x: c.x, y: c.y, rot: c.rot, floorY };
}

/** One visible arc of a casing as a mesh: hold at the port, a flight segment, or the rest on the floor. */
interface Phase {
  t0: number;
  t1: number;
  oz: number;
  lift: number;
  gravity: number;
}

/** Split the replay into phases whose height is one quadratic in layer age (hold, each flight arc, rest). */
function planPhases(o: CasingOpts): Phase[] {
  const dt = SIM_STEP;
  const D = 0.94;
  const floorY = casingFloor(o);
  const bounceK = o.floor ? Math.min(0.85, Math.max(0.1, o.floor.bounce)) : o.bounce;
  const fric = o.floor ? Math.min(0.95, Math.max(0.3, 1 - o.floor.friction * 0.4)) : 0.72;
  const g = GRAVITY * o.gravity;
  const phases: Phase[] = [];
  const N = Math.ceil(D / dt) + 2;
  let kLaunch = 0;
  while (kLaunch < N && kLaunch * dt < o.launch.delay - 1e-12) kLaunch += 1;
  const tMove = (kLaunch + 1) * dt;
  const holdT1 = Math.min(tMove, D);
  if (holdT1 > o.launch.delay + 1e-6) {
    phases.push({ t0: o.launch.delay, t1: holdT1, oz: H_K * SHIFT, lift: 0, gravity: 0 });
  }
  const addFlight = (t0: number, t1: number, origin: number, y0: number, vy0: number): void => {
    if (!(t1 > t0 + 1e-5)) return;
    const c = t0 - origin;
    const veff = vy0 - 0.5 * g * dt;
    phases.push({
      t0,
      t1: Math.min(t1, D),
      oz: H_K * (SHIFT + y0 + veff * c - 0.5 * g * c * c),
      lift: H_K * (veff - g * c),
      gravity: H_K * GRAVITY,
    });
  };
  const c: CasingStep = { x: 0, y: 0, vx: o.launch.vx, vy: o.launch.vy, rot: o.launch.rot, spin: o.launch.spin, bounces: 0, resting: false };
  let flightT0 = tMove;
  let flightOrigin = kLaunch * dt;
  let flightY0 = 0;
  let flightVy0 = o.launch.vy;
  let done = false;
  for (let k = 0; k < N && !done; k += 1) {
    const contact = advanceCasing(c, o, k * dt, dt, floorY, bounceK, fric);
    if (contact) {
      const tc = (k + 1) * dt;
      addFlight(flightT0, tc, flightOrigin, flightY0, flightVy0);
      if (tc >= D) {
        done = true;
      } else if (c.resting) {
        const t1 = Math.min(D, 0.94);
        if (t1 > tc + 1e-5) phases.push({ t0: tc, t1, oz: H_K * (SHIFT + floorY), lift: 0, gravity: 0 });
        done = true;
      } else {
        flightT0 = tc;
        flightOrigin = tc;
        flightY0 = c.y;
        flightVy0 = c.vy;
      }
    }
  }
  if (!done) addFlight(flightT0, D, flightOrigin, flightY0, flightVy0);
  return phases;
}

/** Both normal and reduced-motion versions share one builder. */
function make(fx: Fx<Params>, calm: boolean): void {
  const wanted = Math.max(1, Math.round(fx.p.count));
  const throwHeight = fx.p.throwHeight;
  const backSpeed = fx.p.backSpeed;
  const drop = fx.p.drop;
  const bounce = fx.p.bounce;
  const smokeAmt = fx.p.smoke;
  const dustAmt = fx.p.dust;

  const isFlat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  // simLayer multiplies mark size by look.chunk; boost neon slightly and moderate flat themes so all three read evenly.
  const baseSize = fx.p.casingSize * (isFlat ? 1 / Math.sqrt(chunk) : 1.28);
  const lit = (v: number): number => (isFlat ? 0 : v);

  // Per-play deterministic launch table so casings, glints, smoke and bounce dust share the exact same trajectories.
  const launches: Launch[] = [];
  for (let i = 0; i < wanted; i += 1) {
    const spread = wanted > 1 ? (i / (wanted - 1) - 0.5) * 0.35 : 0;
    const h = throwHeight * (0.86 + 0.28 * fx.rand.next() + spread * 0.25);
    const vx = -backSpeed * (0.84 + 0.32 * fx.rand.next() + spread * 0.3);
    const vy = Math.sqrt(2 * GRAVITY * Math.max(0.15, h));
    const rot = (fx.rand.next() - 0.5) * 1.4;
    const dirSign = fx.rand.next() < 0.85 ? 1 : -1;
    const spin = (calm ? 0.45 : 1) * (18 + 10 * fx.rand.next()) * dirSign;
    const sizeMul = 0.92 + 0.16 * fx.rand.next();
    const delay = i === 0 ? 0 : (i / wanted) * 0.11;
    launches.push({ delay, vx, vy, rot, spin, sizeMul });
  }

  // ---- 1. Thin wisp of smoke trailing from the flying casing's mouth (drawn behind the casing)
  if (smokeAmt > 0) {
    fx.sim({
      name: 'smoke',
      init() {
        return { casings: initCasings(launches, baseSize), puffs: [] as Puff[], tick: 0 };
      },
      step(state, dt, t, rng: RngLike, io) {
        const floorY = stepCasings(state.casings, dt, t, io, drop, bounce);
        state.tick += 1;
        const activeCount = wanted === 1 ? 1 : Math.max(1, Math.round(wanted * io.density));
        const stride = Math.max(1, Math.round(2.4 / Math.max(0.3, smokeAmt * io.density)));
        if (state.tick % stride === 0 && t < 0.68) {
          for (let i = 0; i < activeCount; i += 1) {
            const c = state.casings[i];
            if (c && t >= c.delay && !c.resting && c.bounces < 2) {
              const halfLen = c.size * chunk * (ASPECT * 0.55);
              const mx = c.x + Math.cos(c.rot) * halfLen;
              const my = Math.max(floorY + 0.02, c.y + Math.sin(c.rot) * halfLen);
              const life = Math.min(rng.range(0.22, 0.34), Math.max(0.08, 0.92 - t));
              state.puffs.push({
                x: mx,
                y: my,
                vx: c.vx * 0.1 + rng.range(-0.18, 0.18),
                vy: rng.range(0.3, 0.65),
                age: 0,
                life,
                size: c.size * rng.range(0.62, 0.95) * (isFlat ? 0.92 : 1.08) * Math.min(1.35, 0.75 + 0.3 * smokeAmt),
                rot: rng.angle(),
                spin: rng.range(-2, 2),
                spark: false,
              });
            }
          }
        }
        for (let i = state.puffs.length - 1; i >= 0; i -= 1) {
          const p = state.puffs[i];
          if (p) {
            p.age += dt;
            if (p.age >= p.life) {
              state.puffs.splice(i, 1);
            } else {
              p.vx = (p.vx + io.wind * dt) * Math.max(0, 1 - 2.4 * dt);
              p.vy = (p.vy + 1.15 * io.gravity * dt) * Math.max(0, 1 - 2.0 * dt);
              p.x += p.vx * dt;
              p.y = Math.max(floorY + 0.02, p.y + p.vy * dt);
              p.rot += p.spin * dt;
            }
          }
        }
      },
      draw(state, pen, t, io) {
        if (t >= 0.93) return;
        const floorY = io.floor ? Math.max(-drop, io.floor.y) : -drop;
        for (let i = 0; i < state.puffs.length; i += 1) {
          const p = state.puffs[i];
          if (p) {
            const u = clamp01(p.age / p.life);
            const sz = p.size * (isFlat ? keys([0, 0.5], [0.22, 1], [0.72, 0.65], [1, 0])(u) : ramp(0.7, 1.55, ease.out)(u));
            if (sz > 0.008) {
              const a = isFlat ? 1 : 0.62 * (1 - ease.in(u));
              pen.mark({
                x: p.x,
                y: Math.max(floorY, p.y) + SHIFT,
                size: sz,
                aspect: 1,
                rot: p.rot,
                sprite: 'puff',
                color: 'secondary',
                alpha: a,
                glow: lit(0.55),
                rand: (i % 13) / 13,
              });
            }
          }
        }
      },
    });
  }

  // ---- 2. Tiny floor dust puffs and micro bounce sparks on bounce #1 and bounce #2 (behind casing)
  if (dustAmt > 0) {
    fx.sim({
      name: 'dust',
      init() {
        return { casings: initCasings(launches, baseSize), puffs: [] as Puff[] };
      },
      step(state, dt, t, rng: RngLike, io) {
        const activeCount = wanted === 1 ? 1 : Math.max(1, Math.round(wanted * io.density));
        const floorY = stepCasings(state.casings, dt, t, io, drop, bounce, (c, impact, fy) => {
          if (state.casings.indexOf(c) >= activeCount || c.bounces > 2 || t >= 0.85) return;
          const scale = c.bounces === 1 ? 1 : 0.68;
          const nPuffs = Math.max(2, Math.round(4 * dustAmt * scale * io.density));
          for (let j = 0; j < nPuffs; j += 1) {
            const life = Math.min(rng.range(0.18, 0.28), Math.max(0.06, 0.92 - t));
            const side = j % 2 === 0 ? -1 : 1;
            state.puffs.push({
              x: c.x + side * rng.range(0.05, 0.14),
              y: fy + 0.03,
              vx: side * rng.range(0.65, 1.55) * scale + c.vx * 0.12,
              vy: rng.range(0.28, 0.72) * scale,
              age: 0,
              life,
              size: c.size * rng.range(0.62, 0.98) * (isFlat ? 0.94 : 1.08) * scale,
              rot: rng.angle(),
              spin: rng.range(-3, 3),
              spark: false,
            });
          }
          const nSparks = Math.max(2, Math.round(4 * dustAmt * scale * io.density));
          for (let j = 0; j < nSparks; j += 1) {
            const life = Math.min(rng.range(0.16, 0.24), Math.max(0.06, 0.92 - t));
            state.puffs.push({
              x: c.x,
              y: fy + 0.02,
              vx: rng.range(-1.9, 1.9) * scale,
              vy: rng.range(1.2, Math.min(3.5, impact * 0.35 + 1.2)) * scale,
              age: 0,
              life,
              size: c.size * rng.range(0.55, 0.82) * scale,
              rot: 0,
              spin: 0,
              spark: true,
            });
          }
        });
        for (let i = state.puffs.length - 1; i >= 0; i -= 1) {
          const p = state.puffs[i];
          if (p) {
            p.age += dt;
            if (p.age >= p.life) {
              state.puffs.splice(i, 1);
            } else if (p.spark) {
              p.vx += io.wind * dt;
              p.vy -= 14 * io.gravity * dt;
              p.x += p.vx * dt;
              p.y = Math.max(floorY, p.y + p.vy * dt);
              p.rot = Math.atan2(p.vy, p.vx);
            } else {
              p.vx = (p.vx + io.wind * dt) * Math.max(0, 1 - 4.2 * dt);
              p.vy = (p.vy - 1.2 * io.gravity * dt) * Math.max(0, 1 - 3.2 * dt);
              p.x += p.vx * dt;
              p.y = Math.max(floorY + 0.02, p.y + p.vy * dt);
              p.rot += p.spin * dt;
            }
          }
        }
      },
      draw(state, pen, t, io) {
        if (t >= 0.93) return;
        const floorY = io.floor ? Math.max(-drop, io.floor.y) : -drop;
        for (let i = 0; i < state.puffs.length; i += 1) {
          const p = state.puffs[i];
          if (p) {
            const u = clamp01(p.age / p.life);
            if (p.spark) {
              const sz = p.size * keys([0, 0.9], [0.25, 1], [1, 0])(u);
              if (sz > 0.008) {
                pen.mark({
                  x: p.x,
                  y: Math.max(floorY, p.y) + SHIFT,
                  size: sz,
                  aspect: 2.2,
                  rot: p.rot,
                  sprite: 'spark',
                  color: 'accent',
                  alpha: isFlat ? 1 : 1 - ease.in(u),
                  glow: lit(1),
                  rand: (i % 11) / 11,
                });
              }
            } else {
              const sz = p.size * (isFlat ? keys([0, 0.65], [0.24, 1], [0.74, 0.65], [1, 0])(u) : ramp(0.7, 1.55, ease.out)(u));
              if (sz > 0.008) {
                pen.mark({
                  x: p.x,
                  y: Math.max(floorY, p.y) + SHIFT,
                  size: sz,
                  aspect: 1,
                  rot: p.rot,
                  sprite: 'puff',
                  color: 'secondary',
                  alpha: isFlat ? 1 : 0.7 * (1 - ease.in(u)),
                  glow: lit(0.45),
                  rand: (i % 17) / 17,
                });
              }
            }
          }
        }
      },
    });
  }

  // ---- 3. Crisp breech ejection sparks popping up and back from (0, 0)
  fx.sprites({
    name: 'eject', sprite: 'spark', count: Math.round(9 * Math.sqrt(fx.intensity)), emit: 0.03, life: [0.12, 0.22],
    from: { shape: 'point', at: [0, SHIFT] }, dir: 2.35, spread: 0.65, speed: [1.5, 3.4], drag: 3.5, gravity: 16,
    depthOffset: (p) => (p.r[3] - 0.5) * 0.3,
    size: [0.06, 0.095], aspect: [1.8, 3.2], rot: 'velocity',
    sizeOver: keys([0, 0.8], [0.22, 1], [0.72, 0.55], [1, 0]),
    alphaOver: isFlat ? 1 : fall(0.35),
    color: ['core', 'accent', 'accent'], glow: lit(1),
  });

  // ---- 4. Brass shell casings: solid turned brass bodies in space, with the copper rim marks on top
  const lookGravity = fx.look.gravity;
  const lookWind = fx.look.wind;
  const lookFloor = fx.look.floor ?? null;
  const outAt = (t: number): number => (t < 0.83 ? 1 : clamp01(1 - (t - 0.83) / 0.11));
  let shadowCasing: CasingOpts | null = null;
  for (let i = 0; i < wanted; i += 1) {
    const launch = launches[i];
    if (launch) {
      const o: CasingOpts = { launch, drop, bounce, gravity: lookGravity, wind: lookWind, floor: lookFloor };
      if (i === 0) shadowCasing = o;
      const size = baseSize * launch.sizeMul;
      const phases = planPhases(o);
      let memoKey = NaN;
      let memoVal: Replay | null = null;
      const stateAt = (t: number): Replay => {
        if (memoVal && memoKey === t) return memoVal;
        memoKey = t;
        memoVal = replayCasing(o, t);
        return memoVal;
      };
      for (const ph of phases) {
        const dur = ph.t1 - ph.t0;
        if (dur > 1e-4) {
          const signedG = -ph.gravity * lookGravity;
          const mWind = ph.lift || signedG ? lookWind : 0;
          const at = (u: number) => {
            const t = ph.t0 + u * dur;
            const age = t - ph.t0;
            const st = stateAt(t);
            const yOld = Math.max(st.floorY, st.y);
            const height = ph.oz + ph.lift * age - 0.5 * ph.gravity * lookGravity * age * age;
            const y2 = yOld + SHIFT;
            const away = 2 * (y2 - FLOOR_K * height);
            const targetX = st.x - mWind * 0.5 * age * age;
            return { t, age, away, targetX, st };
          };
          fx.mesh({
            name: 'casings',
            geometry: BODY_SOLID,
            at: ph.t0,
            dur,
            pos: [-FAR, 0, ph.oz],
            count: 1,
            variation: 0,
            lift: ph.lift,
            gravity: ph.gravity,
            drag: 0,
            spin: 0,
            radius: (u: number) => { const f = at(u); return Math.hypot(f.targetX + FAR, f.away); },
            rot: (u: number) => { const f = at(u); return Math.atan2(f.away, f.targetX + FAR); },
            tilt: (u: number) => { const r = stateAt(ph.t0 + u * dur).rot; return Math.atan2(FLOOR_K * Math.cos(r), Math.sin(r)); },
            size: (u: number) => { const t = ph.t0 + u * dur; return size * SQUARE_FILL * RAD_K * (isFlat ? ease.out(outAt(t)) : 1); },
            alpha: (u: number) => { const t = ph.t0 + u * dur; return isFlat ? 1 : ease.out(outAt(t)); },
            color: 'gold', color2: 'gold', color3: 'accent', rim: 0.5,
            emissive: isFlat ? 0 : 0.7,
            fallback: 'none',
          });
        }
      }
    }
  }
  // Soft contact shadow on the floor under the first casing: stays on the floor when the casing rises.
  if (shadowCasing) {
    const shadowOpts: CasingOpts = shadowCasing;
    const shadowDur = 0.94;
    let shadowT = NaN;
    let shadowR: Replay | null = null;
    const shadowState = (t: number): Replay => {
      if (shadowR && shadowT === t) return shadowR;
      shadowT = t;
      shadowR = replayCasing(shadowOpts, t);
      return shadowR;
    };
    fx.shape(disc, {
      name: 'casings',
      space: 'ground',
      dur: shadowDur,
      pos: (u: number) => {
        const st = shadowState(u * shadowDur);
        return [st.x, 0, 0.012];
      },
      size: (u: number) => {
        const st = shadowState(u * shadowDur);
        const above = clamp01((st.y - st.floorY) / 1.4);
        return 0.4 * (1 - 0.08 * above);
      },
      alpha: (u: number) => 0.1 * (u * shadowDur < 0.83 ? 1 : clamp01(1 - (u * shadowDur - 0.83) / 0.11)),
      color: 'dark', color2: 'dark', glow: 0,
      p: { radius: 0.75, hole: -0.1, bloom: 0.2 },
    });
  }

  fx.sim({
    name: 'casings',
    init() {
      return { casings: initCasings(launches, baseSize) };
    },
    step(state, dt, t, _rng, io) {
      stepCasings(state.casings, dt, t, io, drop, bounce);
    },
    draw(state, pen, t, io) {
      if (t >= 0.94) return;
      const floorY = io.floor ? Math.max(-drop, io.floor.y) : -drop;
      const out = t < 0.83 ? 1 : clamp01(1 - (t - 0.83) / 0.11);
      if (out <= 0.01) return;
      const sizeK = isFlat ? ease.out(out) : 1;
      const alphaK = isFlat ? 1 : ease.out(out);
      const activeCount = wanted === 1 ? 1 : Math.max(1, Math.round(wanted * io.density));
      for (let i = 0; i < activeCount; i += 1) {
        const c = state.casings[i];
        if (c && t >= c.delay) {
          const cy = Math.max(floorY, c.y);
          const sz = c.size * sizeK;
          if (sz > 0.005) {
            const cosR = Math.cos(c.rot);
            const sinR = Math.sin(c.rot);
            // Extractor base rim & darker copper band flush on the rear end of the cylinder.
            const rimOffset = sz * chunk * (ASPECT * 0.48);
            pen.mark({
              x: c.x - cosR * rimOffset,
              y: Math.max(floorY, cy - sinR * rimOffset) + SHIFT,
              size: sz * 1.08,
              aspect: 0.72,
              rot: c.rot,
              sprite: 'square',
              color: 'secondary',
              alpha: alphaK,
              glow: lit(0.45),
              rand: (i + 0.65) / (wanted + 1),
            });
          }
        }
      }
    },
  });

  // ---- 5. Specular metallic glints flashing each half-turn while tumbling
  fx.sim({
    name: 'glints',
    init() {
      return { casings: initCasings(launches, baseSize) };
    },
    step(state, dt, t, _rng, io) {
      stepCasings(state.casings, dt, t, io, drop, bounce);
    },
    draw(state, pen, t, io) {
      if (t >= 0.9) return;
      const floorY = io.floor ? Math.max(-drop, io.floor.y) : -drop;
      const fadeOut = t < 0.78 ? 1 : clamp01(1 - (t - 0.78) / 0.12);
      const activeCount = wanted === 1 ? 1 : Math.max(1, Math.round(wanted * io.density));
      for (let i = 0; i < activeCount; i += 1) {
        const c = state.casings[i];
        if (c && t >= c.delay && !c.resting) {
          // Sharp glint twice per full turn as the polished brass flank catches the light.
          const wave = Math.abs(Math.sin(c.rot * 2 + 0.35));
          const flash = wave ** (isFlat ? (pix ? 2.4 : 1.7) : 4.5);
          const flatScale = pix ? 0.78 + 0.8 * flash : 1.05 + 1.05 * flash;
          const glintSz = c.size * (isFlat ? flatScale : 1.05 + 1.35 * flash) * (isFlat ? fadeOut : 1);
          if (flash >= (isFlat ? (pix ? 0.22 : 0.14) : 0.08) && glintSz > 0.01) {
            const flank = c.size * chunk * 0.45;
            const gx = c.x - Math.sin(c.rot) * flank;
            const gy = Math.max(floorY, c.y + Math.cos(c.rot) * flank) + SHIFT;
            pen.mark({
              x: gx,
              y: gy,
              size: glintSz,
              aspect: 1,
              rot: c.rot * 0.5,
              sprite: 'flare',
              color: 'accent',
              alpha: isFlat ? 1 : flash * fadeOut,
              glow: lit(1),
              rand: (i + 0.4) / (wanted + 1),
            });
            if (!isFlat || flash > 0.68) {
              pen.mark({
                x: gx,
                y: gy,
                size: glintSz * 0.55,
                aspect: 1,
                rot: c.rot * 0.5 + 0.785,
                sprite: 'flare',
                color: 'core',
                alpha: isFlat ? 1 : flash * fadeOut,
                glow: lit(1),
                rand: (i + 0.8) / (wanted + 1),
              });
            }
          }
        }
      }
    },
  });

  // ---- 6. Brief glint light at the ejection port
  fx.light({
    name: 'light', dur: 0.22, color: 'gold', intensity: ramp(0.95, 0, ease.out), radius: 1.9, pos: [0, SHIFT],
  });

  // ---- Audio and subtle breech kick
  fx.sound('pop', { volume: 0.55, pitch: 1.35 });
  // Approximate time of bounce #1 and bounce #2 for the brass clink sounds.
  const tUp = Math.sqrt((2 * throwHeight) / GRAVITY);
  const tDown = Math.sqrt((2 * (throwHeight + drop)) / GRAVITY);
  const tBounce1 = Math.min(0.78, tUp + tDown);
  const tBounce2 = Math.min(0.88, tBounce1 + 2 * Math.sqrt(2 * GRAVITY * (throwHeight + drop)) * bounce / GRAVITY);
  fx.sound('coin', { at: tBounce1, volume: 0.45, pitch: 1.45 });
  fx.sound('coin', { at: tBounce2, volume: 0.24, pitch: 1.62 });
  if (!calm) {
    fx.feel({ shake: 0.03 });
  }
}

export default defineEffect({
  id: 'muzzle.shell-eject',
  title: 'Shell eject',
  category: 'muzzle',
  kind: 'debris',
  objects: [],
  use: 'A spent brass casing flips up and back from a firearm ejection port, trailing a thin smoke wisp and bouncing twice on the floor.',
  find: {
    en: ['shell eject', 'brass casing', 'spent casing', 'bullet casing', 'cartridge eject', 'gun shell', 'casing bounce', 'brass'],
    zh: ['抛壳', '弹壳', '退壳', '黄铜弹壳', '弹壳弹跳', '射击抛壳'],
  },
  events: ['attack.shoot'],
  timing: 'once',
  duration: DURATION,
  extent: 1.28,
  center: [-0.75, 0.853],
  // With every parameter at its top, the solid casings and their contact shadow stay inside 2.5 units of center.
  extentMax: 2.5,
  source: 'weapon-impacts/brass-casing-arc',
  params: {
    count: { default: 1, min: 1, max: 6, about: 'Number of spent casings ejected; rounded to a whole number.' },
    throwHeight: { default: 0.62, min: 0.25, max: 1.35, about: 'Peak height the casing pops up above the ejection port, in units.' },
    backSpeed: { default: 2.0, min: 0.8, max: 3.6, about: 'Horizontal speed throwing the casing back along -x, in units per second.' },
    drop: { default: 0.78, min: 0.35, max: 1.4, about: 'Distance below the ejection port to the floor line where the casing bounces, in units.' },
    bounce: { default: 0.44, min: 0.15, max: 0.72, about: 'Bounciness of the casing on the floor: 0.15 drops nearly dead, 0.72 hops high.' },
    casingSize: { default: 0.13, min: 0.08, max: 0.24, about: 'Half-thickness of the brass cylinder in units; its length is 2.35 times this.' },
    smoke: { default: 1, min: 0, max: 2.2, about: 'Weight of the thin smoke wisp trailing from the flying casing mouth; 0 for none.' },
    dust: { default: 1, min: 0, max: 2.2, about: 'Amount of dust puffs and sparks kicked up on each floor bounce; 0 for none.' },
  },
  variants: {
    shotgun: {
      about: 'A heavy red shotgun hull: thick crimson casing kicked lower with dense cordite smoke and floor dust.',
      colors: ['#e63946', '#ffbe3b', '#ff8c42'],
      params: { casingSize: 0.2, throwHeight: 0.48, backSpeed: 1.7, bounce: 0.32, smoke: 1.8, dust: 1.6 },
      pitch: 0.72,
      volume: 1.15,
    },
    burst: {
      about: 'A rapid four-round spray: four bright brass casings tumbling out in a tight arc with lively bounces.',
      params: { count: 4, throwHeight: 0.85, backSpeed: 2.6, bounce: 0.55 },
    },
    rifle: {
      about: 'A high-velocity brass rifle shell: flung high and far with lively hops, crisp glints and a thin wisp.',
      colors: ['#ffd24a', '#c96f1e', '#fff6a8'],
      params: { throwHeight: 1.15, backSpeed: 3.1, bounce: 0.62, smoke: 0.6 },
    },
    energy: {
      about: 'A vented plasma cell: glowing cyan cartridge throwing vivid magenta bounce sparks with no smoke trail.',
      colors: ['#32e6ff', '#1b5cff', '#ff47d1'],
      params: { count: 2, throwHeight: 0.75, bounce: 0.58, smoke: 0, dust: 1.5 },
      parts: { smoke: { off: true } },
      pitch: 1.35,
    },
    subsonic: {
      about: 'A quiet low-power pistol drop: small muted shell tumbling softly with minimal bounce and no breech sparks.',
      colors: ['#c4a46b', '#6e5638', '#e6d8b5'],
      params: { throwHeight: 0.3, backSpeed: 1.0, bounce: 0.2, smoke: 0.4, dust: 0.5 },
      parts: { eject: { off: true } },
      volume: 0.5,
      pitch: 1.15,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
