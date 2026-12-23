import { defineEffect, ease, fade, fall, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';
import { dustVeil, skyBand, sunShafts } from '../../shapes/weather-dust-settling-clear-sky.ts';

type Params =
  | 'hazeDensity'
  | 'goldShift'
  | 'drainRate'
  | 'skySpan'
  | 'shaftCount'
  | 'shaftGlow'
  | 'dustRate'
  | 'glints';

// Two seconds: exact whole frames at 15 fps (toon = 30) and 12 fps (pixel = 24) so the sustained loop never stutters.
const PERIOD = 2;
const ATTACK = 0.35;
const RELEASE = 0.6;

/** Clean shrink-out multiplier over release (reaches 0 by 72% of RELEASE for spotless frames at the end). */
const closeSize = (e: number): number => 1 - ease.inCubic(Math.min(1, e / 0.72));
const closeFade = (e: number): number => 1 - ease.in(Math.min(1, e / 0.72));

function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const haze = fx.p.hazeDensity;
  const gold = fx.p.goldShift;
  const drain = fx.p.drainRate;
  const span = fx.p.skySpan;
  const rays = Math.max(2, Math.min(6, Math.round(fx.p.shaftCount)));
  const sGlow = fx.p.shaftGlow;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const closeAlpha = flat ? (e: number): number => (e < 0.72 ? 1 : 0) : closeFade;
  const introAlpha = flat ? 1 : (u: number): number => ease.out(Math.min(1, u / 0.65));

  // Linear layer extents per parameter so maxing all parameters stays strictly inside extentMax.
  const skyW = span * 1.02;
  const skyH = 0.88 + 0.24 * span;
  const shaftW = span * 0.98;
  const shaftH = 0.84 + 0.22 * span;
  const veilW = span * 0.96;
  const veilH = 0.44 + 0.22 * haze;
  const veilY = -0.36;
  // Matches exact radial origin (-0.36, 0.46) of sunShafts so the sun starburst sits right where the shafts break out.
  const sunPos: [number, number] = [-shaftW * 0.36, shaftH * 0.46];
  const sunR = 0.22 + 0.1 * Math.min(gold, 2.0);
  const sunCloseSize = (e: number): number => 1 - ease.inCubic(Math.min(1, e / 0.46));
  const sunCloseAlpha = flat ? (e: number): number => (e < 0.46 ? 1 : 0) : (e: number): number => 1 - ease.in(Math.min(1, e / 0.46));

  // Standing clear-sky height driven by drainRate, breathing smoothly over each 2 s loop.
  const baseClear = Math.min(0.84, 0.22 + 0.34 * drain);
  const clearWave = (u: number): number => {
    const breath = calm ? 0.25 : 0.5 - 0.5 * Math.cos(TAU * u);
    return Math.min(0.95, baseClear + 0.22 * breath * Math.min(drain, 1.6));
  };
  const introGrow = (u: number): number => 0.24 + 0.76 * ease.outCubic(u);

  // ---- Opening (0..ATTACK): thick ochre haze opens from the top down and hands off seamlessly to the sustained loop.
  fx.shape(skyBand, {
    name: 'skyBand',
    loop: false,
    dur: ATTACK,
    size: [(u) => skyW * introGrow(u), (u) => skyH * introGrow(u)],
    color: 'accent',
    color2: 'secondary',
    color3: 'core',
    alpha: introAlpha,
    glow: soft ? 0.72 : 0.16,
    p: {
      clearAmt: (u) => 0.12 + (baseClear - 0.12) * ease.outCubic(u),
      gold,
      haze,
      phase: 0,
    },
  });
  fx.shape(sunShafts, {
    name: 'sunShafts',
    loop: false,
    dur: ATTACK,
    size: [(u) => shaftW * introGrow(u), (u) => shaftH * introGrow(u)],
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    alpha: flat ? 1 : (u) => ease.outCubic(u) * 0.92,
    glow: soft ? 0.9 : 0.22,
    p: { rays, glow: sGlow, gold, phase: 0 },
  });
  fx.shape(dustVeil, {
    name: 'dustVeil',
    loop: false,
    dur: ATTACK,
    pos: [0, veilY],
    size: [(u) => veilW * introGrow(u), (u) => veilH * introGrow(u)],
    color: 'secondary',
    color2: 'primary',
    color3: 'core',
    alpha: introAlpha,
    glow: soft ? 0.55 : 0.12,
    p: { haze, phase: 0, gold },
  });
  fx.shape(burst, {
    name: 'sunDisc',
    loop: false,
    dur: ATTACK,
    pos: sunPos,
    size: (u) => sunR * ease.outBack(u),
    color: 'core',
    color2: 'primary',
    alpha: introAlpha,
    glow: soft ? 1 : 0.3,
    p: { spikes: 6, inner: 0.34, sharp: 1.9 },
  });

  // ---- Standing sustained loop (at: ATTACK, dur: PERIOD): haze thins and breathes, sunbeams shimmer, dust drifts down.
  fx.shape(skyBand, {
    name: 'skyBand',
    at: ATTACK,
    dur: PERIOD,
    size: [skyW, skyH],
    color: 'accent',
    color2: 'secondary',
    color3: 'core',
    alpha: 1,
    glow: soft ? 0.72 : 0.16,
    close: { size: closeSize, alpha: closeAlpha },
    p: {
      clearAmt: (u) => clearWave(u),
      gold,
      haze,
      phase: (u) => (calm ? 0 : TAU * u),
    },
  });

  fx.shape(sunShafts, {
    name: 'sunShafts',
    at: ATTACK,
    dur: PERIOD,
    size: [shaftW, shaftH],
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    alpha: flat ? 1 : 0.92,
    glow: soft ? 0.9 : 0.22,
    close: { size: closeSize, alpha: closeAlpha },
    p: {
      rays,
      glow: sGlow,
      gold,
      phase: (u) => (calm ? 0 : TAU * u),
    },
  });

  fx.shape(dustVeil, {
    name: 'dustVeil',
    at: ATTACK,
    dur: PERIOD,
    pos: (u) => [0, veilY - (calm ? 0 : 0.06 * (0.5 - 0.5 * Math.cos(TAU * u)))],
    size: [veilW, veilH],
    color: 'secondary',
    color2: 'primary',
    color3: 'core',
    alpha: 1,
    glow: soft ? 0.55 : 0.12,
    close: { size: closeSize, alpha: closeAlpha },
    p: {
      haze,
      phase: (u) => (calm ? 0 : TAU * u),
      gold,
    },
  });

  fx.shape(burst, {
    name: 'sunDisc',
    at: ATTACK,
    dur: PERIOD,
    pos: sunPos,
    size: (u) => sunR * (1 + (calm ? 0 : 0.14 * Math.sin(TAU * u))),
    rot: (u) => (calm ? 0 : 0.35 * Math.sin(TAU * u)),
    color: 'core',
    color2: 'primary',
    alpha: 1,
    glow: soft ? 1 : 0.3,
    close: { size: sunCloseSize, alpha: sunCloseAlpha },
    p: { spikes: 6, inner: 0.34, sharp: 1.9 },
  });

  // ---- Settling dust grains drifting steadily downward under real gravity and wind.
  fx.sprites({
    name: 'settlingDust',
    at: 0.08,
    dur: PERIOD,
    sprite: 'mote',
    rate: Math.max(3, fx.p.dustRate * fx.intensity),
    from: { shape: 'line', from: [-span * 0.72, skyH * 0.28], to: [span * 0.72, skyH * 0.28] },
    dir: -Math.PI / 2,
    spread: 0.45,
    speed: calm ? [0.18, 0.4] : [0.35, 0.85],
    drag: 0.9,
    gravity: 1.55,
    life: [0.24, 0.44],
    size: [0.05, 0.095],
    sizeOver: fall(0.28),
    alphaOver: pix || flat ? 1 : fade(0.14, 0.34),
    color: ['primary', 'secondary', 'accent'],
    glow: soft ? 0.65 : 0.14,
  });

  // ---- Sunlit quartz glints catching the breaking shafts; 0 turns this part off cleanly.
  if (fx.p.glints > 0) {
    fx.sprites({
      name: 'glintMotes',
      at: ATTACK * 0.6,
      dur: PERIOD,
      sprite: 'spark',
      rate: fx.p.glints * fx.intensity,
      from: { shape: 'box', w: span * 1.1, h: skyH * 0.72, at: [0, 0.04] },
      speed: calm ? [0.08, 0.22] : [0.2, 0.55],
      drag: 2.0,
      gravity: 0.55,
      life: [0.22, 0.4],
      size: [0.055, 0.095],
      aspect: [1.6, 2.8],
      sizeOver: fall(0.3),
      alphaOver: pix || flat ? 1 : fade(0.15, 0.35),
      color: ['core', 'accent', 'primary'],
      glow: soft ? 1 : 0.28,
    });
  }

  // ---- Ambient warming desert-clearing light.
  fx.light({
    name: 'light',
    at: 0,
    dur: PERIOD,
    pos: [0, 0.15],
    color: 'primary',
    radius: span * 2.2,
    intensity: (u) => (0.65 + 0.65 * Math.min(gold, 1.8) * (0.5 + 0.5 * Math.sin(TAU * u))) * k,
  });

  // ---- Soft atmospheric breeze sound on open and clean settle chime on stop.
  fx.sound('whoosh', { at: 0.04, pitch: 0.78, volume: 0.45 });
  fx.sound('sparkle', { at: ATTACK, pitch: 1.02, volume: 0.42 });
  fx.sound('whoosh', { when: 'stop', at: 0.02, pitch: 0.92, volume: 0.35 });
  if (!calm) {
    fx.feel({ at: ATTACK, zoom: 0.018 });
  }
}

export default defineEffect({
  id: 'weather.dust-settling-clear-sky',
  title: 'Dust Settling Clear Sky',
  category: 'weather',
  kind: 'fog',
  objects: [],
  source: 'dust-settling-clear-sky/ostrane-ochre-haze-thinning',
  use: 'Play over desert plains, canyons or post-sandstorm skies while thick ochre dust settles downward, golden sunbeams pierce through and a clear sky band opens from the top down.',
  find: {
    en: [
      'dust settling',
      'clear sky',
      'ochre haze',
      'sandstorm clearing',
      'desert sunbeams',
      'horizon sharpen',
      'haze thinning',
      'golden shafts',
      'arid weather',
    ],
    zh: ['尘埃落定', '沙尘放晴', '赭色雾霾', '沙漠阳光', '天际放晴', '光柱破雾'],
  },
  events: ['weather.fog', 'ambient.dust'],
  timing: 'sustained',
  duration: PERIOD,
  attack: ATTACK,
  release: RELEASE,
  elemental: true,
  extent: 2.05,
  center: [0, 0],
  extentMax: 2.95,
  params: {
    hazeDensity: {
      default: 1.0,
      min: 0.35,
      max: 1.85,
      about: 'Thickness and height of the settling ochre dust haze resting along the horizon.',
    },
    goldShift: {
      default: 1.0,
      min: 0.25,
      max: 2.0,
      about: 'How strongly the thinning haze drains toward pale golden sunlight along the clearing rim.',
    },
    drainRate: {
      default: 1.0,
      min: 0.4,
      max: 1.85,
      about: 'How wide the clear sky band opens from the top down as the haze drains away.',
    },
    skySpan: {
      default: 1.65,
      min: 1.0,
      max: 2.35,
      about: 'Half-width of the panoramic clearing sky and mesa horizon, in units.',
    },
    shaftCount: {
      default: 4,
      min: 2,
      max: 6,
      about: 'Number of diagonal sunlight shafts breaking through the thinning haze; rounded to a whole number.',
    },
    shaftGlow: {
      default: 1.0,
      min: 0.35,
      max: 1.9,
      about: 'Width and brightness of the sunlight shafts piercing down onto the mesas.',
    },
    dustRate: {
      default: 20,
      min: 4,
      max: 42,
      about: 'Settling dust grains drifting downward out of the haze per second.',
    },
    glints: {
      default: 12,
      min: 0,
      max: 30,
      about: 'Sunlit quartz dust motes glinting inside the breaking shafts per second; 0 for none.',
    },
  },
  variants: {
    ostraneDawn: {
      about: 'Classic Ostrane desert clearing: deep rust-ochre dust draining to pale gold beneath a crisp azure sky band.',
      colors: ['#e8833a', '#8c3b1b', '#4dabf7'],
      params: { hazeDensity: 1.15, goldShift: 1.4, drainRate: 1.2, shaftCount: 4 },
    },
    kilnStormEnd: {
      about: 'Heavy post-sandstorm basin: thick amber dust curtains, six blazing sunbeams and dense falling grit.',
      colors: ['#ff922b', '#a64b2a', '#74c0fc'],
      params: { hazeDensity: 1.75, shaftCount: 6, shaftGlow: 1.65, dustRate: 40, glints: 26 },
    },
    vesperCool: {
      about: 'Late-evening desert cooling: wide amethyst-slate twilight band draining softly over a low violet mesa.',
      colors: ['#c084fc', '#4c1d95', '#67e8f9'],
      params: { drainRate: 1.7, hazeDensity: 0.65, goldShift: 0.7, skySpan: 2.15 },
    },
    saltFlatNoon: {
      about: 'High-sun bleached desert clearing: bright pale-gold shafts cutting through light ochre haze with no spark glints.',
      colors: ['#ffd43b', '#b08968', '#38d9a9'],
      params: { goldShift: 1.9, hazeDensity: 0.55, glints: 0, shaftCount: 3 },
      parts: { dustVeil: { size: 0.8 } },
    },
    mesaWindow: {
      about: 'Compact canyon clearing: narrow sky arch with two sharp sunbeams and gentle falling dust.',
      colors: ['#f08c00', '#7f4f24', '#a5d8ff'],
      params: { skySpan: 1.1, shaftCount: 2, dustRate: 10, drainRate: 0.6 },
      parts: { sunDisc: { off: true } },
    },
    faintDustPatches: {
      about: 'Small patches of pale sandy dust settle into a thin haze close to the ground.',
      colors: ['#c3ab8d', '#9f896e', '#d5c7b5'],
      speed: 0.75,
      glow: 0,
      intensity: 0.7,
      params: { skySpan: 1.45, hazeDensity: 0.65, goldShift: 0.3, dustRate: 38, glints: 0 },
      parts: {
        skyBand: { off: true },
        sunDisc: { off: true },
        sunShafts: { off: true },
        light: { off: true },
        dustVeil: { stretch: [1, 1.15] },
        settlingDust: { size: 0.85, offset: [0, -0.56] },
      },
    },
    yellowGritCough: {
      about: 'Dense mustard-yellow dust and coarse grit specks drift downward and settle into a low hazy puff.',
      colors: ['#d9b326', '#8a6d14', '#edd87a'],
      speed: 1.1,
      glow: 0,
      intensity: 1.0,
      params: { skySpan: 1.05, hazeDensity: 1.25, goldShift: 0.45, dustRate: 42, glints: 0 },
      parts: {
        skyBand: { off: true },
        sunDisc: { off: true },
        sunShafts: { off: true },
        light: { off: true },
        dustVeil: { offset: [0, 0.1], stretch: [0.9, 1.2] },
        settlingDust: { size: 1.3, offset: [0, -0.18] },
      },
    },
    blueDyeSink: {
      about: 'Deep cobalt blue dye clouds and sinking pigment specks drift down out of clear space and settle low.',
      colors: ['#2563eb', '#172e7a', '#60a5fa'],
      speed: 0.78,
      glow: 0.05,
      intensity: 0.95,
      params: { skySpan: 1.55, hazeDensity: 1.15, goldShift: 0.25, drainRate: 1.7, dustRate: 42, glints: 0 },
      parts: {
        skyBand: { off: true },
        sunDisc: { off: true },
        sunShafts: { off: true },
        light: { off: true },
        dustVeil: { offset: [0, -0.08], stretch: [1.15, 0.82] },
        settlingDust: { size: 1.35, offset: [0, -0.32] },
      },
    },
    partingMist: {
      about: 'Pale mist recedes toward the horizon to reveal a widening band of blue sky.',
      colors: ['#e3f5ff', '#94b3c7', '#1475d4'],
      speed: 0.55,
      glow: 0.08,
      params: { skySpan: 2.05, hazeDensity: 1.12, goldShift: 0.25, drainRate: 1.35, glints: 0 },
      parts: {
        sunDisc: { off: true },
        sunShafts: { off: true },
        settlingDust: { off: true },
        light: { off: true },
        skyBand: { stretch: [1, 1.32] },
        dustVeil: { offset: [0, -0.04], stretch: [0.97, 1.35] },
      },
    },
    paleLightDome: {
      about: 'A dome of pale pearly light fades into a low bank of blue haze.',
      colors: ['#fff6da', '#779ab9', '#d9efff'],
      speed: 0.62,
      glow: 0.48,
      params: { skySpan: 1.25, hazeDensity: 1.32, goldShift: 0.68, drainRate: 1.1, glints: 0 },
      parts: {
        sunDisc: { off: true },
        sunShafts: { off: true },
        settlingDust: { off: true },
        dustVeil: { size: 1.34 },
      },
    },
    brightSkyPatches: {
      about: 'Bright sunlit sky patches glow softly in thin blue air before fading cleanly out.',
      colors: ['#fff6d6', '#56b4ff', '#bae6fd'],
      speed: 0.9,
      glow: 1.35,
      intensity: 0.95,
      params: { skySpan: 2.0, hazeDensity: 0.48, goldShift: 1.95, drainRate: 1.6, glints: 0 },
      parts: {
        skyBand: { off: true },
        sunDisc: { off: true },
        sunShafts: { off: true },
        settlingDust: { off: true },
        dustVeil: { offset: [0, 0.36], stretch: [1.15, 1.4] },
      },
    },
    glowingReefDust: {
      about: 'Glowing turquoise grains and tiny coral glints sink slowly into a low veil of reef dust.',
      colors: ['#42fcd7', '#104b83', '#ff9989'],
      speed: 0.55,
      intensity: 1.35,
      density: 1.85,
      glow: 1.4,
      params: { skySpan: 1.45, hazeDensity: 0.5, goldShift: 0.25, dustRate: 42, glints: 12 },
      parts: {
        skyBand: { off: true },
        sunDisc: { off: true },
        sunShafts: { off: true },
        light: { off: true },
        dustVeil: { colors: ['#09294f', '#11788a', '#49c3c2'], offset: [0, 0.24], stretch: [1, 1.15] },
        settlingDust: { size: 1.3, offset: [0, -0.41] },
        glintMotes: { size: 0.48, offset: [0, -0.12] },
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
