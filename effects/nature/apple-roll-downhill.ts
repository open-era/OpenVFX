import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec2, Vec3 } from '../../core/index.ts';
import { appleMark, contactShade, hillBank } from '../../shapes/apple-roll-downhill.ts';

type Knob = 'count' | 'size' | 'hill' | 'drop' | 'bounce' | 'spin' | 'scatter' | 'dust' | 'leaves';
type FxArg = Parameters<Parameters<typeof defineEffect>[0]['build']>[0];

/** Hillside bank in effect units: half-width W, ridge height H at the high left end, depth D across the scene. */
const W = 2.2;
const H = 1.35;
const D = 2.3;
const BEVEL = 0.08;
/** Gradient of the sloping top face and its angle: tangent, secant, sine and cosine. */
const M = H / (2 * W);
const SEC = Math.hypot(1, M);
const SIN_T = M / SEC;
const COS_T = 1 / SEC;
/** Whole seconds: 8/3 s is a whole number of drawings at 12 and 15 fps. */
const DURATION = 8 / 3;

/** The bank: a triangular wedge extruded across the scene, lightly bevelled and lying on the floor. */
const BANK = {
  kind: 'extrude' as const,
  outline: [[-W, 0], [W, 0], [-W, H]] as const,
  depth: D,
  bevel: BEVEL,
};

/** The apple: a turned solid with a dimpled shoulder and a short stem, body centred on its origin. */
const APPLE = {
  kind: 'lathe' as const,
  segments: 8,
  profile: [
    [0.0, -0.5], [0.21, -0.472], [0.375, -0.36], [0.47, -0.2], [0.5, -0.02],
    [0.482, 0.15], [0.41, 0.3], [0.28, 0.415], [0.14, 0.466], [0.062, 0.47],
    [0.046, 0.51], [0.044, 0.6], [0.06, 0.67], [0.0, 0.71],
  ] as const,
};

/** A flat disc in the local ground plane (x right, y away, z up) that tilts onto the sloping top face. */
const SHADOW_DISC = (() => {
  const n = 10;
  const positions = [0, 0, 0];
  const indices: number[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    positions.push(Math.cos(a), Math.sin(a), 0);
  }
  for (let i = 0; i < n; i++) indices.push(0, 1 + i, 1 + ((i + 1) % n));
  return { kind: 'custom' as const, positions, indices };
})();

interface Apple {
  x0: number;
  xLand: number;
  xEnd: number;
  away0: number;
  drift: number;
  r: number;
  size: number;
  h: number;
  tLand: number;
  gFall: number;
  vx0: number;
  tStop: number;
  tilt0: number;
  tiltBase: number;
  dropSpin: number;
  hopD: readonly [number, number, number];
  hopH: readonly [number, number, number];
  hopSpan: number;
}

interface Puff {
  t0: number;
  life: number;
  x0: number;
  y0: number;
  away0: number;
  vx: number;
  vy: number;
  vz: number;
  s0: number;
  s1: number;
  rot0: number;
  spin: number;
}

interface Leaf {
  t0: number;
  life: number;
  x0: number;
  y0: number;
  away0: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  aspect: number;
  rot0: number;
  spin: number;
  roleA: Role;
  roleB: Role;
}

/** A ease-out roll: starts at share c0 of the mean speed, peaks past halfway and settles to rest at the foot. */
function rollGen(s: number, c0: number): number {
  const q = clamp01(s);
  return c0 * (q - 2 * q * q + q * q * q) + (3 * q * q - 2 * q * q * q);
}

/** Height of a rolling apple above the slope while it skips through its three diminishing hops. */
function hopAt(a: Apple, tau: number): number {
  if (tau <= 0 || tau >= a.hopSpan) return 0;
  const [d1, d2, d3] = a.hopD;
  const [h1, h2, h3] = a.hopH;
  if (tau < d1) {
    const s = tau / d1;
    return h1 * 4 * s * (1 - s);
  }
  if (tau < d1 + d2) {
    const s = (tau - d1) / d2;
    return h2 * 4 * s * (1 - s);
  }
  const s = (tau - d1 - d2) / d3;
  return h3 * 4 * s * (1 - s);
}

function compose(fx: FxArg, calm: boolean): void {
  const { count, size, hill, drop, bounce, spin, scatter, dust, leaves } = fx.p as Record<Knob, number>;
  const k = Math.sqrt(fx.intensity);
  const S = hill * k;
  const gOpt = Math.max(0.08, fx.look.gravity);
  const gDrop = 11 * gOpt;
  const solid = fx.look.solid > 0;
  const N = Math.max(1, Math.round(count));
  const dur = DURATION;
  const foldStart = dur - 0.42;
  const foldSpan = 0.36;
  const shutAt = (t: number): number => 1 - ease.inOut(clamp01((t - foldStart) / foldSpan));
  /** Height of the sloping top face at x in effect units. */
  const surf = (x: number): number => 0.5 * H * S - M * x;
  const tStop = dur - 0.46;
  const dropH0 = drop * S;
  const vx0 = 0.3 * S;
  const bounceK = bounce * (calm ? 0.32 : 1);
  const spinK = spin * (calm ? 0.5 : 1);
  const travelK = calm ? 0.58 : 1;
  const dustK = calm ? 0.45 : 1;
  const leafK = calm ? 0.5 : 1;

  // ---- The apples: dropped onto the upper slope, bouncing and rolling down in their own lanes and depths.
  const apples: Apple[] = [];
  for (let i = 0; i < N; i++) {
    const lane = N === 1 ? 0 : (i / (N - 1)) * 2 - 1;
    const frac = N === 1 ? 0.5 : (i + fx.rand.range(0.15, 0.85)) / N;
    const sA = size * k * fx.rand.range(0.88, 1.08);
    const r = 0.5 * sA;
    const away0 = Math.max(-1.0 * S, Math.min(0.02 * S, (-0.42 + 0.3 * lane * scatter + fx.rand.range(-0.08, 0.08)) * S));
    const drift = fx.rand.range(-0.1, 0.1) * S * scatter;
    const x0 = Math.max(-W * S + r + 0.04, Math.min(-0.45 * S,
      (-1.45 + 0.5 * lane * scatter + fx.rand.range(-0.1, 0.1)) * S));
    const h = dropH0 * (0.72 + 0.42 * frac) * (calm ? 0.42 : 1);
    const tFall = Math.min(0.85, Math.max(0.24, Math.sqrt((2 * h) / gDrop)));
    const gFall = (2 * h) / (tFall * tFall);
    const tLand = tFall;
    const xLand = x0 + vx0 * tFall;
    let xEnd = (1.38 + 0.54 * lane * scatter + fx.rand.range(-0.08, 0.08)) * S;
    xEnd = Math.max(xLand + 0.7 * S, Math.min(W * S - r - 0.06, xEnd));
    xEnd = xLand + (xEnd - xLand) * travelK;
    const T = Math.max(0.5, tStop - tLand);
    const hopSpan = 0.62 * T;
    const q = 0.62;
    const d1 = hopSpan / (1 + q + q * q);
    const hopD: readonly [number, number, number] = [d1, d1 * q, d1 * q * q];
    const h1 = bounceK * 0.72 * h;
    const decay = Math.max(0.22, bounce * 0.7);
    const hopH: readonly [number, number, number] = [h1, h1 * decay, h1 * decay * decay];
    const tilt0 = fx.rand.angle();
    const dropSpin = fx.rand.range(-2.4, 2.4) * (calm ? 0.3 : 1);
    apples.push({
      x0, xLand, xEnd, away0, drift, r, size: sA, h, tLand, gFall, vx0, tStop,
      tilt0, tiltBase: tilt0 + dropSpin * tLand, dropSpin, hopD, hopH, hopSpan,
    });
  }

  const stateAt = (a: Apple, t: number) => {
    if (t <= a.tLand) {
      const x = a.x0 + a.vx0 * t;
      const above = Math.max(0, a.h - 0.5 * a.gFall * t * t);
      const y = surf(x) + a.r * SEC + above;
      return { x, away: a.away0, y, tilt: a.tilt0 + a.dropSpin * t, above };
    }
    const T = Math.max(0.5, a.tStop - a.tLand);
    const g = rollGen((t - a.tLand) / T, 0.78);
    const x = a.xLand + (a.xEnd - a.xLand) * g;
    const hop = hopAt(a, t - a.tLand);
    const y = surf(x) + a.r * SEC + hop;
    const away = Math.max(-1.03 * S, Math.min(0.04 * S, a.away0 + a.drift * g));
    const tilt = a.tiltBase + ((x - a.xLand) / a.r) * spinK;
    return { x, away, y, tilt, above: hop };
  };

  // 1. The hillside bank, solid in space and collapsing shut at the end.
  const bankSize = (u: number): number => S * shutAt(u * dur);
  fx.mesh({
    name: 'slope', geometry: BANK, size: bankSize, pos: [0, 0, 0], variation: 0,
    color: 'primary', color2: 'secondary', color3: 'core', rim: 0.42, emissive: 0.05,
    fallback: {
      shape: hillBank,
      spec: {
        pos: (u: number): Vec2 => [0, 0.58458 * bankSize(u)],
        size: [(u: number): number => W * bankSize(u), (u: number): number => 1.15958 * bankSize(u)],
        color: 'primary', color2: 'secondary', color3: 'core', alpha: 1, glow: 0,
      },
    },
  });

  // 2. Contact shadows resting on the sloping face, one under each apple.
  for (const a of apples) {
    const shadeSize = (u: number): number => {
      const t = u * dur;
      const st = stateAt(a, t);
      const lift = clamp01(st.above / (0.9 * S));
      return a.r * (0.95 - 0.42 * lift) * shutAt(t);
    };
    fx.mesh({
      name: 'shadow', geometry: SHADOW_DISC, size: shadeSize, variation: 0, tilt: Math.atan(M), rot: 0,
      pos: (u: number): Vec3 => {
        const st = stateAt(a, u * dur);
        const xc = st.x - a.r * SIN_T;
        return [xc + 0.012 * SIN_T, st.away, surf(xc) + 0.012 * COS_T];
      },
      color: 'dark', color2: 'dark', color3: 'secondary', emissive: 0, rim: 0.15,
      fallback: {
        shape: contactShade,
        spec: {
          pos: (u: number): Vec2 => {
            const st = stateAt(a, u * dur);
            const xc = st.x - a.r * SIN_T;
            return [xc, surf(xc) + 0.014];
          },
          size: [(u: number): number => shadeSize(u), (u: number): number => shadeSize(u) * 0.94],
          color: 'dark', color2: 'dark', color3: 'dark', alpha: 0.58, glow: 0,
        },
      },
    });
  }

  // 3. The apples themselves: solid turned fruit rolling down the bank in three dimensions.
  for (const a of apples) {
    fx.mesh({
      name: 'apples', geometry: APPLE, size: (u: number): number => a.size * shutAt(u * dur),
      pos: (u: number): Vec3 => {
        const st = stateAt(a, u * dur);
        return [st.x, st.away, st.y];
      },
      variation: 0, tilt: (u: number): number => stateAt(a, u * dur).tilt, rot: 0,
      color: 'accent', color2: 'core', color3: 'primary', emissive: 0.12, rim: 0.45,
      fallback: {
        shape: appleMark,
        spec: {
          pos: (u: number): Vec2 => {
            const st = stateAt(a, u * dur);
            return [st.x, st.y + 0.091 * a.r];
          },
          size: (u: number): number => (a.r / 0.66) * shutAt(u * dur),
          rot: (u: number): number => -stateAt(a, u * dur).tilt,
          color: 'accent', color2: 'core', color3: 'primary', alpha: 1, glow: 0.12,
        },
      },
    });
  }

  // 4. Dust puffs kicked up by every landing, bounce and rolling pass, drifting in depth.
  const puffs: Puff[] = [];
  const addPuff = (t0: number, x: number, away: number, big: boolean): void => {
    const life0 = big ? fx.rand.range(0.5, 0.82) : fx.rand.range(0.3, 0.56);
    const life = Math.max(0.18, Math.min(life0, foldStart - 0.04 - t0));
    if (life < 0.18) return;
    const s0 = (big ? fx.rand.range(0.12, 0.19) : fx.rand.range(0.08, 0.12)) * S * dustK;
    const s1 = s0 * fx.rand.range(1.45, 1.95);
    puffs.push({
      t0, life,
      x0: x + fx.rand.range(-0.12, 0.12) * S,
      y0: surf(x) + fx.rand.range(0.04, 0.13) * S,
      away0: away + fx.rand.range(-0.1, 0.1) * S,
      vx: fx.rand.range(-0.62, -0.16) * S,
      vy: fx.rand.range(0.2, 0.58) * S * (big ? 1.1 : 0.86),
      vz: fx.rand.range(-0.28, 0.28) * S,
      s0, s1, rot0: fx.rand.angle(), spin: fx.rand.range(-0.9, 0.9),
    });
  };
  for (const a of apples) {
    const t1 = a.tLand + a.hopD[0];
    const t2 = t1 + a.hopD[1];
    const t3 = t2 + a.hopD[2];
    const nLand = Math.max(2, Math.round((dust / 2) * dustK));
    for (let j = 0; j < nLand; j++) {
      const st = stateAt(a, a.tLand);
      addPuff(a.tLand + fx.rand.range(0, 0.08), st.x - a.r * 0.5, st.away, true);
    }
    const contacts = [t1, t2, t3];
    for (let b = 0; b < contacts.length; b++) {
      const tb = contacts[b]!;
      if (tb <= tStop - 0.1) {
        const nB = Math.max(1, Math.round((dust / 4.5 - b * 0.6) * dustK));
        for (let j = 0; j < nB; j++) {
          const st = stateAt(a, tb);
          addPuff(tb + fx.rand.range(0, 0.05), st.x - a.r * 0.4, st.away, false);
        }
      }
    }
    const nTrail = Math.max(2, Math.round((dust / 3) * dustK));
    const ta = a.tLand + a.hopSpan * 0.7;
    const tb = Math.max(ta + 0.1, tStop - 0.14);
    for (let j = 0; j < nTrail; j++) {
      const tj = ta + ((tb - ta) * (j + fx.rand.range(0.1, 0.9))) / nTrail;
      const st = stateAt(a, tj);
      addPuff(tj, st.x - a.r * 0.75, st.away, false);
    }
  }
  fx.sim({
    name: 'dust',
    init: () => puffs.map((p) => ({ ...p })),
    step() {},
    draw(state, pen, t, io) {
      const n = state.length;
      const vis = Math.max(1, Math.round(n * io.density));
      const one = (e: Puff): void => {
        const age = t - e.t0;
        if (age < 0 || age >= e.life) return;
        const u = age / e.life;
        const x = e.x0 + e.vx * age + 0.5 * io.wind * age * age;
        const yRaw = e.y0 + e.vy * age - 0.5 * 0.42 * io.gravity * age * age;
        const y = Math.max(yRaw, surf(x) + 0.03);
        const away = e.away0 + e.vz * age;
        let size = e.s0 + (e.s1 - e.s0) * ease.outCubic(clamp01(u * 1.6));
        let alpha = 1;
        if (solid) {
          size *= 1 - ease.inCubic(clamp01((u - 0.42) / 0.58));
        } else {
          alpha = clamp01(u / 0.12) * (1 - ease.inCubic(clamp01((u - 0.3) / 0.7)));
          size *= 1 - 0.15 * u;
        }
        if (size < 0.008 || alpha < 0.01) return;
        const col: Role = u < 0.42 ? 'core' : 'secondary';
        pen.mark({ x, y, z: -away, size, sprite: 'puff', color: col, alpha, rot: e.rot0 + e.spin * age, glow: 0.12 });
      };
      for (let q = 0; q < vis; q++) {
        const e = state[Math.floor((q * n) / vis)];
        if (e) one(e);
      }
    },
  });

  // 5. Grass bits and leaves thrown up behind each contact, tumbling and settling on the bank.
  const leafList: Leaf[] = [];
  const rolesA: readonly Role[] = ['core', 'primary', 'secondary', 'primary'];
  const rolesB: readonly Role[] = ['primary', 'secondary', 'primary', 'secondary'];
  const leafEnd = dur - 0.34;
  for (const a of apples) {
    const nh = Math.max(1, Math.round(leaves * leafK));
    const t1 = a.tLand + a.hopD[0];
    const t2 = t1 + a.hopD[1];
    const t3 = t2 + a.hopD[2];
    const contacts = [a.tLand, t1, t2, t3];
    const rollA = a.tLand + a.hopSpan * 0.4;
    const rollB = Math.max(rollA + 0.1, tStop - 0.18);
    for (let l = 0; l < nh; l++) {
      let t0 = l % 2 === 0
        ? contacts[(l / 2) % 4]! + fx.rand.range(0, 0.04)
        : rollA + fx.rand.range(0, 1) * (rollB - rollA);
      t0 = Math.min(t0, leafEnd - 0.28);
      const life = Math.max(0.2, Math.min(fx.rand.range(0.5, 0.95), leafEnd - t0));
      const st = stateAt(a, t0);
      const lx = st.x - a.r * fx.rand.range(0.1, 0.8);
      leafList.push({
        t0, life, x0: lx, y0: surf(lx) + fx.rand.range(0.05, 0.12) * S,
        away0: st.away + fx.rand.range(-0.16, 0.16) * S,
        vx: fx.rand.range(-0.5, 1.5) * S, vy: fx.rand.range(0.9, 2.1) * S, vz: fx.rand.range(-0.45, 0.45) * S,
        size: S * fx.rand.range(0.07, 0.13), aspect: fx.rand.range(1.5, 2.3),
        rot0: fx.rand.angle(), spin: fx.rand.range(-7, 7),
        roleA: rolesA[l % 4]!, roleB: rolesB[l % 4]!,
      });
    }
  }
  fx.sim({
    name: 'leaves',
    init: () => leafList.map((l) => ({ ...l })),
    step() {},
    draw(state, pen, t, io) {
      const n = state.length;
      const vis = Math.max(1, Math.round(n * io.density));
      const w = io.wind;
      const gr = 9.5 * io.gravity;
      const one = (e: Leaf): void => {
        const age = t - e.t0;
        if (age < 0 || age >= e.life) return;
        const u = age / e.life;
        // Where the ballistic arc meets the sloping top face: A t^2 + B t + C = 0.
        const A = -0.5 * gr + 0.5 * M * w;
        const B = e.vy + M * e.vx;
        const C = e.y0 - 0.5 * H * S + M * e.x0 - 0.03;
        let tHit = Infinity;
        if (Math.abs(A) < 1e-9) {
          if (Math.abs(B) > 1e-9) {
            const r0 = -C / B;
            if (r0 > 0) tHit = r0;
          }
        } else {
          const disc = B * B - 4 * A * C;
          if (disc >= 0) {
            const sq = Math.sqrt(disc);
            const r1 = (-B - sq) / (2 * A);
            const r2 = (-B + sq) / (2 * A);
            if (r1 > 0.0001 && r1 < tHit) tHit = r1;
            if (r2 > 0.0001 && r2 < tHit) tHit = r2;
          }
        }
        const air = Math.min(age, tHit);
        let x = e.x0 + e.vx * air + 0.5 * w * air * air;
        let y = e.y0 + e.vy * air - 0.5 * gr * air * air;
        let away = e.away0 + e.vz * air;
        const rot = e.rot0 + e.spin * air;
        if (age > tHit) {
          const slide = Math.max(-0.14 * S, Math.min(0.14 * S, e.vx * 0.12));
          const settle = 1 - Math.exp(-5 * (age - tHit));
          x += slide * settle;
          y = surf(x) + 0.035;
          away += e.vz * 0.05 * settle;
        }
        y = Math.max(y, surf(x) + 0.02);
        let size = e.size * (1 - 0.22 * u);
        let alpha = 1;
        if (solid) {
          size *= 1 - ease.inCubic(clamp01((u - 0.55) / 0.45));
        } else {
          alpha = clamp01(u / 0.08) * (1 - ease.inCubic(clamp01((u - 0.55) / 0.45)));
        }
        if (size < 0.006 || alpha < 0.01) return;
        const col: Role = u < 0.42 ? e.roleA : e.roleB;
        pen.mark({ x, y, z: -away, size, aspect: e.aspect, sprite: 'shard', color: col, alpha, rot, glow: 0.18 });
      };
      for (let q = 0; q < vis; q++) {
        const e = state[Math.floor((q * n) / vis)];
        if (e) one(e);
      }
    },
  });

  // Sounds: a soft thud for each apple's first landing and lighter taps for its bounces.
  for (let i = 0; i < apples.length; i++) {
    const a = apples[i]!;
    fx.sound('hit', { at: a.tLand, volume: 0.3, pitch: 0.62 + 0.05 * i });
    if (i === 0) fx.feel({ at: a.tLand, shake: 0.07 });
    const tc1 = a.tLand + a.hopD[0];
    const tc2 = tc1 + a.hopD[1];
    if (tc1 < dur - 0.4) fx.sound('hit', { at: tc1, volume: 0.16, pitch: 0.84 + 0.05 * i });
    if (tc2 < dur - 0.4) fx.sound('hit', { at: tc2, volume: 0.1, pitch: 1.02 + 0.05 * i });
  }
}

export default defineEffect({
  id: 'nature.apple-roll-downhill',
  title: 'Apples spilling down a hillside',
  category: 'nature',
  use: 'Place on a sloping bank when a spill of apples drops onto the upper slope, bounces and rolls down to its foot.',
  find: {
    en: ['dropped apples rolling downhill', 'apples spilling down a slope', 'windfall apples tumbling downhill', 'fruit rolling down a bank', 'apple spill on a hill'],
    zh: ['苹果滚下山坡', '掉落的苹果滚下坡', '苹果散落斜坡', '苹果滚落到山脚'],
  },
  events: ['item.drop', 'land.heavy'],
  timing: 'once',
  duration: DURATION,
  extent: 2.8,
  extentMax: 3.9,
  center: [0, 1.35],
  kind: 'debris',
  objects: ['slope'],
  params: {
    count: { default: 4, min: 2, max: 6, about: 'Apples dropped onto the upper slope.' },
    size: { default: 0.54, min: 0.32, max: 0.68, about: 'Diameter of each apple in units.' },
    hill: { default: 1, min: 0.8, max: 1.25, about: 'Scale of the hillside bank.' },
    drop: { default: 1.15, min: 0.55, max: 1.85, about: 'Height above the upper slope the apples fall from.' },
    bounce: { default: 0.62, min: 0.25, max: 0.85, about: 'Share of landing speed kept on each bounce.' },
    spin: { default: 1, min: 0.45, max: 1.55, about: 'Rolling spin relative to a free roll.' },
    scatter: { default: 1, min: 0.45, max: 1.5, about: 'Spread of the apples across the slope and down its depth.' },
    dust: { default: 9, min: 4, max: 14, about: 'Dust puffs kicked up by the rolling apples.' },
    leaves: { default: 6, min: 2, max: 12, about: 'Grass bits and leaves thrown off each apple.' },
  },
  variants: {
    orchard: {
      about: 'Red apples roll down a green grass bank with warm golden dust.',
      colors: ['#e03a26', '#7c1618', '#ff9c73', '#ffe3c8'],
      parts: {
        apples: { colors: { accent: '#de3826', core: '#ffb592', primary: '#3f8a2f' } },
        slope: { colors: { primary: '#5aa53f', secondary: '#2c6b31', core: '#d2e88b' } },
        dust: { colors: { core: '#fff0c8', primary: '#f0cd8a', secondary: '#c79a5e' } },
        leaves: { colors: { core: '#f2e07a', primary: '#a6d055', secondary: '#3f8a2f' } },
      },
      params: { count: 5, scatter: 1.12 },
    },
    windfall: {
      about: 'A big windfall of small apples tumbles in a wide scatter across the bank.',
      params: { count: 6, size: 0.34, scatter: 1.35, bounce: 0.68, dust: 11 },
      speed: 1.1,
    },
    heavy: {
      about: 'Two large apples drop hard, bounce once and roll heavily to the foot.',
      params: { count: 2, size: 0.68, bounce: 0.35, drop: 1.65, spin: 0.7, scatter: 0.7 },
      speed: 0.88,
    },
    dusty: {
      about: 'A dry autumn bank where low-bouncing apples kick up a long trail of dust and leaves.',
      colors: ['#d89a44', '#6d3a1e', '#ffe0a0', '#fff3d6'],
      parts: {
        apples: { colors: { accent: '#d84a28', core: '#ffb480', primary: '#c97a2b' } },
        slope: { colors: { primary: '#b98a4d', secondary: '#6c4a2a', core: '#e8cc94' } },
        dust: { colors: { core: '#ffe8bc', primary: '#e0b070', secondary: '#a87446' } },
        leaves: { colors: { core: '#ffe07a', primary: '#d9a040', secondary: '#9a5c28' } },
      },
      params: { bounce: 0.28, dust: 14, leaves: 12, scatter: 0.95 },
    },
  },
  build(fx) {
    compose(fx, false);
  },
  reduced(fx) {
    compose(fx, true);
  },
});
