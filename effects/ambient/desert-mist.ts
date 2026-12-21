import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { desertPool, mistBank } from '../../shapes/ambient-desert-mist.ts';

type Params =
  | 'radius'
  | 'height'
  | 'lift'
  | 'density'
  | 'billow'
  | 'drift'
  | 'peak'
  | 'puffs'
  | 'grain';

const DURATION = 4;

/** Both the full and the reduced-motion build, so the two never drift apart. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { radius, height, lift, density, billow, drift, peak, puffs, grain } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const airy = flat ? Math.min(1, 1 / Math.sqrt(fx.look.chunk)) : 1;
  const calmK = calm ? 0.72 : 1;
  const phA = fx.rand.range(0.3, 6.3);
  const phB = fx.rand.range(0.3, 6.3);
  const phGround = fx.rand.range(0.3, 6.3);
  const swayPh = fx.rand.range(0, TAU);
  const offX = fx.rand.range(-0.06, 0.06);
  const offY = fx.rand.range(-0.04, 0.04);

  const swell = (u: number): number => (u <= peak
    ? ease.outCubic(clamp01(u / Math.max(0.05, peak)))
    : 1 - ease.smooth(clamp01((u - peak) / Math.max(0.05, 1 - peak))));
  const sway = (u: number): number => drift * 0.26 * (calm ? 0.4 : 1) * Math.sin(TAU * u + swayPh);
  const scroll = (u: number): number => drift * 1.5 * Math.sin(TAU * u + swayPh);

  // 1. Warm pool of low haze lying flat on the desert floor, breathing with the mist above it.
  fx.shape(desertPool, {
    name: 'groundHaze', space: 'ground', dur: DURATION,
    pos: [0, 0],
    size: [u => radius * 1.06 * k * (0.86 + 0.14 * swell(u)), u => radius * 0.5 * k * (0.86 + 0.14 * swell(u))],
    color: 'secondary', color2: 'primary', color3: 'accent',
    alpha: 1, glow: soft ? 0.03 : 0,
    p: {
      density: u => density * (0.7 + 0.3 * swell(u)),
      drift: u => scroll(u),
      phase: phGround,
      spread: 1,
      swirl: billow,
    },
  });

  // 2. Wide mist bank hugging the floor: a ray-marched volume in 3D hosts, the bank shape as its fallback.
  fx.volume({
    name: 'mist', material: 'steam', fallback: mistBank, dur: DURATION,
    pos: u => [(offX + sway(u) * 0.55) * k, (height * 0.46 + lift * 0.34 * swell(u) + offY) * k],
    size: [u => radius * 0.94 * k * (0.84 + 0.16 * swell(u)), u => height * 0.56 * k * (0.8 + 0.2 * swell(u))],
    thickness: 0.55,
    density: u => 1.05 + 0.55 * density * swell(u),
    turbulence: (0.55 + 0.5 * billow) * calmK,
    flow: calm ? 0.12 : 0.3 + 0.18 * billow,
    color: 'secondary', color2: 'primary', color3: 'accent',
    alpha: swell,
    glow: soft ? 0.08 : 0,
    p: {
      level: u => 0.72 + 0.08 * swell(u),
      billow: 0.82 + 0.34 * billow,
      curl: billow * calmK,
      density: u => density * (0.74 + 0.26 * swell(u)),
      drift: u => scroll(u) * 1.3,
      phase: phA,
    },
  });

  // 3. The plume that lifts off the floor at the peak and sinks back down into the bank.
  fx.volume({
    name: 'plume', material: 'steam', fallback: mistBank, dur: DURATION,
    pos: u => [(offX + 0.26 * radius + sway(u) * 0.9) * k, (height * 0.66 + lift * 0.82 * swell(u) + offY) * k],
    size: [u => radius * 0.48 * k * (0.72 + 0.28 * swell(u)), u => height * 0.58 * k * (0.78 + 0.22 * swell(u))],
    thickness: 0.82,
    density: u => 1.0 + 0.5 * density * swell(u),
    turbulence: (0.5 + 0.55 * billow) * calmK,
    flow: calm ? 0.14 : 0.35 + 0.2 * billow,
    color: 'primary', color2: 'accent', color3: 'core',
    alpha: swell,
    glow: soft ? 0.1 : 0,
    p: {
      level: u => 0.72 + 0.1 * swell(u),
      billow: 0.74 + 0.4 * billow,
      curl: billow * calmK,
      density: u => density * (0.72 + 0.28 * swell(u)),
      drift: u => scroll(u) * 0.85,
      phase: phB,
    },
  });

  // 4. Soft puffs of mist tossed up from the floor and settling back as the plume sinks.
  const wispRate = puffs * 0.26 * fx.intensity;
  fx.field({
    name: 'wisps', sprite: 'puff', material: 'steam',
    rate: wispRate,
    life: [1.6, 2.0],
    from3d: { shape: 'box', w: radius * 1.1 * k, h: 0.24 * k, d: radius * 0.5 * k, at: [0, 0.14 * height * k, 0] },
    dir: Math.PI / 2, spread: 0.45, tilt: 0.16,
    speed: [1.9 * lift + 0.15, 2.05 * lift + 0.15],
    gravity: 2.05 * lift + 0.15, drag: 0.35, dragZ: 0.35,
    size: [0.2 * airy * k, 0.42 * airy * k],
    sizeOver: keys([0, 0.4], [0.2, 1], [0.6, 1.05], [1, 0.6]),
    alpha: soft ? 0.36 : 1,
    alphaOver: keys([0, 0], [0.18, 1], [0.72, 0.75], [1, 0]),
    flow: { strength: 0.24 * calmK, scale: 0.7, scroll: 0.7, z: 0.16 },
    color: ['secondary', 'primary', 'accent'],
    glow: soft ? 0.14 : 0,
  });

  // 5. Sand grains lifted with the mist and dropped back to the floor under gravity.
  const dustRate = puffs * 0.7 * fx.intensity;
  fx.field({
    name: 'dust', sprite: 'mote', material: 'earth',
    rate: dustRate,
    life: [1.0, 2.0],
    from3d: { shape: 'box', w: radius * 1.15 * k, h: 0.14 * k, d: radius * 0.5 * k, at: [0, 0.16 * height * k, 0] },
    dir: Math.PI / 2, spread: 0.42, tilt: 0.18,
    speed: [1.9 * lift, 2.1 * lift],
    gravity: 2.1 * lift, drag: 0.3, dragZ: 0.3,
    size: [0.62 * grain * airy * k, 1.3 * grain * airy * k],
    sizeOver: keys([0, 0.6], [0.18, 1], [0.7, 0.85], [1, 0.35]),
    aspect: 1,
    alpha: soft ? 0.9 : 1,
    alphaOver: keys([0, 0], [0.12, 1], [0.74, 0.88], [1, 0]),
    flow: { strength: 0.16 * calmK, scale: 0.55, scroll: 0.8, z: 0.12 },
    color: ['core', 'primary', 'accent', 'secondary'],
    glow: soft ? 0.5 : 0,
  });

  fx.sound('wind', { loop: true, volume: 0.14, pitch: 0.68 });
}

export default defineEffect({
  id: 'ambient.desert-mist',
  title: 'Desert mist rising and falling',
  category: 'ambient',
  use: 'Place over a patch of desert floor as warm dusty mist swells up from the ground, rolls into billows, then sinks back into low haze, looping for as long as the weather holds.',
  find: {
    en: ['desert mist rising and falling', 'desert mist', 'warm dust haze rising', 'sand mist billowing up', 'dry fog over dunes', 'mist sinking back to sand'],
    zh: ['沙漠雾气升腾与沉降', '沙地薄雾升起又落下', '暖尘雾弥漫', '沙漠浮尘雾气'],
  },
  events: ['weather.fog', 'ambient.dust'],
  kind: 'fog',
  objects: [],
  timing: 'loop',
  duration: DURATION,
  release: 1,
  extent: 2.55,
  extentMax: 3.9,
  center: [0, 1],
  params: {
    radius: { default: 2.2, min: 1.6, max: 2.9, about: 'Half-width of the mist patch on the desert floor.' },
    height: { default: 1.35, min: 0.95, max: 2, about: 'Height of the standing mist banks.' },
    lift: { default: 1, min: 0.4, max: 1.55, about: 'How far the plume lifts off the floor before sinking back.' },
    density: { default: 1, min: 0.55, max: 1.55, about: 'Thickness and opacity of the mist and ground haze.' },
    billow: { default: 1, min: 0.45, max: 1.6, about: 'Depth of the rolling billows and folds.' },
    drift: { default: 0.55, min: -0.9, max: 0.9, about: 'Sideways sway of the mist and grains; negative sways left.' },
    peak: { default: 0.46, min: 0.34, max: 0.62, about: 'Point in the cycle when the mist stands highest before sinking.' },
    puffs: { default: 26, min: 8, max: 44, about: 'Soft puffs and dust grains lifted and dropped with the mist.' },
    grain: { default: 0.1, min: 0.055, max: 0.16, about: 'Size of the sand grains in the dust.' },
  },
  variants: {
    copperDusk: {
      about: 'A slow low copper mist rolls lazily and lifts higher under a dim sunset.',
      colors: ['#e88a4a', '#7a3a2e', '#ffd28a', '#fff2d0'],
      params: { height: 1.1, lift: 1.25, drift: 0.35, peak: 0.56, billow: 1.25 },
      speed: 0.8,
    },
    sandGust: {
      about: 'A fast high gust whips a tall bright mist sideways with a flurry of grains.',
      colors: ['#f0b24a', '#7a4a24', '#ffd884', '#ffeab8'],
      params: { drift: 0.9, puffs: 44, grain: 0.06, lift: 1.5, height: 1.7, billow: 1.5 },
      speed: 1.35,
    },
    paleDawn: {
      about: 'A thin tall silver mist rises slowly in pale morning light with few grains.',
      colors: ['#cfd8e0', '#5c6d82', '#f2f7ff', '#ffffff'],
      params: { density: 0.65, height: 1.85, lift: 0.95, puffs: 14, billow: 0.7 },
      speed: 0.9,
    },
    thickDust: {
      about: 'A thick low dust bank smothers the floor and barely lifts off the sand.',
      colors: ['#d99a5c', '#6b4524', '#ffcf8a', '#fff0cf'],
      params: { density: 1.5, height: 0.98, lift: 0.6, puffs: 10, grain: 0.12, billow: 1.3 },
      speed: 0.75,
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
