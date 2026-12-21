import { clamp01, defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import {
  beaconStrobePoint,
  nightCumulusDeck,
  strobeUndersideBloom,
} from '../../shapes/light-anti-collision-strobe-pulse.ts';

type Params =
  | 'bloomRadius'
  | 'flashSoftness'
  | 'cloudThickness'
  | 'cloudWidth'
  | 'flashCount'
  | 'flareReach'
  | 'baseGlow'
  | 'mistRate';

// Two-second period: whole number of drawings in toon (30 at 15fps) and pixel (24 at 12fps) for a stutter-free loop.
const PERIOD = 2;
const RELEASE = 0.75;
const GONE = 0.68;

/** Aviation strobe flash envelope repeating `count` whole times per 2 s period, settling back to 0 between pulses. */
function strobePulse(u: number, count: number, softness: number, calm: boolean): number {
  const ph = (u * count) % 1;
  // Soft rise over a short beat, then smooth diffused fade back to the dark cloud base before the next flash.
  const rise = 0.07 + 0.07 * softness;
  const decay = Math.min(0.74, 0.24 + 0.22 * softness);
  const peak = calm ? 0.65 : 1;
  if (ph < rise) return peak * ease.outCubic(ph / rise);
  if (ph < rise + decay) return peak * (1 - ease.out((ph - rise) / decay));
  return 0;
}

/** Clean closing curve reaching 0 well before release ends so flat/pixel themes never leave a ghost. */
function solidClose(e: number, flat: boolean): number {
  if (e >= GONE) return 0;
  const v = 1 - ease.inCubic(e / GONE);
  return flat && v < 0.22 ? 0 : v;
}

function buildStrobe(fx: Fx<Params>, calm: boolean): void {
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const k = Math.sqrt(fx.intensity);

  const count = calm ? 1 : Math.round(fx.p.flashCount);
  const bloomR = fx.p.bloomRadius;
  const softness = fx.p.flashSoftness * (calm ? 1.35 : 1);
  const thick = fx.p.cloudThickness;
  const width = fx.p.cloudWidth;
  const flare = fx.p.flareReach * (calm ? 0.65 : 1);
  const baseG = fx.p.baseGlow;

  const cloudHalfW = (width * 0.5) / 0.76;
  const cloudHalfH = Math.max(1.05, (0.72 + 0.34 * thick) / 0.74);
  const flashY = -0.22;

  const flashCurve = (u: number): number => strobePulse(u, count, softness, calm);

  // 1. Low night cumulus cloud deck lit from within on each strobe flash, settling back to its dark base between pulses.
  //    A ray-marched volume cloud in space, with the cumulus drawing as its flat fallback so the 2D projection is unchanged.
  fx.volume({
    name: 'cumulusDeck',
    material: 'water',
    fallback: nightCumulusDeck,
    dur: PERIOD,
    pos: [0, 0.14],
    size: [cloudHalfW, cloudHalfH],
    thickness: 0.7,
    density: 1.3,
    turbulence: 0.9,
    flow: 0.4,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: 0.30,
    p: {
      flash: flashCurve,
      bloomR: (bloomR / Math.max(cloudHalfH, 0.8)) * 0.88,
      thick,
      baseGlow: baseG,
      reveal: 1,
    },
    close: {
      size: (e) => solidClose(e, flat),
      alpha: flat ? (e) => (e < GONE ? 1 : 0) : keys([0, 1], [GONE, 0]),
    },
  });

  // 2. Round luminous underside strobe bloom spreading across the grey cloud belly and fading between pulses.
  const bloomHalfW = (bloomR * 1.05) / 0.80;
  const bloomHalfH = (bloomR * 0.78) / 0.64;
  fx.shape(strobeUndersideBloom, {
    name: 'undersideBloom',
    dur: PERIOD,
    pos: [0, flashY],
    size: [bloomHalfW, bloomHalfH],
    color: 'core',
    color2: 'accent',
    color3: 'primary',
    glow: calm ? 0.6 : 0.92,
    p: {
      flash: flashCurve,
      softness,
      reveal: 1,
    },
    close: {
      size: (e) => solidClose(e, flat),
      alpha: flat ? (e) => (e < GONE ? 1 : 0) : keys([0, 1], [GONE, 0]),
    },
  });

  // 3. Anti-collision strobe heart with horizontal optical flare + subtle steady port navigation indicator pip.
  const pointBox = (0.58 + 0.22 * flare) * (pixel ? 0.95 : 1) * k;
  fx.shape(beaconStrobePoint, {
    name: 'strobeCore',
    dur: PERIOD,
    pos: [0, flashY],
    size: pointBox,
    color: 'core',
    color2: 'accent',
    color3: 'primary',
    glow: 1,
    p: {
      flash: flashCurve,
      flare,
      baseGlow: baseG,
      reveal: 1,
    },
    close: {
      size: (e) => solidClose(e, flat),
      alpha: flat ? (e) => (e < GONE ? 1 : 0) : keys([0, 1], [GONE, 0]),
    },
  });

  // 4. Night cloud vapor motes & falling condensation specks catching each strobe flash (lives divide PERIOD = 2 s).
  const mistTotal = fx.p.mistRate * fx.intensity * (calm ? 0.45 : 1);
  if (mistTotal >= 0.5) {
    const vaporRate = Math.max(0.5, mistTotal * 0.55);
    const dropRate = Math.max(0.5, mistTotal * 0.45);
    const vaporSize = flat
      ? keys([0, 0.48], [0.22, 1], [0.72, 0.55], [0.721, 0])
      : keys([0, 0.35], [0.22, 1], [1, 0]);
    const dropSize = flat
      ? keys([0, 0.45], [0.22, 1], [0.68, 0.55], [0.681, 0])
      : keys([0, 0.35], [0.2, 1], [1, 0]);

    // Buoyant night cloud vapor wisps curling along the underside of the cumulus.
    fx.sprites({
      name: 'cloudMist',
      sprite: 'mote',
      rate: vaporRate,
      life: [0.65, 1],
      from: { shape: 'box', w: width * 0.78, h: 0.55, at: [0, flashY + 0.14] },
      flight: { from3d: { shape: 'sphere', at: [0, flashY + 0.14, 0], r: 0.72 * k }, dragZ: 1.2 },
      depthOffset: (p) => (p.r[3] - 0.5) * 0.9 * p.u,
      dir: Math.PI * 0.5,
      spread: 2.2,
      speed: [0.18, 0.62],
      drag: 2.2,
      gravity: -0.65,
      size: [0.065, 0.12],
      sizeOver: vaporSize,
      color: ['secondary', 'primary', 'accent'],
      alphaOver: flat ? undefined : fade(0.18, 0.36),
      glow: 0.72,
      close: { size: keys([0, 1], [0.34, 0]) },
    });

    // Fine night cloud condensation specks falling under real gravity (responds to gravity: 0 & floor).
    fx.sprites({
      name: 'cloudMist',
      sprite: 'spark',
      rate: dropRate,
      life: [0.35, 0.5],
      from: { shape: 'line', from: [-width * 0.38, flashY], to: [width * 0.38, flashY] },
      flight: { from3d: { shape: 'sphere', at: [0, flashY, 0], r: width * 0.2 }, dragZ: 1.2 },
      depthOffset: (p) => (p.r[3] - 0.5) * 0.8 * k * (0.5 + 0.5 * p.u),
      dir: -Math.PI * 0.5,
      spread: 1.2,
      speed: [0.25, 0.85],
      drag: 1.8,
      gravity: 3.4,
      size: [0.055, 0.09],
      aspect: pixel ? [1, 1.2] : [1.3, 2.2],
      sizeOver: dropSize,
      color: ['core', 'primary', 'accent'],
      alphaOver: flat ? undefined : fade(0.14, 0.35),
      glow: 0.90,
      close: { size: keys([0, 1], [0.34, 0]) },
    });
  }

  // 5. Pulsing strobe illumination and calm night-air + beacon-pulse audio.
  fx.light({
    name: 'strobeLight',
    dur: PERIOD,
    pos: [0, flashY],
    color: 'primary',
    intensity: (u) => 0.35 * baseG + 1.65 * flashCurve(u),
    radius: Math.max(3.6, bloomR * 2.4),
    close: { alpha: keys([0, 1], [GONE, 0]) },
  });

  fx.sound('rain', { loop: true, pitch: 0.72, volume: 0.16 });
  for (let i = 0; i < count; i += 1) {
    fx.sound('pop', {
      at: (i / count) * PERIOD + 0.04,
      pitch: 1.48,
      volume: calm ? 0.18 : 0.26,
    });
  }
  fx.sound('whoosh', { when: 'stop', pitch: 0.85, volume: 0.24 });
}

export default defineEffect({
  id: 'light.anti-collision-strobe-pulse',
  title: 'Anti Collision Strobe Pulse',
  category: 'light',
  kind: 'glow',
  objects: [],
  use: 'A soft aviation strobe flash illuminates a low night cumulus cloud base from within, then settles back to dark between pulses.',
  find: {
    en: ['anti collision strobe', 'cloud flash', 'cumulus underside', 'aviation beacon', 'night cloud glow', 'strobe pulse', 'navigation light'],
    zh: ['防撞频闪灯', '夜云底闪光', '积云透光', '航空信标', '脉冲光晕'],
  },
  events: ['weather.fog', 'ambient.fireflies'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.2,
  extent: 2.35,
  extentMax: 3.45,
  source: 'anti-collision-strobe-pulse/cumulus-underside-flash-bloom',
  params: {
    bloomRadius: {
      default: 1.35,
      min: 0.75,
      max: 2.15,
      about: 'Radius of the round strobe bloom spreading across the cumulus underside, in units.',
    },
    flashSoftness: {
      default: 1,
      min: 0.35,
      max: 1.85,
      about: 'How softly each strobe flash rises and fades inside the cloud; 0.35 is a brisk snap, 1.85 a soft diffused swell.',
    },
    cloudThickness: {
      default: 1,
      min: 0.55,
      max: 1.65,
      about: 'Vertical height and billowy depth of the low night cumulus layer above the strobe.',
    },
    cloudWidth: {
      default: 3.2,
      min: 2.1,
      max: 4.5,
      about: 'Horizontal span of the low night cumulus cloud deck, in units.',
    },
    flashCount: {
      default: 2,
      min: 1,
      max: 3,
      about: 'Number of strobe flash pulses per 2 s loop; rounded to a whole number for a seamless cycle.',
    },
    flareReach: {
      default: 1,
      min: 0.45,
      max: 1.75,
      about: 'Width of the horizontal beacon flare and star burst at the strobe heart.',
    },
    baseGlow: {
      default: 0.35,
      min: 0.1,
      max: 0.85,
      about: 'Faint resting glow held along the cloud base and port navigation pip between flashes.',
    },
    mistRate: {
      default: 14,
      min: 0,
      max: 32,
      about: 'Drifting night vapor motes and falling cloud condensation specks per second; 0 for none.',
    },
  },
  variants: {
    nightApproach: {
      about: 'Crisp cool-white aviation xenon double-pulse lighting a wide storm-slate cumulus base with a ruby port pip.',
      colors: ['#d8ebff', '#314059', '#ff5964', '#ffffff'],
      params: { flashCount: 2, bloomRadius: 1.65, flashSoftness: 0.65, cloudWidth: 3.9, mistRate: 20 },
      glow: 1.2,
    },
    amberBeacon: {
      about: 'Slow warm-amber airfield beacon pulsing softly once per loop through a thick low fog deck.',
      colors: ['#ffd07a', '#4a3d4f', '#ff8c42', '#fff9e6'],
      params: { flashCount: 1, flashSoftness: 1.65, cloudThickness: 1.45, baseGlow: 0.65, mistRate: 18 },
      speed: 0.8,
    },
    stormCell: {
      about: 'Rapid triple strobe bursts lighting a towering indigo thunderhead with heavy condensation specks.',
      colors: ['#8ce0ff', '#252b54', '#b88cff', '#ffffff'],
      params: { flashCount: 3, cloudThickness: 1.6, bloomRadius: 1.9, flareReach: 1.5, mistRate: 30 },
    },
    calmOvercast: {
      about: 'A compact, gentle silver-blue pulse with high resting softness and no drifting vapor for subtle night HUD cues.',
      colors: ['#9ec8ff', '#3c4c63', '#d4e8ff', '#ffffff'],
      params: { cloudWidth: 2.3, cloudThickness: 0.7, flashSoftness: 1.55, mistRate: 0 },
      parts: { cloudMist: { off: true } },
      volume: 0.6,
    },
    doubleFogLight: {
      about: 'A yellow fog light flashes twice through a low bank of pearl-grey mist.',
      colors: ['#ffda62', '#687586', '#ffb13a', '#fffbd6'],
      params: { flashCount: 2, flashSoftness: 1.38, cloudWidth: 4.2, cloudThickness: 0.6, bloomRadius: 1.55, flareReach: 1.55, mistRate: 9 },
      parts: { cumulusDeck: { offset: [0, -0.32], stretch: [1, 0.62] } },
    },
    warmFog: {
      about: 'A bank of low fog glows softly from within with warm amber light.',
      colors: ['#c59160', '#ffca91', '#dca16a', '#ffeac0'],
      glow: 1.8,
      params: { flashCount: 1, flashSoftness: 1.85, cloudThickness: 0.7, cloudWidth: 4.5, baseGlow: 0.85, bloomRadius: 1.4, mistRate: 0 },
      parts: { strobeCore: { off: true }, undersideBloom: { off: true }, strobeLight: { off: true }, cumulusDeck: { offset: [0, -0.25], stretch: [1, 0.65] } },
      speed: 0.5,
      volume: 0,
    },
    asphaltStrobe: {
      about: 'An amber warning strobe casts a low oval of light across dark asphalt with each flash.',
      colors: ['#ed770b', '#303138', '#ffad15', '#ffdf78'],
      params: { flashCount: 2, flashSoftness: 0.86, cloudThickness: 0.55, cloudWidth: 4.4, bloomRadius: 1.58, flareReach: 0.78, baseGlow: 0.13, mistRate: 0 },
      parts: {
        cumulusDeck: { offset: [0, -0.46], stretch: [1.07, 0.36] },
        undersideBloom: { offset: [0, -0.42], stretch: [1.08, 0.2] },
        strobeCore: { offset: [0, 0.05], size: 0.88 },
      },
      volume: 0,
    },
    greenStormGlow: {
      about: 'A broad green glow swells beneath a dark storm cloud and fades to a soft emerald rim.',
      colors: ['#39ee82', '#24374b', '#15b668', '#aeff89'],
      params: { flashCount: 1, flashSoftness: 1.8, cloudThickness: 1.55, cloudWidth: 3.8, baseGlow: 0.8, bloomRadius: 2, mistRate: 18 },
      parts: { strobeCore: { off: true }, undersideBloom: { offset: [0, -0.47], stretch: [1.12, 0.74] } },
      speed: 0.65,
    },
  },
  build(fx) {
    buildStrobe(fx, false);
  },
  reduced(fx) {
    buildStrobe(fx, true);
  },
});
