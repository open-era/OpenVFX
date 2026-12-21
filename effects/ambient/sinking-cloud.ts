import { clamp01, defineEffect, ease, fade, keys, pulse, TAU } from '../../core/index.ts';
import type { Fx, Particle } from '../../core/index.ts';

type Params = 'density' | 'area' | 'height' | 'sink' | 'sway' | 'cloudSize' | 'grains' | 'rise';

/** 3 s loop: whole number of frames in toon (15 fps = 45) and pixel (12 fps = 36), so stepped themes never stutter. */
const PERIOD = 3;
/** Seconds after stop() while in-flight cloudy particles thin out and settle away. */
const RELEASE = 1.2;
/** Air drag so gravity settles particles into a slow, steady terminal sink rather than accelerating fast. */
const DRAG = 2.8;
const DOWN = -Math.PI / 2;
const UP = Math.PI / 2;
/** Cap total in-air particles so max density + max area + high intensity stays well inside the budget. */
const MOST = 460;

/**
 * Shared builder for full and reduced-motion versions.
 * When `calm` is true, sinking slows to a serene drift with minimal sway and spin, keeping full cloudy depth and sound.
 */
function make(fx: Fx<Params>, calm: boolean): void {
  const area = fx.p.area;
  const height = fx.p.height;
  const half = area / 2;
  const top = height / 2;
  const density = fx.p.density;
  const sink = fx.p.sink;
  const sway = fx.p.sway * (calm ? 0.16 : 1);
  const rise = fx.p.rise;
  const grainAmt = fx.p.grains;

  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const pixel = fx.look.theme.pixel > 0;
  const onLight = fx.look.backdrop === 'light';
  const pace = calm ? 0.56 : 1;
  // In soft themes, 'disc' draws a smooth pillowy cloud billow (whereas 'puff' is textured wispy smoke); keep flat themes on themed 'puff'.
  const billow = soft ? 'disc' : 'puff';

  // Balance puff scale across soft (blurred) and flat/pixel (chunked) themes so neon feels lushly cloudy while flat stays airy and readable.
  const cloudScale = (fx.p.cloudSize * (calm ? 1.12 : 1) * (soft ? 1.18 : pixel ? 0.78 : 0.88)) / Math.sqrt(fx.look.chunk);
  const wispScale = (fx.p.cloudSize * (calm ? 1.1 : 1) * (soft ? 1.32 : pixel ? 0.78 : 0.88)) / Math.sqrt(fx.look.chunk);
  const moteScale = (0.8 + 0.32 * fx.p.cloudSize) * (calm ? 1.15 : 1) * (soft ? 1.05 : 0.92);
  const grainScale = (0.84 + 0.24 * fx.p.cloudSize) * (calm ? 1.12 : 1) * (soft ? 1.15 : 0.9);

  // Scale emission rates with field area and cap total in-air particles cleanly.
  const areaFactor = (area * height) / (5.4 * 5.2);
  const veilBase = (flat ? 4.2 : 9.5) * areaFactor;
  const cloudBase = (flat ? (pixel ? 8.5 : 10.5) : 18) * areaFactor;
  const wispBase = (flat ? 5.5 : 11.5) * areaFactor;
  const moteBase = (flat ? 11 : 17) * areaFactor;
  const grainBase = (flat ? 10 : 15) * areaFactor * grainAmt;

  const rawInAir = (
    veilBase * PERIOD + cloudBase * PERIOD + wispBase * PERIOD + moteBase * PERIOD + grainBase * (PERIOD / 2)
  ) * density * fx.intensity;
  const k = density * fx.intensity * Math.min(1, MOST / Math.max(1e-6, rawInAir));

  // Spawn bands: sinking clouds enter gently across the upper-to-mid zone and drift down toward the base;
  // counter-current layers invert their vertical bias smoothly as `rise` lifts them upward.
  const sinkFrom = { shape: 'box' as const, w: area * 0.88, h: height * 0.56, at: [0, top * 0.34] as const };
  const veilFrom = { shape: 'box' as const, w: area * 0.84, h: height * 0.54, at: [0, top * 0.32] as const };
  const driftBias = top * (0.32 - 0.64 * clamp01(rise));
  const driftFrom = { shape: 'box' as const, w: area * 0.9, h: height * 0.58, at: [0, driftBias] as const };

  // Soft elliptical-plus-box clipping inside [-half, half] x [-top, top] so the field reads as a natural drifting cloud
  // rather than a cropped rectangle, without writing p.x / p.y (preserves wind, gravity and floor).
  const rx = Math.max(0.6, half - 0.12);
  const ry = Math.max(0.6, top - 0.12);
  const clipEdge = (p: Particle): void => {
    const nx = Math.abs(p.x) / rx;
    const ny = Math.abs(p.y) / ry;
    // Soft superellipse distance (power 3): naturally rounded corners with wide airy body.
    const d = Math.pow(nx * nx * nx + ny * ny * ny, 1 / 3);
    const edge = ease.smooth(clamp01((1.0 - d) / 0.28));
    if (flat) {
      p.size *= edge;
      if (edge < 0.08) p.alpha = 0;
    } else {
      p.alpha *= edge;
    }
  };

  // Gentle billowy breathing on sinking cloud puffs so they feel soft and volumetric without flickering flat themes.
  const billowEach = (p: Particle): void => {
    if (!calm) {
      const wave = Math.sin(p.age * (1.05 + p.r[2] * 0.85) + p.r[0] * TAU);
      p.size *= 1 + 0.1 * wave;
    }
    clipEdge(p);
  };

  // Flat themes shrink cleanly to 0 at full alpha (zero ghosts or checkerboards); soft themes blend gentle alpha + size.
  const cloudSizeOver = flat
    ? keys([0, 0], [0.16, 1], [0.78, 0.94], [1, 0])
    : keys([0, 0.48], [0.18, 1.04], [0.74, 1.16], [1, 0.26]);
  const cloudAlphaOver = flat ? 1 : fade(0.16, 0.3);

  const speckSizeOver = flat
    ? keys([0, 0], [0.14, 1], [0.82, 0.9], [1, 0])
    : keys([0, 0.35], [0.15, 1], [0.8, 0.92], [1, 0.22]);
  const speckAlphaOver = flat ? 1 : fade(0.14, 0.28);

  const closeLayer = flat
    ? { size: keys([0, 1], [0.34, 0]) }
    : { size: keys([0, 1], [0.82, 0.25], [0.96, 0]), alpha: keys([0, 1], [0.64, 0.38], [0.92, 0]) };

  const waver = (scale: number, freq: number) => ({ amp: 0.32 * sway * scale, freq: calm ? freq * 0.45 : freq });

  // Vertical gravity (positive = down, negative = buoyant rise). Scales mildly with height so tall columns fill evenly.
  const tall = Math.max(0.78, height / 5.2);
  const gVeil = 2.2 * sink * pace * tall;
  const gCloud = 3.15 * sink * pace * tall;
  const gWisp = (2.1 - 4.4 * rise) * sink * pace * tall;
  const gMote = (2.5 - 5.1 * rise) * sink * pace * tall;
  const gGrain = 4.1 * sink * pace * tall;

  // ---- 1. Slow background cloudy veil: broad soft puffs drifting lazily down behind the main cloud particles
  fx.sprites({
    name: 'veil',
    sprite: billow,
    rate: veilBase * k,
    life: [1.9, PERIOD],
    from: veilFrom,
    dir: DOWN,
    spread: 0.65,
    speed: [0.08 * sink * pace, 0.22 * sink * pace],
    gravity: gVeil,
    drag: DRAG,
    size: flat ? [0.22 * cloudScale, 0.34 * cloudScale] : [0.4 * cloudScale, 0.64 * cloudScale],
    aspect: [1.05, 1.38],
    rot: [0, TAU],
    spin: calm ? [-0.1, 0.1] : [-0.4, 0.4],
    sizeOver: cloudSizeOver,
    alpha: flat ? 0.94 : (onLight ? 0.32 : 0.26),
    alphaOver: cloudAlphaOver,
    color: ['secondary', 'primary', 'secondary'],
    glow: 0.06,
    wobble: waver(0.7, 0.52),
    each: billowEach,
    close: closeLayer,
  });

  // ---- 2. Main sinking cloudy particles: distinct billowing puffs drifting and settling slowly downward
  fx.sprites({
    name: 'clouds',
    sprite: billow,
    rate: cloudBase * k,
    life: [1.7, PERIOD],
    from: sinkFrom,
    dir: DOWN,
    spread: 0.72,
    speed: [0.1 * sink * pace, 0.28 * sink * pace],
    gravity: gCloud,
    drag: DRAG,
    size: flat ? [0.19 * cloudScale, 0.32 * cloudScale] : [0.24 * cloudScale, 0.42 * cloudScale],
    aspect: [0.95, 1.28],
    rot: [0, TAU],
    spin: calm ? [-0.14, 0.14] : [-0.68, 0.68],
    sizeOver: cloudSizeOver,
    alpha: flat ? 0.98 : (onLight ? 0.62 : 0.54),
    alphaOver: cloudAlphaOver,
    color: fx.recoloured('clouds', true) ? ['primary', 'primary', 'secondary'] : ['core', 'primary', 'secondary'],
    glow: 0.14,
    wobble: waver(0.95, 0.64),
    each: billowEach,
    close: closeLayer,
  });

  // ---- 3. Elongated drifting wisps: curling cloudy tendrils lagging behind (or rising gently when rise > 0)
  const wispDir = gWisp >= 0 ? DOWN : UP;
  fx.sprites({
    name: 'wisps',
    sprite: 'puff',
    rate: wispBase * k,
    life: [1.6, PERIOD],
    from: driftFrom,
    dir: wispDir,
    spread: 0.85,
    speed: [0.08 * sink * pace, 0.22 * sink * pace],
    gravity: gWisp,
    drag: DRAG,
    size: flat ? [0.12 * wispScale, 0.2 * wispScale] : [0.19 * wispScale, 0.33 * wispScale],
    aspect: [1.35, 1.85],
    rot: [0, TAU],
    spin: calm ? [-0.16, 0.16] : [-0.85, 0.85],
    sizeOver: cloudSizeOver,
    alpha: flat ? 0.95 : (onLight ? 0.64 : 0.58),
    alphaOver: cloudAlphaOver,
    color: ['accent', 'accent', 'primary', 'secondary'],
    glow: 0.24,
    wobble: waver(1.2, 0.78),
    each: clipEdge,
    close: closeLayer,
  });

  // ---- 4. Suspended misty motes: soft luminous droplets weaving gently among the sinking cloud particles
  const moteDir = gMote >= 0 ? DOWN : UP;
  fx.sprites({
    name: 'motes',
    sprite: 'mote',
    rate: moteBase * k,
    life: [1.5, PERIOD],
    from: driftFrom,
    dir: moteDir,
    spread: 0.9,
    speed: [0.08 * sink * pace, 0.22 * sink * pace],
    gravity: gMote,
    drag: DRAG,
    size: [0.065 * moteScale, 0.112 * moteScale],
    sizeOver: speckSizeOver,
    alpha: flat ? 0.96 : 0.8,
    alphaOver: speckAlphaOver,
    color: fx.recoloured('motes', true) ? ['accent', 'primary', 'secondary'] : ['core', 'accent', 'accent', 'accent'],
    glow: 0.48,
    wobble: waver(1.25, 0.9),
    each: clipEdge,
    close: closeLayer,
  });

  // ---- 5. Fine settling sediment grains: heavier specks sifting steadily downward through the cloudy veil
  if (grainBase > 0) {
    fx.sprites({
      name: 'grains',
      sprite: 'shard',
      rate: grainBase * k,
      life: [0.9, PERIOD / 2],
      from: sinkFrom,
      dir: DOWN,
      spread: 0.55,
      speed: [0.14 * sink * pace, 0.32 * sink * pace],
      gravity: gGrain,
      drag: DRAG,
      size: [0.054 * grainScale, 0.092 * grainScale],
      aspect: [1.05, 1.45],
      rot: [0, TAU],
      spin: calm ? [-0.25, 0.25] : [-2.0, 2.0],
      sizeOver: speckSizeOver,
      alpha: flat ? 0.98 : 0.88,
      alphaOver: speckAlphaOver,
      color: ['accent', 'accent', 'primary'],
      glow: 0.26,
      wobble: waver(0.65, 1.0),
      each: clipEdge,
      close: closeLayer,
    });
  }

  // ---- Subtle ambient light tied to the cloudy veil for hosts with lighting
  fx.light({
    name: 'veil',
    pos: [0, 0],
    color: 'primary',
    intensity: (u) => (0.34 + 0.08 * pulse(1)(u)) * Math.min(1.4, 0.65 + 0.35 * density),
    radius: Math.max(2.8, Math.max(area, height) * 0.85),
    close: { alpha: keys([0, 1], [0.55, 0.25], [0.88, 0]) },
  });

  // Soft, low-pitched airy hush for slowly drifting cloudy sediment; loops cleanly and stops on stop().
  fx.sound('rain', { loop: true, pitch: 0.52, volume: Math.min(0.45, 0.16 + 0.14 * density) });
}

export default defineEffect({
  id: 'ambient.sinking-cloud',
  title: 'Sinking cloudy particles',
  category: 'ambient',
  use: 'Soft cloudy particles, misty motes and fine sediment drifting and sinking slowly through the air or water: place over the area and stop it when the air clears.',
  find: {
    en: [
      'cloudy particles sinking slowly', 'sinking cloud', 'settling dust', 'slow sinking particles',
      'cloudy sediment', 'drifting mist particles', 'falling cloud puffs', 'slowly rising sinking sand',
      'marine snow', 'settling fog',
    ],
    zh: ['缓慢下沉的云状粒子', '下沉云雾', '沉降微粒', '缓缓飘落的烟尘', '浮尘沉降', '缓慢起伏的沙粒'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.4,
  extent: 3.1,
  // At area 8.0, height 7.4 and cloudSize 1.6 together, clipped puffs stay comfortably inside 5.2 units.
  extentMax: 5.2,
  elemental: true,
  kind: 'vapour',
  objects: [],
  params: {
    density: { default: 1, min: 0.35, max: 2.2, about: 'How thickly the cloudy particles, wisps and motes fill the area.' },
    area: { default: 5.4, min: 2.4, max: 8.0, about: 'Width of the sinking cloudy particle field in units.' },
    height: { default: 5.2, min: 2.4, max: 7.4, about: 'Height of the column the particles sink through in units.' },
    sink: { default: 1, min: 0.4, max: 2.0, about: 'How briskly the cloudy particles and sediment grains sink downward.' },
    sway: { default: 1, min: 0, max: 2.2, about: 'How strongly the particles weave sideways as they sink; 0 drifts straight vertically.' },
    cloudSize: { default: 1, min: 0.5, max: 1.6, about: 'Size of the billowing cloudy puffs and drifting wisps.' },
    grains: { default: 1, min: 0, max: 2.5, about: 'How many fine sediment grains sift downward alongside the clouds; 0 removes the fine grains.' },
    rise: { default: 0, min: -0.6, max: 1, about: 'Counter-current buoyancy on wisps and motes: negative sinks faster, 0 sinks gently, 1 lifts wisps and motes slowly upward while heavier grains sink.' },
  },
  variants: {
    sinkingSand: {
      about: 'Warm golden sand drifting slowly in counter-current: fine sandy plumes and motes rise gently while heavier sand grains and dusty clouds sink.',
      colors: ['#e8c37a', '#a36e2c', '#f7e4b5', '#fff8e3'],
      params: { density: 1.5, sink: 0.85, sway: 1.35, cloudSize: 0.62, grains: 2.35, rise: 0.9 },
    },
    abyssalSnow: {
      about: 'Deep-sea marine snow: pale cyan and white organic cloudy flecks sinking lazily through still water.',
      colors: ['#8ce6ff', '#24668a', '#d4f7ff', '#ffffff'],
      params: { density: 1.15, sink: 0.52, sway: 1.6, cloudSize: 0.76, grains: 1.45, rise: 0 },
    },
    toxicFallout: {
      about: 'Heavy acid-green smog puffs and dense sulfurous ash grains sinking thickly through polluted air.',
      colors: ['#8cff3b', '#3a6e18', '#d9ff66', '#f2ffd1'],
      params: { density: 1.85, sink: 1.45, sway: 0.75, cloudSize: 1.35, grains: 1.75, rise: -0.35 },
    },
    dreamMist: {
      about: 'Ultra-slow lavender and rose-gold cloudy puffs drifting languidly with no heavy sediment grains.',
      colors: ['#d49cff', '#6b3fa0', '#ffb8e6', '#fff2fc'],
      glow: 1.35,
      params: { density: 1.1, sink: 0.48, sway: 1.9, cloudSize: 1.3, grains: 0, rise: 0.15 },
      parts: { grains: { off: true } },
    },
    woodDust: {
      about: 'Fine warm sawdust and wood dust specks drifting and settling gently downward through workshop air.',
      colors: ['#b8763e', '#6e411d', '#d9a466', '#f2d4a7'],
      glow: 0.25,
      params: { density: 2.0, area: 5.4, height: 4.8, sink: 0.72, sway: 0.85, cloudSize: 0.56, grains: 2.5, rise: -0.1 },
      parts: {
        veil: { off: true },
        clouds: { size: 0.66 },
        wisps: { size: 0.72 },
        motes: { size: 0.88 },
        grains: { size: 0.96 },
      },
    },
    fogCurtain: {
      about: 'A broad curtain of cool grey fog drops in soft overlapping folds.',
      colors: ['#94a9b6', '#607587', '#bdcdd5', '#c2d1da'],
      glow: 0,
      params: { density: 2.2, area: 8, height: 5.2, sink: 1.7, sway: 0.08, cloudSize: 1.6, grains: 0 },
      parts: {
        veil: { offset: [0, 0.55], stretch: [0.86, 0.82], size: 1.95 },
        clouds: { stretch: [0.86, 1.12], size: 1.62 },
        wisps: { off: true },
        motes: { off: true },
      },
    },
    swayingMist: {
      about: 'A narrow column of silvery mist sways from side to side as soft billows drift down.',
      colors: ['#acbfcb', '#71889a', '#c5d6db', '#d9e5ea'],
      glow: 0.08,
      speed: 0.75,
      params: { density: 2, area: 2.4, height: 7.4, sink: 0.86, sway: 2.2, cloudSize: 1.5, grains: 0 },
      parts: {
        veil: { offset: [0, -0.45], stretch: [0.72, 1.03], size: 1.58 },
        clouds: { stretch: [0.84, 0.94], size: 1.23 },
        wisps: { off: true },
        motes: { off: true },
      },
    },
    gildedFlecks: {
      about: 'Bright flecks of gold leaf drift down among tiny glints of amber dust.',
      colors: ['#f19d16', '#a8580d', '#ffda58', '#fff3b0'],
      glow: 1.05,
      speed: 0.72,
      params: { density: 1.28, area: 5.6, height: 5.6, sink: 0.96, sway: 1.1, grains: 2.5, rise: -0.12 },
      parts: {
        veil: { off: true },
        clouds: { size: 0.23, colors: ['#ffc536', '#cb7812', '#ffeaa1'] },
        wisps: { off: true },
        motes: { size: 0.68, colors: ['#ffc12b', '#b86a0b', '#ffe999'] },
        grains: { size: 1.46 },
      },
    },
    sandStreaks: {
      about: 'Vertical curtains of golden sand streaks and fine grit falling straight down from a dusty desert cloud base.',
      colors: ['#d4a162', '#734d27', '#f5d48e', '#fff4d6'],
      glow: 0.38,
      params: { density: 1.9, area: 7.4, height: 5.0, sink: 1.9, sway: 0, cloudSize: 1.25, grains: 2.5, rise: -0.6 },
      parts: {
        veil: { offset: [0, 1.48], stretch: [0.68, 0.36], speed: 0.28, size: 1.75, colors: ['#b8834a', '#5c3c1e', '#dfc08b'] },
        clouds: { offset: [0, 1.38], stretch: [0.66, 0.38], speed: 0.32, size: 1.65, colors: ['#c79156', '#6b4623', '#ebd09b'] },
        wisps: { offset: [0, -0.32], stretch: [0.44, 1.22], speed: 1.5, size: 0.92 },
        motes: { offset: [0, -0.38], stretch: [0.4, 1.26], speed: 1.55, size: 1.05, colors: ['#f7d999', '#d69c4c', '#fff6db'] },
        grains: { offset: [0, -0.38], stretch: [0.34, 1.32], speed: 1.65, size: 1.25, colors: ['#f7d999', '#d69c4c', '#fff6db'] },
      },
    },
    brownedSolids: {
      about: 'Toasted brown milk solids sift down and gather in a warm golden pool of melted butter.',
      colors: { primary: '#ffd24a', secondary: '#e2a02b', accent: '#6b3210', core: '#fff6d2' },
      glow: 0.45,
      speed: 0.7,
      params: { density: 1.65, area: 5.8, height: 5.2, sink: 0.8, sway: 0.45, cloudSize: 0.85, grains: 2.5, rise: -0.15 },
      parts: {
        veil: { density: 1, size: 1.4, opacity: 1, offset: [0, 0.2], glow: 0.35, colors: { primary: '#f6c84a', secondary: '#e0a02c' } },
        clouds: { density: 0.6, size: 0.72, opacity: 0.6, offset: [0, 0.35], glow: 0.55, colors: { primary: '#ffd24a', secondary: '#e2a02b', core: '#fff6d2' } },
        wisps: { off: true },
        motes: { density: 0.35, size: 0.55, opacity: 0.7, offset: [0, 0.1], colors: { accent: '#d08a26', core: '#ffefb0' } },
        grains: { density: 1.4, size: 3.2, offset: [0, -1.0], stretch: [1, 0.78], glow: 0.45, colors: { primary: '#9a5017', accent: '#4a1f07' } },
      },
    },
    milkyPrecipitate: {
      about: 'A dense milky white precipitate billows and settles slowly in a narrow quiet column, like a cloudy suspension in a beaker.',
      colors: ['#f2f6f5', '#9cb1b5', '#dde8e7', '#ffffff'],
      glow: 0,
      speed: 0.7,
      params: { density: 1.75, area: 3.2, height: 6.4, sink: 0.58, sway: 0.16, cloudSize: 1.35, grains: 0, rise: 0 },
      parts: {
        veil: { density: 1.35, size: 1.45, stretch: [0.95, 1.08], opacity: 0.9, colors: ['#e6efee', '#a3b6ba', '#d5e1e0'] },
        clouds: { density: 1.35, size: 1.45, stretch: [0.92, 1.12], opacity: 1, colors: ['#f7fbfa', '#9cb1b5', '#e4eeed'] },
        wisps: { off: true },
        motes: { off: true },
        grains: { off: true },
      },
    },
    sunlitSilt: {
      about: 'Fine sunlit silt drifting lazily through warm shafts of light in shallow green-tinted water.',
      colors: ['#ffc84a', '#4f9e7a', '#ffe17d', '#fffaeb'],
      glow: 1.55,
      speed: 0.58,
      params: { density: 1.4, area: 6.4, height: 6.0, sink: 0.5, sway: 1.3, cloudSize: 0.66, grains: 1.9, rise: 0.7 },
      parts: {
        veil: { density: 0.45, size: 1.2, opacity: 0.45, offset: [0, 0.35], glow: 0.95, colors: ['#ffdd94', '#66a986', '#ffecb2'] },
        clouds: { density: 0.6, size: 0.66, opacity: 0.6, offset: [0, 0.25], glow: 1.0, colors: ['#ffdc8c', '#6db08d', '#fff4d0'] },
        wisps: { density: 0.95, size: 1.2, stretch: [0.36, 1.5], opacity: 1, speed: 0.8, offset: [0, 0.55], glow: 1.5, colors: ['#ffe084', '#c2a04e', '#fff7cc'] },
        motes: { density: 1.35, size: 1.55, glow: 1.6, colors: ['#fff7d6', '#ffc955', '#ffe68f'] },
        grains: { density: 1.55, size: 1.18, glow: 1.0, colors: ['#ffd275', '#c49a48', '#ffedb5'] },
      },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
