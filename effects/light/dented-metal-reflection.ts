import { clamp01, defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Fx, MeshSpec } from '../../core/index.ts';
import { dentCaustics, dentedMetalPlate, dentedReflection } from '../../shapes/dented-metal-reflection.ts';

type Params =
  | 'dents'
  | 'dentSize'
  | 'dentDepth'
  | 'warp'
  | 'candleHeight'
  | 'reflection'
  | 'flameWidth'
  | 'flicker'
  | 'glint'
  | 'motes';

// Two seconds: exact whole frames at 15 fps (toon: 30) and 12 fps (pixel: 24) for a stutter-free loop.
const PERIOD = 2;
const RELEASE = 0.58;
const TAU = Math.PI * 2;
const UP = Math.PI / 2;
const PLATE_W = 1.9;
const PLATE_D = 1.25;

// A plain wax column with a slightly melted, dished top, built as a lathe solid.
const candleBody: MeshSpec['geometry'] = {
  kind: 'lathe',
  profile: [
    [0, 0], [0.16, 0], [0.165, 0.025], [0.16, 0.06], [0.15, 0.10], [0.148, 0.45],
    [0.148, 0.53], [0.162, 0.555], [0.158, 0.59], [0.11, 0.605], [0.04, 0.615], [0, 0.618],
  ],
  segments: 16,
};

// A teardrop flame standing on the wick, also a lathe solid so it turns with the candle in 3D.
const flameBody: MeshSpec['geometry'] = {
  kind: 'lathe',
  profile: [
    [0, 0], [0.052, 0.04], [0.065, 0.12], [0.058, 0.20], [0.035, 0.28], [0.012, 0.34], [0, 0.36],
  ],
  segments: 12,
};

/** Shared builder for the full and reduced-motion versions so parts, colours and sounds stay aligned. */
function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;

  const dents = Math.round(fx.p.dents);
  const dentSize = fx.p.dentSize;
  const dentDepth = fx.p.dentDepth;
  const warp = fx.p.warp;
  const reflLen = fx.p.reflection;
  const flameW = fx.p.flameWidth;
  const glint = fx.p.glint;
  const candleScale = fx.p.candleHeight * (0.92 + 0.08 * k);

  // Per-play layout: dent jitter, brush grain and the candle's seat on the plate.
  const seed = fx.rand.next();
  const swayPhase = fx.rand.next() * TAU;
  const cx = 0.58 * (0.94 + 0.06 * k) + fx.rand.range(-0.05, 0.05);
  const away = 0.16 + fx.rand.range(-0.03, 0.03);
  const candleX = cx / PLATE_D;
  const candleY = away / PLATE_D;

  // Strictly periodic C1 flicker and sway curves over the 2 s cycle (f(0) === f(1) for whole harmonics).
  const amp = (calm ? 0.22 : 1) * fx.p.flicker;
  const cycles = 2;
  const flickerCurve = (u: number): number => {
    const a1 = Math.sin(u * cycles * TAU + swayPhase);
    const a2 = Math.sin(u * (cycles * 2) * TAU + swayPhase * 1.7 + 0.9);
    const raw = 0.5 + 0.34 * a1 + 0.16 * a2;
    return clamp01(0.55 + (raw - 0.5) * amp * 1.8);
  };
  const swayCurve = (u: number): number => {
    const s1 = Math.sin(u * cycles * TAU + swayPhase + 0.7);
    const s2 = Math.cos(u * (cycles + 1) * TAU - swayPhase * 0.8);
    return (0.68 * s1 + 0.32 * s2) * amp;
  };

  // Clean closing curves: flat themes shrink solid geometry shut well before release ends (zero ghosts).
  const shrinkShut = keys([0, 1], [0.08, 1.02], [0.55, 0], [1, 0]);
  const shrinkFast = keys([0, 1], [0.28, 0], [1, 0]);
  const fadeDim = keys([0, 1], [0.68, 0], [1, 0]);
  const shapeClose = flat ? { size: shrinkShut } : { size: ramp(1, 0.35, ease.in), alpha: fadeDim };
  const meshShrink = keys([0, 1], [0.25, 1], [0.88, 0], [1, 0]);
  const meshClose = flat ? { size: meshShrink } : { size: meshShrink, alpha: fadeDim };

  // ---- 1. Dented polished plate (`plate`, the object the reflection falls on).
  fx.shape(dentedMetalPlate, {
    name: 'plate',
    space: 'ground',
    pos: [0, 0],
    size: [PLATE_W, PLATE_D],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: flat ? 0 : 0.03,
    p: { seed, candleX, candleY, dents, dentSize, dentDepth },
    close: shapeClose,
  });

  // ---- 2. Candle reflection pinched and buckled inside the dents (`reflection`).
  fx.shape(dentedReflection, {
    name: 'reflection',
    space: 'ground',
    pos: [0, 0],
    size: [PLATE_W, PLATE_D],
    color: 'primary',
    color2: 'accent',
    color3: 'core',
    glow: flat ? 0 : 0.28,
    p: {
      seed, candleX, candleY, dents, dentSize, dentDepth,
      warp, reflection: reflLen, candleHeight: candleScale, flameWidth: flameW,
      flickerVal: flickerCurve, sway: swayCurve,
    },
    close: shapeClose,
  });

  // ---- 3. Rim glints, caustic rings and fold lines riding the dent rims (`caustics`).
  fx.shape(dentCaustics, {
    name: 'caustics',
    space: 'ground',
    pos: [0, 0],
    size: [PLATE_W, PLATE_D],
    color: 'accent',
    color2: 'primary',
    color3: 'core',
    glow: flat ? 0 : 0.3,
    p: { seed, candleX, candleY, dents, dentSize, dentDepth, glint, flickerVal: flickerCurve, sway: swayCurve },
    close: shapeClose,
  });

  // ---- 4. Standing candle in space: wax body and a flickering teardrop flame (`candle`).
  fx.mesh({
    name: 'candle',
    geometry: candleBody,
    size: candleScale,
    pos: [cx, away, 0],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    rim: 0.45,
    emissive: 0.08,
    close: meshClose,
    fallback: 'none',
  });
  fx.mesh({
    name: 'candle',
    geometry: flameBody,
    size: (u) => candleScale * (0.80 + 0.34 * flickerCurve(u)),
    pos: [cx, away, 0.6 * candleScale],
    color: 'core',
    color2: 'primary',
    color3: 'core',
    rim: 0.55,
    emissive: 0.9,
    close: meshClose,
    fallback: 'none',
  });

  // ---- 5. Buoyant dust motes rising off the candle-lit plate (`motes`), spatial in 3D and eased in 2D.
  const moteSizeOver = keys([0, 0.35], [0.20, 1], [0.72, 0.8], [1, 0]);
  fx.sprites({
    name: 'motes',
    sprite: 'mote',
    rate: fx.p.motes * fx.intensity,
    life: [0.5, 1],
    from: { shape: 'box', w: PLATE_W * 1.35, h: PLATE_D * 1.2, at: [0, 0.08] },
    flight: { from3d: { shape: 'sphere', at: [0, 0.28, 0], r: 0.48 }, tilt: 0.25, dragZ: 0.7, flowZ: 0.06 },
    dir: UP,
    spread: 1.15,
    speed: [0.10, 0.26],
    gravity: -0.42,
    drag: 0.7,
    wobble: { amp: 0.05, freq: 1.3 },
    size: [0.055, 0.105],
    sizeOver: moteSizeOver,
    alphaOver: flat ? undefined : fade(0.15, 0.38),
    color: ['core', 'accent', 'primary'],
    glow: flat ? 0 : 0.8,
    depthOffset: (p) => (p.r[3] - 0.5) * 0.34,
    close: { size: shrinkFast },
  });

  // ---- Audio: soft candle flame and a quiet puff when it is snuffed out.
  fx.sound('fire', { loop: true, volume: 0.16, pitch: 1.2 });
  fx.sound('pop', { when: 'stop', volume: 0.16, pitch: 0.85 });
}

export default defineEffect({
  id: 'light.dented-metal-reflection',
  title: 'Warped reflection on dented metal',
  category: 'light',
  use: 'Place on a polished metal plate with a candle standing on it to show the reflected flame pinching and buckling inside local dents.',
  find: {
    en: [
      'warped reflection on dented metal',
      'dented metal reflection',
      'candle reflection on dented steel',
      'pinched flame reflection',
      'buckled mirror reflection',
      'dents bending candle reflection',
      'polished dented plate',
    ],
    zh: [
      '凹陷金属上的扭曲倒影',
      '凹痕金属烛光反射',
      '坑洼金属板倒影',
      '凹凸金属上的烛影',
      '扭曲烛光反射',
      '金属凹坑反光',
    ],
  },
  events: ['fire.burn', 'ambient.fireflies'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0,
  extent: 1.95,
  kind: 'reflect',
  objects: ['plate', 'candle'],
  params: {
    dents: { default: 4, min: 2, max: 6, about: 'Number of local dents in the metal plate; each dent pinches the reflection.' },
    dentSize: { default: 1, min: 0.72, max: 1.32, about: 'Size of the dents relative to the plate.' },
    dentDepth: { default: 1, min: 0.45, max: 1.5, about: 'Depth of the dents: stronger bowl shadows and brighter rims.' },
    warp: { default: 1, min: 0.35, max: 1.65, about: 'How strongly the dents buckle and pinch the reflected candle.' },
    candleHeight: { default: 1, min: 0.75, max: 1.35, about: 'Height and size of the standing candle and its reflection.' },
    reflection: { default: 1, min: 0.62, max: 1.35, about: 'Length of the reflected candle stretched across the plate.' },
    flameWidth: { default: 1, min: 0.62, max: 1.4, about: 'Width of the reflected flame.' },
    flicker: { default: 0.7, min: 0.15, max: 1.2, about: 'Amount of flame sway, height pulse and brightness flicker.' },
    glint: { default: 1, min: 0.35, max: 1.6, about: 'Brightness of the dent rim glints and caustic rings.' },
    motes: { default: 14, min: 8, max: 30, about: 'Glowing dust motes drifting up off the plate per second.' },
  },
  variants: {
    deepDents: {
      about: 'A few wide, deep dents fold the candle reflection into bold pinches on dark steel.',
      colors: ['#c9d6e4', '#26313f', '#ffffff', '#ffe9a8'],
      params: { dents: 3, dentSize: 1.28, dentDepth: 1.45, warp: 1.55, glint: 1.25 },
    },
    brightCandle: {
      about: 'A tall candle and a long reflected flame stretch across an amber-lit plate with calm flicker.',
      colors: ['#ffbf47', '#6b3a14', '#ffedb0', '#fffbe8'],
      params: { candleHeight: 1.3, reflection: 1.3, flameWidth: 1.28, flicker: 0.35, glint: 1.15 },
      speed: 1.1,
    },
    hammeredSteel: {
      about: 'Many small shallow dents scatter crisp glints and gentle ripples over bright steel.',
      colors: ['#b8d4ee', '#2f3f57', '#e8f6ff', '#ffffff'],
      params: { dents: 6, dentSize: 0.78, dentDepth: 0.72, glint: 1.45, warp: 0.7 },
      speed: 0.85,
    },
    bareReflection: {
      about: 'The warped candle reflection, caustic glints and motes alone over your own metal plate and candle.',
      colors: ['#ffd27a', '#8a4a1f', '#fff1c2', '#ffffff'],
      params: { warp: 1.15, glint: 1.1 },
      parts: { plate: { off: true }, candle: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
