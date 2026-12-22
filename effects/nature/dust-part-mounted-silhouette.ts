import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { heatBlur } from '../../shapes/lens.ts';
import { dustBank, dustFloor, dustSun, shimmerVeil } from '../../shapes/dust-part-mounted-silhouette.ts';

type P = 'stature' | 'parting' | 'dustSize' | 'motes' | 'grain' | 'gust' | 'shimmer' | 'haze' | 'sway';

const DURATION = 3.4;

/**
 * Mounted figure in profile facing +x, standing on the floor at y = 0 (centred on x = 0, about 2.5 wide, 2.3 tall
 * before the stature scale). Each piece is a simple outline extruded into a slab: the slabs sit at different depths
 * so the figure has real relief in space, and flat hosts draw their front silhouette.
 */
const BODY: readonly (readonly [number, number])[] = [
  [0.17, 0.92], [0.39, 0.96], [0.53, 1.10], [0.67, 1.30], [0.77, 1.48], [0.87, 1.66],
  [0.95, 1.77], [1.06, 1.74], [1.15, 1.67], [1.21, 1.62], [1.27, 1.66], [1.25, 1.74],
  [1.16, 1.82], [1.05, 1.92], [1.01, 2.02], [0.97, 2.16], [0.91, 2.04], [0.84, 1.95],
  [0.71, 1.82], [0.55, 1.66], [0.37, 1.56], [0.17, 1.54], [-0.08, 1.50], [-0.35, 1.50],
  [-0.61, 1.55], [-0.79, 1.50], [-0.92, 1.38], [-0.93, 1.20], [-0.85, 1.03], [-0.67, 0.94],
  [-0.43, 0.90], [-0.15, 0.86], [0.09, 0.88],
];

const HIND_LEGS: readonly (readonly [number, number])[] = [
  [-0.73, 1.08], [-0.75, 0.72], [-0.78, 0.42], [-0.81, 0.14], [-0.85, 0.0], [-0.63, 0.0],
  [-0.64, 0.14], [-0.65, 0.42], [-0.62, 0.72], [-0.59, 1.05], [-0.49, 1.05],
  [-0.50, 0.72], [-0.53, 0.42], [-0.55, 0.14], [-0.59, 0.0], [-0.39, 0.0],
  [-0.37, 0.14], [-0.36, 0.42], [-0.34, 0.72], [-0.35, 1.08],
];

const FORE_LEGS: readonly (readonly [number, number])[] = [
  [0.08, 1.08], [0.09, 0.72], [0.11, 0.42], [0.12, 0.14], [0.10, 0.0], [0.30, 0.0],
  [0.28, 0.14], [0.27, 0.42], [0.25, 0.72], [0.22, 1.05], [0.30, 1.05],
  [0.31, 0.72], [0.32, 0.42], [0.34, 0.14], [0.32, 0.0], [0.52, 0.0],
  [0.51, 0.14], [0.50, 0.42], [0.48, 0.72], [0.42, 1.08],
];

const TAIL: readonly (readonly [number, number])[] = [
  [-0.87, 1.44], [-0.99, 1.38], [-1.10, 1.26], [-1.20, 1.08], [-1.25, 0.86], [-1.27, 0.64],
  [-1.19, 0.72], [-1.13, 0.90], [-1.05, 1.06], [-0.95, 1.18], [-0.85, 1.28],
];

const RIDER: readonly (readonly [number, number])[] = [
  [0.00, 2.26], [0.08, 2.18], [0.10, 2.10], [0.13, 2.04], [0.09, 1.98], [0.06, 1.96],
  [0.05, 1.88], [0.03, 1.72], [-0.01, 1.58], [0.05, 1.48], [0.15, 1.38], [0.12, 1.16],
  [0.17, 1.04], [0.01, 1.04], [-0.01, 1.14], [-0.03, 1.34], [-0.11, 1.42], [-0.25, 1.46],
  [-0.39, 1.50], [-0.59, 1.56], [-0.67, 1.68], [-0.57, 1.80], [-0.41, 1.86], [-0.27, 1.92],
  [-0.11, 2.06], [-0.10, 2.18],
];

/** Shared builder for the full play and the calmer reduced-motion one; `calm` stills the shimmer and the sway. */
function make(fx: Fx<P>, calm: boolean): void {
  const { stature, parting, dustSize, motes, grain, gust, shimmer, haze, sway } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const motion = calm ? 0.4 : 1;
  const phase = fx.rand.next();
  const S = 0.86 * stature * k;

  // ---- Timeline (u = fraction of the play).
  /** The dust banks open between 0.1 and 0.46 of the play and stay open. */
  const openAt = (u: number): number => ease.smooth(clamp01((u - 0.1) / 0.36));
  /** The banks thin out and vanish before the end, leaving clean air. */
  const bankFade = (u: number): number => 1 - ease.smooth(clamp01((u - 0.6) / 0.3));
  /** Heat shimmer strongest while the gap is open and settling before the end. */
  const shimmerEnv = keys([0, 0.35], [0.14, 0.85], [0.5, 1], [0.78, 0.85], [1, 0]);
  /** The figure dissolves into dust in the last fifth of the play. */
  const erodeAt = keys([0, 0], [0.78, 0], [0.955, 1], [1, 1]);
  const fadeOut = keys([0, 0], [0.11, 1], [0.72, 1], [0.94, 0], [1, 0]);
  const ringAt = (u: number): number => ease.smooth(clamp01((u - 0.2) / 0.6));
  // The dust banks fade by shrinking their own coverage (clean in flat themes too), and stop at 90% of the play.
  const DUST_END = 0.9;
  const dustDur = DURATION * DUST_END;

  // ---- 1. Heat shimmer: a scene warp drawn first so it bends only the picture behind the effect. In flat hosts or
  // reduced motion its fallback veil of rising strands carries it.
  fx.post(heatBlur, {
    name: 'shimmer', anchored: true,
    color: 'primary', color2: 'accent', color3: 'core',
    p: {
      width: 1.8 * stature,
      height: 2.25 * stature,
      grain: 0.34,
      rise: 1.5 * shimmer * motion,
      strength: (u) => 0.085 * shimmer * motion * shimmerEnv(u) * (soft ? 1 : 0.5),
    },
    fallback: {
      shape: shimmerVeil,
      spec: {
        pos: [0, 1.32 * stature, 0], size: [1.55 * stature, 1.6 * stature],
        color: 'primary', color2: 'accent', color3: 'core',
        glow: soft ? 0.35 : 0,
        alpha: fadeOut,
        p: { width: shimmer * motion * 0.9, phase: phase * TAU + 0.4, seed: 0.27 },
      },
    },
  });

  // ---- 2. Warm dust-veiled sun low behind the figure, brightening as the dust parts.
  fx.shape(dustSun, {
    name: 'backlight', dur: DURATION, pos: [0, 0.96 * stature, -2.3], facing: 'upright',
    size: [2.15 * stature, 1.85 * stature],
    color: 'primary', color2: 'accent', color3: 'core',
    glow: soft ? 0.38 : 0,
    alpha: fadeOut,
    p: { open: openAt, phase: phase * TAU, drift: 1, strength: haze },
  });
  fx.light({
    name: 'backlight', at: 0.1, dur: 2.95, pos: [0, 0.9 * stature],
    radius: 2.6 * stature, color: 'primary',
    intensity: keys([0, 0], [0.22, 0.42 * haze], [0.76, 0.34 * haze], [0.95, 0], [1, 0]),
  });

  // ---- 3. Back veil of dust far behind the figure at z = -1.25: a broad low bank opening from its middle.
  const backW = 2.05 * k;
  const backH = 0.95 * dustSize * k;
  fx.volume({
    name: 'dust', material: 'earth', fallback: dustBank, dur: dustDur,
    pos: (v) => [0, backH * (1.02 + 0.03 * openAt(v * DUST_END)), -1.25],
    size: [backW, backH],
    thickness: 0.5,
    density: flat ? 1 : (v) => bankFade(v * DUST_END) * (1.6 - 0.6 * openAt(v * DUST_END)),
    turbulence: 0.6, flow: (v) => 0.2 + 0.12 * openAt(v * DUST_END),
    color: 'core', color2: 'primary', color3: 'secondary',
    glow: soft ? 0.05 : 0, alpha: 1,
    p: {
      open: (v) => openAt(v * DUST_END), inner: 0, seed: 0.71,
      thick: (v) => dustSize * 0.85 * bankFade(v * DUST_END), phase: phase * TAU + 0.6,
    },
  });

  // ---- 4. Settled dust and the contact shadow on the floor beneath the hooves, its ring spreading outward.
  fx.shape(dustFloor, {
    name: 'ground', space: 'ground', dur: DURATION, pos: [0, 0.02],
    size: [1.8 * stature * k, 0.62 * stature * k],
    color: 'secondary', color2: 'primary', color3: 'accent',
    glow: soft ? 0.18 : 0,
    alpha: fadeOut,
    p: {
      ring: ringAt, phase: phase * TAU,
      skirt: (u) => 0.55 + 0.45 * openAt(u), contact: 1,
    },
  });

  // ---- 5. The mounted silhouette: extruded slabs standing on the floor at different depths.
  const swayPhase = TAU * (phase + 0.5 * motion);
  const swing = (u: number, rate: number, off: number): number =>
    0.04 * sway * motion * Math.sin(TAU * rate * u + swayPhase + off);
  const erode = erodeAt;
  const meshBase = {
    name: 'mount', dur: DURATION, size: S,
    color: 'secondary' as const, color2: 'secondary' as const, color3: 'accent' as const,
    rim: 0.45, emissive: soft ? 0.06 : 0.02, erode,
    fallback: 'none' as const,
  };
  // Tail trailing behind the rump, deepest layer.
  fx.mesh({
    ...meshBase,
    geometry: { kind: 'extrude', outline: TAIL, depth: 0.16 },
    pos: (u) => [S * 0.06 * swing(u, 0.5, 0.1), 0.24, S * (0.02 + 0.02 * Math.abs(swing(u, 0.5, 0.1)))],
  });
  // Legs, just forward of the tail plane.
  fx.mesh({
    ...meshBase,
    geometry: { kind: 'extrude', outline: HIND_LEGS, depth: 0.3 },
    pos: [0, 0.06, 0],
  });
  fx.mesh({
    ...meshBase,
    geometry: { kind: 'extrude', outline: FORE_LEGS, depth: 0.3 },
    pos: [0, -0.05, 0],
  });
  // Barrel, neck and head, the main slab, breathing very slightly.
  fx.mesh({
    ...meshBase,
    geometry: { kind: 'extrude', outline: BODY, depth: 0.46, bevel: 0.02 },
    pos: (u) => [0, 0, S * 0.006 * sway * motion * Math.sin(TAU * 0.45 * u + swayPhase)],
  });
  // Rider and streaming cloak, standing proud in front of the barrel.
  fx.mesh({
    ...meshBase,
    geometry: { kind: 'extrude', outline: RIDER, depth: 0.34 },
    pos: (u) => [0, -0.24, S * 0.012 * sway * motion * Math.sin(TAU * 0.5 * u + swayPhase + 0.3)],
  });

  // ---- 6. The two front dust banks at z = 0.58 and 0.78 that hide the figure, then tear apart left and right.
  const bankW = 1.15 * dustSize * k;
  const bankH = 1.25 * dustSize * k;
  for (const side of [-1, 1] as const) {
    const seed = side > 0 ? 0.37 : 0.71;
    const depth = side > 0 ? 0.78 : 0.58;
    fx.volume({
      name: 'dust', material: 'earth', fallback: dustBank, dur: dustDur,
      pos: (v) => [
        side * (0.35 * dustSize * k + 1.28 * parting * openAt(v * DUST_END) * k),
        bankH * (1.0 + 0.12 * openAt(v * DUST_END)),
        depth,
      ],
      size: [bankW, bankH],
      thickness: 0.6,
      density: flat ? 1 : (v) => bankFade(v * DUST_END) * (2.3 - 1.3 * openAt(v * DUST_END)),
      turbulence: 0.62, flow: (v) => 0.24 + 0.12 * openAt(v * DUST_END),
      color: 'core', color2: 'primary', color3: 'secondary',
      glow: soft ? 0.04 : 0, alpha: 1,
      p: {
        open: (v) => openAt(v * DUST_END), inner: side > 0 ? -1 : 1, seed,
        phase: phase * TAU + (side > 0 ? 0.5 : 0.0),
        thick: (v) => dustSize * bankFade(v * DUST_END),
      },
    });
  }

  // ---- 7. Dust motes: a volume of airborne drift, then the two gusts blown outward as the banks part.
  const moteCount = Math.max(20, Math.round(motes * fx.intensity));
  fx.field({
    name: 'motes', sprite: 'mote', count: Math.round(moteCount * 0.55 * (calm ? 0.5 : 1)),
    at: 0, emit: 1.3, life: [0.8, 1.6],
    from3d: { shape: 'box', w: 4.4 * k, h: 2.5 * k, d: 2.2 * k, at: [0, 1.3 * k, 0.1] },
    speed: [0.04, 0.35], gravity: 0.14, drag: 0.7,
    flow: { strength: 0.26 * motion, z: 0.12, scale: 0.85, scroll: 0.5 },
    size: [grain * 0.45 * k, grain * 1.05 * k],
    sizeOver: fade(0.2, 0.45),
    alpha: soft ? 0.7 : 1,
    alphaOver: keys([0, 0], [0.15, 1], [0.7, 1], [1, 0]),
    color: ['primary', 'core', 'secondary'],
    glow: soft ? 0.25 : 0,
  });
  const gustCount = Math.max(10, Math.round(moteCount * 0.45 * (calm ? 0.45 : 1)));
  for (const side of [-1, 1] as const) {
    fx.field({
      name: 'motes', sprite: 'mote', count: gustCount,
      at: 0.22, emit: 1.0, life: [0.6, 1.28],
      from3d: {
        shape: 'box', w: 0.55, h: 1.9 * dustSize, d: 1.15,
        at: [side * 0.4 * dustSize * k, 1.0 * dustSize * k, 0.35],
      },
      dir: side > 0 ? 0.16 : Math.PI - 0.16, spread: 0.95, tilt: 0.3,
      speed: [0.4 * gust, 1.55 * gust],
      drag: 1.3, gravity: 0.22, dragZ: 1.3,
      flow: { strength: 0.22 * gust * motion, z: 0.16, scale: 0.75, scroll: 0.85 },
      size: [grain * 0.5 * k, grain * 1.2 * k],
      sizeOver: fade(0.14, 0.42),
      alpha: soft ? 0.75 : 1,
      alphaOver: keys([0, 0], [0.1, 1], [0.66, 1], [1, 0]),
      color: ['core', 'primary', 'secondary'],
      glow: soft ? 0.2 : 0,
    });
  }

  // ---- 8. Foreground heat shimmer strands drifting in front of the figure at z = 0.82.
  fx.shape(shimmerVeil, {
    name: 'shimmer', dur: DURATION, pos: [0, 1.12 * stature, 0.82],
    size: [(flat ? 1.1 : 1.32) * stature, (flat ? 1.2 : 1.42) * stature],
    color: 'primary', color2: 'accent', color3: 'core',
    glow: soft ? 0.3 : 0,
    alpha: fadeOut,
    p: { width: shimmer * motion * (flat ? 0.5 : 0.9), phase: phase * TAU + 1.3, seed: 0.63 },
  });

  fx.sound('wind', { at: 0.06, pitch: 0.8, volume: 0.34 });
  fx.sound('sweep', { at: 0.22, pitch: 0.7, volume: 0.22 });
  fx.sound('shimmer', { at: 0.4, pitch: 1.05, volume: 0.14 });
}

export default defineEffect({
  id: 'nature.dust-part-mounted-silhouette',
  title: 'Dust parts reveal mounted silhouette',
  category: 'nature',
  use: 'Play on a dusty road or plain when a bank of dust parts and lifts to reveal a silhouetted rider on horseback through rising heat shimmer.',
  find: {
    en: ['dust parts revealing mounted silhouette', 'parting dust uncovers a mounted figure', 'dust cloud lifts off a silhouetted rider', 'heat shimmer and dust reveal a horse and rider', 'sand veil opens on a mounted silhouette'],
    zh: ['沙尘散开露出骑马剪影', '尘雾分开显出骑手剪影', '热浪中现出的骑士身影', '分尘见骑马剪影'],
  },
  events: ['scene.change', 'level.start', 'spawn'],
  timing: 'once', duration: DURATION,
  center: [0, 1.4], extent: 2.9, extentMax: 3.6,
  kind: 'fog', objects: ['mount'],
  needs: ['scene-image'],
  params: {
    stature: { default: 1, min: 0.78, max: 1.25, about: 'Height scale of the mounted silhouette standing in the gap.' },
    parting: { default: 1, min: 0.55, max: 1.5, about: 'How far the dust banks split apart to expose the figure.' },
    dustSize: { default: 1, min: 0.75, max: 1.35, about: 'Height and width scale of the dust banks.' },
    motes: { default: 1500, min: 600, max: 3000, about: 'Total number of dust motes drifting and blown out of the banks.' },
    grain: { default: 0.055, min: 0.035, max: 0.085, about: 'Half-size of the largest dust motes in units.' },
    gust: { default: 1, min: 0.45, max: 1.65, about: 'Speed of the gusts that blow the dust outward as the banks part.' },
    shimmer: { default: 1, min: 0.35, max: 1.6, about: 'Strength and rise of the heat shimmer over the figure.' },
    haze: { default: 1, min: 0.6, max: 1.45, about: 'Brightness of the dusty sun haze glowing behind the silhouette.' },
    sway: { default: 0.5, min: 0.08, max: 1.1, about: 'Gentle sway of the rider, tail and dust in the breeze.' },
  },
  variants: {
    harvestDawn: {
      about: 'A slow golden dawn opening, wide and lazy, with a tall figure in a warm pale haze.',
      colors: ['#ffd27a', '#c26a2a', '#fff5d6'],
      speed: 0.85,
      params: { stature: 1.1, parting: 1.3, dustSize: 1.05, gust: 0.75, shimmer: 1.25, haze: 1.2, sway: 0.4, motes: 1500 },
    },
    sandstorm: {
      about: 'A fast dense ochre dust storm whose banks tear open quickly on a wide dark rider.',
      colors: ['#ffb45e', '#a44a1c', '#ffefc4'],
      speed: 1.25,
      params: { dustSize: 1.3, parting: 1.45, gust: 1.55, shimmer: 0.65, haze: 0.75, motes: 2900, grain: 0.075, sway: 0.95 },
    },
    mirage: {
      about: 'A pale blue heat mirage: a tall rider in a tall narrow gap under strong shimmer.',
      colors: ['#9fe6ff', '#3f62c8', '#f4ffff'],
      speed: 0.9,
      params: { stature: 1.2, parting: 0.75, dustSize: 0.9, gust: 0.7, shimmer: 1.55, haze: 1.3, motes: 1200, sway: 0.3 },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
