import { defineEffect, fade, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { openSeamFloorboards } from '../../shapes/sparkling-dust-floorboards.ts';

type Params =
  | 'dustCount'
  | 'dustSize'
  | 'fallSpeed'
  | 'moteSpread'
  | 'floorRadius'
  | 'seamGap'
  | 'sparkleCount'
  | 'sparkleSize'
  | 'hazeCount';

const DURATION = 2.0;
const RELEASE = 0.5;

/** Shared builder for the full motion and reduced motion (`calm`). */
function make(fx: Fx<Params>, calm: boolean): void {
  const dustCount = fx.p.dustCount;
  const dustSize = fx.p.dustSize;
  const fallSpeed = fx.p.fallSpeed;
  const moteSpread = fx.p.moteSpread;
  const F = fx.p.floorRadius;
  const seamGap = fx.p.seamGap;
  const sparkleCount = fx.p.sparkleCount;
  const sparkleSize = fx.p.sparkleSize;
  const hazeCount = fx.p.hazeCount;

  const k = Math.sqrt(fx.intensity);
  const calmK = calm ? 0.5 : 1;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const shut = (u: number): number => Math.max(0, 1 - u * 3);

  // Open seam lines in the floor patch's local space, matching the shape's plank boundaries.
  const seamYs = [-0.43 * F, 0, 0.43 * F];
  // Half-width of the patch's boards and the glint line along each open seam.
  const seamHalf = 0.84 * F;

  // ---- 1. Aged timber floorboards (`floorBoards`): the worn patch the dust falls through.
  fx.shape(openSeamFloorboards, {
    name: 'floorBoards',
    space: 'ground',
    dur: DURATION,
    size: [F, F],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.16 : 0.05,
    p: { seam: seamGap, grain: 0.85 + 0.3 * seamGap },
    close: { size: shut },
  });

  // ---- 2. Glittering dust motes falling from the air above through the open gaps (`dustFall`).
  // Built 3D-first: `from` is the planar box emission of a 3D sphere volume above the floor
  // (right, height, depth) given by `flight.from3d`, with downward cone spread, real gravity,
  // depth launch tilt, depth drag and a gentle depth drift.
  const moteScale = Math.pow(fx.intensity, 0.24) * (soft ? 1.18 : 0.92) * dustSize;
  const dustRate = Math.max(4, dustCount * k) * calmK;
  fx.sprites({
    name: 'dustFall',
    sprite: 'mote',
    rate: dustRate,
    life: [0.42, 0.5],
    from: { shape: 'box', w: 1.56 * F, h: 0.54 * F, at: [0, 0.34 * F] },
    flight: { from3d: { shape: 'sphere', at: [0, 0.34 * F, 0.62 * F], r: 0.5 * F }, tilt: 0.34, dragZ: 0.4, flowZ: 0.04 },
    dir: -Math.PI / 2,
    spread: moteSpread,
    speed: [0.08, 0.3],
    gravity: 6.2 * fallSpeed,
    drag: 0.3,
    size: [0.042 * moteScale, 0.098 * moteScale],
    sizeOver: keys([0, 0.2], [0.15, 1], [0.72, 0.86], [1, 0]),
    alphaOver: pix ? undefined : fade(0.08, 0.14),
    color: ['core', 'accent', 'primary'],
    glow: soft ? 0.94 : 0.38,
    wobble: { amp: 0.05, freq: 2.4 },
    close: { size: shut },
  });

  // ---- 3. Twinkling glints where the dust slips through each open seam (`sparkles`).
  const twinkle = Math.max(3, Math.round(sparkleCount * k * calmK));
  const twScale = Math.pow(fx.intensity, 0.24) * (soft ? 1.25 : 0.9) * sparkleSize;
  for (let s = 0; s < 3; s += 1) {
    const sy = seamYs[s]!;
    const share = s === 1 ? 0.4 : 0.3;
    fx.sprites({
      name: 'sparkles',
      sprite: 'star',
      count: Math.max(2, Math.round(twinkle * share)),
      emit: 1.55,
      life: [0.24, 0.42],
      from: { shape: 'line', from: [-seamHalf, sy], to: [seamHalf, sy] },
      dir: 0,
      spread: 0,
      speed: [0, 0.02],
      rot: [0, Math.PI],
      size: [0.075 * twScale, 0.155 * twScale],
      sizeOver: keys([0, 0.15], [0.35, 1], [1, 0]),
      alphaOver: flat ? undefined : keys([0, 0], [0.3, 1], [1, 0]),
      color: ['core', 'accent', 'primary'],
      glow: soft ? 0.96 : 0.42,
      close: { size: shut },
    });
  }

  // ---- 4. Low dust haze drifting down over the boards (`dustHaze`).
  if (hazeCount > 0) {
    const hazeScale = 0.55 + 0.45 * dustSize;
    fx.sprites({
      name: 'dustHaze',
      sprite: 'puff',
      count: Math.max(2, Math.round(hazeCount * k * calmK)),
      emit: 1.6,
      life: [0.68, 0.98],
      from: { shape: 'box', w: 1.45 * F, h: 0.2 * F, at: [0, 0.34 * F] },
      dir: -Math.PI / 2,
      spread: 1.1,
      speed: [0.02, 0.1],
      gravity: 0.7,
      drag: 0.6,
      size: [0.055 * hazeScale, 0.12 * hazeScale],
      sizeOver: keys([0, 0.35], [0.3, 1], [1, 0]),
      alphaOver: pix ? undefined : fade(0.18, 0.3),
      color: ['accent', 'primary'],
      glow: soft ? 0.3 : 0.06,
      close: { size: shut },
    });
  }

  fx.sound('sparkle', { loop: true, volume: 0.2 * calmK + 0.08, pitch: 1.3 });
  fx.sound('wind', { loop: true, volume: 0.1 * calmK + 0.04, pitch: 0.8 });
}

export default defineEffect({
  id: 'ambient.sparkling-dust-floorboards',
  title: 'Sparkling Dust Through Floorboards',
  category: 'ambient',
  kind: 'motes',
  objects: ['floorBoards'],
  use: 'Glittering motes sift down from the air above a worn timber floor and glint as they slip through the open gaps between the boards; place it over a floor patch in an attic, cellar or old hall.',
  find: {
    en: [
      'sparkling dust',
      'dust through floorboards',
      'glinting dust',
      'floor seams',
      'floorboard gaps',
      'glittering motes',
      'dust falling through cracks',
      'attic dust',
    ],
    zh: ['闪亮尘埃', '地板缝隙落尘', '木地板灰尘', '落灰光点', '地板漏灰', '闪光微尘'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: DURATION,
  release: RELEASE,
  extent: 1.6,
  center: [0, 0.04],
  // At floorRadius 2.1 the patch spans 1.85 and the mote box plus spread and drift reaches about 2.2.
  extentMax: 2.35,
  elemental: true,
  params: {
    dustCount: {
      default: 110,
      min: 25,
      max: 180,
      about: 'Glittering dust motes falling through the seams per second; 25 is a sparse trickle.',
    },
    dustSize: {
      default: 1,
      min: 0.6,
      max: 1.6,
      about: 'Size of each falling mote and of the low dust haze puffs, as a multiplier.',
    },
    fallSpeed: {
      default: 1,
      min: 0.5,
      max: 1.8,
      about: 'How fast the motes drop under gravity, from a slow drift to a quick tumble through the gaps.',
    },
    moteSpread: {
      default: 0.34,
      min: 0.12,
      max: 0.9,
      about: 'Cone spread of the motes leaving the air volume, in radians: narrow falls straight down, wide fans out.',
    },
    floorRadius: {
      default: 1.55,
      min: 1.0,
      max: 2.1,
      about: 'Half-size of the worn floorboard patch and the open seams the dust can fall through.',
    },
    seamGap: {
      default: 1,
      min: 0.5,
      max: 1.6,
      about: 'Width of the dark gaps between the planks and of the staggered butt joints.',
    },
    sparkleCount: {
      default: 18,
      min: 6,
      max: 36,
      about: 'Number of bright star glints twinkling along the seams over each period.',
    },
    sparkleSize: {
      default: 1,
      min: 0.6,
      max: 1.6,
      about: 'Size of each twinkling star glint along the floorboard seams.',
    },
    hazeCount: {
      default: 7,
      min: 0,
      max: 18,
      about: 'Soft low haze puffs drifting down over the boards; 0 for none.',
    },
  },
  variants: {
    sunlitMotes: {
      about: 'A lazy sunlit attic: dense golden motes sift down in a wide slow fan over warm oak boards with many bright glints.',
      colors: ['#ffe08a', '#7a4a22', '#fff6cc'],
      speed: 0.85,
      params: { dustCount: 130, sparkleCount: 32, fallSpeed: 0.75, moteSpread: 0.55, dustSize: 1.2 },
    },
    midnightSift: {
      about: 'A cold midnight cellar: pale silver-blue motes fall fast through narrow dark seams with crisp white twinkles.',
      colors: ['#bcd8ff', '#1f2b46', '#eef6ff'],
      params: { dustCount: 105, fallSpeed: 1.35, sparkleSize: 1.3, dustSize: 0.85, moteSpread: 0.26 },
    },
    glitterStorm: {
      about: 'A heavy glittering storm: thick coarse motes pour fast through widened seams with a dense spray of star glints and low haze.',
      colors: ['#ffb7ec', '#4a1f5e', '#fff0a8'],
      speed: 1.3,
      intensity: 1.25,
      params: {
        dustCount: 150,
        fallSpeed: 1.75,
        dustSize: 1.45,
        seamGap: 1.45,
        sparkleCount: 36,
        moteSpread: 0.6,
        hazeCount: 18,
      },
    },
    quietRoom: {
      about: 'A hushed closed room: a sparse trickle of tiny slow motes and only a few soft twinkles, with no low haze.',
      params: { dustCount: 26, sparkleCount: 8, fallSpeed: 0.6, dustSize: 0.75, hazeCount: 0, moteSpread: 0.2 },
      speed: 0.8,
      parts: { dustHaze: { off: true } },
    },
    sideDraft: {
      about: 'A wide green-tinted draught: a broad fan of motes sweeping over a larger floor patch with tall widened seams.',
      colors: ['#9dff9a', '#1e3a2c', '#e8ffd0'],
      params: { moteSpread: 0.9, fallSpeed: 1.1, floorRadius: 1.9, dustCount: 115, seamGap: 1.3 },
      speed: 1.05,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
