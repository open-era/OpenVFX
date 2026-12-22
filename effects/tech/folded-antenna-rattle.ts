import { TAU, clamp01, defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { burst, ring } from '../../shapes/basic.ts';

type Params =
  | 'mastHeight'
  | 'sway'
  | 'swayFreq'
  | 'rattle'
  | 'rattleFreq'
  | 'damping'
  | 'dishSize'
  | 'sparks'
  | 'ringReach'
  | 'dust';

const D = 2.4;
/** Jolt starts, latch clamps, fully at rest, collapse starts, fully gone. */
const T0 = 0.10;
const TL = 1.42;
const TR = 1.94;
const TOUT = 2.06;
const TEND = 2.32;
/** Sway and fold plane azimuth on the ground, in radians from the right axis toward away. */
const AZIMUTH = 0.5;
/** Hinge height and hinge radius on the mast, in normalized mast units (mast height is 1). */
const HINGE_N = 0.585;
const HINGE_R = 0.15;
/** Base radius and folded dish panel width in normalized mast units (mast height is 1). */
const BASE_R = 0.36;
const PANEL_W = 0.44;

/** Stepped pedestal foot, revolved around the up axis. */
const PEDESTAL: readonly (readonly [number, number])[] = [
  [0.36, 0.0], [0.36, 0.045], [0.29, 0.06], [0.28, 0.09], [0.18, 0.11], [0.14, 0.14], [0.11, 0.20], [0.10, 0.22],
];

/** Mast column, clamp collar, feeder knob and needle tip, revolved around the up axis. */
const MAST: readonly (readonly [number, number])[] = [
  [0.12, 0.16], [0.10, 0.21], [0.09, 0.42], [0.086, 0.55], [0.17, 0.57], [0.17, 0.60], [0.084, 0.62],
  [0.072, 0.86], [0.13, 0.875], [0.13, 0.90], [0.07, 0.92], [0.025, 0.93], [0.02, 0.985], [0.0, 1.0],
];

/** One folded dish half: a curved shell clamped upright beside the mast, bulging outward as it rises. */
const PANEL: readonly (readonly [number, number])[] = [
  [0.015, 0.0], [0.005, 0.07], [0.025, 0.16], [0.065, 0.255], [0.110, 0.335], [0.160, 0.395],
  [0.190, 0.42], [0.235, 0.425], [0.247, 0.385], [0.215, 0.33], [0.170, 0.255], [0.125, 0.17],
  [0.090, 0.085], [0.070, 0.015], [0.075, 0.0],
];
const PANEL_MIRROR: readonly (readonly [number, number])[] = PANEL.map(([r, u]) => [-r, u] as const);

/** Latch lever clamped across the folded dish halves. */
const LATCH: readonly (readonly [number, number])[] = [
  [-0.02, -0.035], [0.28, -0.026], [0.325, -0.06], [0.39, -0.052],
  [0.39, 0.052], [0.325, 0.06], [0.28, 0.026], [-0.02, 0.035],
];

function smooth(q: number): number {
  const x = clamp01(q);
  return x * x * (3 - 2 * x);
}

/** Pop in fast and collapse to nothing before the end, so every theme ends on an empty frame. */
function grow(t: number): number {
  const inn = ease.outCubic(clamp01(t / 0.12));
  const out = 1 - ease.inCubic(clamp01((t - TOUT) / (TEND - TOUT)));
  return Math.max(0, Math.min(inn, out));
}

function make(fx: Fx<Params>, calm: boolean): void {
  const { mastHeight: mastH, sway, swayFreq, rattle, rattleFreq, damping, dishSize, sparks, ringReach, dust } =
    fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;

  const phi = AZIMUTH + fx.rand.range(-0.04, 0.04);
  const cosP = Math.cos(phi);
  const sinP = Math.sin(phi);
  const rattlePhase = fx.rand.range(0, TAU);
  const panelPhase = fx.rand.range(-0.5, 0.5);
  const glintAngle = fx.rand.range(-0.35, 0.35);

  const amp = sway * (calm ? 0.32 : 1);
  const shake = rattle * (calm ? 0.28 : 1);
  const damp = damping * (calm ? 1.5 : 1);
  const panelBase = 0.20 + (dishSize - 1) * 0.05;

  /** Signed sway angle of the mast in radians at play time t. */
  const swayAt = (t: number): number => {
    if (t <= T0) return 0;
    const dt = t - T0;
    const main = amp * Math.exp(-damp * dt) * Math.sin(TAU * swayFreq * dt);
    const rap = shake * Math.exp(-damp * 1.15 * dt) * Math.sin(TAU * rattleFreq * dt + rattlePhase) * clamp01(dt / 0.035);
    const pinch = t > TL ? 1 - smooth((t - TL) / 0.52) : 1;
    const lock = t > TL
      ? -0.05 * (amp / 0.26) * Math.exp(-(t - TL) * 8.5) * Math.sin(TAU * rattleFreq * 0.55 * (t - TL))
      : 0;
    return (main + rap) * pinch + lock;
  };

  /** Outward flare angle of one folded dish half (side 0: +d(phi), side 1: -d(phi)) at time t. */
  const flareAt = (t: number, side: number): number => {
    if (t <= T0) return panelBase;
    const dt = t - T0;
    const chat = (calm ? 0.6 : 1) * shake * 2.1 * Math.exp(-damp * 1.05 * dt)
      * Math.sin(TAU * rattleFreq * 1.35 * dt + panelPhase + side * 1.1);
    const pinch = t > TL ? 1 - smooth((t - TL) / 0.52) : 1;
    const squeeze = t > TL ? -0.05 * Math.sin(Math.PI * clamp01((t - TL) / 0.26)) : 0;
    return Math.max(0.03, panelBase + chat * pinch + squeeze);
  };

  /** A point on the mast axis at normalized height n, in ground-local [right, away, height]. */
  const axisAt = (t: number, n: number): Vec3 => {
    const s = swayAt(t);
    const h = n * mastH * grow(t);
    return [h * Math.sin(s) * cosP, h * Math.sin(s) * sinP, h * Math.cos(s)];
  };

  /** Hinge point of a folded dish half on the mast surface, ground-local [right, away, height]. */
  const hingeAt = (t: number, side: number): Vec3 => {
    const s = swayAt(t);
    const g = grow(t);
    const h = HINGE_N * mastH * g;
    const r = HINGE_R * mastH * g;
    return [
      h * Math.sin(s) * cosP + side * r * cosP * Math.cos(s),
      h * Math.sin(s) * sinP + side * r * sinP * Math.cos(s),
      h * Math.cos(s) - side * r * Math.sin(s),
    ];
  };

  /** Mast tip in spatial axes [right, height, toward viewer]. */
  const tipRest = (t: number): Vec3 => {
    const s = swayAt(t);
    const h = mastH;
    return [h * Math.sin(s) * cosP, h * Math.cos(s), -h * Math.sin(s) * sinP];
  };

  const timeOf = (u: number): number => u * D;
  const sizeAt = (u: number): number => mastH * grow(timeOf(u));

  // 1. Pedestal foot and mast column: clamp collar, feeder knob and needle tip, swaying as one solid.
  fx.mesh({
    name: 'mast', dur: D, geometry: { kind: 'lathe', profile: PEDESTAL, segments: 16 },
    size: sizeAt, pos: [0, 0, 0],
    rot: phi, tilt: (u) => swayAt(timeOf(u)),
    count: 1, variation: 0, spin: 0,
    color: 'secondary', color2: 'primary', color3: 'accent',
    rim: 0.34, emissive: 0.10, fallback: 'none',
  });
  fx.mesh({
    name: 'mast', dur: D, geometry: { kind: 'lathe', profile: MAST, segments: 16 },
    size: sizeAt, pos: [0, 0, 0],
    rot: phi, tilt: (u) => swayAt(timeOf(u)),
    count: 1, variation: 0, spin: 0,
    color: 'primary', color2: 'secondary', color3: 'accent',
    rim: 0.36, emissive: 0.10, fallback: 'none',
  });

  // 2. Folded dish halves clamped to the mast collar, chattering apart and squeezing shut again.
  fx.mesh({
    name: 'dish', dur: D, geometry: { kind: 'extrude', outline: PANEL, depth: PANEL_W, bevel: 0.012 },
    size: (u) => sizeAt(u) * dishSize,
    pos: (u) => hingeAt(timeOf(u), 1),
    rot: phi, tilt: (u) => swayAt(timeOf(u)) + flareAt(timeOf(u), 0),
    count: 1, variation: 0, spin: 0,
    color: 'accent', color2: 'secondary', color3: 'core',
    rim: 0.42, emissive: 0.14, fallback: 'none',
  });
  fx.mesh({
    name: 'dish', dur: D, geometry: { kind: 'extrude', outline: PANEL_MIRROR, depth: PANEL_W, bevel: 0.012 },
    size: (u) => sizeAt(u) * dishSize,
    pos: (u) => hingeAt(timeOf(u), -1),
    rot: phi, tilt: (u) => swayAt(timeOf(u)) - flareAt(timeOf(u), 1),
    count: 1, variation: 0, spin: 0,
    color: 'accent', color2: 'secondary', color3: 'core',
    rim: 0.42, emissive: 0.14, fallback: 'none',
  });

  // 3. Latch lever across the fold, sticking out on one side of the clamp collar.
  fx.mesh({
    name: 'dish', dur: D, geometry: { kind: 'extrude', outline: LATCH, depth: 0.085, bevel: 0.012 },
    size: sizeAt,
    pos: (u) => axisAt(timeOf(u), HINGE_N),
    rot: phi + Math.PI / 2, tilt: 0,
    count: 1, variation: 0, spin: 0,
    color: 'primary', color2: 'secondary', color3: 'core',
    rim: 0.34, emissive: 0.10, fallback: 'none',
  });

  // 4. Clamp position at the latch, in spatial axes [right, height, toward viewer].
  const sLock = swayAt(TL);
  const clampH = HINGE_N * mastH;
  const clampX = clampH * Math.sin(sLock) * cosP;
  const clampY = clampH * Math.cos(sLock);
  const clampZ = -clampH * Math.sin(sLock) * sinP;

  // 5. Small sparks ticking out of the clamp while the mast shakes.
  fx.sprites({
    name: 'hingeSparks', sprite: 'spark', at: T0 + 0.05, emit: TL - T0 - 0.28,
    count: Math.max(1, Math.round(sparks * 1.2 * fx.intensity)),
    life: [0.16, 0.3],
    from: { shape: 'disc', r: 0.16 * mastH, at: [0, clampH] },
    flight: { from3d: { shape: 'sphere', at: [0, clampH, 0], r: 0.16 * mastH }, tilt: 0.45, dragZ: 1.6 },
    speed: [0.65 * k, 1.65 * k], gravity: 3.2, drag: 2.0,
    size: [0.05, 0.08], aspect: [1.9, 3.2], rot: 'velocity',
    sizeOver: keys([0, 0.5], [0.15, 1], [0.72, 0.85], [0.93, 0], [1, 0]),
    alphaOver: flat ? undefined : fade(0.05, 0.4),
    color: ['core', 'accent', 'primary'], glow: 0.9,
  });

  // 6. Latch click: a quick burst of sparks thrown from the clamp as the folded panels snap tight.
  fx.sprites({
    name: 'hingeSparks', sprite: 'spark', at: TL,
    count: Math.max(1, Math.round(sparks * fx.intensity)),
    life: [0.24, 0.46],
    from: { shape: 'disc', r: 0.16 * mastH, at: [clampX, clampY] },
    flight: { from3d: { shape: 'sphere', at: [clampX, clampY, clampZ], r: 0.16 * mastH }, tilt: 0.5, dragZ: 1.5 },
    speed: [1.4 * k, 3.0 * k], gravity: 4.2, drag: 1.7,
    size: [0.06, 0.10], aspect: [2.0, 3.4], rot: 'velocity',
    sizeOver: keys([0, 0.5], [0.15, 1], [0.7, 0.85], [0.92, 0], [1, 0]),
    alphaOver: flat ? undefined : fade(0.05, 0.4),
    color: ['core', 'accent', 'primary'], glow: 0.92,
  });

  // 7. Ground settle ring kicked out around the pedestal foot as the antenna comes to rest.
  const ringGrow = (u: number): number =>
    Math.min(ease.outCubic(clamp01(u / 0.18)), 1 - ease.inCubic(clamp01((u - 0.62) / 0.38)));
  fx.shape(ring, {
    name: 'settleRing', at: TL, dur: 0.5, space: 'ground', pos: [0, 0],
    size: (u) => ringReach * k * ringGrow(u),
    color: 'accent', color2: 'primary',
    alpha: soft ? keys([0, 0.05], [0.14, 1], [0.6, 0.8], [1, 0]) : 1,
    glow: soft ? 0.75 : 0.05,
    p: {
      radius: ramp(0.24, 0.92, ease.outCubic),
      width: keys([0, 0.17], [0.4, 0.12], [0.85, 0.045], [1, 0]),
      bloom: soft ? 0.85 : 0.2,
    },
  });

  // 8. Low dust puffs lifted around the pedestal as the mast settles.
  fx.sprites({
    name: 'settleDust', space: 'ground', sprite: 'puff', at: TL + 0.01,
    count: Math.max(1, Math.round(dust * fx.intensity)),
    life: [0.32, 0.55],
    from: { shape: 'ring', r: BASE_R * mastH },
    speed: [0.35 * k, 0.95 * k], drag: 2.4,
    size: [0.055 * k, 0.10 * k],
    sizeOver: keys([0, 0.35], [0.12, 1], [0.62, 0.82], [0.9, 0], [1, 0]),
    rot: [0, TAU], spin: [-0.8, 0.8],
    alpha: flat ? 0.9 : 0.7,
    alphaOver: flat ? undefined : keys([0, 0.2], [0.12, 1], [0.62, 0.8], [1, 0]),
    depthOffset: p => 0.02 + 0.20 * p.u,
    color: ['secondary', 'primary', 'accent'], glow: soft ? 0.14 : 0,
  });

  // 9. Glint on the clamp as it locks, and a soft twinkle on the tip once the mast is at rest.
  fx.shape(burst, {
    name: 'glints', at: TL + 0.02, dur: 0.26,
    pos: [clampX, clampY, clampZ],
    size: (u) => 0.17 * k * Math.min(ease.outCubic(clamp01(u / 0.18)), 1 - ease.inCubic(clamp01((u - 0.55) / 0.45))),
    rot: glintAngle + 0.4,
    color: 'core', color2: 'accent', color3: 'primary',
    alpha: soft ? keys([0, 0.08], [0.14, 1], [0.55, 0.85], [1, 0]) : 1,
    glow: soft ? 0.8 : 0.05,
    p: { radius: ramp(0.55, 0.95, ease.outCubic), spikes: 4, sharp: 2.8, inner: 0.1, jitter: 0.22 },
  });
  fx.shape(burst, {
    name: 'glints', at: TR - 0.04, dur: 0.30,
    pos: (u) => tipRest(TR - 0.04 + u * 0.30),
    size: (u) => 0.25 * k * Math.min(ease.outCubic(clamp01(u / 0.18)), 1 - ease.inCubic(clamp01((u - 0.55) / 0.45))),
    rot: glintAngle,
    color: 'core', color2: 'accent', color3: 'primary',
    alpha: soft ? keys([0, 0.08], [0.14, 1], [0.55, 0.85], [1, 0]) : 1,
    glow: soft ? 0.85 : 0.05,
    p: { radius: ramp(0.55, 0.95, ease.outCubic), spikes: 4, sharp: 2.9, inner: 0.09, jitter: 0.2 },
  });

  // 10. Mechanical foley: the jolt, two rattle ticks, the latch click and the settled ping.
  fx.sound('sweep', { at: T0, volume: 0.30, pitch: 1.15 });
  fx.sound('tick', { at: 0.34, volume: 0.38, pitch: 1.25 });
  fx.sound('tick', { at: 0.70, volume: 0.30, pitch: 1.12 });
  fx.sound('click', { at: TL, volume: 0.55, pitch: 0.92 });
  fx.sound('chime', { at: TR - 0.05, volume: 0.24, pitch: 1.35 });
  if (!calm) fx.feel({ at: T0, shake: 0.10 });
}

export default defineEffect({
  id: 'tech.folded-antenna-rattle',
  title: 'Folded antenna rattle and settle',
  category: 'tech',
  use: 'Play on a stowed folded dish antenna when a jolt makes its mast shake and its panels rattle before they clamp shut and settle.',
  find: {
    en: [
      'folded antenna shaking then settling',
      'stowed dish antenna rattle and settle',
      'folded dish panels shake and clamp shut',
      'antenna mast shakes in place then comes to rest',
      'antenna panels rattle then settle',
    ],
    zh: ['折叠天线晃动后稳定', '收拢碟形天线震颤静止', '天线面板抖动后合拢', '折叠天线抖动收稳'],
  },
  events: ['spawn', 'charge.release', 'ui.confirm'],
  timing: 'once',
  duration: D,
  extent: 1.62,
  center: [0, 0.62],
  extentMax: 2.02,
  kind: 'jolt',
  objects: ['mast', 'dish'],
  params: {
    mastHeight: { default: 1.72, min: 1.32, max: 2.05, about: 'Height of the mast and pedestal in effect units.' },
    sway: { default: 0.30, min: 0.10, max: 0.40, about: 'Starting sway angle of the mast in radians.' },
    swayFreq: { default: 2.4, min: 1.4, max: 3.6, about: 'Full sways per second as the mast rocks.' },
    rattle: { default: 0.10, min: 0.03, max: 0.15, about: 'Fast rattling angle added to the sway, in radians.' },
    rattleFreq: { default: 7.5, min: 4.5, max: 11, about: 'Rattle shivers per second in the mast and folded panels.' },
    damping: { default: 1.35, min: 1.0, max: 3.2, about: 'How quickly the shaking dies away, per second.' },
    dishSize: { default: 1.0, min: 0.72, max: 1.32, about: 'Size of the folded dish panels clamped beside the mast.' },
    sparks: { default: 12, min: 4, max: 24, about: 'Sparks thrown from the latch when the folded panels clamp shut.' },
    ringReach: { default: 0.95, min: 0.55, max: 1.35, about: 'Reach of the ground ring kicked out around the pedestal at the clamp.' },
    dust: { default: 8, min: 3, max: 16, about: 'Dust puffs lifted around the pedestal as the antenna settles.' },
  },
  variants: {
    gentleSettle: {
      about: 'A light tremor that settles almost at once with only a few sparks.',
      params: { sway: 0.14, rattle: 0.035, damping: 2.8, sparks: 4, dust: 5, ringReach: 0.65 },
    },
    heavyRattle: {
      about: 'A tall heavy mast that rocks and rattles hard for a long time before clamping shut.',
      colors: ['#ffb347', '#5b2f0e', '#ffe9b8'],
      params: { mastHeight: 1.95, sway: 0.38, rattle: 0.145, rattleFreq: 8.5, damping: 1.05, dishSize: 1.24, sparks: 24, ringReach: 1.3, dust: 15 },
    },
    quickSnap: {
      about: 'A brisk bristling shake that snaps tight in a blink with a small ring and few sparks.',
      params: { sway: 0.18, swayFreq: 3.4, rattleFreq: 10.5, damping: 3.0, sparks: 8, ringReach: 0.6, dust: 4 },
      speed: 1.2,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
