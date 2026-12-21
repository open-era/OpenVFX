import { clamp01, defineEffect, ease, keys, lerp, TAU } from '../../core/index.ts';
import type { Fx, MeshSpec, Role } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { pothole } from '../../shapes/cart-pothole-sideways-bounce.ts';

type Params = 'jolt' | 'rebound' | 'rock' | 'pothole' | 'dust' | 'gravel' | 'kick';
type P3 = [number, number, number];
type Solid = Extract<MeshSpec['geometry'], { kind: string }>;

/** Two seconds: a whole number of frames at 15 fps (toon) and 12 fps (pixel). */
const DURATION = 2.0;
const IMPACT = 0.44;
const X_START = -0.82;
const X_HIT = -0.34;
const X_END = 0.22;
const CREEP = 0.92;
const HOLE_X = 0.22;
const POT_UV = 0.58;
const WHEEL_R = 0.34;
const WHEEL_X = 0.56;
const WHEEL_Y = 0.24;
const BED_PIVOT_Z = 0.82;
const BED_TOP_Z = 0.98;
const WHEEL_SEG = 20;
const SPOKE_N = 4;

/** A wooden spoked cart wheel, centred on its axle, in [right, away, up] axes. */
function wheelGeometry(): Solid {
  const positions: number[] = [];
  const indices: number[] = [];
  const add = (p: P3): number => {
    positions.push(p[0], p[1], p[2]);
    return positions.length / 3 - 1;
  };
  const tri = (a: P3, b: P3, c: P3, n: P3): void => {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    if (nx * n[0] + ny * n[1] + nz * n[2] >= 0) indices.push(add(a), add(b), add(c));
    else indices.push(add(a), add(c), add(b));
  };
  const quad = (a: P3, b: P3, c: P3, d: P3, n: P3): void => { tri(a, b, c, n); tri(a, c, d, n); };
  const neg = (v: P3): P3 => [-v[0], -v[1], -v[2]];
  const RIM_OUT = 0.34, RIM_IN = 0.25, RIM_T = 0.062;
  const HUB_R = 0.095, HUB_T = 0.085, HUB_M = 10;
  const SPOKE_W = 0.026, SPOKE_T = 0.040;
  const UP: P3 = [0, 1, 0];
  const DOWN: P3 = [0, -1, 0];
  for (let i = 0; i < WHEEL_SEG; i++) {
    const a0 = (i / WHEEL_SEG) * TAU, a1 = ((i + 1) / WHEEL_SEG) * TAU;
    const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
    const mid: P3 = [c0 + c1, 0, s0 + s1];
    quad([RIM_OUT * c0, RIM_T, RIM_OUT * s0], [RIM_OUT * c1, RIM_T, RIM_OUT * s1], [RIM_OUT * c1, -RIM_T, RIM_OUT * s1], [RIM_OUT * c0, -RIM_T, RIM_OUT * s0], mid);
    quad([RIM_IN * c0, RIM_T, RIM_IN * s0], [RIM_IN * c1, RIM_T, RIM_IN * s1], [RIM_IN * c1, -RIM_T, RIM_IN * s1], [RIM_IN * c0, -RIM_T, RIM_IN * s0], neg(mid));
    quad([RIM_OUT * c0, RIM_T, RIM_OUT * s0], [RIM_OUT * c1, RIM_T, RIM_OUT * s1], [RIM_IN * c1, RIM_T, RIM_IN * s1], [RIM_IN * c0, RIM_T, RIM_IN * s0], UP);
    quad([RIM_OUT * c0, -RIM_T, RIM_OUT * s0], [RIM_OUT * c1, -RIM_T, RIM_OUT * s1], [RIM_IN * c1, -RIM_T, RIM_IN * s1], [RIM_IN * c0, -RIM_T, RIM_IN * s0], DOWN);
  }
  for (let k = 0; k < SPOKE_N; k++) {
    const ang = 0.4 + (k / SPOKE_N) * TAU;
    const er: P3 = [Math.cos(ang), 0, Math.sin(ang)];
    const et: P3 = [-Math.sin(ang), 0, Math.cos(ang)];
    const r0 = HUB_R - 0.012, r1 = RIM_IN + 0.012;
    const pt = (r: number, t: number, y: number): P3 => [er[0] * r + et[0] * t, y, er[2] * r + et[2] * t];
    quad(pt(r1, -SPOKE_W, -SPOKE_T), pt(r1, SPOKE_W, -SPOKE_T), pt(r1, SPOKE_W, SPOKE_T), pt(r1, -SPOKE_W, SPOKE_T), er);
    quad(pt(r0, -SPOKE_W, -SPOKE_T), pt(r0, SPOKE_W, -SPOKE_T), pt(r0, SPOKE_W, SPOKE_T), pt(r0, -SPOKE_W, SPOKE_T), neg(er));
    quad(pt(r0, SPOKE_W, -SPOKE_T), pt(r0, SPOKE_W, SPOKE_T), pt(r1, SPOKE_W, SPOKE_T), pt(r1, SPOKE_W, -SPOKE_T), et);
    quad(pt(r0, -SPOKE_W, -SPOKE_T), pt(r0, -SPOKE_W, SPOKE_T), pt(r1, -SPOKE_W, SPOKE_T), pt(r1, -SPOKE_W, -SPOKE_T), neg(et));
    quad(pt(r0, -SPOKE_W, SPOKE_T), pt(r0, SPOKE_W, SPOKE_T), pt(r1, SPOKE_W, SPOKE_T), pt(r1, -SPOKE_W, SPOKE_T), UP);
    quad(pt(r0, -SPOKE_W, -SPOKE_T), pt(r0, SPOKE_W, -SPOKE_T), pt(r1, SPOKE_W, -SPOKE_T), pt(r1, -SPOKE_W, -SPOKE_T), DOWN);
  }
  for (let i = 0; i < HUB_M; i++) {
    const a0 = (i / HUB_M) * TAU, a1 = ((i + 1) / HUB_M) * TAU;
    const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
    const mid: P3 = [c0 + c1, 0, s0 + s1];
    quad([HUB_R * c0, HUB_T, HUB_R * s0], [HUB_R * c1, HUB_T, HUB_R * s1], [HUB_R * c1, -HUB_T, HUB_R * s1], [HUB_R * c0, -HUB_T, HUB_R * s0], mid);
    tri([0, HUB_T, 0], [HUB_R * c0, HUB_T, HUB_R * s0], [HUB_R * c1, HUB_T, HUB_R * s1], UP);
    tri([0, -HUB_T, 0], [HUB_R * c0, -HUB_T, HUB_R * s0], [HUB_R * c1, -HUB_T, HUB_R * s1], DOWN);
  }
  return { kind: 'custom', positions, indices };
}
const WHEEL = wheelGeometry();

/** Cart bed with a drawbar, its local origin at the rocking pivot (world height BED_PIVOT_Z). */
const BED: Solid = {
  kind: 'extrude',
  outline: [
    [0.92, -0.26], [0.98, 0.16], [-0.90, 0.16], [-0.90, -0.06],
    [-1.36, -0.18], [-1.36, -0.27], [-0.90, -0.14], [-0.86, -0.26],
  ],
  depth: 0.62,
  bevel: 0.022,
};

/** A load crate standing on the bed, its local origin at the middle of its base. */
const CARGO: Solid = {
  kind: 'extrude',
  outline: [
    [-0.44, 0], [0.44, 0], [0.48, 0.45], [0.40, 0.54], [-0.40, 0.54], [-0.48, 0.45],
  ],
  depth: 0.46,
  bevel: 0.03,
};

function buildCart(fx: Fx<Params>, calm: boolean): void {
  const { jolt, rebound, rock, pothole: potR, dust, gravel, kick } = fx.p as Record<Params, number>;
  const D = DURATION;
  const k = Math.sqrt(fx.intensity);
  const phase = fx.rand.range(0, TAU);
  const shade: Role = fx.recoloured() || fx.recoloured('shadow', true) ? 'secondary' : 'dark';
  const solid = fx.look.solid > 0;
  const omega = calm ? 7.0 : 9.2 + 3.4 * rebound;
  const decay = calm ? 4.8 : 4.5 - 3.2 * rebound;
  const joltAmp = jolt * (calm ? 0.2 : 1);
  const rockAmp = rock * (calm ? 0.4 : 1);
  const closeK = (u: number): number => 1 - ease.in(clamp01((u - 0.80) / 0.17));
  const sizeClose = (u: number): number => (solid ? Math.max(0.001, closeK(u)) : 1);
  const fadeClose = (u: number): number => (solid ? 1 : closeK(u));
  const rollIn = (t: number): number => lerp(X_START, X_HIT, ease.smooth(clamp01(t / IMPACT)));
  const creepAt = (t: number): number => lerp(X_HIT, X_END, ease.smooth(clamp01((t - IMPACT) / CREEP)));
  const xAt = (t: number): number => {
    if (t <= IMPACT) return rollIn(t);
    const tau = t - IMPACT;
    return creepAt(t) + joltAmp * Math.exp(-decay * tau) * Math.sin(omega * tau);
  };
  const rolledAt = (t: number): number => (t <= IMPACT ? rollIn(t) : creepAt(t)) - X_START;
  const wheelTiltAt = (t: number): number => (-rolledAt(t) / WHEEL_R) * (calm ? 0.5 : 1);
  const bedTiltAt = (t: number): number => {
    if (t <= IMPACT) return 0;
    const tau = t - IMPACT;
    return -rockAmp * Math.exp(-decay * tau) * Math.cos(omega * tau);
  };
  const cargoSlideAt = (t: number): number => {
    if (t <= IMPACT) return 0;
    const tau = t - IMPACT;
    return rockAmp * (calm ? 0.45 : 1.05) * Math.exp(-decay * 0.9 * tau) * Math.sin(omega * tau + 0.55);
  };
  const cargoTiltAt = (t: number): number => {
    if (t <= IMPACT) return 0;
    const tau = t - IMPACT;
    return -rockAmp * (calm ? 0.8 : 1.4) * Math.exp(-decay * 0.9 * tau) * Math.cos(omega * tau - 0.55);
  };
  const xCurve = (u: number): number => xAt(u * D);

  // ---- 1. The pothole on the floor, then the cart's cast shadow sliding over it.
  fx.shape(pothole, {
    name: 'pothole',
    space: 'ground',
    dur: D,
    pos: [HOLE_X, 0],
    size: (u: number) => (potR / POT_UV) * sizeClose(u),
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    alpha: fadeClose,
    glow: 0.2,
    p: { radius: 0.62, rough: 0.14, lip: 0.16, crack: 0.28, turn: phase },
  });
  fx.shape(disc, {
    name: 'shadow',
    space: 'ground',
    dur: D,
    pos: (u: number) => [xAt(u * D) - 0.10, 0],
    size: [(u: number) => 1.04 * sizeClose(u), (u: number) => 0.23 * sizeClose(u)],
    color: shade,
    color2: shade,
    alpha: (u: number) => 0.55 * fadeClose(u),
    glow: 0,
    p: { radius: 0.86, hole: -0.2, bloom: 0 },
  });

  // ---- 2. The cart: solid spoked wheels and extruded bed and load, far side first.
  const wheel = (x: number, y: number): void => {
    fx.mesh({
      name: 'cart',
      geometry: WHEEL,
      size: sizeClose,
      pos: [x, y, WHEEL_R],
      variation: 0,
      spin: 0,
      rot: 0,
      radius: xCurve,
      tilt: (u: number) => wheelTiltAt(u * D),
      alpha: fadeClose,
      color: 'secondary',
      color2: 'primary',
      color3: 'core',
      rim: 0.42,
      emissive: 0.05,
      fallback: 'none',
    });
  };
  wheel(-WHEEL_X, -WHEEL_Y);
  wheel(WHEEL_X, -WHEEL_Y);
  fx.mesh({
    name: 'cart',
    geometry: BED,
    size: sizeClose,
    pos: [0, 0, BED_PIVOT_Z],
    variation: 0,
    spin: 0,
    rot: 0,
    radius: xCurve,
    tilt: (u: number) => bedTiltAt(u * D),
    alpha: fadeClose,
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    rim: 0.36,
    emissive: 0.06,
    fallback: 'none',
  });
  fx.mesh({
    name: 'load',
    geometry: CARGO,
    size: sizeClose,
    pos: [0, 0, BED_TOP_Z],
    variation: 0,
    spin: 0,
    rot: 0,
    radius: (u: number) => xAt(u * D) + cargoSlideAt(u * D),
    tilt: (u: number) => cargoTiltAt(u * D),
    alpha: fadeClose,
    color: 'accent',
    color2: 'secondary',
    color3: 'core',
    rim: 0.36,
    emissive: 0.06,
    fallback: 'none',
  });
  wheel(-WHEEL_X, WHEEL_Y);
  wheel(WHEEL_X, WHEEL_Y);

  // ---- 3. Dust puffs and tumbling road chips kicked out of the hole at impact.
  const dustKick = kick * k * (calm ? 0.4 : 1);
  fx.sprites({
    name: 'dust',
    sprite: 'puff',
    at: IMPACT,
    emit: calm ? 0.32 : 0.16,
    count: Math.max(1, Math.round(dust * fx.intensity)),
    from: { shape: 'box', w: potR * 1.05, h: 0.16, at: [HOLE_X, 0.09] },
    flight: { from3d: { shape: 'sphere', at: [HOLE_X, 0.10, 0.02], r: potR * 0.5 }, tilt: 0.32, dragZ: 2.4, flowZ: 0.18 },
    dir: Math.PI / 2,
    spread: 1.55,
    speed: [0.5 * dustKick, 1.2 * dustKick],
    gravity: 0.5,
    drag: 2.4,
    life: calm ? [0.5, 0.9] : [0.45, 0.95],
    size: [0.16 * k, 0.30 * k],
    aspect: [0.85, 1.3],
    rot: [0, TAU],
    spin: [-1.3, 1.3],
    sizeOver: keys([0, 0.35], [0.28, 1], [1, 0.15]),
    alphaOver: keys([0, 0], [0.1, 0.9], [0.55, 0.62], [1, 0]),
    color: ['core', 'primary', 'secondary'],
    glow: 0.12,
  });
  fx.mesh({
    name: 'gravel',
    geometry: 'shards',
    count: Math.max(1, Math.round(gravel * fx.intensity)),
    at: IMPACT,
    dur: 0.6,
    pos: [HOLE_X, 0, 0.06],
    radius: potR * 0.42,
    variation: 0.2,
    speed: kick * k * (calm ? 0.3 : 1.0),
    lift: 2.7 * k * (calm ? 0.5 : 1),
    gravity: 9.8,
    drag: 0.7,
    spin: 8.5,
    rot: phase,
    size: (u: number) => (0.085 + 0.04 * potR) * k * (1 - 0.45 * u),
    erode: (u: number) => ease.smooth(clamp01((u - 0.58) / 0.42)),
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    rim: 0.4,
    emissive: 0.08,
    fallback: 'none',
  });

  fx.signal('impact', IMPACT);
  fx.feel({ at: IMPACT, shake: calm ? 0.04 : 0.14 });
  fx.sound('whoosh', { at: 0.02, pitch: 0.78, volume: 0.3 });
  fx.sound('hit', { at: IMPACT, pitch: 0.72, volume: 0.5 });
}

export default defineEffect({
  id: 'vehicle.cart-pothole-sideways-bounce',
  title: 'Cart bouncing sideways over a pothole',
  category: 'vehicle',
  use: 'Place at road level over a pothole when a rolling cart catches the broken edge, lurches sideways and rebounds on its wheels.',
  find: {
    en: [
      'cart bouncing sideways over pothole',
      'cart jolts sideways over a pothole',
      'wagon bounces sideways after hitting a pothole',
      'handcart lurches sideways on a broken road',
      'cart wheel hits pothole and rebounds sideways',
    ],
    zh: ['手推车压过坑洼向侧方弹跳', '马车撞坑侧向回弹', '推车过坑侧滑颠簸', '小车压坑侧向晃动回弹'],
  },
  events: ['hit.heavy'],
  timing: 'once',
  duration: DURATION,
  center: [-0.38, 0.45],
  extent: 1.85,
  extentMax: 2.9,
  kind: 'jolt',
  objects: ['cart', 'load', 'pothole'],
  params: {
    jolt: { default: 0.42, min: 0.16, max: 0.62, about: 'How far in units the cart lurches sideways when its front wheel drops into the hole.' },
    rebound: { default: 0.78, min: 0.2, max: 1, about: 'How strongly the cart springs back and keeps bouncing sideways after the jolt; 1 is the liveliest rebound.' },
    rock: { default: 0.17, min: 0.06, max: 0.28, about: 'Tilt in radians the bed and load rock around their pivots as the cart jolts.' },
    pothole: { default: 0.42, min: 0.30, max: 0.62, about: 'Radius in units of the broken hole in the road.' },
    dust: { default: 12, min: 4, max: 22, about: 'Dust puffs kicked out of the hole at impact.' },
    gravel: { default: 10, min: 3, max: 18, about: 'Tumbling chips of road flung from the hole at impact.' },
    kick: { default: 2.4, min: 1.3, max: 3.6, about: 'Speed in units per second that the dust and chips leave the hole.' },
  },
  variants: {
    overloaded: {
      about: 'A tall overloaded cart that rocks hard on its wheels and drops a thick shower of dirt.',
      colors: ['#d9a441', '#6e4a2a', '#f4d06f', '#fff4d6'],
      params: { jolt: 0.52, rebound: 0.92, rock: 0.26, pothole: 0.5, dust: 18, gravel: 15, kick: 2.9 },
    },
    emptyLight: {
      about: 'An empty light cart that skips off the hole quickly with a sharp springy rebound and sparse dust.',
      colors: ['#8fc7ff', '#314766', '#d7ecff', '#ffffff'],
      params: { jolt: 0.3, rebound: 1, rock: 0.12, pothole: 0.34, dust: 6, gravel: 4, kick: 1.8 },
      parts: { load: { off: true } },
    },
    muddyRoad: {
      about: 'A wide muddy hole that swallows the front wheel with a heavy sideways lurch and a slow clod-laden rebound.',
      colors: ['#b98d5f', '#4a3826', '#d8b27c', '#f3e2c2'],
      params: { jolt: 0.58, rebound: 0.55, rock: 0.22, pothole: 0.58, dust: 20, gravel: 14, kick: 2.2 },
    },
  },
  build(fx) { buildCart(fx, false); },
  reduced(fx) { buildCart(fx, true); },
});
