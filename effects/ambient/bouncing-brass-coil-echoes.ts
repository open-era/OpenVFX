import { clamp01, defineEffect, ease, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params =
  | 'turns'
  | 'coilRadius'
  | 'coilHeight'
  | 'wire'
  | 'bounces'
  | 'bounceHeight'
  | 'copies'
  | 'lag'
  | 'spacing'
  | 'fade'
  | 'ringSize'
  | 'dust'
  | 'sparks';

/** Seconds the whole play lasts. */
const DURATION = 1.9;
/** Share of the play the coil spends dropping and rebounding; after it the coil settles and fades. */
const MOVE_AT = 0.7;
/** Share of the play the coil and its afterimage copies are drawn. */
const COIL_AT = 0.93;
/** Share of its speed a rebound keeps, so every bounce is lower than the one before. */
const RESTITUTION = 0.78;

interface Bounce {
  /** Number of rebounds after the first landing. */
  hops: number;
  height: number;
  /** Time of the first landing, seconds. */
  t0: number;
  g: number;
  /** Time the last rebound lands, seconds. */
  T: number;
  /** Landing times in seconds: [0] is the first landing, [k] ends rebound k. */
  impacts: number[];
}

/** Ballistic hops from a drop at `height`: first landing, then `hops` decaying rebounds inside `span` seconds. */
function makeBounce(hops: number, height: number, span: number): Bounce {
  const n = Math.max(1, Math.round(hops));
  let sum = 0;
  for (let k = 1; k <= n; k += 1) sum += Math.pow(RESTITUTION, k);
  const t0 = span / (1 + 2 * sum);
  const g = (2 * height) / (t0 * t0);
  const impacts: number[] = [t0];
  let acc = t0;
  for (let k = 1; k <= n; k += 1) {
    acc += 2 * Math.pow(RESTITUTION, k) * t0;
    impacts.push(acc);
  }
  return { hops: n, height, t0, g, T: acc, impacts };
}

/** Height of the coil's base above the floor at `t` seconds. */
function baseHeight(b: Bounce, t: number): number {
  if (t <= 0) return b.height;
  if (t >= b.T) return 0;
  if (t <= b.t0) return Math.max(0, b.height - 0.5 * b.g * t * t);
  for (let k = 1; k <= b.hops; k += 1) {
    const start = b.impacts[k - 1]!;
    const end = b.impacts[k]!;
    if (t <= end) {
      const v = Math.pow(RESTITUTION, k) * b.g * b.t0;
      const tau = t - start;
      return Math.max(0, v * tau - 0.5 * b.g * tau * tau);
    }
  }
  return 0;
}

/** Spring compression: positive squeezes the coil at a landing, negative stretches it as it springs back up. */
function compress(b: Bounce, t: number): number {
  let q = 0;
  for (let k = 0; k < b.impacts.length; k += 1) {
    const amp = k === 0 ? 1 : Math.pow(RESTITUTION, k);
    const dt = t - b.impacts[k]!;
    if (dt >= -0.12 && dt <= 0.32) {
      const a = (dt - 0.022) / 0.055;
      const c = (dt - 0.135) / 0.052;
      q += amp * (Math.exp(-a * a) - 0.34 * Math.exp(-c * c));
    }
  }
  return q;
}

interface Coil {
  base: number;
  height: number;
  radius: number;
  lean: number;
}

/** The coil's stance at `t` seconds: how high its base is, how tall and wide it is, and how far it wobbles. */
function coilAt(b: Bounce, H: number, R: number, leanSign: number, t: number): Coil {
  const q = compress(b, t);
  const base = baseHeight(b, t);
  let lean = 0;
  for (let k = 0; k < b.impacts.length; k += 1) {
    const dt = t - b.impacts[k]!;
    if (dt > 0 && dt <= 0.9) {
      const dir = k % 2 === 0 ? leanSign : -leanSign;
      lean += dir * Math.pow(RESTITUTION, k) * 0.24 * Math.exp(-dt * 6) * Math.sin(dt * 15);
    }
  }
  const h = H * clamp01(1 - 0.44 * q);
  const r = R * (1 + 0.24 * clamp01(q));
  return { base, height: Math.max(H * 0.24, Math.min(H * 1.2, h)), radius: Math.max(R * 0.55, Math.min(R * 1.4, r)), lean };
}

/** A point on the wire of the helical brass coil at `t` seconds. Right, up and toward the viewer. */
function coilPoint(
  b: Bounce, H: number, R: number, leanSign: number, turns: number, phase: number,
  t: number, ox: number, oz: number, scale: number, s: number,
): Vec3 {
  const c = coilAt(b, H, R, leanSign, t);
  const angle = phase + s * turns * TAU;
  const rad = c.radius * scale;
  const height = c.height * scale;
  const lean = c.lean * s * height;
  return [ox + rad * Math.cos(angle) + lean, c.base + s * height, oz + rad * Math.sin(angle)];
}

/** Build both the full and the calm (reduced-motion) play from one body. */
function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const turns = Math.max(1, Math.round(fx.p.turns));
  const R = fx.p.coilRadius * k;
  const H = fx.p.coilHeight * k;
  const wire = fx.p.wire * k * (fx.look.theme.pixel > 0 ? 1.2 : 1);
  const hops = Math.max(1, Math.round(fx.p.bounces * (calm ? 0.7 : 1)));
  const H0 = fx.p.bounceHeight * (calm ? 0.82 : 1) * k;
  const copies = Math.max(1, Math.round(fx.p.copies * (calm ? 0.6 : 1)));
  const lag = fx.p.lag;
  const spacing = fx.p.spacing * k;
  const fadeAmt = fx.p.fade;
  const ringSize = fx.p.ringSize * k;
  const dust = Math.round(fx.p.dust);
  const sparks = Math.round(fx.p.sparks);
  const flat = fx.look.solid > 0;
  const soft = !flat;
  const chunk = fx.look.chunk;
  const partScale = calm ? 0.45 : 1;

  const bounce = makeBounce(hops, H0, DURATION * MOVE_AT);
  const Tcoil = DURATION * COIL_AT;
  const settleU = bounce.T / Tcoil;
  const phase = fx.rand.angle();
  const leanSign = fx.rand.sign();
  const sway = fx.rand.sign();

  // ---- 1. The brass coil itself: a helical spring that drops, squashes on the floor and rebounds.
  const segs = Math.max(24, Math.round(turns * 12));
  const mainWidth = (u: number): number => {
    if (u <= settleU) return wire;
    const p = clamp01((u - settleU) / (1 - settleU));
    return wire * (flat ? Math.max(0, 1 - p) ** 1.15 : 1 - 0.3 * p);
  };
  const mainAlpha = (u: number): number => {
    if (flat) return 1;
    if (u <= settleU) return 1;
    return Math.max(0, 1 - clamp01((u - settleU) / (1 - settleU))) ** 1.5;
  };
  fx.ribbon({
    name: 'coil',
    dur: Tcoil,
    segments: segs,
    path: (s, u) => coilPoint(bounce, H, R, leanSign, turns, phase, u * Tcoil, 0, 0, 1, s),
    taper: () => 1,
    width: mainWidth,
    color: ['secondary', 'primary', 'accent', 'core'],
    alpha: mainAlpha,
    glow: soft ? 0.75 : 0,
  });

  // ---- 2. Fading afterimage copies of the coil, each one trailing a little in time and placed apart in space.
  for (let i = 1; i <= copies; i += 1) {
    const delay = i * lag;
    const u0 = Math.min(0.85, delay / Tcoil);
    const dim = Math.pow(1 - 0.65 * fadeAmt, i - 1);
    const side = i % 2 === 1 ? 1 : -1;
    const dx = sway * side * spacing * 0.55 * Math.ceil(i / 2);
    const dz = -spacing * 0.5 * i;
    const sc = 1 - 0.055 * i;
    const wireI = wire * dim * (1 - 0.1 * i);
    const echoWidth = (u: number): number => {
      if (u <= u0) return 0;
      const p = clamp01((u - u0) / (1 - u0));
      const grow = clamp01((u - u0) / 0.04);
      return wireI * grow * Math.pow(1 - p, flat ? 0.85 : 0.7);
    };
    const echoAlpha = (u: number): number => {
      if (u < u0) return 0;
      if (flat) return 1;
      const p = clamp01((u - u0) / (1 - u0));
      const grow = clamp01((u - u0) / 0.04);
      return 0.82 * dim * grow * Math.pow(1 - p, 1.35);
    };
    fx.ribbon({
      name: 'echoes',
      dur: Tcoil,
      segments: Math.max(18, Math.round(turns * 10)),
      path: (s, u) => coilPoint(bounce, H, R, leanSign, turns, phase, Math.max(0, u * Tcoil - delay), dx, dz, sc, s),
      taper: () => 1,
      width: echoWidth,
      color: ['secondary', 'primary', 'accent'],
      alpha: echoAlpha,
      glow: soft ? 0.65 : 0,
    });
  }

  // ---- 3. Impact rings spreading across the floor from every landing.
  for (let kI = 0; kI < bounce.impacts.length; kI += 1) {
    const amp = kI === 0 ? 1 : Math.pow(RESTITUTION, kI);
    const at = Math.max(0, bounce.impacts[kI]! - 0.012);
    const dur = 0.36 + 0.08 * amp;
    const size = ringSize * (0.52 + 0.48 * amp) * (flat ? 1 : 1.15);
    if (flat) {
      fx.shape(solidRing, {
        name: 'ring', space: 'ground', at, dur, size,
        color: 'accent', color2: 'core', color3: 'primary', glow: 0,
        p: {
          radius: ramp(0.16, 0.9, ease.outCubic),
          width: keys([0, 0.2 * Math.sqrt(chunk)], [0.4, 0.14 * Math.sqrt(chunk)], [0.86, 0.05 * Math.sqrt(chunk)], [1, 0]),
        },
      });
    } else {
      fx.shape(ring, {
        name: 'ring', space: 'ground', at, dur, size,
        color: 'accent', color2: 'core', color3: 'primary', glow: 0.85,
        alpha: keys([0, 0.25], [0.08, 1], [0.55, 0.7], [1, 0]),
        p: {
          radius: ramp(0.1, 0.86, ease.outCubic),
          width: keys([0, 0.13], [0.3, 0.085], [1, 0.015]),
          bloom: 0.9,
        },
      });
    }
  }

  // ---- 4. Brass sparks thrown up from each landing as a spatial burst.
  if (sparks >= 1) {
    for (let kI = 0; kI < bounce.impacts.length; kI += 1) {
      const amp = kI === 0 ? 1 : Math.pow(RESTITUTION, kI);
      const count = Math.max(1, Math.round(sparks * n * amp * partScale * 0.55));
      fx.field({
        name: 'sparks',
        sprite: 'spark',
        count,
        at: bounce.impacts[kI]! + 0.004,
        emit: 0.018,
        life: [0.16, 0.28],
        from: { shape: 'ring', r: 0.2 * R, at: [0, 0.05 * k] },
        from3d: { shape: 'sphere', at: [0, 0.07 * k, 0], r: 0.12 * k },
        speed: [2.0 * k, 4.2 * k],
        gravity: 6 * k,
        drag: 1.5,
        size: [0.045 * k, 0.07 * k],
        aspect: [2.8, 4.5],
        rot: 'velocity',
        sizeOver: keys([0, 0.7], [0.2, 1], [1, 0.75]),
        alphaOver: keys([0, 0], [0.08, 1], [0.7, 0.85], [1, 0]),
        color: ['core', 'accent', 'primary', 'secondary'],
        glow: 0.9,
      });
    }
  }

  // ---- 5. Floor dust kicked outward along the ground by each landing.
  if (dust >= 1) {
    for (let kI = 0; kI < bounce.impacts.length; kI += 1) {
      const amp = kI === 0 ? 1 : Math.pow(RESTITUTION, kI);
      const count = Math.max(1, Math.round(dust * n * amp * partScale * 0.5));
      fx.field({
        name: 'dust',
        sprite: 'puff',
        space: 'ground',
        count,
        at: bounce.impacts[kI]! + 0.008,
        emit: 0.03,
        life: [0.24, 0.36],
        from: { shape: 'ring', r: 0.62 * R },
        from3d: { shape: 'box', at: [0, 0, 0.03 * k], w: 0.6 * R, h: 0.6 * R, d: 0.05 * k },
        speed: [1.2 * k, 2.6 * k],
        gravity: 0,
        gravityZ: 1.2 * k,
        drag: 2.6,
        size: [0.07 * k, 0.13 * k],
        aspect: [1.1, 1.5],
        sizeOver: keys([0, 0.55], [0.22, 1], [1, 0.7]),
        alphaOver: keys([0, 0], [0.14, 0.9], [0.6, 0.5], [1, 0]),
        rot: [0, TAU],
        spin: [-1.1, 1.1],
        color: ['secondary', 'primary'],
        glow: 0.08,
      });
    }
  }

  // ---- 6. Warm brass light blooming off the floor on each heavy landing.
  const lightPoints: [number, number][] = [[0, 0]];
  for (let kI = 0; kI < bounce.impacts.length; kI += 1) {
    const amp = kI === 0 ? 1 : Math.pow(RESTITUTION, kI);
    const uc = bounce.impacts[kI]! / DURATION;
    lightPoints.push([Math.max(0, uc - 0.012), 0.05], [uc, 0.55 + 0.45 * amp], [Math.min(1, uc + 0.09), 0.12 * amp]);
  }
  lightPoints.push([Math.min(1, (bounce.T + 0.5) / DURATION), 0], [1, 0]);
  fx.light({
    name: 'glow',
    color: 'accent',
    dur: DURATION,
    pos: [0, 0.45 * k],
    radius: 2.4 * k,
    intensity: keys(...lightPoints),
  });

  // ---- 7. Feel and sound: a heavy thud on the first landing, springy pops as it rebounds.
  fx.feel(calm ? { at: bounce.impacts[0]! + 0.02, hitstop: 20 } : { at: bounce.impacts[0]!, shake: 0.22, zoom: 0.028 });
  fx.sound('heavy', { at: bounce.impacts[0]!, volume: 0.6, pitch: 1.08 });
  fx.sound('chime', { at: bounce.impacts[0]! + 0.01, volume: 0.2, pitch: 1.02 });
  for (let kI = 0; kI < bounce.hops; kI += 1) {
    const power = Math.pow(RESTITUTION, kI);
    fx.sound('pop', { at: bounce.impacts[kI]!, volume: 0.2 + 0.22 * power, pitch: 1.35 + 0.24 * kI });
  }
  fx.sound('tick', { at: bounce.impacts[bounce.hops]!, volume: 0.2, pitch: 1.4 });
}

export default defineEffect({
  id: 'ambient.bouncing-brass-coil-echoes',
  title: 'Bouncing brass coil afterimages',
  category: 'ambient',
  use: 'Place on the floor where a brass spring coil drops, rebounds with impact rings and leaves fading afterimage copies of itself.',
  find: {
    en: ['bouncing brass coil afterimages', 'brass spring bounce echoes', 'coil rebound ghost copies', 'fading afterimages of a spring', 'helical brass coil bounce'],
    zh: ['弹跳的黄铜线圈残影', '黄铜弹簧反弹重影', '线圈弹跳残像', '黄铜螺旋弹簧弹起'],
  },
  events: ['hit.heavy', 'land.heavy'],
  timing: 'once',
  duration: DURATION,
  extent: 2.15,
  extentMax: 3.1,
  center: [0, 1.25],
  elemental: true,
  kind: 'jolt',
  objects: ['coil'],
  params: {
    turns: { default: 3, min: 2, max: 5, about: 'Number of helical wire turns in the brass coil, rounded to a whole number.' },
    coilRadius: { default: 0.55, min: 0.34, max: 0.7, about: 'Radius of the coil in units.' },
    coilHeight: { default: 1.25, min: 0.78, max: 1.5, about: 'Rest height of the upright coil in units.' },
    wire: { default: 0.14, min: 0.09, max: 0.17, about: 'Thickness of the brass wire in units.' },
    bounces: { default: 3, min: 2, max: 4, about: 'Number of rebounds after the first landing, rounded to a whole number.' },
    bounceHeight: { default: 1.1, min: 0.65, max: 1.5, about: 'Height the coil starts above the floor before it drops, in units.' },
    copies: { default: 3, min: 1, max: 4, about: 'How many fading afterimage copies of the coil are left behind.' },
    lag: { default: 0.16, min: 0.06, max: 0.22, about: 'Seconds each afterimage copy trails the coil.' },
    spacing: { default: 0.62, min: 0, max: 0.9, about: 'How far the afterimage copies fan apart sideways and in depth; 0 keeps them all in one place.' },
    fade: { default: 0.55, min: 0.3, max: 0.85, about: 'How much each further afterimage copy dims and thins.' },
    ringSize: { default: 1.05, min: 0.7, max: 1.55, about: 'Reach of the ground impact rings in units.' },
    dust: { default: 6, min: 0, max: 18, about: 'How many floor dust puffs each landing kicks out; 0 for none.' },
    sparks: { default: 8, min: 0, max: 20, about: 'How many brass sparks each landing throws up; 0 for none.' },
  },
  variants: {
    shortHop: {
      about: 'A compact lively spring that takes two quick low hops with close echoes and little dust.',
      speed: 1.15,
      params: { turns: 2, coilRadius: 0.4, coilHeight: 0.85, wire: 0.1, bounces: 2, bounceHeight: 0.75, copies: 2, lag: 0.08, spacing: 0.35, ringSize: 0.85, dust: 4, sparks: 6 },
    },
    heavyBell: {
      about: 'A tall heavy brass coil that slams down in wide slow bounds, throwing broad rings, heavy dust and bright sparks.',
      speed: 0.8,
      params: { turns: 4, coilRadius: 0.66, coilHeight: 1.45, wire: 0.16, bounces: 4, bounceHeight: 1.5, copies: 4, lag: 0.18, spacing: 0.7, ringSize: 1.5, dust: 18, sparks: 16 },
    },
    frosted: {
      about: 'A slim silver-bright coil with cold pale echoes, a few slow hops and only a glinting handful of sparks.',
      colors: ['#9fe8ff', '#3a7ca8', '#e8fbff', '#ffffff'],
      speed: 0.9,
      params: { turns: 5, coilRadius: 0.45, coilHeight: 1.3, wire: 0.09, bounces: 2, bounceHeight: 1.45, copies: 4, lag: 0.2, spacing: 0.8, ringSize: 1.25, dust: 0, sparks: 6 },
    },
    ghostFan: {
      about: 'A wide fan of deep ghost copies drifting front to back behind a quick slim bounce with no dust or sparks.',
      speed: 1.08,
      params: { turns: 3, coilRadius: 0.52, coilHeight: 1.05, wire: 0.11, bounces: 2, bounceHeight: 0.9, copies: 4, lag: 0.2, spacing: 0.9, fade: 0.35, ringSize: 0.95, dust: 0, sparks: 0 },
    },
    brassDial: {
      about: 'A brass gauge dial restyle: a coiled golden spring settling over broad dial-like rings with clean pale glints and no dust.',
      colors: ['#d9942e', '#7a4512', '#f7c65c', '#ffefc4'],
      speed: 0.88,
      glow: 1.1,
      params: { turns: 4, coilRadius: 0.62, coilHeight: 1.12, wire: 0.16, bounces: 3, bounceHeight: 1.0, copies: 2, lag: 0.1, spacing: 0.5, ringSize: 1.55, dust: 0, sparks: 8 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
