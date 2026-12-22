import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { thermalAura, thermalPool } from '../../shapes/thermal-sphere.ts';

type Param = 'radius' | 'warm' | 'hot' | 'shimmer' | 'cycles' | 'turn' | 'motes' | 'rise' | 'pool' | 'halo';

const DURATION = 2.6;
// Pool radius in the pool shape's own uv units.
const POOL_UV = 0.82;
// Shell geometry: the unit circle's profile revolved about the up axis. All three shells share it so
// their contour levels nest exactly on the sphere.
const SPHERE_SOLID = {
  kind: 'lathe' as const,
  segments: 18,
  profile: [
    [0, -1], [0.383, -0.924], [0.707, -0.707], [0.924, -0.383], [1, 0],
    [0.924, 0.383], [0.707, 0.707], [0.383, 0.924], [0, 1],
  ] as const,
};

/** Shared builder for normal and reduced-motion plays. */
function make(fx: Fx<Param>, calm: boolean): void {
  const { radius, warm, hot, shimmer, cycles, turn, motes, rise, pool, halo } = fx.p as Record<Param, number>;
  const k = Math.sqrt(fx.intensity);
  const R = radius * k;
  // Height of the sphere centre above the floor; grows with the sphere so it never sinks at max size.
  const cy = 0.62 + 0.82 * R;
  const start = fx.rand.angle();
  const phase = fx.rand.next() * TAU;

  // Reveal by growing contours in, dissolve the map away before the end.
  const revealAt = (u: number): number => ease.outCubic(clamp01(u / 0.36));
  const outroAt = (u: number): number => ease.inCubic(clamp01((u - 0.8) / 0.16));
  const pulses = Math.max(1, Math.round(cycles));
  const amp = shimmer * (calm ? 0.3 : 1);
  const wobble = (u: number): number => {
    const env = revealAt(u) * (1 - outroAt(u));
    return amp * env * (Math.sin(TAU * pulses * u + phase) + 0.35 * Math.sin(TAU * 2 * pulses * u + phase * 1.7));
  };
  // A contour level: hidden (0.99) at the ends, open to `base` in the middle, breathing with the shimmer.
  const contour = (base: number) => (u: number): number => {
    const r = revealAt(u);
    const o = outroAt(u);
    const mid = 0.99 + (base + wobble(u) - 0.99) * r;
    return mid + (1 - mid) * o;
  };
  const turnScale = calm ? 0.3 : 1;
  const rotAt = (u: number): number => start + turn * turnScale * 0.65 * ease.inOut(u);
  // Tumble rate: the part of the turn that turns the flattened map in 2D as well.
  const spinRate = (turn * turnScale * 0.35) / DURATION;
  const grow = keys([0, 0.64], [0.1, 1.05], [0.2, 1], [1, 1]);
  const globeAlpha = keys([0, 0], [0.08, 1], [0.88, 1], [0.97, 0]);
  const shellAlpha = keys([0, 0], [0.06, 1], [0.92, 1], [1, 0]);
  const poolGrow = keys([0, 0.42], [0.2, 1.05], [0.32, 1], [1, 1]);
  const poolAlpha = keys([0, 0], [0.16, 1], [0.84, 1], [0.98, 0]);
  const auraAlpha = keys([0, 0], [0.12, 1], [0.86, 1], [0.98, 0]);
  const breatheCurve = keys([0, 0], [0.2, 1], [0.55, 0.62], [0.85, 1], [1, 0.55]);

  // 1. Heat footprint on the floor beneath the sphere.
  fx.shape(thermalPool, {
    name: 'pool', dur: DURATION, space: 'ground', pos: [0, 0],
    size: (u: number) => (R * pool / POOL_UV) * poolGrow(u),
    color: 'secondary', color2: 'accent', color3: 'core', glow: 0.55,
    alpha: poolAlpha,
    p: { phase, radius: POOL_UV, bands: 3, ripple: calm ? 0.25 : 0.65, ringSpeed: calm ? 1.2 : 3 },
  });

  // 2. Pulsing halo and heat rings about the sphere's limb.
  fx.shape(thermalAura, {
    name: 'aura', dur: DURATION, pos: [0, cy], size: R * halo,
    color: 'accent', color2: 'core', color3: 'core', glow: 0.6,
    alpha: auraAlpha,
    p: {
      phase, limb: Math.min(0.84, 1 / halo), reach: 0.98,
      breathe: (u: number) => (calm ? 0.82 + 0.1 * breatheCurve(u) : 0.68 + 0.32 * breatheCurve(u)),
    },
  });

  // 3. The sphere body: a solid globe, then the warm and hot shells that carry the contour map.
  fx.mesh({
    name: 'globe', dur: DURATION, geometry: SPHERE_SOLID, pos: [0, 0, cy],
    size: (u: number) => R * grow(u), rot: rotAt, spin: spinRate, variation: 0,
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.62, emissive: 0.3,
    alpha: globeAlpha, fallback: 'none',
  });
  fx.mesh({
    name: 'thermals', dur: DURATION, geometry: SPHERE_SOLID, pos: [0, 0, cy], size: R,
    rot: rotAt, spin: spinRate, variation: 0, erode: contour(warm),
    color: 'accent', color2: 'secondary', color3: 'core', rim: 0.3, emissive: 0.42,
    alpha: shellAlpha, fallback: 'none',
  });
  fx.mesh({
    name: 'hotspots', dur: DURATION, geometry: SPHERE_SOLID, pos: [0, 0, cy], size: R,
    rot: rotAt, spin: spinRate, variation: 0, erode: contour(hot),
    color: 'core', color2: 'accent', color3: 'core', rim: 0.3, emissive: 0.55,
    alpha: shellAlpha, fallback: 'none',
  });

  // 4. Heat flecks shed from the surface, rising on their own buoyancy.
  fx.field({
    name: 'motes', sprite: 'mote', at: 0.08, dur: 1.55,
    rate: motes * fx.intensity * (calm ? 0.5 : 1), life: [0.5, 0.95],
    from3d: { shape: 'sphere', at: [0, cy, 0], r: R * 1.03 },
    speed: [0.12 * R, 0.5 * R], gravity: -(calm ? 0.4 : 1.6) * rise, drag: 1.8,
    size: [0.034 * k, 0.078 * k], sizeOver: keys([0, 0.25], [0.7, 1], [1, 0]),
    alphaOver: keys([0, 0.3], [0.5, 1], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: 0.75,
  });

  fx.sound('shimmer', { at: 0.08, volume: 0.32, pitch: 1 });
  fx.sound('hiss', { at: 0.5, volume: 0.16, pitch: 0.85 });
}

export default defineEffect({
  id: 'light.thermal-sphere',
  title: 'Shimmering thermal sphere',
  category: 'light',
  use: 'Place on a target orb, sensor node or planet to show its surface as a shimmering false-colour thermal scan.',
  find: {
    en: ['shimmering thermal map on sphere', 'thermal map sphere', 'false colour heat map globe', 'infrared scan of a ball', 'heat contour sphere'],
    zh: ['球体热力图', '球面热成像', '闪烁热力球', '红外热像球', '球体热分布'],
  },
  events: ['ui.confirm'],
  timing: 'once',
  duration: DURATION,
  extent: 2.35,
  extentMax: 3.4,
  center: [0, 0.85],
  kind: 'glow',
  objects: ['globe'],
  elemental: true,
  params: {
    radius: { default: 0.92, min: 0.66, max: 1.12, about: 'Radius of the thermal sphere in world units.' },
    warm: { default: 0.47, min: 0.4, max: 0.51, about: 'Contour level; lower spreads the warm bands over more of the sphere.' },
    hot: { default: 0.585, min: 0.54, max: 0.62, about: 'Contour level of the white-hot cores inside the warm bands; higher makes them smaller.' },
    shimmer: { default: 0.055, min: 0, max: 0.11, about: 'How far the isotherms wobble as they shimmer; 0 leaves the map steady.' },
    cycles: { default: 2, min: 1, max: 4, about: 'Shimmer pulses across the map during the scan.' },
    turn: { default: 1.1, min: 0, max: 2.4, about: 'Radians the thermal map turns around the sphere over the scan.' },
    motes: { default: 44, min: 14, max: 80, about: 'Heat flecks shed from the surface per second.' },
    rise: { default: 0.6, min: 0.2, max: 1.1, about: 'Upward buoyancy of the heat flecks.' },
    pool: { default: 1.28, min: 0.95, max: 1.72, about: 'Radius of the heat pool on the floor relative to the sphere.' },
    halo: { default: 1.72, min: 1.45, max: 2, about: 'Reach of the halo around the sphere relative to its radius.' },
  },
  variants: {
    infrared: {
      about: 'Classic false-colour infrared: a navy globe with orange bands and white-hot cores.',
      colors: ['#0f2f7a', '#071a4a', '#ff5a22', '#fff3c2'],
      params: { warm: 0.45, hot: 0.57, shimmer: 0.075, cycles: 2 }, speed: 1.15,
    },
    whiteHot: {
      about: 'A fierce fever scan: nearly the whole sphere runs molten with pulsing white-hot cores.',
      colors: ['#7a1e12', '#3a0d12', '#ff8a1f', '#fffbe0'],
      params: { warm: 0.4, hot: 0.545, shimmer: 0.085, cycles: 3, motes: 72, rise: 1, halo: 1.92 }, speed: 1.25,
    },
    cryo: {
      about: 'A cold sweep: sparse blue contours barely drift around a frosted sphere with a few flecks.',
      colors: ['#2f8fe6', '#0b1d52', '#7df1ff', '#f0ffff'],
      params: { warm: 0.51, hot: 0.62, shimmer: 0.028, cycles: 1, turn: 0.35, motes: 16, rise: 0.3, pool: 1.05, halo: 1.48 }, speed: 0.85,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
