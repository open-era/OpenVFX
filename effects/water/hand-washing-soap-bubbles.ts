import { bump, clamp01, defineEffect, ease, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import {
  basinRipple,
  faucetSpout,
  morningSunbeam,
  porcelainBasin,
} from '../../shapes/water-hand-washing-soap-bubbles.ts';

type Params =
  | 'steamDensity'
  | 'waterWarmth'
  | 'lightGain'
  | 'basinSize'
  | 'steamHeight'
  | 'flowRate'
  | 'bubbleCount'
  | 'rippleCount';

function make(fx: Fx<Params>, calm: boolean): void {
  const B = fx.p.basinSize;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const steamDensity = fx.p.steamDensity;
  const waterWarmth = fx.p.waterWarmth;
  const lightGain = fx.p.lightGain;
  const steamH = fx.p.steamHeight;
  const flowRate = fx.p.flowRate;
  const ripples = Math.round(fx.p.rippleCount);
  const big = B / 1.28;

  const phase = fx.rand.next();
  const sunAngle = 0.88 + (fx.rand.next() - 0.5) * 0.22;

  // Shared architectural coordinates so spout, stream, water surface, ripples, steam, and rim glint align cleanly.
  const basinY = -0.38 * B * k;
  const basinQuad = 1.12 * B * k;
  const pourX = -0.11 * B * k;
  const pourY = basinY + 0.16 * basinQuad;

  const spoutSize = 0.46 * B * k;
  const spoutX = -0.35 * B * k;
  const spoutY = 0.26 * B * k;
  const tipX = spoutX + 0.38 * spoutSize;
  const tipY = spoutY - 0.14 * spoutSize;

  // Water fills during the first half, warms, then gently cools toward the end while the rim glaze glints.
  const fillCurve = (u: number): number => ease.outCubic(clamp01(u / 0.48));
  const coolWarmth = (u: number): number =>
    waterWarmth * keys([0, 0.55], [0.22, 1.0], [0.58, 0.92], [0.88, 0.45], [1, 0.25])(u);
  const glintSweep = (u: number): number => ease.inOut(clamp01((u - 0.12) / 0.72));

  // 1. 3/4-view porcelain washbasin with rising warm rippling water and sweeping rim glaze glint.
  fx.shape(porcelainBasin, {
    name: 'basin',
    dur: 1.78,
    pos: [0, basinY],
    size: flat
      ? (u) => basinQuad * keys([0, 0.18], [0.1, 1], [0.8, 1], [0.92, 0])(u)
      : (u) => basinQuad * (0.9 + 0.1 * ease.outCubic(clamp01(u / 0.14)) - 0.05 * ease.in(clamp01((u - 0.82) / 0.18))),
    color: 'secondary',
    color2: 'primary',
    color3: 'core',
    alpha: flat
      ? keys([0, 1], [0.91, 1], [0.93, 0])
      : keys([0, 0], [0.09, 1], [0.78, 1], [0.94, 0]),
    glow: flat ? 0.12 : 0.35,
    p: {
      fill: fillCurve,
      warmth: coolWarmth,
      glintPos: calm ? 0.55 : glintSweep,
      lightGain,
      ripples,
      solid: flat ? 1 : 0,
      chunk,
      phase,
    },
  });

  // 2. Curved faucet spout + arched warm tap stream pouring into the basin water.
  fx.shape(faucetSpout, {
    name: 'tapStream',
    dur: 1.72,
    pos: [spoutX, spoutY],
    size: flat
      ? (u) => spoutSize * keys([0, 0.15], [0.1, 1], [0.78, 1], [0.91, 0])(u)
      : (u) => spoutSize * (0.92 + 0.08 * ease.out(clamp01(u / 0.14))),
    color: 'secondary',
    color2: 'accent',
    color3: 'core',
    alpha: flat
      ? keys([0, 1], [0.9, 1], [0.92, 0])
      : keys([0, 0], [0.09, 1], [0.78, 1], [0.93, 0]),
    glow: flat ? 0.15 : 0.35,
    p: {
      solid: flat ? 1 : 0,
      chunk,
      lightGain,
    },
  });

  const streamW = (flat ? 0.14 : 0.115) * (0.55 + 0.45 * flowRate) * big * k;
  fx.ribbon({
    name: 'tapStream',
    at: 0.04,
    dur: 1.16,
    segments: 16,
    path: (s, u) => {
      // Smooth parabolic arc from faucet nozzle tip down into the warm basin water.
      const sway = calm ? 0 : Math.sin(u * TAU * 2.2 + s * 4.5) * 0.018 * B * k * s;
      const x = tipX + (pourX - tipX) * (s * s * 0.75 + s * 0.25) + sway;
      const y = tipY + (pourY - tipY) * (0.25 * s + 0.75 * s * s);
      return [x, y];
    },
    head: keys([0, 0.05], [0.14, 1], [0.85, 1], [1, 1]),
    tail: keys([0, 0], [0.68, 0], [0.94, 1], [1, 1]),
    width: (u) => streamW * keys([0, 0.25], [0.14, 1], [0.68, 0.92], [0.94, 0])(u),
    taper: (s) => 0.75 + 0.45 * Math.sin(s * Math.PI),
    color: ['core', 'primary', 'accent'],
    alpha: flat ? 1 : keys([0, 0], [0.1, 0.95], [0.76, 0.9], [0.94, 0]),
    glow: flat ? 0.25 : 0.88,
  });

  // 3. Expanding elliptical warm water ripples spreading across the oval basin surface.
  const rippleQuad = 0.84 * B * k;
  const rippleTotal = Math.min(3, Math.max(1, Math.round(ripples * 0.55)));
  for (let i = 0; i < rippleTotal; i += 1) {
    fx.shape(basinRipple, {
      name: 'waterRipples',
      at: 0.14 + i * 0.24,
      dur: 1.02,
      pos: [pourX, pourY],
      size: rippleQuad,
      color: 'accent',
      color2: 'core',
      color3: 'primary',
      alpha: flat
        ? keys([0, 1], [0.88, 1], [0.92, 0])
        : keys([0, 0], [0.14, 0.92], [0.68, 0.75], [0.93, 0]),
      glow: flat ? 0.2 : 0.75,
      p: {
        radius: ramp(0.14, 0.86, ease.outCubic),
        width: (u) => ((flat ? 0.105 : 0.085) * (0.7 + 0.3 * flowRate)) * keys([0, 0.3], [0.22, 1], [0.7, 0.55], [0.9, 0])(u),
        aspect: 0.36,
        solid: flat ? 1 : 0,
        lightGain,
      },
    });
  }

  // 4. Slanted morning window sunbeam falling across the steam and catching a soft glint on the porcelain rim glaze.
  const lightScale = 0.82 + 0.24 * lightGain;
  const lightQuad = 1.06 * B * lightScale * k;
  const lightX = 0.56 * B * k;
  const lightY = 0.34 * B * k;
  fx.shape(morningSunbeam, {
    name: 'morningLight',
    at: 0.08,
    dur: 1.66,
    pos: [lightX, lightY],
    size: flat
      ? (u) => lightQuad * keys([0, 0], [0.14, 1], [0.76, 1], [0.89, 0])(u)
      : (u) => lightQuad * (0.9 + 0.1 * ease.out(clamp01(u / 0.22))),
    color: 'accent',
    color2: 'primary',
    color3: 'core',
    alpha: flat
      ? keys([0, 1], [0.88, 1], [0.9, 0])
      : keys([0, 0], [0.16, 0.85], [0.72, 0.9], [0.93, 0]),
    glow: flat ? 0.22 : 0.85,
    p: {
      angle: sunAngle,
      gain: (u) => lightGain * keys([0, 0.45], [0.25, 1], [0.74, 1.05], [0.95, 0.3])(u),
      spread: 0.44 + 0.14 * clamp01((lightGain - 0.3) / 1.7),
      glint: (u) => lightGain * keys([0, 0], [0.28, 0.35], [0.62, 1.15], [0.82, 0.85], [0.94, 0])(u),
      solid: flat ? 1 : 0,
      shimmer: calm ? 0 : (u) => u * TAU * 0.75,
    },
  });
  fx.light({
    name: 'morningLight',
    at: 0.08,
    dur: 1.66,
    pos: [lightX, lightY],
    color: 'primary',
    intensity: (u) => (0.45 + 0.85 * lightGain) * keys([0, 0], [0.2, 1], [0.74, 0.9], [0.95, 0])(u),
    radius: B * 2.3 * lightScale,
  });

  // 5. Thin curls of steam lifting off the warm surface and thinning cleanly as the water cools.
  const curlBaseW = (flat ? 0.165 : 0.185) * (0.45 + 0.55 * steamDensity) * Math.sqrt(big) * k;
  const climbH = steamH * (0.76 + 0.26 * clamp01((waterWarmth - 0.3) / 1.7)) * k;
  for (let i = 0; i < 3; i += 1) {
    const xStart = (-0.30 + i * 0.30 + (fx.rand.next() - 0.5) * 0.08) * B * k;
    const swaySign = i === 1 ? -1 : 1;
    const curlAmp = (calm ? 0.07 : 0.20 + i * 0.04) * B * k;
    const hScale = i === 1 ? 1.12 : 0.9;
    fx.ribbon({
      name: 'steamCurl',
      at: 0.14 + i * 0.09,
      dur: 1.38 - i * 0.06,
      segments: 24,
      path: (s, u) => {
        const lift = s * climbH * hScale * (0.62 + 0.38 * ease.out(u));
        const wave = Math.sin(s * TAU * 1.15 - (calm ? 0 : u * TAU * 1.1) + i * 1.9 + phase * TAU);
        const driftX = (0.16 * s + swaySign * wave * (0.35 + 0.65 * s)) * curlAmp;
        return [xStart + driftX, pourY + 0.04 * B * k + lift];
      },
      head: keys([0, 0.12], [0.22, 0.9], [0.54, 1], [0.93, 1]),
      tail: keys([0, 0], [0.48, 0.04], [0.76, 0.52], [0.93, 1]),
      // Thickest while the water is warmest, then visibly thins away as the water cools.
      width: (u) => curlBaseW * (i === 1 ? 1.14 : 0.9) * keys([0, 0], [0.18, 1], [0.54, 0.86], [0.8, 0.34], [0.92, 0])(u),
      taper: (s) => Math.sin(s * Math.PI) ** 0.68 * (1 - 0.28 * s),
      color: i === 1 ? ['primary', 'accent', 'core'] : ['accent', 'primary', 'core'],
      alpha: flat ? 1 : keys([0, 0], [0.16, 0.84], [0.58, 0.72], [0.92, 0]),
      glow: flat ? 0.2 : 0.76,
    });
  }
  // Buoyant warm steam wisps lifting off the basin (real negative gravity so gravity/wind move them).
  fx.sprites({
    name: 'steamCurl',
    at: 0.16,
    emit: 0.78,
    sprite: 'puff',
    count: Math.max(4, Math.round(14 * steamDensity)) * fx.intensity,
    life: [0.34, 0.6],
    from: { shape: 'line', from: [-0.45 * B * k, pourY], to: [0.45 * B * k, pourY] },
    dir: Math.PI * 0.5,
    spread: 0.48,
    speed: [0.32 * big, 0.72 * big],
    gravity: -2.4 * (0.6 + 0.4 * waterWarmth),
    drag: 1.6,
    wobble: calm ? undefined : { amp: 0.12 * big, freq: 3.6 },
    size: [0.095 * big * (0.7 + 0.3 * steamDensity), 0.18 * big * (0.7 + 0.3 * steamDensity)],
    sizeOver: bump(0.36),
    alphaOver: flat ? undefined : bump(0.34),
    color: ['accent', 'primary', 'secondary'],
    glow: flat ? 0.2 : 0.68,
  });

  // 6. Floating soap bubbles (buoyant negative gravity) & warm tap splash droplets (real downward gravity).
  if (fx.p.bubbleCount >= 1) {
    const count = fx.p.bubbleCount * fx.intensity;
    fx.sprites({
      name: 'soapBubbles',
      at: 0.15,
      emit: 0.78,
      sprite: 'ring',
      count: count * 0.55,
      life: [0.34, 0.62],
      from: { shape: 'line', from: [-0.46 * B * k, pourY], to: [0.46 * B * k, pourY + 0.08 * B * k] },
      dir: Math.PI * 0.5,
      spread: 0.72,
      speed: [0.42 * big, 0.88 * big],
      gravity: -2.1 * (0.65 + 0.35 * waterWarmth),
      drag: 1.5,
      wobble: calm ? undefined : { amp: 0.14 * big, freq: 4.5 },
      size: [0.09 * big, 0.17 * big],
      sizeOver: bump(0.38),
      alphaOver: flat ? undefined : bump(0.38),
      color: ['accent', 'core', 'primary'],
      glow: flat ? 0.3 : 0.92,
    });
    // Warm tap splash droplets arcing up off the stream entry point and falling under real gravity (catches floor!).
    fx.sprites({
      name: 'soapBubbles',
      at: 0.1,
      emit: 0.74,
      sprite: 'drop',
      count: count * 0.45,
      life: [0.28, 0.56],
      from: { shape: 'point', at: [pourX, pourY + 0.04 * B * k] },
      dir: Math.PI * 0.5,
      spread: 1.55,
      speed: [0.9 * big * (0.7 + 0.3 * flowRate), 2.05 * big * (0.7 + 0.3 * flowRate)],
      gravity: 5.4,
      drag: 1.5,
      size: [0.06 * big, 0.105 * big],
      aspect: pixel ? [1.1, 1.5] : [1.4, 2.2],
      sizeOver: fall(0.32),
      alphaOver: flat ? undefined : fall(0.42),
      color: ['core', 'primary', 'accent'],
      glow: flat ? 0.25 : 0.88,
    });
  }

  // Gentle sink-side audio & subtle water-pour feel.
  fx.sound('rain', { at: 0.04, pitch: 0.92 + 0.18 * clamp01((flowRate - 0.35) / 1.65), volume: 0.44 });
  fx.sound('pop', { at: 0.52, pitch: 1.18, volume: 0.34 });
  fx.sound('sparkle', { at: 0.96, pitch: 1.24, volume: 0.36 });
  if (!calm) {
    fx.feel({ at: 0.1, shake: 0.025, zoom: 0.01 });
  }
}

export default defineEffect({
  id: 'water.hand-washing-soap-bubbles',
  title: 'Hand Washing Soap Bubbles',
  category: 'water',
  kind: 'bubbles',
  objects: ['basin'],
  use: 'Warm tap water runs into a glazed porcelain washbasin, sending up thin curls of morning-lit steam and soap bubbles before the water cools and the rim catches a soft glint.',
  find: {
    en: [
      'hand washing soap bubbles',
      'washbasin steam',
      'warm water sink',
      'porcelain basin',
      'morning steam',
      'soap bubbles',
      'tap water',
      'rim glint',
    ],
    zh: ['洗手肥皂泡', '洗手盆蒸汽', '温水盆', '瓷盆水汽', '晨光水波', '肥皂泡泡'],
  },
  events: ['water.splash'],
  timing: 'once',
  duration: 1.9,
  center: [0, 0.22],
  extent: 2.15,
  // At max basinSize (1.75), steamHeight (2.2), lightGain (2) and flowRate (2), steam, sunbeam and bubbles stay inside 3.65 units.
  extentMax: 3.65,
  elemental: true,
  source: 'hand-washing-soap-bubbles/handwash-basin-steam-wake',
  params: {
    steamDensity: {
      default: 1,
      min: 0.25,
      max: 2,
      about: 'Thickness and fullness of the rising curls of warm steam above the basin.',
    },
    waterWarmth: {
      default: 1,
      min: 0.3,
      max: 2,
      about: 'Warmth of the running water: boosts steam lift, ripple glow and bubble buoyancy.',
    },
    lightGain: {
      default: 1,
      min: 0.3,
      max: 2,
      about: 'Brightness and reach of the slanted morning light beam and basin rim glaze glint.',
    },
    basinSize: {
      default: 1.28,
      min: 0.72,
      max: 1.75,
      about: 'Width scale of the porcelain washbasin and water surface in units.',
    },
    steamHeight: {
      default: 1.65,
      min: 0.85,
      max: 2.2,
      about: 'How high the curling steam ribbons rise above the warm water surface.',
    },
    flowRate: {
      default: 1,
      min: 0.35,
      max: 2,
      about: 'Thickness and splash energy of the warm tap stream pouring into the basin.',
    },
    bubbleCount: {
      default: 14,
      min: 0,
      max: 32,
      about: 'Floating soap bubbles and warm splash droplets rising from the basin; 0 for none.',
    },
    rippleCount: {
      default: 3,
      min: 1,
      max: 6,
      about: 'Number of concentric warm ripples spreading across the basin water.',
    },
  },
  variants: {
    dawnMist: {
      about: 'Golden-rose morning light bathing tall, unhurried curls of warm steam and gentle soap bubbles.',
      colors: ['#ffd099', '#7d5a8a', '#ff94b8', '#fff8e8'],
      params: { steamDensity: 1.6, steamHeight: 1.85, lightGain: 1.55, waterWarmth: 1.4, bubbleCount: 18 },
      speed: 0.85,
    },
    coolRinse: {
      about: 'Brisk cool tap water pouring into a bright aqua basin with crisp ripples, light mist and lively droplets.',
      colors: ['#4be3ff', '#1e5b8c', '#82ffcf', '#eefcff'],
      params: { waterWarmth: 0.35, steamDensity: 0.35, flowRate: 1.85, rippleCount: 6, bubbleCount: 24 },
      speed: 1.15,
    },
    hotBath: {
      about: 'Steaming hot water billowing thick sunlit plumes above a wide basin with dense floating bubbles.',
      colors: ['#ff884d', '#8c3548', '#ffd966', '#fff9eb'],
      params: {
        basinSize: 1.48,
        waterWarmth: 1.9,
        steamDensity: 1.9,
        steamHeight: 1.95,
        lightGain: 1.6,
        bubbleCount: 26,
      },
    },
    quietGlaze: {
      about: 'A calm porcelain basin with a delicate steam wisp, bright rim glint and no loose bubbles.',
      colors: ['#a8d8ff', '#546e8f', '#d8b8ff', '#ffffff'],
      params: { flowRate: 0.45, steamDensity: 0.5, lightGain: 1.45, rippleCount: 2, bubbleCount: 0 },
      parts: { soapBubbles: { off: true } },
    },
    goldenRimSteam: {
      about: 'Curling plumes of pale steam caught in slanted golden rim light, with the basin and faucet hidden.',
      colors: ['#cfd8e3', '#6d798a', '#ffd700', '#fff4b8'],
      density: 1.5,
      glow: 1.2,
      speed: 0.85,
      params: {
        steamDensity: 2.0,
        waterWarmth: 2.0,
        lightGain: 1.05,
        basinSize: 1.28,
        steamHeight: 1.95,
        flowRate: 0.35,
        bubbleCount: 0,
        rippleCount: 1,
      },
      parts: {
        basin: { off: true },
        tapStream: { off: true },
        waterRipples: { off: true },
        soapBubbles: { off: true },
        steamCurl: { offset: [0, -0.22], size: 1.12 },
        morningLight: {
          colors: ['#ffd700', '#b87a10', '#ffe34d', '#fff6bd'],
          offset: [-0.28, 0.12],
          speed: 1.15,
          brightness: 1.2,
        },
      },
    },
    greenMorningSteam: {
      about: 'Mint-green curls of steam rise slowly through a shaft of pale morning light.',
      colors: ['#67d899', '#328663', '#a6efac', '#e6ffdb'],
      speed: 0.76,
      glow: 0.78,
      density: 0.8,
      params: { steamDensity: 1.55, steamHeight: 1.8, waterWarmth: 1.55, lightGain: 0.7, bubbleCount: 0 },
      parts: {
        basin: { off: true },
        tapStream: { off: true },
        waterRipples: { off: true },
        soapBubbles: { off: true },
        steamCurl: { offset: [0, -0.2], size: 1.16 },
        morningLight: {
          colors: ['#d5e9a6', '#a8c686', '#e8f7bd', '#fffbe0'],
          offset: [-0.34, 0.08],
          speed: 1.24,
          brightness: 0.65,
        },
      },
    },
    cloudyTapStreaks: {
      about: 'Thick milky tap water pours in cloudy pale streaks into a cool overcast slate basin with faint steam.',
      colors: ['#dfe8ee', '#6f8494', '#a9bfcc', '#f8fbfd'],
      speed: 0.9,
      glow: 0.7,
      params: {
        flowRate: 2,
        waterWarmth: 0.35,
        steamDensity: 0.3,
        steamHeight: 0.85,
        lightGain: 0.8,
        bubbleCount: 6,
        rippleCount: 4,
      },
      parts: {
        tapStream: {
          colors: ['#f7fbfd', '#a9bcc9', '#dbe7ee', '#ffffff'],
          size: 1.95,
          brightness: 1.05,
          glow: 0.9,
        },
        basin: {
          colors: ['#b8c8d4', '#5d7385', '#a6bccb', '#eef6fa'],
          glow: 0.5,
        },
        steamCurl: { density: 0.35, opacity: 0.7 },
        morningLight: { brightness: 0.55 },
      },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
