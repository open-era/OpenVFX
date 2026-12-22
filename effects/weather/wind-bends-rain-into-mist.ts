import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';

type Param = 'rain' | 'gust' | 'fall' | 'streak' | 'curl' | 'mist' | 'puff' | 'drift' | 'width';

// 3 s: a whole number of drawings in both stepped themes (45 at 15 fps, 36 at 12 fps), and divisible by every
// particle layer's longest life (1.5 s, 1 s, 0.75 s, 0.5 s), so the loop closes without a jump.
const PERIOD = 3;
const RELEASE = 0.7;
// The floor of the flat view and the height the rain enters from, in effect units.
const FLOOR = -1.15;
const TOP = 2.65;
// Centre and default span of the rain curtain's top edge.
const CURTAIN_X = -1.42;
const CURTAIN_W = 2.8;
const CURTAIN_D = 1.7;

/** Shared builder for the full-motion and reduced-motion plays; `calm` slows the wind and lets the mist hang. */
function windRain(calm: boolean) {
  return function build(fx: Fx<Param>): void {
    const { rain, gust, fall, streak, curl, mist, puff, drift, width } = fx.p as Record<Param, number>;
    const soft = fx.look.edge > 0.2;
    const bend = gust * (calm ? 0.72 : 1);
    const driftNow = drift * (calm ? 0.4 : 1);
    const curlNow = curl * (calm ? 0.35 : 1);
    const phase = fx.rand.next() * Math.PI * 2;
    const lean = fx.rand.range(-0.08, 0.08);
    const close = { size: keys([0, 1], [0.34, 0], [1, 0]) };
    const curtain = CURTAIN_W * width;
    // Wind pushes the drops sideways while gravity pulls them down: with drag, each drop bends from a near
    // vertical fall over to a slanted arc downwind.
    const gx = 8.4 * bend;
    const gy = -6.8 * fall;

    // 1. Rainfall: a deep 3D cloud of drops high up. Each falls nearly straight at first, then the crosswind
    //    curves its path over toward +x. Streaks are drawn along their own velocity, so the curtain visibly bends.
    fx.sprites({
      name: 'rain', sprite: 'spark', material: 'water',
      rate: rain * fx.intensity, life: [0.6, 1],
      from: { shape: 'box', at: [CURTAIN_X, TOP], w: curtain, h: 0.34 },
      flight: { from3d: { shape: 'sphere', at: [CURTAIN_X, TOP, 0], r: curtain * 0.44 },
        tilt: 0.1, dragZ: 1.8, flowZ: 0.12 * curlNow },
      dir: -Math.PI / 2, spread: 0.1,
      speed: [2.6, 3.6],
      gravity: [gx, gy], drag: 2.5,
      wobble: { amp: 0.07 * curlNow, freq: 2.2 },
      rot: 'velocity', aspect: [5.5 * streak, 9 * streak],
      velocityStretch: { amount: 0.14, max: 2.2 },
      size: [0.038, 0.058],
      sizeOver: keys([0, 0.8], [0.72, 1], [1, 0.22]),
      alpha: soft ? 0.94 : 1,
      alphaOver: keys([0, 0], [0.07, 1], [0.68, 0.95], [1, 0]),
      color: ['core', 'primary', 'accent'],
      glow: soft ? 0.82 : 0,
      close,
    });

    // 2. The crosswind itself: fine, fast spray streaks swept left to right through the bend, sagging gently
    //    as they go, like streamlines carrying the rain off its fall.
    const gustSpeed = 3.5 + 1.2 * bend;
    fx.sprites({
      name: 'gust', sprite: 'mote',
      rate: (74 + 18 * gust) * fx.intensity, life: 0.75,
      from: { shape: 'box', at: [-1.65, 1.12 + 0.14 * Math.sin(phase)], w: 2.3, h: 1.05 },
      flight: { from3d: { shape: 'sphere', at: [-1.65, 1.12, 0.05], r: 0.85 },
        tilt: -0.05, dragZ: 1.1, flowZ: 0.1 * curlNow },
      dir: lean + 0.04, spread: 0.3,
      speed: [gustSpeed, gustSpeed + 1.8],
      gravity: [3.0 * bend, -1.1 * fall], drag: 0.7,
      wobble: { amp: 0.09 * curlNow, freq: 3.6 },
      rot: 'velocity', aspect: [6.5, 10.5],
      velocityStretch: { amount: 0.1, max: 1.9 },
      size: [0.02, 0.034],
      sizeOver: keys([0, 0.36], [0.18, 1], [0.74, 0.82], [1, 0.1]),
      alpha: soft ? 0.5 : 1,
      alphaOver: keys([0, 0], [0.12, 1], [0.68, 0.82], [1, 0]),
      color: ['accent', 'core', 'primary'],
      glow: soft ? 0.78 : 0,
      close,
    });

    // 3. Shear beads: the bend shears drops into fine bright spray where the bent rain reaches the wind band.
    fx.sprites({
      name: 'spray', sprite: 'mote',
      rate: (84 + 24 * gust) * fx.intensity, life: 0.5,
      from: { shape: 'box', at: [0.72, 0.42], w: 1.8 * width, h: 1.3 },
      flight: { from3d: { shape: 'sphere', at: [0.72, 0.42, 0], r: 0.72 * width },
        tilt: -0.12, dragZ: 1.5, flowZ: 0.16 * curlNow },
      dir: -0.3 + lean, spread: 1.15,
      speed: [0.65, 2.0],
      gravity: [1.7 * bend, -0.55 * fall], drag: 1.4,
      wobble: { amp: 0.12 * curlNow, freq: 4.4 },
      size: [0.024, 0.048],
      sizeOver: keys([0, 0.34], [0.24, 1], [1, 0.14]),
      alpha: soft ? 0.95 : 1,
      alphaOver: keys([0, 0], [0.1, 1], [0.6, 0.85], [1, 0]),
      color: ['core', 'primary', 'accent'],
      glow: soft ? 0.85 : 0,
      close,
    });

    // 4. Mist: soft puffs born downwind where the sheared rain has broken apart, swelling and drifting with
    //    the breeze in a deep 3D cloud.
    const mistA = (soft ? 0.28 : 0.2) * puff;
    const mistB = (soft ? 0.54 : 0.42) * puff;
    fx.sprites({
      name: 'mist', sprite: 'puff', material: 'steam',
      rate: mist * fx.intensity * (soft ? 1 : 0.18), life: [1, 1.5],
      from: { shape: 'box', at: [0.72, -0.06], w: 2.5 * width, h: 1.9 },
      flight: { from3d: { shape: 'sphere', at: [0.72, -0.06, 0], r: 0.95 * width },
        tilt: 0.1, dragZ: 1.2, flowZ: 0.08 * driftNow },
      dir: 0.12 + lean, spread: 0.85,
      speed: [0.16 * driftNow, 0.58 * driftNow],
      gravity: [0.8 * driftNow * (0.6 + 0.4 * bend), -0.12 * fall], drag: 0.9,
      wobble: { amp: 0.14 * driftNow * curlNow, freq: 1.7 },
      size: [mistA, mistB],
      sizeOver: keys([0, 0.4], [0.28, 0.85], [0.72, 1], [1, 1.16]),
      alpha: soft ? 0.46 : 1,
      alphaOver: keys([0, 0], [0.16, 1], [0.66, 0.88], [1, 0]),
      color: ['primary', 'accent'],
      glow: soft ? 0.18 : 0,
      close,
    });

    // 5. Low mist pooling on the ground where the downwind cloud settles, lying flat on the floor.
    const floorA = (soft ? 0.32 : 0.22) * puff;
    const floorB = (soft ? 0.58 : 0.44) * puff;
    fx.field({
      name: 'groundMist', sprite: 'puff', material: 'steam', space: 'ground',
      rate: (soft ? 48 : 14) * fx.intensity, life: [1, 1.5],
      from: { shape: 'box', at: [0.55, FLOOR + 0.32], w: 3.0 * width, h: 0.75 },
      dir: 0.02, spread: 0.5,
      speed: [0.2 * driftNow, 0.55 * driftNow],
      gravity: 0, drag: 0.7,
      flow: { strength: 0.18 * driftNow * curlNow, scale: 0.8, scroll: 0.5, z: 0.02 },
      size: [floorA, floorB],
      sizeOver: keys([0, 0.5], [0.3, 0.9], [0.75, 1], [1, 1.1]),
      alpha: soft ? 0.38 : 1,
      alphaOver: keys([0, 0], [0.2, 1], [0.7, 0.85], [1, 0]),
      color: ['primary', 'accent'],
      glow: soft ? 0.12 : 0,
      close,
    });

    fx.sound('rain', { loop: true, volume: 0.3 });
    fx.sound('wind', { loop: true, volume: 0.14, pitch: 0.85 });
  };
}

export default defineEffect({
  id: 'weather.wind-bends-rain-into-mist',
  title: 'Wind bends rain into mist',
  category: 'weather',
  use: 'Place on a patch of open ground in a crosswind to show falling rain bending sideways and breaking up into drifting mist.',
  find: {
    en: ['wind bends rainfall into mist', 'wind bends rain into mist', 'sideways wind bends the rain', 'rain blown into mist', 'gust turns falling rain to fog'],
    zh: ['风吹雨弯成雾', '风把雨吹成雾', '斜风弯雨成雾', '横风卷雨化雾', '雨被风吹散成雾'],
  },
  events: ['weather.rain', 'weather.storm', 'weather.fog'],
  timing: 'loop', duration: PERIOD, release: RELEASE,
  extent: 3.35, extentMax: 4.5, center: [0.2, 0.8],
  kind: 'drops', objects: [], elemental: true,
  params: {
    rain: { default: 220, min: 90, max: 380, about: 'Rain streaks falling per second.' },
    gust: { default: 1, min: 0.5, max: 1.45, about: 'Strength of the crosswind bending the rain sideways.' },
    fall: { default: 1, min: 0.65, max: 1.35, about: 'How fast the rain drops fall.' },
    streak: { default: 1, min: 0.55, max: 1.45, about: 'Length of each rain streak.' },
    curl: { default: 1, min: 0.45, max: 1.65, about: 'Turbulence that wavers the rain and the mist.' },
    mist: { default: 92, min: 42, max: 150, about: 'Mist puffs born per second as the rain breaks up.' },
    puff: { default: 1, min: 0.65, max: 1.4, about: 'Size of each mist puff.' },
    drift: { default: 1, min: 0.55, max: 1.55, about: 'How fast the mist drifts downwind.' },
    width: { default: 1, min: 0.7, max: 1.3, about: 'Width of the falling rain curtain.' },
  },
  variants: {
    downpour: {
      about: 'A heavy slate-blue cloudburst bends a dense curtain of rain into thick low fog.',
      colors: ['#9ad9ff', '#3568c0', '#e6f7ff'],
      params: { rain: 360, gust: 1.22, fall: 1.15, streak: 1.15, mist: 132, puff: 1.15, drift: 1.2, curl: 1.2, width: 1.12 },
      speed: 1.05,
    },
    drizzle: {
      about: 'A thin, gentle shower curves slightly in a mild breeze with only wisps of mist.',
      colors: ['#b9e4d2', '#4f8f86', '#f0fff7'],
      params: { rain: 105, gust: 0.68, fall: 0.85, streak: 0.75, mist: 55, puff: 0.82, drift: 0.68, curl: 0.62, width: 0.82 },
      speed: 0.86,
    },
    squall: {
      about: 'A violent violet squall whips the rain almost sideways and churns it into churning mist.',
      colors: ['#c7a4ff', '#5b3fa8', '#f4e9ff'],
      params: { rain: 300, gust: 1.42, fall: 1.15, streak: 1.35, mist: 146, puff: 1.28, drift: 1.45, curl: 1.55, width: 1.24 },
      speed: 1.16,
    },
    glitter: {
      about: 'Tiny pearl-gold rain drops glitter and evaporate in midair into bright drifting mist before reaching the ground.',
      colors: ['#d9f3ff', '#fff0bf', '#fffdf2'],
      glow: 1.9,
      params: { rain: 340, gust: 0.85, fall: 0.7, streak: 0.58, mist: 140, puff: 0.9, drift: 0.85, curl: 1.15, width: 1 },
      parts: { groundMist: { off: true }, rain: { size: 0.9 }, spray: { size: 1.35 }, mist: { colors: '#e6f8ff' } },
      speed: 0.9,
    },
  },
  build: windRain(false),
  reduced: windRain(true),
});
