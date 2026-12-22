import { clamp01, defineEffect, ease, fall, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import type { Vec2 } from '../../core/types.ts';
import { burst } from '../../shapes/basic.ts';
import { bellWave } from '../../shapes/golden-bike-bell-sound-wave.ts';

const bellDomeProfile: readonly Vec2[] = [
  [0, -0.565],
  [0.255, -0.565],
  [0.23, -0.45],
  [0.19, -0.31],
  [0.175, -0.26],
  [0.58, -0.26],
  [0.616, -0.225],
  [0.59, -0.17],
  [0.55, -0.05],
  [0.545, 0.1],
  [0.51, 0.25],
  [0.42, 0.39],
  [0.28, 0.495],
  [0.12, 0.552],
  [0.048, 0.565],
  [0.048, 0.64],
  [0.088, 0.68],
  [0.088, 0.73],
  [0.055, 0.78],
  [0, 0.793],
];

const bellBarOutline: readonly Vec2[] = [
  [-0.74, -0.54], [0.74, -0.54], [0.77, -0.6], [0.77, -0.68],
  [0.74, -0.74], [-0.74, -0.74], [-0.77, -0.68], [-0.77, -0.6],
];

const bellLeverOutline: readonly Vec2[] = [
  [0.18, -0.46], [0.54, -0.43], [0.7, -0.39], [0.76, -0.31],
  [0.72, -0.225], [0.6, -0.205], [0.52, -0.28], [0.5, -0.31],
  [0.18, -0.335],
];

type Param =
  | 'bellSize' | 'flick' | 'count' | 'interval' | 'maxRadius'
  | 'thickness' | 'echoes' | 'lobes' | 'glints' | 'motes';

const STRIKE = 0.075;

function ring(fx: Fx<Param>, calm: boolean) {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const side = fx.rand.sign();
  const size = p.bellSize * k;
  const flat = fx.look.solid > 0;
  const thickK = flat ? 1.45 : 1;
  const count = calm ? 2 : Math.round(p.count);
  const liftY = 0.74 * 1.14 * size;

  // Expanding golden sound fronts from the dome.
  for (let i = 0; i < count; i++) {
    const reach = p.maxRadius * k * (calm ? 0.78 - 0.17 * i : 1);
    const radius = ramp(0.14 * size, reach, ease.outCubic);
    const radiusCurve = ramp(0.14, 0.80, ease.outCubic);
    const swap = i % 2 === 1;
    const zSign = i % 2 === 0 ? 1 : -1;
    const zSpan = (0.28 + 0.18 * i) * k;
    fx.shape(bellWave, {
      name: 'waves', at: STRIKE + i * p.interval, dur: calm ? 0.76 : 0.72,
      facing: 'upright',
      size: u => radius(u) / 0.80,
      pos: u => [0, liftY + 0.07 * size, zSign * zSpan * (0.25 + 0.75 * ease.outCubic(u))],
      color: swap ? 'accent' : 'primary', color2: swap ? 'primary' : 'secondary', color3: swap ? 'secondary' : 'accent',
      glow: flat ? 0 : 0.32,
      alpha: fall(0.56),
      p: {
        radius: radiusCurve,
        width: u => Math.min(0.30, p.thickness * thickK * k * 0.80 / Math.max(radius(u), 1e-3)),
        echoes: p.echoes,
        lobes: p.lobes,
        flat: flat ? 1 : 0,
      },
    });
  }

  // Golden motes flung out with the wave front.
  fx.sprites({
    name: 'motes', sprite: 'mote', at: STRIKE,
    count: Math.max(2, Math.round(p.motes * fx.intensity * (calm ? 0.35 : 1))), emit: 0.10,
    life: [0.42, 0.80],
    from: { shape: 'ring', r: 0.42 * size, at: [0, liftY + 0.08 * size] },
    depthOffset: q => (q.r[3] - 0.5) * 1.45 * k,
    speed: [1.4 * k, 4.2 * k], drag: 2.2,
    size: [0.045, 0.09], sizeOver: fall(0.5, ease.out),
    alphaOver: fall(0.30),
    color: ['core', 'accent', 'primary'],
    glow: 0.9,
  });

  // The struck bicycle bell: handlebar mount, dome and flicking thumb lever.
  const own = fx.recoloured('bell');
  const close = fall(0.78, ease.inOut);
  const scale = (u: number) => 1.14 * size * ease.outCubic(clamp01(u / 0.035)) * close(u);
  const leverCurve = keys([0, 0], [0.05, 1], [0.075, 1], [0.25, -0.14], [0.34, 0], [1, 0]);
  const quiver = keys([0, 0], [0.055, 0], [0.065, 1], [0.46, 0], [1, 0]);
  const bellColor = own ? 'primary' : 'gold';
  const bellColor2 = own ? 'secondary' : 'gold';
  fx.mesh({
    name: 'bell', dur: 1.38,
    geometry: { kind: 'lathe', profile: bellDomeProfile, segments: 16 },
    pos: [0, 0, liftY],
    size: scale,
    tilt: u => (calm ? 0 : -quiver(u) * 0.045 * Math.sin(78 * u)),
    color: bellColor, color2: bellColor2, color3: 'core',
    rim: 0.45, emissive: 0.08, alpha: u => (scale(u) > 0 ? 1 : 0),
    fallback: 'none',
  });
  fx.mesh({
    name: 'bell', dur: 1.38,
    geometry: { kind: 'extrude', outline: bellBarOutline, depth: 0.21 },
    pos: [0, 0, liftY],
    size: scale,
    color: bellColor2, color2: bellColor, color3: 'core',
    rim: 0.36, emissive: 0.04, alpha: u => (scale(u) > 0 ? 1 : 0),
    fallback: 'none',
  });
  fx.mesh({
    name: 'bell', dur: 1.38,
    geometry: { kind: 'extrude', outline: bellLeverOutline, depth: 0.09 },
    pos: [0, 0, liftY],
    size: scale,
    tilt: u => p.flick * leverCurve(u) * 0.55,
    color: bellColor, color2: bellColor2, color3: 'core',
    rim: 0.42, emissive: 0.08, alpha: u => (scale(u) > 0 ? 1 : 0),
    fallback: 'none',
  });

  // Star glints hopping around the dome with each front.
  const glints = Math.max(1, Math.round(p.glints * (calm ? 0.5 : fx.intensity)));
  for (let i = 0; i < glints; i++) {
    const a = (i % 2 ? -1 : 1) * fx.rand.range(0.70, 1.42);
    const dx = Math.cos(a) * (i % 4 < 2 ? side : -side);
    const dy = Math.sin(a);
    const dz = (i % 2 ? -1 : 1) * 0.48;
    const distance = fx.rand.range(1.05, 1.75) * size;
    const radius = fx.rand.range(0.21, 0.34) * k;
    const travel = ramp(calm ? distance * 0.85 : size * 0.62, distance, ease.outCubic);
    fx.shape(burst, {
      name: 'glints', at: STRIKE + i / glints * 0.44, dur: 0.40,
      size: keys([0, 0], [0.22, radius], [0.90, radius], [1, 0]),
      pos: u => [dx * travel(u), liftY + 0.08 * size + dy * travel(u), dz * travel(u)],
      color: 'accent', color2: 'core', glow: 0.46,
      p: { radius: 0.68, spikes: 4, sharp: 1.3, inner: 0.32, jitter: 0 },
    });
  }

  fx.sound('tick', { at: 0.02, pitch: 1.20, volume: 0.50 });
  fx.sound('chime', { at: STRIKE, pitch: 1.36, volume: 0.85 });
  fx.sound('chime', { at: STRIKE + 0.17, pitch: 1.50, volume: 0.34 });
  fx.sound('sparkle', { at: STRIKE + 0.05, pitch: 1.10, volume: 0.22 });
}

export default defineEffect({
  id: 'energy.golden-bike-bell-sound-wave',
  title: 'Golden bike bell sound wave',
  category: 'energy',
  use: 'Ring a golden bicycle bell with a flicked thumb lever and spreading golden sound waves when an item is picked up or a rider signals.',
  find: {
    en: ['golden bike bell sound wave', 'bicycle bell ring', 'bike bell chime', 'golden bicycle bell', 'handlebar bell ripple'],
    zh: ['金色自行车铃', '单车铃铛声波', '自行车铃响', '金色车铃'],
  },
  events: ['ui.confirm', 'pickup.item', 'enemy.alert'],
  timing: 'once',
  duration: 1.38,
  center: [0, 0.84],
  extent: 2.32,
  extentMax: 3.05,
  kind: 'rings',
  objects: ['bell'],
  params: {
    bellSize: { default: 1.0, min: 0.74, max: 1.26, about: 'Size of the bicycle bell, its handlebar and mount.' },
    flick: { default: 0.42, min: 0.14, max: 0.62, about: 'How far the thumb lever swings up to strike the rim, in radians.' },
    count: { default: 3, min: 2, max: 4, about: 'Number of sound fronts expanding from the bell.' },
    interval: { default: 0.16, min: 0.09, max: 0.18, about: 'Seconds between each successive sound front.' },
    maxRadius: { default: 2.10, min: 1.70, max: 2.75, about: 'Distance the sound wave reaches.' },
    thickness: { default: 0.13, min: 0.08, max: 0.20, about: 'Thickness of the bright leading edge of each sound front.' },
    echoes: { default: 2, min: 1, max: 3, about: 'Number of thin trailing rings behind each sound front.' },
    lobes: { default: 0.05, min: 0, max: 0.24, about: 'Depth of the six gentle lobes along each sound front; 0 for a plain circle.' },
    glints: { default: 6, min: 2, max: 10, about: 'Number of star glints hopping around the bell.' },
    motes: { default: 16, min: 6, max: 34, about: 'Number of golden motes flung out with the sound wave.' },
  },
  variants: {
    mini: {
      about: 'A tiny handlebar bell with two tight, high ripples and a quick flick, for small pickups.',
      pitch: 1.42,
      params: { bellSize: 0.76, flick: 0.24, count: 2, interval: 0.10, maxRadius: 1.78, thickness: 0.11, echoes: 1, glints: 2, motes: 8 },
    },
    broadcast: {
      about: 'A large slow sweeping ring with four wide fronts and deep echoes, for a loud announcement.',
      speed: 0.78, pitch: 0.82,
      params: { bellSize: 1.22, flick: 0.60, count: 4, interval: 0.165, maxRadius: 2.72, thickness: 0.20, echoes: 3, lobes: 0.24, glints: 3, motes: 32 },
    },
    silver: {
      about: 'A cool silver chime with fine blue ripples and many small glints, for a quiet reminder.',
      colors: ['#d6e8ff', '#4d79d8', '#8df3ff'], pitch: 1.34,
      params: { bellSize: 0.86, flick: 0.28, count: 2, interval: 0.12, maxRadius: 1.90, thickness: 0.12, echoes: 2, lobes: 0.16, glints: 10, motes: 12 },
    },
    redAlert: {
      about: 'A fast red warning with a heavy flick and four tight hot fronts, for an urgent alarm.',
      colors: ['#ff462b', '#a81235', '#ffa029'], speed: 1.32, pitch: 1.18,
      params: { flick: 0.58, count: 4, interval: 0.09, maxRadius: 2.38, thickness: 0.20, glints: 8, motes: 26 },
    },
  },
  build: fx => ring(fx, false),
  reduced: fx => ring(fx, true),
});
