import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Rgb, Role } from '../../core/index.ts';
import { amberBacklight, smokeSilhouette } from '../../shapes/smoke-silhouette.ts';

type Param = 'height' | 'width' | 'smoke' | 'rim' | 'swirl' | 'rise' | 'backlight' | 'embers';

/** Three seconds: 45 frames at 15 fps (toon) and 36 frames at 12 fps (pixel). */
const DURATION = 3.0;
const UP = Math.PI / 2;

const lum = (c: Rgb): number => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];

/** Shared builder for normal and reduced-motion (`calm`) plays. */
function make(fx: Fx<Param>, calm: boolean): void {
  const H = fx.p.height;
  const W = fx.p.width;
  const smokeCount = fx.p.smoke;
  const rimWidth = fx.p.rim;
  const swirlAmt = fx.p.swirl;
  const riseAmt = fx.p.rise;
  const backAmt = fx.p.backlight;
  const emberCount = fx.p.embers;
  const n = fx.intensity;
  const soft = fx.look.edge > 0.2;
  const isPixel = fx.look.theme.pixel > 0;

  // Warm amber 'gold' is the signature backlight when no element overrides the palette; elemental plays follow 'primary'.
  const main: Role = fx.look.element ? 'primary' : 'gold';
  const hot: Role = lum(fx.look.rgb.core) > lum(fx.look.rgb.primary) ? 'core' : main;

  const figCenterY = 1.32 * H;
  const backSizeX = (1.18 + 0.38 * backAmt) * W;
  const backSizeY = (1.30 + 0.36 * backAmt) * H;
  const backOpen = keys([0, 0], [0.10, 0.75], [0.22, 0.96], [0.52, 1.0], [0.74, 0.82], [0.88, 0], [1, 0]);

  // ---- 1. Warm backlit smoke aura behind the silhouette and glowing pool beneath its feet
  const backEdge: Role = soft || fx.recoloured('backlight') ? 'accent' : 'secondary';
  fx.shape(amberBacklight, {
    name: 'backlight',
    at: 0.05,
    dur: 2.48,
    pos: [0, figCenterY],
    size: [backSizeX, backSizeY],
    color: main,
    color2: fx.recoloured('backlight', true) ? 'primary' : hot,
    color3: backEdge,
    alpha: soft ? clamp01(0.62 + 0.26 * backAmt) : 1,
    glow: soft ? 0.82 : 0.12,
    p: {
      open: backOpen,
      swirl: calm ? 0.3 : 0.6 + 0.45 * swirlAmt,
      scroll: calm ? 0.3 : 0.8 + 0.35 * riseAmt,
    },
  });

  fx.shape(amberBacklight, {
    name: 'backlight',
    space: 'ground',
    at: 0.04,
    dur: 2.38,
    pos: [0, 0.06],
    size: [backSizeX * 0.92, backSizeX * 0.62],
    color: main,
    color2: fx.recoloured('backlight', true) ? 'primary' : hot,
    color3: backEdge,
    alpha: soft ? clamp01(0.54 + 0.22 * backAmt) : 1,
    glow: soft ? 0.72 : 0.08,
    p: {
      open: keys([0, 0], [0.10, 0.82], [0.22, 1.0], [0.68, 0.82], [0.86, 0], [1, 0]),
      swirl: calm ? 0.25 : 0.65,
      scroll: calm ? 0.25 : 0.65,
    },
  });

  fx.light({
    name: 'backlight',
    at: 0.04,
    dur: 2.48,
    pos: [0, figCenterY * 0.9],
    radius: (1.7 + 0.65 * backAmt) * Math.max(W, H),
    color: main,
    intensity: keys([0, 0], [0.18, 0.85 * backAmt], [0.68, 0.72 * backAmt], [0.88, 0], [1, 0]),
  });

  // ---- 2. Billowing smoke bank rising behind the silhouette (dark shadowed plumes + amber-lit vapour)
  const puffScale = W * (soft ? 1.52 : 0.96);
  const darkSmokeCount = Math.max(4, Math.round(smokeCount * 0.65 * (isPixel ? 0.8 : 1) * n));
  const litSmokeCount = Math.max(4, Math.round(smokeCount * 0.58 * (isPixel ? 0.8 : 1) * n));

  fx.sprites({
    name: 'smoke',
    sprite: 'puff',
    at: 0.02,
    count: darkSmokeCount,
    emit: 1.68,
    life: [0.62, 0.92],
    from: { shape: 'box', w: 1.62 * W, h: 0.58 * H, at: [0, 0.42 * H] },
    dir: UP,
    spread: 0.82,
    speed: [0.55 * H, 1.15 * H],
    gravity: -0.92 * riseAmt,
    drag: 2.25,
    pull: calm ? undefined : { to: [0, figCenterY * 0.95], over: keys([0, 0], [0.35, 0.24], [0.75, 0.08], [1, 0]) },
    size: [0.32 * puffScale, 0.56 * puffScale],
    sizeOver: keys([0, 0.35], [0.22, 0.9], [0.68, 1.14], [0.90, 0.55], [1, 0]),
    rot: [0, TAU],
    spin: calm ? 0 : [-0.75, 0.75],
    wobble: calm ? undefined : { amp: 0.16 * W * swirlAmt, freq: 1.35 },
    color: fx.recoloured('smoke') ? ['primary', 'secondary', 'accent'] : ['secondary', 'dark'],
    alpha: soft ? 0.76 : 0.92,
    alphaOver: isPixel ? fade(0.08, 0.14) : fade(0.1, 0.24),
    glow: soft ? 0.12 : 0,
  });

  fx.sprites({
    name: 'smoke',
    sprite: 'puff',
    at: 0.06,
    count: litSmokeCount,
    emit: 1.72,
    life: [0.54, 0.84],
    from: { shape: 'box', w: 1.48 * W, h: 1.28 * H, at: [0, 1.02 * H] },
    dir: UP,
    spread: 0.98,
    speed: [0.42 * H, 0.98 * H],
    gravity: -1.1 * riseAmt,
    drag: 2.4,
    size: [0.26 * puffScale, 0.45 * puffScale],
    sizeOver: keys([0, 0.32], [0.24, 0.94], [0.72, 1.04], [1, 0]),
    rot: [0, TAU],
    spin: calm ? 0 : [-0.95, 0.95],
    wobble: calm ? undefined : { amp: 0.18 * W * swirlAmt, freq: 1.65 },
    color: [main, 'accent', 'secondary'],
    alpha: soft ? 0.58 : 0.88,
    alphaOver: isPixel ? fade(0.08, 0.14) : fade(0.1, 0.24),
    glow: soft ? 0.45 : 0.04,
  });

  // ---- 3. Coiling backlit smoke ribbons spiralling behind and around the forming silhouette
  const backWispArms = calm ? 1 : 2;
  const turns = (0.55 + 0.65 * swirlAmt) * (calm ? 0.5 : 1);
  for (let i = 0; i < backWispArms; i += 1) {
    const baseAngle = (i / Math.max(1, backWispArms)) * TAU + fx.rand.next() * TAU;
    const dirSign = i % 2 === 0 ? 1 : -1;
    const startAt = 0.05 + i * 0.12;
    const wispDur = 2.32 - i * 0.08;
    const radiusScale = (0.85 + 0.22 * i) * W;
    const ribbonColors: readonly Role[] = i % 2 === 0 ? [main, 'secondary', 'accent'] : ['accent', main, 'secondary'];

    fx.ribbon({
      name: 'wisps',
      at: startAt,
      dur: wispDur,
      path: (s, u) => {
        const y = (0.08 + s * 2.38) * H;
        const pinch = 1 - 0.34 * ease.smooth(s);
        const swirlR = radiusScale * pinch * (0.76 + 0.32 * swirlAmt * (1 - 0.28 * u));
        const ang = baseAngle + dirSign * (s * turns * TAU + (calm ? 0.2 : 1.05) * u * TAU);
        return [Math.cos(ang) * swirlR, y + Math.sin(ang) * 0.08 * H];
      },
      head: keys([0, 0], [0.34, 0.92], [0.74, 1.0], [1, 1]),
      tail: keys([0, 0], [0.22, 0.04], [0.66, 0.34], [0.94, 1.0], [1, 1]),
      width: keys([0, 0], [0.16, 0.26 * W], [0.60, 0.18 * W], [0.90, 0], [1, 0]),
      taper: (s) => Math.sin(clamp01(s) * Math.PI),
      color: ribbonColors,
      alpha: soft ? 0.70 : 1,
      glow: soft ? 0.65 : 0.06,
    });
  }

  // ---- 4. The condensing rim-lit smoke silhouette (solid dark smoke interior blocking the backlight, glowing amber rim)
  fx.shape(smokeSilhouette, {
    name: 'silhouette',
    at: 0.16,
    dur: 2.48,
    pos: [0, figCenterY],
    size: [1.66 * W, 1.84 * H],
    color: fx.recoloured('silhouette') ? 'secondary' : 'dark',
    color2: fx.recoloured('silhouette', true) ? 'primary' : main,
    color3: fx.recoloured('silhouette') || soft ? 'accent' : 'secondary',
    alpha: keys([0, 1], [0.96, 1], [0.985, 0], [1, 0]),
    glow: soft ? 0.05 : 0,
    p: {
      form: keys([0, 0], [0.34, 1], [1, 1]),
      dissolve: keys([0, 0], [0.68, 0], [0.96, 1], [1, 1]),
      breadth: clamp01((W - 0.55) / 1.1) * 0.45 + 0.82,
      rim: rimWidth,
      rimGlow: 0.78 + 0.5 * backAmt,
      sway: calm ? 0 : 0.032 * (0.65 + 0.35 * swirlAmt),
      scroll: calm ? 0.35 : 0.8 + 0.35 * riseAmt,
    },
  });

  // ---- 5. Subtle foreground hem wisp curling across the lower cloak (leaves head & shoulders unobstructed)
  const hemAngle = fx.rand.next() * TAU;
  fx.ribbon({
    name: 'wisps',
    at: 0.14,
    dur: 2.15,
    path: (s, u) => {
      const y = (0.12 + s * 1.18) * H;
      const swirlR = (0.95 - 0.35 * s) * W * (0.8 + 0.25 * swirlAmt);
      const ang = hemAngle + s * (0.5 + 0.45 * swirlAmt) * TAU + (calm ? 0.15 : 0.9) * u * TAU;
      return [Math.cos(ang) * swirlR, y];
    },
    head: keys([0, 0], [0.32, 0.9], [0.72, 1.0], [1, 1]),
    tail: keys([0, 0], [0.24, 0.06], [0.68, 0.4], [0.93, 1.0], [1, 1]),
    width: keys([0, 0], [0.16, 0.18 * W], [0.60, 0.14 * W], [0.90, 0], [1, 0]),
    taper: (s) => Math.sin(clamp01(s) * Math.PI),
    color: [main, 'accent', 'secondary'],
    alpha: soft ? 0.62 : 1,
    glow: soft ? 0.58 : 0.04,
  });

  // Dispersal smoke burst right as the silhouette unravels back into rising vapour.
  fx.sprites({
    name: 'smoke',
    sprite: 'puff',
    at: 1.70,
    count: Math.max(4, Math.round(smokeCount * 0.48 * (isPixel ? 0.8 : 1) * n)),
    emit: 0.44,
    life: [0.36, 0.56],
    from: { shape: 'box', w: 1.05 * W, h: 1.60 * H, at: [0, figCenterY] },
    dir: UP,
    spread: 1.18,
    speed: [0.48 * H, 1.08 * H],
    gravity: -1.18 * riseAmt,
    drag: 2.5,
    size: [0.24 * puffScale, 0.42 * puffScale],
    sizeOver: keys([0, 0.35], [0.28, 1.0], [0.78, 0.85], [1, 0]),
    rot: [0, TAU],
    spin: calm ? 0 : [-0.9, 0.9],
    color: fx.recoloured('smoke') ? ['accent', 'primary', 'secondary'] : [main, 'secondary', 'dark'],
    alpha: soft ? 0.64 : 0.88,
    alphaOver: isPixel ? fade(0.08, 0.14) : fade(0.08, 0.25),
    glow: soft ? 0.32 : 0,
  });

  // ---- 6. Buoyant glowing amber embers and light motes drifting around the silhouette
  const moteCount = Math.max(4, Math.round(emberCount * (isPixel ? 0.8 : 1) * n));
  fx.sprites({
    name: 'embers',
    sprite: 'mote',
    at: 0.10,
    count: moteCount,
    emit: 1.72,
    life: [0.46, 0.78],
    from: { shape: 'box', w: 1.55 * W, h: 1.75 * H, at: [0, 1.15 * H] },
    dir: UP,
    spread: 0.95,
    speed: [0.42 * H, 0.98 * H],
    gravity: -1.35 * riseAmt,
    drag: 2.15,
    size: [0.058, 0.12],
    sizeOver: keys([0, 0.3], [0.2, 1.0], [0.75, 0.75], [1, 0]),
    wobble: calm ? undefined : { amp: 0.12 * W * swirlAmt, freq: 2.2 },
    color: fx.recoloured('embers', true) ? ['primary', 'secondary'] : [hot, main, 'accent'],
    alpha: soft ? 0.9 : 0.96,
    alphaOver: isPixel ? fade(0.08, 0.14) : fade(0.1, 0.25),
    glow: 0.95,
  });

  fx.sprites({
    name: 'embers',
    sprite: 'spark',
    at: 0.26,
    count: Math.max(3, Math.round(emberCount * 0.45 * (isPixel ? 0.8 : 1) * n)),
    emit: 1.58,
    life: [0.38, 0.66],
    from: { shape: 'ring', r: 0.78 * W, at: [0, figCenterY * 0.9] },
    dir: UP,
    spread: 0.7,
    speed: [0.55 * H, 1.1 * H],
    gravity: -1.55 * riseAmt,
    drag: 2.3,
    size: [0.052, 0.088],
    aspect: [1.6, 2.8],
    sizeOver: keys([0, 0.4], [0.22, 1.0], [0.8, 0.55], [1, 0]),
    color: fx.recoloured('embers', true) ? ['primary', 'accent'] : [hot, main, 'accent'],
    alpha: 0.92,
    alphaOver: isPixel ? fade(0.08, 0.12) : fade(0.08, 0.24),
    glow: 0.95,
  });

  fx.feel({ shake: 0.06 });
  fx.sound('whoosh', { at: 0.02, volume: 0.65, pitch: 0.74 });
  fx.sound('rise', { at: 0.32, volume: 0.55, pitch: 0.86 });
  fx.sound('sweep', { at: 1.88, volume: 0.42, pitch: 0.78 });
}

export default defineEffect({
  id: 'smoke.silhouette',
  title: 'Smoke Silhouette',
  category: 'smoke',
  use: 'Place at a character or spawn point when backlit smoke swirls up to form a ghostly silhouette and dissolve back into vapour.',
  find: {
    en: [
      'amber lit smoke forming silhouette',
      'smoke silhouette',
      'backlit smoke figure',
      'smoke apparition',
      'amber smoke phantom',
      'mist forming figure',
      'rim lit smoke shadow',
    ],
    zh: ['琥珀光烟雾轮廓', '烟雾人影', '逆光烟雾剪影', '烟雾幻影', '金光烟雾显形'],
  },
  events: ['spawn', 'spawn.enemy', 'teleport.in', 'enemy.alert'],
  timing: 'once',
  duration: DURATION,
  center: [0, 1.45],
  extent: 2.2,
  extentMax: 3.4,
  elemental: true,
  kind: 'vapour',
  objects: [],
  params: {
    height: { default: 1.12, min: 0.8, max: 1.45, about: 'Height scale of the rising smoke column and silhouette.' },
    width: { default: 1.0, min: 0.72, max: 1.32, about: 'Breadth of the cloaked silhouette and billowing smoke plume.' },
    smoke: { default: 28, min: 12, max: 52, about: 'Number of billowing smoke puffs forming and dispersing the cloud.' },
    rim: { default: 0.095, min: 0.045, max: 0.18, about: 'Thickness and brilliance of the warm backlit rim tracing the silhouette.' },
    swirl: { default: 0.85, min: 0.25, max: 1.5, about: 'How tightly the coiling smoke ribbons spiral around the figure.' },
    rise: { default: 1.0, min: 0.55, max: 1.45, about: 'Upward buoyancy lifting the smoke puffs and glowing embers.' },
    backlight: { default: 1.0, min: 0.45, max: 1.45, about: 'Size and strength of the warm backlit glow behind and beneath the figure.' },
    embers: { default: 18, min: 6, max: 36, about: 'Number of glowing lit motes drifting upward around the silhouette.' },
  },
  variants: {
    emberWraith: {
      about: 'Blazing furnace-orange apparition with a thick rim glow and dense rising embers.',
      colors: ['#ff7a18', '#5c1908', '#ffd24c'],
      params: { rim: 0.16, embers: 32, backlight: 1.35, rise: 1.25 },
    },
    spectral: {
      about: 'Cold cyan-violet mist silhouette drifting slowly with wide swirling wisps.',
      colors: ['#42f5e6', '#2a2266', '#9b6bff'],
      speed: 0.78,
      params: { swirl: 1.35, smoke: 40, rim: 0.14, rise: 0.7 },
    },
    shadow: {
      about: 'Heavy crimson-rimmed shadow figure with subdued backlight and thick low smoke.',
      colors: ['#c9243f', '#26122e', '#9c2c66'],
      params: { width: 1.22, backlight: 0.65, smoke: 44, embers: 8 },
      parts: { backlight: { opacity: 0.7 } },
    },
    pillar: {
      about: 'Tall narrow golden apparition surging briskly upward without drifting embers.',
      colors: ['#ffc933', '#6b4214', '#ffe885'],
      params: { height: 1.38, width: 0.76, rise: 1.35, swirl: 0.5 },
      parts: { embers: { off: true } },
    },
    mugSteam: {
      about: 'Pale curls of steam rise from the rim of a mug, briefly forming a tiny figure before drifting apart.',
      colors: ['#fff5de', '#a3b3bf', '#e2ebec'],
      scale: 0.56,
      speed: 0.84,
      glow: 0.08,
      params: { height: 1.32, width: 0.76, smoke: 32, rim: 0.06, swirl: 0.67, rise: 1.36 },
      parts: {
        embers: { off: true },
        backlight: { off: true },
        silhouette: { colors: ['#fff6e6', '#8fa4b1', '#eef3f4'], opacity: 0.56 },
        smoke: { colors: ['#fff8e8', '#8da2b0', '#dfe9ed'], opacity: 0.32, size: 1.85 },
        wisps: { colors: ['#fff7e2', '#93aab7', '#deedf1'], opacity: 0.38, size: 2.1 },
      },
    },
    mistTwist: {
      about: 'Two coils of silver smoke twist upward and dissolve into pale mist.',
      colors: ['#b4c6d1', '#687e90', '#e1edf1'],
      speed: 0.82,
      glow: 0.15,
      params: { height: 1.28, width: 0.83, swirl: 1.46, smoke: 42, rise: 1.16 },
      parts: {
        silhouette: { off: true },
        backlight: { off: true },
        embers: { off: true },
        smoke: { opacity: 0.39, size: 2.15 },
        wisps: { opacity: 0.57, size: 1.9 },
      },
    },
    blueGroundMist: {
      about: 'Blue light shines through a low bank of mist as wisps curl across the ground.',
      colors: ['#338cff', '#173d87', '#86d8ff'],
      speed: 0.68,
      glow: 0.52,
      params: { height: 0.8, width: 1.32, rise: 0.55, swirl: 1.5, smoke: 52, backlight: 0.66 },
      parts: {
        silhouette: { off: true },
        embers: { off: true },
        backlight: { colors: ['#1e71ed', '#103681', '#5abaff'], opacity: 0.41, size: 0.83 },
        smoke: { colors: ['#488ee1', '#193f87', '#93d5ff'], opacity: 0.34, size: 1.18 },
        wisps: { colors: ['#4faaff', '#2f69cb', '#a0ddff'], opacity: 0.31, size: 2.25 },
      },
    },
    leaningFog: {
      about: 'A tall, narrow figure of pale drifting fog leans to one side as it condenses and thins apart.',
      colors: ['#d3e0e5', '#657883', '#eef6f7'],
      speed: 0.84,
      glow: 0.3,
      params: { height: 1.42, width: 0.74, smoke: 50, rim: 0.055, swirl: 0.72, rise: 0.86, backlight: 0.68, embers: 6 },
      parts: {
        embers: { off: true },
        silhouette: { opacity: 0.62, rotation: 0.32, offset: [0.3, 0] },
        backlight: { opacity: 0.62, size: 0.9 },
        smoke: { opacity: 0.78, size: 1.3, rotation: 0.24, offset: [0.18, 0] },
        wisps: { opacity: 0.7, size: 1.5, rotation: 0.26, offset: [0.2, 0] },
      },
    },
    swayingSteam: {
      about: 'An upright figure of pale steam condenses out of curling vapour and sways from side to side.',
      colors: ['#e8f4f2', '#748e97', '#f7fcfb'],
      speed: 0.92,
      glow: 0.26,
      params: { height: 1.38, width: 0.9, smoke: 50, rim: 0.06, swirl: 1.5, rise: 0.86, backlight: 0.72, embers: 6 },
      parts: {
        embers: { off: true },
        silhouette: { colors: ['#f4fbf9', '#6f8a94', '#e9f3f3'], opacity: 0.66 },
        backlight: { opacity: 0.58, size: 0.92 },
        smoke: { opacity: 0.64, size: 1.52 },
        wisps: { opacity: 0.66, size: 1.8 },
      },
    },
    mistBehemoth: {
      about: 'A towering pale mist creature looms up with a long wake of vapour streaming behind it.',
      colors: ['#dfeaf2', '#5b7380', '#f4fafd'],
      scale: 2,
      speed: 0.86,
      glow: 0.14,
      wind: -3,
      params: { height: 0.8, width: 0.98, smoke: 46, rim: 0.055, swirl: 0.85, rise: 0.85, backlight: 0.7, embers: 6 },
      parts: {
        embers: { off: true },
        silhouette: { colors: ['#edf6fb', '#5b7380', '#dbe8f0'], opacity: 0.62, offset: [0.2, 0] },
        backlight: { opacity: 0.52, size: 0.92, offset: [0.2, 0] },
        smoke: { colors: ['#f3f9fc', '#6d8794', '#e4eff6'], opacity: 0.5, size: 1.3, offset: [-0.18, 0] },
        wisps: { colors: ['#eaf4f9', '#748e9b', '#dfecf3'], opacity: 0.52, size: 1.6, offset: [-0.24, 0] },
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
