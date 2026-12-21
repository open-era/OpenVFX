import { bump, clamp01, defineEffect, ease, fade, keys, lerp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { mirageSheet, tarmacRunway } from '../../shapes/ambient-runway-heat-mirage.ts';

type Params =
  | 'sheenStrength'
  | 'poolWidth'
  | 'wobbleSpeed'
  | 'horizonThin'
  | 'shimmerHeight'
  | 'glintRate'
  | 'heatWisps';

const PERIOD = 2;
const OPEN = 0.24;

/** Shared builder for normal and reduced-motion plays so both stay aligned. */
function compose(fx: Fx<Params>, calm: boolean): void {
  const { sheenStrength, poolWidth, wobbleSpeed, horizonThin, shimmerHeight, glintRate, heatWisps } = fx.p;
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const pixel = fx.look.theme.pixel > 0;
  const own = (part: string): boolean => fx.recoloured(part, true);
  const k = Math.sqrt(fx.intensity);

  // Integer shimmer wave cycles per 2 s period so loops close cleanly on stepped 15 fps and 12 fps themes.
  const cycles = calm ? 1 : Math.max(1, Math.min(4, Math.round(wobbleSpeed)));
  const wobbleAmt = calm ? 0.28 : 1.0;

  // Spatial layout: broad receding tarmac strip below horizon; flat mirage sheet tucked authentically onto the mid-far asphalt.
  const tarmacW = 1.72 * poolWidth;
  const tarmacH = 0.84;
  const tarmacY = -0.18;
  const poolW = 0.98 * poolWidth;
  const poolH = 0.32;
  const poolY = 0.12;
  const horizonY = 0.36;

  // Clean close curves: flat themes shrink to 0 within half the release so zero ghost or dither lingers.
  const solidClose = { size: keys([0, 1], [0.12, 1.03], [0.48, 0]) };
  const softClose = { size: keys([0, 1], [0.7, 0.92]), alpha: keys([0, 1], [0.58, 0]) };

  // 1. Hot perspective tarmac runway strip beneath the mirage, with shimmering centreline dashes.
  const tarmacSpec = {
    name: 'tarmacStrip',
    pos: [0, tarmacY] as const,
    color: (own('tarmacStrip') ? 'primary' : 'secondary') as Role,
    color2: 'accent' as Role,
    color3: (own('tarmacStrip') ? 'secondary' : 'primary') as Role,
    glow: soft ? 0.22 : 0,
    p: {
      cycles,
      wobble: wobbleAmt,
      sheen: sheenStrength,
    },
  };
  if (flat) {
    fx.shape(tarmacRunway, {
      ...tarmacSpec,
      loop: false,
      dur: OPEN,
      size: [(u) => tarmacW * ease.outCubic(u), (u) => tarmacH * ease.outCubic(u)],
      close: solidClose,
    });
    fx.shape(tarmacRunway, {
      ...tarmacSpec,
      at: OPEN,
      dur: PERIOD,
      size: [tarmacW, tarmacH],
      close: solidClose,
    });
  } else {
    fx.shape(tarmacRunway, {
      ...tarmacSpec,
      dur: PERIOD,
      size: [tarmacW, tarmacH],
      close: softClose,
    });
  }

  // 2. The flat, still sheet of false water gleaming over the far tarmac and thinning toward the horizon.
  const poolSpec = {
    name: 'miragePool',
    pos: [0, poolY] as const,
    color: 'primary' as Role,
    color2: (own('miragePool') ? 'secondary' : 'accent') as Role,
    color3: (own('miragePool') ? 'primary' : 'core') as Role,
    alpha: flat ? 1 : Math.min(1, 0.76 + 0.20 * sheenStrength),
    glow: soft ? Math.min(1, 0.50 + 0.30 * sheenStrength) : 0,
    p: {
      cycles,
      sheen: sheenStrength,
      thin: horizonThin,
      wobble: wobbleAmt,
    },
  };
  if (flat) {
    fx.shape(mirageSheet, {
      ...poolSpec,
      loop: false,
      dur: OPEN,
      size: [(u) => poolW * ease.outCubic(u), (u) => poolH * ease.outCubic(u)],
      close: solidClose,
    });
    fx.shape(mirageSheet, {
      ...poolSpec,
      at: OPEN,
      dur: PERIOD,
      size: [poolW, poolH],
      close: solidClose,
    });
  } else {
    fx.shape(mirageSheet, {
      ...poolSpec,
      dur: PERIOD,
      size: [poolW, poolH],
      close: softClose,
    });
  }

  // 3. Sleek, low-amplitude horizontal heat-shimmer strata hovering just above the mirage pool & horizon.
  const waveBands = [
    { yOff: 0.04 * shimmerHeight, span: 0.74 * poolWidth, amp: 0.022 * shimmerHeight, phaseOff: 0, w: 0.068 },
    { yOff: 0.22 * shimmerHeight, span: 0.64 * poolWidth, amp: 0.030 * shimmerHeight, phaseOff: Math.PI * 0.7, w: 0.056 },
    { yOff: 0.42 * shimmerHeight, span: 0.50 * poolWidth, amp: 0.036 * shimmerHeight, phaseOff: Math.PI * 1.4, w: 0.044 },
  ];
  const waveRoles: Role | readonly Role[] = own('shimmerWaves')
    ? ['secondary', 'primary', 'primary']
    : 'accent';
  for (const band of waveBands) {
    const bw = band.w * lerp(0.7, 1.35, clamp01((sheenStrength - 0.25) / 1.75)) * (pixel ? 1.2 : 1);
    fx.ribbon({
      name: 'shimmerWaves',
      dur: PERIOD,
      path: (s, u) => {
        const x = lerp(-band.span, band.span, s);
        const wave = Math.sin(s * 1.5 * TAU - u * cycles * TAU + band.phaseOff) * band.amp * (calm ? 0.3 : 1);
        const lift = 0.022 * Math.sin(u * TAU + band.phaseOff) * shimmerHeight;
        return [x, horizonY + band.yOff + wave + lift];
      },
      width: (u) => bw * (0.84 + 0.16 * Math.sin(u * cycles * TAU + band.phaseOff)),
      taper: (s) => Math.sin(s * Math.PI) ** 0.85,
      color: waveRoles,
      alpha: flat ? 1 : Math.min(0.92, 0.44 + 0.34 * sheenStrength),
      glow: soft ? Math.min(1, 0.52 + 0.28 * sheenStrength) : 0,
      segments: 32,
      // Both size and alpha close cleanly so ribbons never pop on the final stepped frame.
      close: { size: keys([0, 1], [0.45, 0]), alpha: keys([0, 1], [0.45, 0]) },
    });
  }

  // 4. Crisp sun-on-false-water glints winking across the gleaming mirror sheet + warm horizon strip light.
  if (glintRate >= 0.5) {
    const gSize = (0.075 + 0.045 * sheenStrength) * (pixel ? 0.72 : 1);
    fx.sprites({
      name: 'horizonGlints',
      sprite: 'flare',
      rate: glintRate * fx.intensity,
      life: [0.5, 1],
      from: { shape: 'line', from: [-poolW * 0.56, poolY + 0.04], to: [poolW * 0.56, poolY + 0.06] },
      dir: Math.PI * 0.5,
      spread: 0.7,
      speed: calm ? [0.06, 0.16] : [0.12, 0.34],
      drag: 2.2,
      gravity: -0.9,
      size: [gSize * 0.72, gSize * 1.32],
      sizeOver: flat ? keys([0, 0.3], [0.35, 1], [0.72, 0.52], [0.74, 0]) : bump(0.45),
      rot: pixel ? 0 : [0, 1.5],
      spin: pixel || calm ? 0 : [-1.4, 1.4],
      color: own('horizonGlints') ? ['primary', 'secondary'] : ['core', 'accent'],
      alphaOver: flat ? fade(0, 0) : bump(0.45),
      glow: soft ? 0.92 : 0,
      close: { size: keys([0, 1], [0.35, 0]) },
    });
  }

  fx.light({
    name: 'horizonGlints',
    dur: PERIOD,
    pos: [0, poolY + 0.08],
    color: 'primary',
    intensity: (u) => (0.65 + 0.22 * Math.sin(u * TAU)) * Math.min(1.5, sheenStrength),
    radius: 2.8 * poolWidth,
    close: { alpha: keys([0, 1], [0.5, 0]) },
  });

  // 5. Buoyant thermal air wisps lifting off the hot black tarmac with real upward buoyancy (negative gravity).
  if (heatWisps >= 1) {
    const wispSize = flat ? ([0.048, 0.076] as const) : ([0.062, 0.105] as const);
    const wispSizeOver = flat
      ? keys([0, 0.35], [0.22, 1], [0.70, 0.52], [0.72, 0])
      : keys([0, 0.25], [0.30, 1], [0.75, 0.75], [1, 0]);
    const wispAlphaOver = flat ? fade(0, 0) : fade(0.15, 0.38);

    fx.sprites({
      name: 'heatWisps',
      sprite: 'mote',
      rate: heatWisps * fx.intensity,
      life: [0.5, 1],
      from: { shape: 'box', w: poolW * 1.45, h: 0.36, at: [0, poolY - 0.10] },
      dir: Math.PI * 0.5,
      spread: 0.9,
      speed: calm ? [0.12, 0.28] : [0.22, 0.55 * Math.sqrt(shimmerHeight)],
      drag: 1.8,
      gravity: -2.4 * Math.min(1.35, 0.65 + 0.55 * shimmerHeight),
      wobble: calm ? undefined : { amp: 0.12, freq: 2.5 * cycles * 0.5 },
      size: wispSize,
      sizeOver: wispSizeOver,
      color: ['accent', 'primary', 'secondary'],
      alphaOver: wispAlphaOver,
      glow: soft ? 0.68 : 0,
      close: { size: keys([0, 1], [0.35, 0]) },
    });

    // Soft cooling thermal release puff when the sustained mirage stops.
    fx.sprites({
      name: 'heatWisps',
      when: 'stop',
      sprite: 'mote',
      count: Math.max(4, heatWisps * 0.45 * k),
      life: [0.16, 0.28],
      from: { shape: 'line', from: [-poolW * 0.5, poolY], to: [poolW * 0.5, poolY] },
      dir: Math.PI * 0.5,
      spread: 1.2,
      speed: calm ? [0.2, 0.45] : [0.35, 0.85],
      drag: 2.2,
      gravity: -2.2,
      size: wispSize,
      sizeOver: flat ? keys([0, 0.4], [0.25, 1], [0.70, 0.52], [0.72, 0]) : keys([0, 0.3], [0.3, 1], [1, 0]),
      color: ['primary', 'accent'],
      alphaOver: flat ? fade(0, 0) : fade(0.1, 0.45),
      glow: soft ? 0.65 : 0,
    });
  }

  // Quiet airfield heat hum & gentle cooling breeze on stop.
  fx.sound('whoosh', { loop: true, pitch: 0.62 + 0.08 * cycles, volume: 0.18 });
  fx.sound('sweep', { when: 'stop', pitch: 0.78, volume: 0.26 });
}

export default defineEffect({
  id: 'ambient.runway-heat-mirage',
  title: 'Runway Heat Mirage',
  category: 'ambient',
  kind: 'shimmer',
  objects: ['tarmacStrip'],
  use: 'Place along a sun-baked runway, desert highway or hot tarmac strip where a still sheet of false water gleams over shimmering asphalt.',
  find: {
    en: ['runway heat mirage', 'tarmac sheen', 'false water puddle', 'heat shimmer', 'desert road mirage', 'airfield haze'],
    zh: ['跑道热海市蜃楼', '柏油路反光', '路面水镜幻影', '热浪蒸腾'],
  },
  events: ['ambient.dust'],
  timing: 'sustained',
  duration: PERIOD,
  attack: 0.25,
  release: 0.55,
  extent: 1.85,
  extentMax: 2.75,
  source: 'runway-heat-mirage/pooled-tarmac-mirage-sheen',
  params: {
    sheenStrength: { default: 1.0, min: 0.25, max: 2.0, about: 'Brightness and clarity of the flat water-like mirror sheen gleaming across the hot runway.' },
    poolWidth: { default: 1.0, min: 0.55, max: 1.55, about: 'Horizontal width of the mirage pool and receding runway strip across the horizon.' },
    wobbleSpeed: { default: 2, min: 1, max: 4, about: 'Heat-shimmer wave cycles crossing the tarmac every two seconds; rounded to a whole number.' },
    horizonThin: { default: 0.55, min: 0.15, max: 0.95, about: 'How strongly the mirage pool narrows and retreats toward the horizon as the air warms.' },
    shimmerHeight: { default: 0.65, min: 0.25, max: 1.25, about: 'How high the wavering heat ribbons and rising thermal shimmer reach above the tarmac, in units.' },
    glintRate: { default: 5, min: 0, max: 14, about: 'Sun glints winking across the still mirage sheen each second; 0 for none.' },
    heatWisps: { default: 10, min: 0, max: 24, about: 'Buoyant thermal wisps lifting off the heated tarmac each second; 0 for none.' },
  },
  variants: {
    desertNoon: {
      about: 'Blazing silver-white false lake over sun-baked slate tarmac with rapid heat shimmer and bright noon glints.',
      colors: ['#b8ecff', '#4b5568', '#fff2a6', '#ffffff'],
      params: { sheenStrength: 1.75, poolWidth: 1.35, wobbleSpeed: 4, glintRate: 11, heatWisps: 18 },
    },
    sunsetStrip: {
      about: 'Warm copper-rose dusk tarmac holding a wide, calm amber mirage sheen with slow breathing waves.',
      colors: ['#ff9c66', '#5e2c38', '#ffe0a3'],
      speed: 0.72,
      params: { wobbleSpeed: 1, sheenStrength: 1.4, poolWidth: 1.45, horizonThin: 0.35 },
    },
    glassyCalm: {
      about: 'A pure still mirror pool gleaming quietly over a narrow strip with slow shimmer and no rising wisps.',
      colors: ['#7ce8ff', '#2c4260', '#d8faff'],
      params: { wobbleSpeed: 1, sheenStrength: 1.6, poolWidth: 0.85, heatWisps: 0 },
      parts: { heatWisps: { off: true } },
    },
    saltFlat: {
      about: 'Wide shimmering alkali mirage without the dark tarmac runway underneath, lifting tall thermal ribbons.',
      colors: ['#d6f3ff', '#7b8fa3', '#fff4cc'],
      params: { poolWidth: 1.5, shimmerHeight: 1.15, wobbleSpeed: 3, glintRate: 12 },
      parts: { tarmacStrip: { off: true } },
    },
    copperTrack: {
      about: 'Copper heat waves ripple down a narrow asphalt track as flecks of hot air rise from its surface.',
      colors: ['#d5723f', '#392a2c', '#ffa363', '#ffdab0'],
      glow: 0.78,
      params: { sheenStrength: 1.55, poolWidth: 0.82, wobbleSpeed: 3, shimmerHeight: 1.05, glintRate: 0, heatWisps: 7 },
      parts: {
        tarmacStrip: { stretch: [1, 1.6] },
        miragePool: { off: true },
        horizonGlints: { off: true },
        shimmerWaves: { rotation: -Math.PI / 2, offset: [-0.6, -0.15], size: 1.42, colors: ['#ffaf74', '#c25929'] },
      },
    },
    warmSpray: {
      about: 'Fine turquoise spray rises from a warm pool through rippling bands of golden heat haze.',
      colors: ['#53dcca', '#158caa', '#ffac59', '#fff7d7'],
      speed: 1.32,
      density: 3,
      intensity: 1.55,
      glow: 0.8,
      params: { poolWidth: 0.75, sheenStrength: 1.05, shimmerHeight: 1.2, wobbleSpeed: 3, horizonThin: 0.35, glintRate: 3, heatWisps: 24 },
      parts: {
        tarmacStrip: { off: true },
        miragePool: { offset: [0, -0.44], stretch: [1.45, 0.72], colors: ['#4ed7dd', '#1685ac'] },
        horizonGlints: { offset: [0, -0.42], colors: ['#fffbdb', '#7beefa'] },
        heatWisps: { offset: [0, -0.35], stretch: [1.02, 1.38], size: 0.84, colors: ['#adffff', '#33bcf3', '#66e9f1'] },
        shimmerWaves: { offset: [0, -0.31], stretch: [1.5, 1], size: 1.2, colors: ['#ff9941', '#ffda8a'] },
      },
    },
    heatBarrier: {
      about: 'A vertical shimmering amber-gold heat wave barrier wall with rippling thermal bands, glints, and rising heat wisps.',
      colors: ['#ff7417', '#a82c08', '#ffcf4d', '#fff3bd'],
      glow: 1.15,
      intensity: 1.1,
      density: 1.3,
      params: { sheenStrength: 1.85, poolWidth: 1.45, wobbleSpeed: 4, horizonThin: 0.15, shimmerHeight: 1.25, glintRate: 9, heatWisps: 24 },
      parts: {
        tarmacStrip: { off: true },
        miragePool: { rotation: Math.PI / 2, stretch: [1.15, 2.2], offset: [0.32, 0], brightness: 0.72, colors: ['#ff6814', '#8f2206', '#ffb033'] },
        shimmerWaves: { rotation: Math.PI / 2, stretch: [1.18, 1.45], offset: [0.95, 0], size: 1.35, colors: ['#ffd04d', '#ff6414'] },
        horizonGlints: { rotation: Math.PI / 2, offset: [0.18, 0], colors: ['#fff4c2', '#ffb238'] },
        heatWisps: { stretch: [0.5, 1.4], offset: [0, -0.25], size: 1.3, colors: ['#ff9c2a', '#ffe066'] },
      },
    },
    stackedLakes: {
      about: 'Several silver-blue false-water lakes stacked up the horizon overlap and merge into one tall shimmering mirage sheet.',
      colors: ['#a9ecff', '#2b3947', '#e6fbff', '#ffffff'],
      glow: 0.55,
      intensity: 1.15,
      params: { sheenStrength: 1.95, poolWidth: 1.25, wobbleSpeed: 1, horizonThin: 0.3, shimmerHeight: 1.15, glintRate: 7, heatWisps: 5 },
      parts: {
        tarmacStrip: { brightness: 0.62, colors: ['#1d2735', '#234a6b', '#8b9bb0'] },
        miragePool: { offset: [0, 0.12], stretch: [1.08, 1.1], colors: ['#59c8ee', '#2578a8'] },
        shimmerWaves: { size: 3.8, offset: [0, -0.02], stretch: [1.14, 1.0], glow: 0.32, brightness: 0.92, colors: ['#b6eeff', '#4fb9e8'] },
        horizonGlints: { offset: [0, 0.26], stretch: [1.0, 1.8], colors: ['#ffffff', '#c2f3ff'] },
        heatWisps: { offset: [0, 0.05], colors: ['#c9f5ff', '#6fd4f5', '#e8fbff'] },
      },
    },
  },
  build(fx) {
    compose(fx, false);
  },
  reduced(fx) {
    compose(fx, true);
  },
});
