import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/index.ts';
import { flexPool } from '../../shapes/flex-glow-stripe.ts';

type Params = 'length' | 'width' | 'widen' | 'flexDepth' | 'stiffness' | 'damping' | 'glints' | 'glintSize';

/** Whole play in seconds. */
const DURATION = 1.9;
/** Seconds when the load has bent the band to its deepest bow. */
const PEAK_AT = 0.95;
/** Seconds when the load lets go and the band springs back. */
const HOLD_END = 1.06;
/** The band and stripe close away between these two times, before the last frame. */
const CLOSE_START = 1.48;
const CLOSE_END = 1.80;
/** Resting tension of the band, 0..1 of full flex. */
const REST_FLEX = 0.08;
/** The spring finishes winding down here. */
const SPRING_END = 1.78;

/** The clamp posts at each end of the band: a lathe profile in local units, standing on the floor. */
const CLAMP_PROFILE: readonly Vec2[] = [
  [0.24, 0], [0.24, 0.10], [0.17, 0.22], [0.13, 0.38], [0.13, 0.72], [0.19, 0.80], [0.22, 0.90], [0.18, 1.0],
];

/** Shared builder; `calm` is the reduced-motion version: one smooth bow and release, no spring bounce. */
function make(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;

  const L = p.length;
  const halfL = L * 0.5;
  const stripePeak = p.width;
  const widen = p.widen;
  const flexDepth = p.flexDepth;
  const stiffness = p.stiffness;
  const damping = p.damping;
  const glintCount = p.glints * fx.intensity;
  const glintSize = p.glintSize;

  // Per-play seed: the bend leans a little to one side and twists slightly in depth, so no two plays match.
  const skew = fx.rand.range(-0.10, 0.10);
  const twist = fx.rand.range(-0.05, 0.05);

  // Supporting band geometry. The band is tall enough to carry the widest stripe, with its lower edge kept off the floor.
  const plateW = stripePeak * 1.6 + 0.18;
  const plateHalf = plateW * 0.5;
  const yRest = plateHalf + 0.07;
  const clampH = yRest + 0.06;

  const flexAtT = (t: number): number => {
    if (t <= PEAK_AT) {
      return REST_FLEX + (1 - REST_FLEX) * ease.in(clamp01(t / PEAK_AT));
    }
    if (t <= HOLD_END) {
      const q = (t - PEAK_AT) / (HOLD_END - PEAK_AT);
      return 1 + (calm ? 0 : 0.022 * Math.sin(q * Math.PI) * Math.sin(q * TAU * 2));
    }
    const dt = t - HOLD_END;
    if (calm) {
      return 1 - ease.smooth(clamp01(dt / (SPRING_END - HOLD_END)));
    }
    const spring = Math.abs(Math.exp(-damping * dt) * Math.cos(TAU * stiffness * dt));
    const shut = clamp01((SPRING_END - t) / 0.22);
    return spring * shut;
  };
  const flexAt = (u: number): number => flexAtT(u * DURATION);

  // Envelope of the visible band: swells in at the start and closes to nothing before the play ends.
  const envAtT = (t: number): number => {
    if (t <= CLOSE_START) return ease.outCubic(clamp01(t / 0.10));
    if (t >= CLOSE_END) return 0;
    return 1 - ease.inCubic(clamp01((t - CLOSE_START) / (CLOSE_END - CLOSE_START)));
  };
  const envAt = (u: number): number => envAtT(u * DURATION);

  // Arch profile along the band: zero at both clamped ends, one at the bow, leaning by `skew`.
  const arch = (s: number): number => Math.pow(Math.max(0, Math.sin(Math.PI * s)), 1.25) * (1 + skew * (2 * s - 1));

  // Centreline of the band in space: x right, y up, z toward the viewer. Ends stay clamped, the middle bows up and out.
  const center = (s: number, u: number): Vec3 => {
    const f = flexAt(u);
    const a = arch(s);
    const x = (s - 0.5) * L;
    const y = yRest + f * flexDepth * a;
    const z = f * flexDepth * 0.85 * a + twist * 0.25 * Math.sin(TAU * s) * f;
    return [x, y, z];
  };

  // The glowing stripe stretches lengthwise with the flex, from a short centre piece to the whole band.
  const stretchAt = (u: number): number => 0.34 + 0.66 * clamp01(flexAt(u));
  // Its width broadens with the flex, from a hairline at rest to `width` at full bow.
  const stripeAt = (u: number): number => {
    const f = clamp01(flexAt(u));
    return stripePeak * ((1 - widen) + widen * f);
  };

  // ---- 1. The supporting flexible band: a wide ribbon bowed in space, with rounded ends tucked into the clamps. ----
  fx.ribbon({
    name: 'plate',
    path: center,
    width: (u) => plateW * envAt(u),
    taper: (q) => 0.42 + 0.58 * Math.pow(Math.max(0, Math.sin(Math.PI * q)), 0.55),
    color: ['secondary', 'secondary', 'primary', 'primary', 'primary', 'secondary', 'secondary'],
    alpha: (u) => envAt(u),
    glow: soft ? 0.1 : 0.02,
    segments: 26,
  });

  // ---- 2. Two anchor clamps standing on the floor at the band ends (true solid in 3D hosts). ----
  fx.mesh({
    name: 'plate',
    geometry: { kind: 'lathe', profile: CLAMP_PROFILE, segments: 12 },
    size: (u) => clampH * envAt(u),
    count: 2,
    radius: halfL,
    rot: 0,
    variation: 0,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    rim: 0.45,
    emissive: soft ? 0.18 : 0.06,
    alpha: (u) => envAt(u),
    fallback: 'none',
  });

  // ---- 3. The luminous stripe on the band: a broad glow ribbon and a hot core ribbon, both stretching and widening. ----
  const tail = (u: number): number => 0.5 - 0.5 * stretchAt(u);
  const head = (u: number): number => 0.5 + 0.5 * stretchAt(u);
  fx.ribbon({
    name: 'stripe',
    path: center,
    tail,
    head,
    width: (u) => stripeAt(u) * envAt(u),
    taper: (q) => Math.pow(Math.max(0, Math.sin(Math.PI * q)), 0.5),
    color: ['secondary', 'accent', 'accent', 'accent', 'accent', 'accent', 'secondary'],
    alpha: (u) => envAt(u),
    glow: soft ? 0.65 : 0.25,
    segments: 26,
  });
  fx.ribbon({
    name: 'stripe',
    path: center,
    tail,
    head,
    width: (u) => stripeAt(u) * 0.38 * envAt(u),
    taper: (q) => Math.pow(Math.max(0, Math.sin(Math.PI * q)), 0.4),
    color: ['accent', 'core', 'core', 'core', 'accent'],
    alpha: (u) => envAt(u),
    glow: 0.9,
    segments: 22,
  });

  // ---- 4. Pool of light spilled across the floor under the bow, and the point light that casts it. ----
  const poolRx = halfL * 0.94 + 0.18;
  const poolRz = 0.42 + 0.48 * flexDepth;
  const poolShift = 0.24 * flexDepth * 0.85;
  const poolScale = (u: number): number => (0.34 + 0.66 * clamp01(flexAt(u))) * envAt(u);
  fx.shape(flexPool, {
    name: 'pool',
    space: 'ground',
    pos: (u): Vec2 => [0, -poolShift * clamp01(flexAt(u)) * envAt(u)],
    size: [(u) => poolRx * poolScale(u), (u) => poolRz * poolScale(u)],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    alpha: 1,
    glow: soft ? 0.8 : 0.12,
    p: { glow: (u) => 0.55 + 0.45 * clamp01(flexAt(u)) },
  });
  fx.light({
    name: 'pool',
    color: 'primary',
    pos: [0, yRest + flexDepth * 0.42],
    radius: poolRx * 1.9 + 0.9,
    intensity: (u) => (0.22 + 1.05 * clamp01(flexAt(u))) * envAt(u),
  });

  // ---- 5. Luminous glints shed from the bend as it reaches full flex, drifting upward in space. ----
  if (glintCount > 0) {
    const apexY = yRest + flexDepth * (1 + Math.abs(skew) * 0.3);
    const apexZ = flexDepth * 0.85 * 0.88;
    const gScale = Math.sqrt(fx.intensity);
    fx.sprites({
      name: 'glints',
      sprite: 'mote',
      at: PEAK_AT - 0.10,
      emit: 0.28,
      count: glintCount,
      life: [0.28, 0.52],
      from: { shape: 'box', w: L * 0.55, h: 0.42, at: [0, yRest + flexDepth * 0.78] },
      flight: { from3d: { shape: 'sphere', at: [0, apexY, apexZ], r: 0.30 }, tilt: 0.55, dragZ: 1.1, flowZ: 0.12 },
      dir: Math.PI / 2,
      spread: 2.8,
      speed: [0.5 * gScale, 1.45 * gScale],
      gravity: -0.38,
      drag: 1.3,
      wobble: { amp: 0.04, freq: 1.7 },
      size: [glintSize * 0.45 * gScale, glintSize * 1.0 * gScale],
      aspect: [1.0, 1.7],
      rot: [0, TAU],
      spin: calm ? 0 : [-1.4, 1.4],
      color: ['core', 'accent', 'primary'],
      alphaOver: keys([0, 0], [0.18, 1], [0.7, 0.85], [1, 0]),
      glow: soft ? 0.9 : 0.25,
    });
  }

  if (!calm) fx.feel({ at: PEAK_AT, shake: 0.07, zoom: 0.02 });

  fx.sound('sweep', { at: 0.04, pitch: 0.82, volume: 0.5 });
  fx.sound('shimmer', { at: PEAK_AT - 0.04, pitch: 1.05, volume: 0.55 });
  fx.sound('hum', { at: HOLD_END, pitch: 0.9, volume: 0.4 });
}

export default defineEffect({
  id: 'light.flex-glow-stripe',
  title: 'Flexing glow stripe',
  category: 'light',
  use: 'Play on an elastic glowing band or flexible strip when a load bends it: the luminous stripe stretches along the bend and broadens as the band bows.',
  find: {
    en: ['glowing stripe widens with flex', 'flexing glowing band', 'elastic light strip bending', 'luminous stripe broadens as it bends', 'light band bowing with wide stripe'],
    zh: ['发光条纹随弯折变宽', '弹性灯带弯曲变宽', '弯曲时变宽的发光条', '拉伸变宽的灯条'],
  },
  events: ['hit.heavy'],
  timing: 'once',
  duration: DURATION,
  extent: 1.8,
  center: [0, 0.78],
  extentMax: 2.7,
  kind: 'strips',
  objects: ['plate'],
  params: {
    length: { default: 2.8, min: 1.8, max: 3.7, about: 'Length of the flexible band between its two clamps, in units.' },
    width: { default: 0.52, min: 0.30, max: 0.78, about: 'Full width of the glowing stripe at peak flex, in units.' },
    widen: { default: 0.85, min: 0.15, max: 0.92, about: 'How much the stripe broadens from rest to peak flex: 0.15 keeps it nearly full width, 0.92 starts from a hairline.' },
    flexDepth: { default: 0.78, min: 0.35, max: 1.35, about: 'How far the band bows up and toward the viewer at peak flex, in units.' },
    stiffness: { default: 1.35, min: 0.8, max: 3.0, about: 'Springy rebound speed of the band, in bounces per second, after the load lets go.' },
    damping: { default: 3.2, min: 1.6, max: 6.0, about: 'How quickly the spring bounce settles back to rest.' },
    glints: { default: 12, min: 0, max: 40, about: 'How many luminous glints are shed from the bend at peak flex; 0 for none.' },
    glintSize: { default: 0.085, min: 0.055, max: 0.15, about: 'Typical half-width of the glints shed at the bend, in units.' },
  },
  variants: {
    taut: {
      about: 'A stiff band barely bows while a narrow stripe runs quickly along it.',
      params: { flexDepth: 0.38, width: 0.34, widen: 0.2, stiffness: 2.6, damping: 5.5, glints: 8, glintSize: 0.08 },
    },
    overload: {
      about: 'A deep, heavy bend with a very wide stripe and a slow bouncing spring.',
      colors: ['#ff3d9a', '#5a1b8f', '#ffe066'],
      params: { flexDepth: 1.3, width: 0.78, widen: 0.9, stiffness: 0.9, damping: 1.6, glints: 40, glintSize: 0.14 },
    },
    snap: {
      about: 'A short taut strip that bows and releases in a fast, sharp twang.',
      colors: ['#4dffd2', '#104f5a', '#e8fff8'],
      params: { length: 2.0, width: 0.58, widen: 0.72, flexDepth: 0.7, stiffness: 3.0, damping: 4.8, glints: 26 },
    },
    amber: {
      about: 'A warm amber band with a slow, deep bend and drifting embers.',
      colors: ['#ffb347', '#6b2d10', '#fff2c2'],
      params: { flexDepth: 1.05, width: 0.7, widen: 0.8, stiffness: 1.1, damping: 2.4, glints: 34, glintSize: 0.13 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
