import { clamp01, defineEffect, ease, keys, lerp, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { teaPellicle, teaPool } from '../../shapes/tea-ribbon-scoby.ts';

type Knob = 'rise' | 'radius' | 'width' | 'viscosity' | 'sway' | 'drops' | 'bead' | 'pool';

const D = 2.6;
const H0 = 0.3;
const DRAG = 1.9;
const POOL_Y = 0.075;

/** Shared builder for the full and the reduced-motion versions. */
function make(fx: Fx<Knob>, calm: boolean): void {
  const { rise, radius, width, viscosity, sway, drops, bead, pool } = fx.p as Record<Knob, number>;
  const k = Math.sqrt(fx.intensity);
  const phase = fx.rand.next() * TAU;
  const rS = radius * k;
  const lift = rise * DRAG;
  const swayK = sway * k * (calm ? 0.35 : 1);
  const bob = calm ? 0.4 : 1;
  const poolR = pool * k;

  // Closed form of the mesh lift below, so the tea strand and the culture never separate.
  const baseH = (t: number): number => H0 + rise * (1 - Math.exp(-DRAG * t));
  const travel = (t: number): number => (1 - Math.exp(-DRAG * t)) / DRAG;
  const windX = (t: number): number => fx.look.wind * ((t - travel(t)) / DRAG);
  const stretch = (u: number): number => clamp01((baseH(u * D) - H0) / Math.max(0.001, rise));
  const tiltAt = (u: number): number => bob * (0.02 + 0.075 * stretch(u)) * Math.sin(u * D * 5.2 + phase);
  const erode = (u: number): number => ease.inOut(clamp01((u - 0.70) / 0.18));
  const fallbackFade = keys([0, 0.45], [0.08, 1], [0.72, 1], [0.86, 0], [1, 0]);

  // 1. The tea pool on the ground, growing under the lift and closing at the end.
  const poolGrow = keys([0, 0], [0.08, 0.68], [0.27, 1], [0.72, 1], [0.84, 0]);
  fx.shape(teaPool, {
    name: 'pool', space: 'ground', dur: D, pos: [0, 0],
    size: (u: number): number => poolR * poolGrow(u),
    color: 'primary', color2: 'core', color3: 'secondary', glow: 0.06,
    p: { radius: 0.86, ring: (u: number): number => 0.4 + 2.6 * u, phase, sheen: 1, wobble: 1 },
  });

  // 2. Ripple rings spreading on the pool where the culture lifts off and where drops land.
  const ripple = (at: number, spread: number, ox: number, dur: number): void => {
    fx.shape(ring, {
      name: 'ripples', space: 'ground', at, dur, pos: [ox, 0],
      size: (u: number): number => poolR * spread * 1.25
        * ease.outCubic(clamp01(u / 0.7)) * (1 - ease.inCubic(clamp01((u - 0.74) / 0.26))),
      color: 'accent', color2: 'core', glow: 0.08,
      p: { radius: 0.8, width: 0.12, bloom: 0.5 },
    });
  };
  ripple(0.06, 1.0, 0, 0.58);
  ripple(0.62, 0.64, fx.rand.range(-0.2, 0.2) * poolR, 0.58);
  ripple(0.9, 0.74, fx.rand.range(-0.2, 0.2) * poolR, 0.62);
  if (!calm) {
    ripple(1.16, 0.58, fx.rand.range(-0.2, 0.2) * poolR, 0.6);
    ripple(1.42, 0.68, fx.rand.range(-0.2, 0.2) * poolR, 0.6);
  }

  // 3. The thin tea stream hanging from the culture's underside and stretching down to the pool.
  const headY = (t: number): number => baseH(t) + 0.04;
  const taper = (s: number): number => {
    const round = Math.sqrt(clamp01(s / 0.045));
    const body = 0.62 + 0.38 * s;
    const swellD = (s - 0.14) / 0.09;
    const swell = 0.42 * Math.exp(-swellD * swellD);
    const menD = (1 - s) / 0.11;
    const meniscus = 1 + 0.24 * Math.exp(-menD * menD);
    return round * (body + swell) * meniscus;
  };
  const strand = (s: number, u: number): Vec2 => {
    const t = u * D;
    const st = stretch(u);
    const wave = swayK * Math.sin(Math.PI * s) * (
      Math.sin(3.1 * s + t * (calm ? 1.7 : 3.3) + phase) * (0.4 + 0.6 * st)
      + 0.32 * Math.sin(6.4 * s - t * 2.0 + phase * 0.7)
    );
    const x = windX(t) * s * s + wave + 0.014 * st * Math.sin(t * 7.4 + phase) * s;
    const y = lerp(POOL_Y, headY(t), s)
      - 0.03 * (1 - st) * Math.sin(Math.PI * s)
      + 0.018 * Math.sin(t * 4.6 + phase) * Math.sin(Math.PI * s) * s;
    return [x, y];
  };
  const thin = (u: number): number => 1 - 0.5 * (1 - 0.8 * viscosity) * stretch(u);
  const open = keys([0, 0.35], [0.07, 1], [0.58, 1], [0.74, 0.7], [0.86, 0]);
  const streamW = (u: number): number => width * k * thin(u) * open(u);
  const tailRise = keys([0, 0], [0.58, 0], [0.70, 0.24], [0.82, 0.78], [0.90, 1]);
  fx.ribbon({
    name: 'stream', dur: D, path: strand, width: streamW, taper, segments: 26,
    tail: tailRise, head: 1, alpha: 1, color: ['secondary', 'primary', 'accent'], glow: 0.05,
  });
  fx.ribbon({
    name: 'stream', dur: D, segments: 26, tail: tailRise, head: 1, alpha: 1,
    path: (s, u): Vec2 => {
      const p = strand(s, u);
      return [p[0] - 0.16 * width * k * thin(u) * taper(s), p[1]];
    },
    width: (u: number): number => 0.3 * streamW(u), taper: (s: number): number => taper(s) * 0.9,
    color: ['primary', 'core', 'accent'], glow: 0.14,
  });

  // 4. Beads of tea beading off the lower strand and falling into the pool (3D flight with real gravity).
  const dropCount = Math.max(1, Math.round(drops * fx.intensity));
  fx.sprites({
    name: 'drops', sprite: 'mote', at: 0.14, emit: calm ? 0.82 : 1.0, count: dropCount, life: [0.3, 0.48],
    from: { shape: 'box', w: 0.34, h: 0.5, at: [0, 0.47] },
    flight: { from3d: { shape: 'sphere', at: [0, 0.47, 0], r: 0.26 } },
    dir: -Math.PI / 2, spread: 1.25, speed: [0.15, 0.6], gravity: 5.2, drag: 0.1,
    size: [bead * k * 0.55, bead * k * 1.0], aspect: 1.2, spin: [-1.5, 1.5],
    velocityStretch: { amount: 0.3, max: 1.8 },
    sizeOver: keys([0, 0.25], [0.16, 1], [0.78, 0.92], [1, 0]),
    alphaOver: keys([0, 0], [0.1, 1], [0.82, 0.95], [1, 0]),
    color: ['core', 'primary', 'secondary'], glow: 0.2,
  });

  // 5. The lifted culture: a 3D dome pellicle with a thick rolled rim, rising out of the tea pool.
  fx.mesh({
    name: 'scoby', geometry: 'dome', dur: D, pos: [0, 0, H0], lift, drag: DRAG, variation: 0,
    rot: phase, tilt: tiltAt, size: () => rS,
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.95, emissive: 0.08, erode,
    fallback: {
      shape: teaPellicle,
      spec: {
        dur: D, pos: (u): Vec2 => [0, 0.866 * (baseH(u * D) + 0.4 * rS)], size: () => rS / 0.86,
        rot: (u): number => 0.1 * Math.sin(u * D * 5.2 + phase),
        color: 'primary', color2: 'core', color3: 'accent', alpha: fallbackFade,
        p: { rings: 1, sheen: 1 },
      },
    },
  });
  fx.mesh({
    name: 'scoby', geometry: 'ring3', dur: D, pos: [0, 0, H0], lift, drag: DRAG, variation: 0,
    rot: phase, tilt: tiltAt, size: () => rS * 1.16,
    color: 'accent', color2: 'primary', color3: 'core', rim: 1.15, emissive: 0.1,
    erode: (u): number => ease.inOut(clamp01((u - 0.71) / 0.17)),
    fallback: {
      shape: ring,
      spec: {
        dur: D, pos: (u): Vec2 => [0, 0.866 * baseH(u * D)], size: () => rS * 1.16,
        color: 'accent', color2: 'core', alpha: fallbackFade,
        p: { radius: 0.9, width: 0.12, bloom: 0.4 },
      },
    },
  });

  fx.sound('water', { at: 0.05, volume: 0.22, pitch: 1.25 });
  fx.sound('drip', { at: 0.6, volume: 0.28, pitch: 1.0 });
  fx.sound('drip', { at: 1.12, volume: 0.18, pitch: 1.24 });
}

export default defineEffect({
  id: 'liquid.tea-ribbon-scoby',
  title: 'Lifted scoby tea ribbon',
  category: 'liquid',
  use: 'Place on a tea surface when a lifted culture disc rises out of the pool, trailing a thin stretching ribbon of tea that beads and drips back down.',
  find: {
    en: ['tea ribbon trailing lifted scoby', 'thin tea stream from rising culture', 'kombucha pellicle lifting tea', 'amber tea thread stretching down', 'tea pouring from lifted disc'],
    zh: ['茶带拖尾扬起菌膜', '红茶细流拉丝', '发酵菌膜升起茶丝', '茶汤细流入池'],
  },
  events: ['spawn'],
  timing: 'once',
  duration: D,
  extent: 1.55,
  extentMax: 2.1,
  center: [0, 0.8],
  elemental: true,
  kind: 'liquid',
  objects: ['scoby'],
  params: {
    rise: { default: 1.55, min: 0.95, max: 1.95, about: 'How high the culture lifts out of the pool, in units.' },
    radius: { default: 0.48, min: 0.34, max: 0.64, about: 'Radius of the culture disc in units.' },
    width: { default: 0.3, min: 0.18, max: 0.46, about: 'Full width of the tea stream at its widest, in units.' },
    viscosity: { default: 0.55, min: 0.2, max: 1, about: 'How thick the stream stays as it stretches.' },
    sway: { default: 0.15, min: 0.03, max: 0.24, about: 'Sideways sway of the hanging stream, in units.' },
    drops: { default: 12, min: 3, max: 20, about: 'Number of tea drops that bead off the stream.' },
    bead: { default: 0.1, min: 0.065, max: 0.14, about: 'Size of each tea drop in units.' },
    pool: { default: 0.62, min: 0.45, max: 0.9, about: 'Spread of the tea pool on the ground, in units.' },
  },
  variants: {
    amber: {
      about: 'Warm amber oolong lifts a thick honeyed ribbon with generous drips.',
      colors: ['#d9822b', '#8a3c10', '#ffcf7a', '#fff3d6'],
      params: { viscosity: 0.8, width: 0.24, drops: 12, pool: 0.88, rise: 1.45 },
    },
    matcha: {
      about: 'Bright green matcha whips a thin strand into a wide pale puddle.',
      colors: ['#6fbf5a', '#235e34', '#c8f29a', '#f3ffe3'],
      params: { width: 0.19, viscosity: 0.3, drops: 14, sway: 0.15, pool: 0.9, radius: 0.44 },
    },
    black: {
      about: 'Slow dark black tea drags a heavy syrupy strand with only a few drops.',
      colors: ['#9a4a22', '#3a1b12', '#e19a5c', '#ffe3bf'],
      speed: 0.85,
      params: { rise: 1.05, viscosity: 0.95, width: 0.27, drops: 5, bead: 0.075, pool: 0.72 },
    },
    tall: {
      about: 'A tall fast lift stretches the tea into a long fine thread with tiny beads.',
      params: { rise: 1.78, width: 0.2, viscosity: 0.25, drops: 15, bead: 0.075, sway: 0.16, pool: 0.7, radius: 0.42 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
