import { defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { orbitBand } from '../../shapes/satellites-orbital-ring.ts';

type Params = 'count' | 'radius' | 'drift' | 'satelliteSize' | 'turns' | 'approach' | 'motes' | 'scatter';

const DURATION = 3.6;
// ring3's tube centreline sits at 0.96 of its outer radius; size the ring so satellites ride its centreline.
const RING_TRACK = 0.96;
// Satellite silhouette [right, up] in local units: hull, dish, antenna mast and two solar wings.
const SAT_OUTLINE: readonly (readonly [number, number])[] = [
  [-0.11, -0.26], [0.11, -0.26], [0.11, -0.20], [0.72, -0.20], [0.72, 0.20], [0.11, 0.20],
  [0.17, 0.28], [0.17, 0.34], [0.03, 0.34], [0.03, 0.52], [-0.03, 0.52], [-0.03, 0.34],
  [-0.17, 0.34], [-0.17, 0.28], [-0.11, 0.20], [-0.72, 0.20], [-0.72, -0.20], [-0.11, -0.20],
];
// One solid per satellite: the intact silhouette extruded along the orbit tangent for real thickness.
const SAT_SOLID = { kind: 'extrude', outline: SAT_OUTLINE, depth: 0.14 } as const;

const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));

/** Both versions share one builder; `calm` is the reduced-motion version with a slow, gentle drift-in. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { count, radius, drift, satelliteSize, turns, approach, motes, scatter } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const R = radius * k;
  const driftU = drift * k;
  const satSize = satelliteSize * k;
  // Orbital plane sits a little above the floor so every solid stays above the lit ground.
  const H = satSize * 0.36;
  const descent = driftU * 0.35;
  const phase = fx.rand.range(0, TAU);
  const orbitTurns = turns * (calm ? 0.22 : 1);
  const approachAt = approach;

  // Share of the drift-in phase completed at layer time u.
  const t = (u: number): number => clamp01(u / approachAt);
  // Fast approach that settles smoothly onto the orbital radius and plane.
  const settle = (u: number): number => ease.outCubic(t(u));
  // Spiral in, then keep cruising around the ring at a calm orbital rate.
  const turn = (u: number): number => phase + TAU * orbitTurns * (0.35 * u + settle(u));
  const satRadius = (u: number): number => R + driftU * (1 - settle(u));
  const lift = (u: number): number => H + descent * (1 - settle(u));
  const bank = (u: number): number => (calm ? 0.04 : 0.13) * Math.sin(Math.PI * settle(u));

  // ---- 1. Satellites: intact solid craft spiralling down from a wide outer arc into the ring formation.
  const satCount = Math.max(1, Math.round(count * fx.intensity));
  fx.mesh({
    name: 'satellites',
    geometry: SAT_SOLID,
    count: satCount,
    size: satSize,
    variation: scatter,
    radius: satRadius,
    rot: turn,
    tilt: bank,
    spin: 0,
    speed: 0,
    lift: 0,
    gravity: 0,
    pos: (u: number) => [0, 0, lift(u)] as const,
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    emissive: 0.32,
    rim: 0.7,
    alpha: keys([0, 0], [0.06, 1], [0.76, 0.95], [0.96, 0], [1, 0]),
    fallback: 'none',
  });

  // ---- 2. Orbital ring: a glowing torus in the same orbital plane, lighting up as the satellites lock in.
  const ringSize = R / RING_TRACK;
  const ringIn = (u: number): number => ease.inOut(clamp01((u - (approachAt - 0.14)) / 0.28));
  const ringOut = (u: number): number => 1 - ease.inOut(clamp01((u - 0.78) / 0.18));
  const ringAlpha = (u: number): number => 0.94 * ringIn(u) * ringOut(u);
  const ringGrow = (u: number): number => 0.82 + 0.18 * ease.outCubic(clamp01((u - (approachAt - 0.14)) / 0.3));
  const ringScale = (u: number): number => ringSize * ringGrow(u);
  const bandSpin = (u: number): number => TAU * (calm ? 0.25 : 0.9) * u;
  fx.mesh({
    name: 'orbitRing',
    geometry: 'ring3',
    size: ringScale,
    pos: [0, 0, H],
    tilt: 0,
    color: 'secondary',
    color2: 'primary',
    color3: 'core',
    emissive: 0.72,
    rim: 0.85,
    alpha: ringAlpha,
    fallback: {
      shape: orbitBand,
      spec: {
        space: 'view',
        pos: [0, 0.866 * H, 0],
        size: ringScale,
        color: 'secondary',
        color2: 'primary',
        color3: 'core',
        alpha: ringAlpha,
        glow: 0.75,
        p: { radius: RING_TRACK, width: 0.16, glow: 0.9, spin: bandSpin },
      },
    },
  });
  // A bright inner lane in the accent role, so the ring system reads as nested orbital tracks.
  const innerSize = ringSize * 0.88;
  const innerAlpha = (u: number): number => 0.95 * ringIn(u) * ringOut(u);
  fx.mesh({
    name: 'orbitRing',
    geometry: 'ring3',
    size: (u: number) => innerSize * ringGrow(u),
    pos: [0, 0, H],
    tilt: 0,
    color: 'accent',
    color2: 'secondary',
    color3: 'core',
    emissive: 0.72,
    rim: 0.8,
    alpha: innerAlpha,
    fallback: {
      shape: orbitBand,
      spec: {
        space: 'view',
        pos: [0, 0.866 * H, 0],
        size: (u: number) => innerSize * ringGrow(u),
        color: 'accent',
        color2: 'secondary',
        color3: 'core',
        alpha: innerAlpha,
        glow: 0.7,
        p: { radius: RING_TRACK, width: 0.14, glow: 0.7, spin: u => -bandSpin(u) },
      },
    },
  });

  // ---- 3. Motes: little glinting shards drifting in along the ring, a wider and faster stream than the craft.
  const moteCount = Math.max(1, Math.round(motes * fx.intensity));
  const moteSettle = (u: number): number => ease.outCubic(clamp01((u - 0.03) / approachAt));
  const moteTurn = (u: number): number => phase + 0.17 + TAU * orbitTurns * (0.55 * u + 1.12 * moteSettle(u));
  const moteRadius = (u: number): number => R + driftU * 1.02 * (1 - moteSettle(u));
  const moteLift = (u: number): number => H + driftU * 0.42 * (1 - moteSettle(u)) + 0.05 * satSize;
  fx.mesh({
    name: 'motes',
    geometry: 'shards',
    count: moteCount,
    size: 0.09 + 0.05 * satSize,
    variation: 0.2,
    radius: moteRadius,
    rot: moteTurn,
    spin: calm ? 0.25 : 1.1,
    speed: 0,
    lift: 0,
    gravity: 0,
    pos: (u: number) => [0, 0, moteLift(u)] as const,
    color: 'secondary',
    color2: 'accent',
    color3: 'core',
    emissive: 0.95,
    rim: 0.9,
    alpha: keys([0, 0], [0.08, 0.9], [0.76, 0.85], [0.95, 0], [1, 0]),
    fallback: 'none',
  });

  // ---- 4. Stardust: fine sparkling motes hanging in the 3D space around the orbital plane.
  fx.field({
    name: 'stardust',
    sprite: 'mote',
    count: Math.max(1, Math.round(90 * fx.intensity)),
    from3d: { shape: 'sphere', r: R * 1.05 },
    emit: 1.7,
    life: [0.7, 1.25],
    speed: [0.02, 0.1],
    drag: 0.6,
    spin: [-1.2, 1.2],
    size: [0.024 * k, 0.06 * k],
    sizeOver: keys([0, 0.55], [0.22, 1], [0.78, 0.8], [1, 0]),
    alphaOver: keys([0, 0], [0.14, 0.85], [0.58, 0.7], [1, 0]),
    color: ['secondary', 'accent', 'primary'],
    glow: 0.85,
  });

  fx.sound('whoosh', { volume: 0.32, pitch: 0.8 });
  fx.sound('sparkle', { at: DURATION * approachAt, volume: 0.42, pitch: 1.05 });
  fx.sound('chime', { at: DURATION * approachAt, volume: 0.28, pitch: 0.9 });
}

export default defineEffect({
  id: 'cosmic.satellites-orbital-ring',
  title: 'Satellites drift into orbital ring',
  category: 'cosmic',
  use: 'Place at the center of a star map or orbital station when a group of intact satellites spirals in and settles into a glowing ring formation.',
  find: {
    en: ['satellites drift into orbital ring', 'satellites forming orbital ring', 'intact satellite formation orbit', 'satellites spiral into ring', 'spacecraft settle into orbit'],
    zh: ['卫星漂入轨道环', '卫星组成星环', '完整卫星环绕轨道', '卫星编队入轨'],
  },
  events: ['spawn'],
  timing: 'once',
  duration: DURATION,
  extent: 2.9,
  extentMax: 3.8,
  kind: 'orbit',
  objects: ['satellites'],
  elemental: true,
  params: {
    count: { default: 7, min: 4, max: 10, about: 'Number of intact satellites that drift into the ring.' },
    radius: { default: 1.55, min: 1.2, max: 1.85, about: 'Radius of the orbital ring in units.' },
    drift: { default: 0.65, min: 0.25, max: 0.9, about: 'How far outside the ring each satellite starts before drifting in.' },
    satelliteSize: { default: 0.76, min: 0.58, max: 0.92, about: 'Size of each intact satellite.' },
    turns: { default: 1.2, min: 0.5, max: 2.0, about: 'Revolutions each satellite makes while spiralling into the ring.' },
    approach: { default: 0.58, min: 0.42, max: 0.74, about: 'Share of the play spent drifting in before the formation locks.' },
    motes: { default: 16, min: 6, max: 28, about: 'Number of glinting dust shards drifting along with the satellites.' },
    scatter: { default: 0.06, min: 0, max: 0.22, about: 'Unevenness of satellite spacing and size; 0 for a perfectly even ring.' },
  },
  variants: {
    compact: {
      about: 'Five small satellites settle into a tight, close ring.',
      colors: ['#7fe9ff', '#2c5bb8', '#c9f7ff', '#ffffff'],
      params: { count: 5, radius: 1.2, drift: 0.35, satelliteSize: 0.64, motes: 8, turns: 0.9 },
    },
    wideSwarm: {
      about: 'Ten large satellites spiral in from far out to a broad, busy ring.',
      colors: ['#ffb347', '#c2452d', '#ffe08a', '#fff6d8'],
      params: { count: 10, radius: 1.85, drift: 0.9, turns: 1.8, motes: 26, approach: 0.64 },
    },
    slowArrival: {
      about: 'A few large satellites take a long, lazy path into a wide ring.',
      colors: ['#b9a4ff', '#4b3aa6', '#e6dcff', '#ffffff'],
      speed: 0.75,
      params: { count: 6, radius: 1.7, drift: 0.88, satelliteSize: 0.9, turns: 0.7, approach: 0.72, motes: 12 },
    },
    ragged: {
      about: 'An uneven scatter of satellites washes in quickly and loosely finds the ring.',
      colors: ['#7dffb0', '#1e6b52', '#d9ffe9', '#ffffff'],
      params: { count: 9, radius: 1.85, drift: 0.75, turns: 1.9, approach: 0.42, scatter: 0.22, motes: 20 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
