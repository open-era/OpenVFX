import { defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';
import { solarBarrier } from '../../shapes/solar-barrier.ts';

type Params =
  | 'radius'
  | 'amplitude'
  | 'travelSpeed'
  | 'wrinkleFreq'
  | 'count'
  | 'windSpeed'
  | 'spread'
  | 'reflection';

/** Shared builder for the normal and calm reduced-motion plays. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { radius, amplitude, travelSpeed, wrinkleFreq, count, windSpeed, spread, reflection } =
    fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const R = radius * k;
  const H = R;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const playSeed = fx.rand.next();
  const calmK = calm ? 0.35 : 1;
  const streamK = calm ? 0.55 : 1;

  // Pressure phase of the bow: the barrier flexes and the reflection bands slide with the gusts.
  const gust = (u: number, lag = 0): number => Math.sin(TAU * u + playSeed * TAU + lag);
  const bowCurve = (u: number): number => amplitude * (1.0 + 0.5 * calmK * gust(u));
  const faceX = R * (0.5 + 0.45 * amplitude);

  // ---- 1. Reflective barrier: 3D dome shell stood upright, rim hoop, and the bowing reflective face.
  fx.mesh({
    name: 'barrier', geometry: 'dome', pos: [-R * 0.5, 0, H],
    size: u => R * (1 + 0.035 * amplitude * calmK * gust(u)),
    tilt: u => -Math.PI / 2 + 0.055 * amplitude * calmK * gust(u, 0.6),
    rot: u => 0.05 * amplitude * calmK * gust(u, 1.1),
    color: 'primary', color2: 'secondary', color3: 'core',
    rim: 0.55 + 0.4 * reflection, emissive: 0.28 + 0.42 * reflection,
    close: { size: u => Math.max(0, 1 - u * 1.35) },
    fallback: {
      shape: ring,
      spec: {
        name: 'barrier', pos: [-R * 0.5, H], size: R * 1.05,
        color: 'primary', color2: 'core', glow: soft ? 0.8 : 0.15,
        alpha: keys([0, 1], [0.78, 1], [1, 0]),
        p: { radius: u => 0.86 + 0.05 * bowCurve(u), width: 0.12, bloom: 1 },
      },
    },
  });
  fx.shape(solarBarrier, {
    name: 'barrier', pos: [0, H], size: 1.6 * R,
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: soft ? 0.55 : 0.12,
    p: {
      bow: bowCurve,
      wrinkle: wrinkleFreq,
      travel: travelSpeed * (calm ? 0.35 : 1),
      phase: playSeed,
      solid: flat ? 1 : 0,
    },
    close: { size: u => Math.max(0, 1 - u * 1.35) },
  });

  // ---- 2. Solar wind: a 3D sheet of particles streaming in from the right across the scene depth.
  const v = windSpeed * k * streamK;
  fx.field({
    name: 'solarWind', sprite: 'mote',
    rate: Math.max(2, count * 5 * fx.intensity * streamK), life: [0.25, 0.5],
    from3d: { shape: 'box', w: 0.4, h: 1.15 * R, d: 1.15 * R, at: [R * 2.1, H, 0] },
    dir: Math.PI, spread, speed: [v * 0.85, v * 1.2], drag: 0.15,
    size: [0.055 * k, 0.115 * k], aspect: [2, 3.8], rot: 'velocity',
    color: ['core', 'accent', 'primary', 'secondary'],
    alphaOver: fade(0.06, 0.4), sizeOver: fall(0.35), glow: 0.95,
    close: { size: u => Math.max(0, 1 - u * 1.5) },
  });

  // ---- 3. Reflected particles: bright glints bouncing off the windward face in 3D.
  fx.field({
    name: 'reflected', sprite: 'spark',
    rate: Math.max(2, count * 1.3 * reflection * fx.intensity * streamK), life: [0.25, 0.5],
    from3d: { shape: 'sphere', r: 0.25 * R, at: [faceX * 0.92, H, 0] },
    dir: 0, spread: 1.45, tilt: 0.2, speed: [1.4 * k, 3.2 * k], drag: 1.6,
    size: [0.05 * k, 0.105 * k], aspect: [1.6, 2.8], rot: 'velocity',
    color: ['core', 'accent', 'primary', 'secondary'],
    alphaOver: fade(0.06, 0.45), sizeOver: fall(0.4), glow: 1,
    close: { size: u => Math.max(0, 1 - u * 1.5) },
  });

  // ---- 4. Pressure ripples spreading over the barrier face where the wind strikes.
  for (const [at, dur] of [[0, 1], [2 / 3, 2 / 3]] as const) {
    fx.shape(ring, {
      name: 'ripple', at, dur, pos: [faceX * 0.78, H], size: R * (1.16 + 0.12 * amplitude),
      color: 'accent', color2: 'core', glow: soft ? 0.85 : 0.2,
      alpha: keys([0, 0], [0.15, 1], [0.7, 0.9], [0.95, 0]),
      p: { radius: ramp(0.2, 0.8, ease.outCubic), width: ramp(0.18, 0.03, ease.out), bloom: 0.8 },
      close: { size: u => Math.max(0, 1 - u * 1.4) },
    });
  }

  // ---- 5. Reflective glints twinkling along the curved front rim of the barrier.
  fx.sprites({
    name: 'glints', sprite: 'flare',
    rate: Math.max(2, 12 * reflection * fx.intensity * (calm ? 0.6 : 1)), life: [0.25, 0.5],
    from: { shape: 'arc', r: R * 0.9, a0: -1.12 + playSeed * 0.22, a1: 1.12 + playSeed * 0.16, at: [-R * 0.16, H] },
    speed: 0, size: [0.055 * k, 0.11 * k], aspect: [1, 1], rot: [0, Math.PI], spin: [-2, 2],
    color: ['core', 'accent', 'primary'],
    alphaOver: fade(0.1, 0.55), sizeOver: fall(0.45), glow: 1,
    close: { size: u => Math.max(0, 1 - u * 1.5) },
  });

  // ---- 6. Reflected light pooling on the floor under the barrier base.
  fx.shape(disc, {
    name: 'reflection', space: 'ground', pos: [0, 0.05], size: [R * 1.35, R * 0.62],
    color: 'secondary', color2: 'primary', glow: soft ? 0.3 : 0.08,
    alpha: 0.45,
    p: { radius: 0.86, hole: -0.1, bloom: 0.5 },
    close: { size: u => Math.max(0, 1 - u * 1.35) },
  });

  fx.sound('whoosh', { loop: true, volume: 0.34, pitch: 1.2 });
  fx.sound('shimmer', { loop: true, volume: 0.22 });
  fx.sound('shield', { when: 'stop', volume: 0.55 });
}

export default defineEffect({
  id: 'shield.solar-wind-barrier',
  title: 'Solar wind barrier',
  category: 'shield',
  use: 'Place a standing reflective barrier between a character and an incoming stream of solar wind so it bows and sheds bright particles.',
  find: {
    en: ['solar wind barrier', 'reflective shield bowing', 'solar particle barrier', 'sun wind deflector', 'curved mirror shield', 'solar storm ward'],
    zh: ['太阳风护盾', '反射屏障', '太阳粒子流阻挡', '曲面反射护罩', '太阳风屏障', '反光护壁'],
  },
  events: ['shield.on', 'buff.defense'],
  timing: 'sustained',
  duration: 2,
  release: 0.5,
  extent: 2.4,
  extentMax: 3.6,
  center: [0.5, 1.0],
  kind: 'deform',
  objects: [],
  elemental: true,
  params: {
    radius: { default: 1, min: 0.7, max: 1.3, about: 'Radius of the barrier dome in effect units.' },
    amplitude: { default: 0.75, min: 0.2, max: 1.2, about: 'How deep the barrier bows under the solar stream.' },
    travelSpeed: { default: 1.2, min: 0.4, max: 2.4, about: 'Speed of the bow ripple and reflection bands across the face.' },
    wrinkleFreq: { default: 4, min: 2, max: 7, about: 'Number of reflection bands and pressure ripples across the barrier.' },
    count: { default: 46, min: 16, max: 100, about: 'Solar particles streaming in each second.' },
    windSpeed: { default: 3.5, min: 2, max: 6, about: 'Speed of the incoming solar wind in units per second.' },
    spread: { default: 0.2, min: 0.08, max: 0.4, about: 'Cone width of the incoming solar stream in radians.' },
    reflection: { default: 0.72, min: 0.2, max: 1, about: 'Strength of the reflected glints and bounce off the face.' },
  },
  variants: {
    stormSurge: {
      about: 'A heavier solar storm presses hard, bowing the barrier deep with dense hot particles.',
      colors: ['#ffb347', '#c2410c', '#ff3b30', '#fff4c2'],
      params: { amplitude: 1.15, count: 90, windSpeed: 5.2, spread: 0.34, reflection: 0.95 },
    },
    calmGlaze: {
      about: 'A gentle, slow solar breeze barely ripples the mirror-smooth barrier.',
      params: { amplitude: 0.3, count: 26, windSpeed: 2.4, travelSpeed: 0.7, reflection: 0.45 },
      speed: 0.85,
    },
    supernovaFlare: {
      about: 'An erupting flare throws a violent bright stream that makes the barrier shimmer and flare.',
      colors: ['#ffd36b', '#ff6a1f', '#fffbe0', '#fff3a8'],
      params: { count: 95, windSpeed: 5.6, spread: 0.36, amplitude: 1.0, wrinkleFreq: 7 },
      intensity: 1.15,
    },
    eclipse: {
      about: 'A dark eclipse barrier glows cold violet while a sparse cool wind streams past.',
      colors: ['#7a5cff', '#2a1b6e', '#d9c8ff', '#ffffff'],
      params: { count: 38, windSpeed: 3, reflection: 0.85, wrinkleFreq: 5 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
