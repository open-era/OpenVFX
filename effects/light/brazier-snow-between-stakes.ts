import { defineEffect, ease, keys, materialPaint, materialShape, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { billow } from '../../shapes/matter.ts';
import {
  brazierFireStand,
  brazierFlame,
  brazierSnowPool,
  brazierSnowStake,
} from '../../shapes/brazier-snow-between-stakes.ts';

type Params =
  | 'stakesSpan'
  | 'stakeHeight'
  | 'brazierSize'
  | 'flameHeight'
  | 'poolRadius'
  | 'flicker'
  | 'emberRate'
  | 'snowRate'
  | 'glintRate'
  | 'drift'
  | 'smoke';

// 2 s: a whole number of drawings at 15 fps (toon) and 12 fps (pixel).
const PERIOD = 2;
const RELEASE = 1;

/** Closing curves: 1 at the stop, shrinking cleanly to nothing inside the release. */
function closeBy(span: number): (e: number) => number {
  return (e: number) => (e > span ? 0 : 1 - ease.in(e / span));
}
const closeStand = closeBy(0.62);
const closePool = closeBy(0.56);
const closeFire = closeBy(0.36);
const closeSmoke = closeBy(0.5);
const closeParticle = { size: keys([0, 1], [0.38, 0]) };

/** Builds the normal and reduced-motion (`calm`) plays from the same layers. */
function make(fx: Fx<Params>, calm: boolean): void {
  const {
    stakesSpan, stakeHeight, brazierSize, flameHeight, poolRadius,
    flicker, emberRate, snowRate, glintRate, drift, smoke,
  } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const flk = calm ? flicker * 0.28 : flicker;
  const motion = calm ? 0.55 : 1;

  // Seed-driven variation so two plays never look the same.
  const phase = fx.rand.range(0, TAU);
  const jitterL = fx.rand.range(-0.045, 0.045);
  const jitterR = fx.rand.range(-0.045, 0.045);
  const leanL = fx.rand.range(0.015, 0.045);
  const leanR = fx.rand.range(0.015, 0.045);

  // Periodic breathing and flicker wave over the loop (seamless at u = 0 and 1).
  const wave = (u: number): number => {
    if (calm) return 0.56 + 0.14 * flk * Math.sin(TAU * u + phase);
    const a = Math.sin(TAU * u + phase);
    const b = Math.sin(2 * TAU * u + phase * 1.7 + 0.6);
    return Math.max(0.05, Math.min(1, 0.52 + 0.28 * a * (0.45 + 0.55 * flicker) + 0.16 * b * flicker));
  };
  const litWave = (u: number): number => 0.55 + 0.45 * wave(u);

  const b = brazierSize * k;
  // Brazier quad: half size [0.68 b, 0.82 b] at y = 0.882 * 0.82 b so the ground line sits at uv.y = -0.882.
  const bowlRim = 1.109 * b;
  const span = stakesSpan * k;
  const H = stakeHeight * k;
  const poolW = poolRadius * 1.12 * k;
  const poolH = poolRadius * 0.62 * k;

  // Flame geometry: the foot sits in the bowl, the tip rises with flameHeight.
  const flameHalfW = 0.52 * flameHeight * b;
  const flameHalfH = 0.68 * flameHeight * b;
  const flameY = bowlRim - 0.02 * b + 0.88 * flameHalfH;
  const flameTop = flameY + flameHalfH;
  const smokeScale = 0.75 + 0.35 * smoke;

  // ---- 1. Warm firelight pool spilling across the snow between the stakes (space: 'ground')
  fx.shape(brazierSnowPool, {
    name: 'firelight', loop: true, dur: PERIOD, space: 'ground',
    pos: [0, -0.02],
    size: [poolW, poolH],
    color: 'secondary', color2: 'primary', color3: 'accent',
    glow: soft ? 0.62 : 0.06,
    p: { breath: litWave, drift, flicker: flk, glow: soft ? 0.85 : 0 },
    close: { size: closePool },
  });

  // ---- 2. Two timber stakes planted in snowdrifts on either side of the brazier (object)
  for (let i = 0; i < 2; i++) {
    const x = (i === 0 ? -1 : 1) * (span / 2) + (i === 0 ? jitterL : jitterR);
    const side = i === 0 ? 1 : -1;
    const lean = (i === 0 ? leanL : -leanR) * motion;
    fx.shape(brazierSnowStake, {
      name: 'stakes', loop: true, dur: PERIOD,
      pos: [x, 0.8 * 0.62 * H],
      rot: lean,
    size: [0.42 * H, 0.62 * H],
      color: 'secondary', color2: 'primary', color3: 'accent',
      glow: soft ? 0.26 : 0.05,
      p: { lit: litWave, side, drift, glow: soft ? 0.6 : 0 },
      close: { size: closeStand },
    });
  }

  // ---- 3. Iron tripod brazier heaped with glowing coals (object)
  fx.shape(brazierFireStand, {
    name: 'brazier', loop: true, dur: PERIOD,
    pos: [0, 0.72324 * b],
    size: [0.68 * b, 0.82 * b],
    color: 'secondary', color2: 'primary', color3: 'core',
    glow: soft ? 0.4 : 0.07,
    p: { lit: litWave, drift, glow: soft ? 0.8 : 0 },
    close: { size: closeStand },
  });

  // ---- 4. Live flame (a 3D volume, with the ordinary flame shape as its fallback) and a warm scene light
  const sway = (calm ? 0.45 : 0.65) + 0.55 * flicker;
  fx.volume({
    ...materialShape('fire'),
    name: 'fire', fallback: brazierFlame,
    loop: true, dur: PERIOD,
    pos: (u) => [
      0.018 * b * flk * Math.sin(TAU * u + phase),
      flameY + 0.014 * b * flk * Math.sin(TAU * u * 2 + phase * 1.3),
    ],
    size: [
      (u) => flameHalfW * (0.94 + 0.08 * flk * Math.sin(TAU * u + phase)),
      (u) => flameHalfH * (0.92 + 0.12 * flk * Math.sin(TAU * u + phase + 0.9)),
    ],
    glow: soft ? 0.95 : 0.2,
    thickness: 0.85, density: 1.15, turbulence: 0.85, flow: 0.55,
    p: { width: 0.55, sway: sway * 0.75, speed: 1 },
    close: { size: closeFire },
  });
  fx.light({
    name: 'fire', loop: true, dur: PERIOD,
    pos: [0, bowlRim + 0.28 * b],
    color: 'primary',
    radius: poolRadius * 2.4 + 0.8,
    intensity: (u) => 0.72 + 0.5 * litWave(u),
    close: { alpha: keys([0, 1], [0.5, 0]) },
  });

  // ---- 5. Thin smoke rising from the flame and curling away in the cold air
  fx.volume({
    ...materialShape('smoke'),
    name: 'smoke', fallback: billow,
    loop: true, dur: PERIOD,
    pos: (u) => [
      (0.16 * Math.sin(TAU * u + phase + 0.5) + 0.22 * u) * b * motion,
      bowlRim + (0.35 + 0.85 * u) * b,
    ],
    size: [
      (u) => (0.17 + 0.22 * u) * b * smokeScale,
      (u) => (0.18 + 0.24 * u) * b * smokeScale,
    ],
    thickness: 0.8,
    density: (u) => (0.5 + 0.6 * u) * (0.5 + 0.5 * smoke),
    turbulence: 0.8, flow: 0.55,
    glow: soft ? 0.34 : 0.05,
    alpha: keys([0, 0], [0.14, 0.55], [0.62, 0.32], [0.92, 0.08], [1, 0]),
    p: { age: (u) => u, light: -Math.PI / 2 + 0.15, relief: 0.8 },
    close: { size: closeSmoke },
  });

  // ---- 6. Bright embers spiralling up out of the bowl in three dimensions (from3d)
  if (emberRate > 0) {
    fx.sprites({
      name: 'embers', sprite: 'spark', color: materialPaint('embers'),
      rate: emberRate * n, life: [0.5, 1],
      from: { shape: 'disc', r: 0.15 * b, at: [0, bowlRim + 0.06 * b] },
      flight: {
        from3d: { shape: 'sphere', at: [0, bowlRim + 0.06 * b, 0], r: 0.17 * b },
        tilt: 0.42, dragZ: 1.1, flowZ: 0.20,
      },
      dir: Math.PI / 2, spread: calm ? 0.46 : 0.85,
      speed: [0.5 * b * motion, 1.85 * b * motion],
      gravity: -1.05 * b * motion,
      drag: 1.35,
      wobble: calm ? undefined : { amp: 0.10 * b * motion, freq: 2.0 },
      size: [0.024 * k, 0.052 * k],
      aspect: [1.4, 2.4], rot: 'velocity',
      sizeOver: keys([0, 0.55], [0.14, 1], [0.58, 0.72], [1, 0.05]),
      alphaOver: keys([0, 1], [0.55, 0.85], [1, 0]),
      glow: soft ? 0.9 : 0.15,
      close: closeParticle,
    });
  }

  // ---- 7. Snowflakes drifting down through the firelight between the stakes (from3d)
  if (snowRate > 0) {
    const snowTop = flameTop * 0.82 + 0.25;
    fx.sprites({
      name: 'snowfall', sprite: 'mote',
      rate: snowRate * n, life: [0.8, 1],
      from: { shape: 'box', w: span * 1.06 + 0.2, h: 0.60, at: [0, snowTop] },
      flight: {
        from3d: { shape: 'sphere', at: [0, snowTop * 0.72, 0], r: 0.55 * Math.max(1.0, span / 2) },
        tilt: 0.35, dragZ: 0.6, flowZ: 0.20,
      },
      dir: -Math.PI / 2, spread: 0.42,
      speed: [0.22 * motion, 0.58 * motion],
      gravity: 2.0, drag: 0.45,
      wobble: calm ? undefined : { amp: 0.14 * motion, freq: 1.5 },
      size: [0.022 * k, 0.042 * k],
      sizeOver: pix ? keys([0, 0.42], [0.18, 1], [0.76, 0.84], [1, 0]) : keys([0, 0.26], [0.18, 1], [0.78, 0.82], [1, 0]),
      alphaOver: flat ? undefined : keys([0, 0.14], [0.55, 0.82], [1, 0]),
      color: ['accent', 'core', 'primary'],
      glow: soft ? 0.70 : 0.08,
      close: closeParticle,
    });
  }

  // ---- 8. Snow glints sparkling over the firelit drifts (from3d)
  if (glintRate > 0) {
    fx.sprites({
      name: 'glints', sprite: 'flare',
      rate: glintRate * n, life: [0.25, 0.5],
      from: { shape: 'box', w: span * 0.94 + 0.3, h: 0.10, at: [0, 0.14] },
      flight: {
        from3d: { shape: 'sphere', at: [0, 0.14, 0], r: 0.55 * Math.max(0.9, span / 2) },
        tilt: 0.5, dragZ: 1.2, flowZ: 0.10,
      },
      dir: Math.PI / 2, spread: 0.95,
      speed: [0.12 * motion, 0.42 * motion],
      gravity: -0.75 * motion, drag: 1.3,
      size: [0.026 * k, 0.052 * k],
      sizeOver: pix ? keys([0, 0.44], [0.20, 1], [0.74, 0.78], [1, 0]) : keys([0, 0.2], [0.20, 1], [0.76, 0.78], [1, 0]),
      alphaOver: flat ? undefined : keys([0, 0.12], [0.55, 0.84], [1, 0]),
      rot: [-0.4, 0.4],
      spin: calm ? 0 : [-1.2, 1.2],
      color: ['accent', 'core', 'primary'],
      glow: soft ? 1 : 0.2,
      close: closeParticle,
    });
  }

  // ---- Audio: crackling brazier loop, a soft ignite pop, and a damped hiss when doused
  fx.sound('sparkle', { at: 0.03, pitch: 0.92, volume: 0.28 });
  fx.sound('fire', { loop: true, pitch: 0.82, volume: 0.38 });
  fx.sound('hiss', { when: 'stop', pitch: 0.86, volume: 0.34 });
}

export default defineEffect({
  id: 'light.brazier-snow-between-stakes',
  title: 'Brazier Firelight Between Snow Stakes',
  category: 'light',
  use: 'Place on a snowy clearing between two marker stakes when a lit brazier casts flickering warm firelight across the snow while embers rise and flakes drift through the glow. Stop it to douse the fire.',
  find: {
    en: ['brazier lighting snow between stakes', 'brazier between stakes', 'snow brazier firelight', 'camp brazier on snow', 'iron fire bowl between markers', 'winter brazier glow'],
    zh: ['木桩之间的火盆雪地', '雪地火盆火光', '火盆照亮雪地', '雪地中的火盆', '火盆与木桩'],
  },
  events: ['fire.burn', 'weather.snow', 'ambient.fireflies'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.25,
  center: [0, 0.8],
  extent: 1.95,
  extentMax: 3.05,
  elemental: true,
  kind: 'glow',
  objects: ['brazier', 'stakes'],
  params: {
    stakesSpan: {
      default: 2.2, min: 1.4, max: 2.8,
      about: 'Distance between the two snow stakes flanking the brazier, in world units.',
    },
    stakeHeight: {
      default: 1.35, min: 0.95, max: 1.7,
      about: 'Height of each timber stake standing above the snow.',
    },
    brazierSize: {
      default: 1, min: 0.72, max: 1.28,
      about: 'Size of the iron tripod brazier and its fire bowl.',
    },
    flameHeight: {
      default: 1, min: 0.65, max: 1.42,
      about: 'Height and breadth of the brazier flame.',
    },
    poolRadius: {
      default: 1.0, min: 0.72, max: 1.45,
      about: 'Radius of the warm firelight pool cast across the snow.',
    },
    flicker: {
      default: 0.45, min: 0.05, max: 1,
      about: 'Liveliness of the flame flicker, breathing light and ember motion.',
    },
    emberRate: {
      default: 18, min: 0, max: 40,
      about: 'Embers rising from the coals per second; 0 for none.',
    },
    snowRate: {
      default: 38, min: 0, max: 70,
      about: 'Snowflakes drifting through the firelight per second; 0 for none.',
    },
    glintRate: {
      default: 14, min: 0, max: 30,
      about: 'Snow glints sparkling over the lit drifts per second; 0 for none.',
    },
    drift: {
      default: 1, min: 0.25, max: 1.8,
      about: 'Boldness of the snow drifts and mounds banked around the brazier and stakes.',
    },
    smoke: {
      default: 0.55, min: 0.15, max: 1,
      about: 'Thickness and opacity of the thin smoke rising from the flame.',
    },
  },
  variants: {
    compactBrazier: {
      about: 'A small brazier burning low between close-set stakes with gentle snow.',
      scale: 0.8,
      colors: ['#ffb13b', '#4a2b36', '#ffe9a0'],
      params: {
        stakesSpan: 1.55, stakeHeight: 1.0, brazierSize: 0.78, flameHeight: 0.72,
        poolRadius: 0.76, flicker: 0.3, emberRate: 10, snowRate: 20, glintRate: 8,
      },
    },
    blizzardBrazier: {
      about: 'A brisk orange fire braving a heavy blizzard between tall stakes.',
      colors: ['#ff6a2a', '#2b3355', '#ffd46b'],
      speed: 1.12,
      params: {
        stakesSpan: 2.8, stakeHeight: 1.62, brazierSize: 1.12, flameHeight: 1.28,
        poolRadius: 1.4, flicker: 0.92, emberRate: 38, snowRate: 58, glintRate: 22, drift: 1.6,
      },
    },
    frostfireBrazier: {
      about: 'A cold cyan fire burning quietly in deep snow with no smoke.',
      colors: ['#45d9ff', '#1b3a6a', '#dcfbff'],
      speed: 0.9,
      params: {
        brazierSize: 1.02, flameHeight: 1.12, poolRadius: 1.28, flicker: 0.18,
        emberRate: 16, snowRate: 38, glintRate: 22, drift: 1.35, smoke: 0.15,
      },
      parts: { smoke: { off: true } },
    },
    flareUp: {
      about: 'A tall bright flare with a wide pool of light and hardly any snowfall.',
      colors: ['#ffd34d', '#7a2d12', '#fff4c8'],
      speed: 1.25,
      params: {
        brazierSize: 1.06, flameHeight: 1.42, poolRadius: 1.42, flicker: 0.9,
        emberRate: 40, snowRate: 8, glintRate: 18, smoke: 0.3,
      },
      parts: { smoke: { off: true } },
    },
    quietEmbers: {
      about: 'A slow banked fire glowing low and steady between wide stakes.',
      colors: ['#ff9a3c', '#3e2a2a', '#ffdca0'],
      speed: 0.72,
      brightness: 0.92,
      params: {
        stakesSpan: 2.6, stakeHeight: 1.48, brazierSize: 0.9, flameHeight: 0.74,
        poolRadius: 1.0, flicker: 0.1, emberRate: 7, snowRate: 14, glintRate: 5, drift: 1.45, smoke: 0.85,
      },
    },
    openHearth: {
      about: 'A lone brazier glowing on open snow with violet-pink flames and no stakes.',
      colors: ['#ff4f9a', '#3a1d5c', '#ffe0f0'],
      params: {
        stakesSpan: 1.6, brazierSize: 1.1, flameHeight: 1.22, poolRadius: 1.3,
        flicker: 0.55, emberRate: 26, snowRate: 26, glintRate: 16,
      },
      parts: { stakes: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
