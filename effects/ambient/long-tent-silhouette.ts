import { defineEffect, fade, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { longTentSilhouette, meadowLowSun, windBlurredGrass } from '../../shapes/long-tent-grass.ts';

type Params =
  | 'span' | 'tentWidth' | 'tentHeight' | 'grassHeight' | 'grassCount'
  | 'bladeWidth' | 'gust' | 'cycles' | 'sunSize' | 'seeds';

/** Whole play period, in seconds: a whole number of drawings at both 15 fps (60) and 12 fps (48). */
const PERIOD = 4;
/** Seconds the scene takes to settle into the ground after stop(). */
const RELEASE = 0.8;
/** Ground line at default intensity, in units below the origin. */
const GROUND = -0.95;

/** Grass blades sink into the ground over the release. */
const growClose = keys([0, 0.72], [1, 0]);
/** The tent folds straight down to the ground over the release. */
const riseClose = keys([0, 0.82], [1, 0]);
/** The low sun shrinks away over the release. */
const sunClose = keys([0, 0.86], [1, 0]);
/** Extra fade on the shapes so the ending clears cleanly in every theme. */
const sceneFade = keys([0, 0.72], [1, 0]);
/** Seed motes collapse to nothing in the first third of the release so flat themes end clean. */
const seedClose = keys([0, 0.34], [1, 0]);

/** Shared builder for the full and reduced-motion versions; `calm` eases the wind and drops the wobble. */
function scene(fx: Fx<Params>, calm: boolean): void {
  const { span, tentWidth, tentHeight, grassHeight, grassCount, bladeWidth, gust, cycles, sunSize, seeds } = fx.p;
  const soft = fx.look.edge > 0.2;
  const k = Math.sqrt(Math.max(fx.intensity, 0.01));
  const beats = calm ? 1 : Math.max(1, Math.round(cycles));
  const wind = gust * (calm ? 0.45 : 1);
  const blur = gust * (calm ? 0.3 : 1);
  const ground = GROUND * k;

  const halfSpan = span * 0.5 * 1.05 * k;
  const farHalfH = grassHeight * 0.22 * k;
  const nearHalfH = grassHeight * 0.5 * k;
  const grassPaint = { color: 'primary' as const, color2: 'secondary' as const, color3: 'accent' as const };
  const grassRow = (row: number, bend: number, smear: number, breadth: number) => ({
    row, count: grassCount, bend, blur: smear, breadth, cycles: calm ? 1 : beats, grow: 1, soft: soft ? 1 : 0,
  });

  // ---- 1. Low sun behind the whole camp, breathing gently.
  const sunHalf = sunSize * 1.5 * k;
  fx.shape(meadowLowSun, {
    name: 'sun', dur: PERIOD,
    pos: [0.22 * tentWidth * k, ground + tentHeight * 0.72 * k],
    size: (u) => sunHalf * (1 + 0.035 * Math.sin(Math.PI * 2 * u)),
    color: 'core', color2: 'primary', color3: 'accent',
    glow: soft ? 0.85 : 0,
    p: { radius: 0.55, halo: 0.9, bands: 3 },
    close: { size: sunClose },
  });

  // ---- 2. Distant grass line behind the tent, peeking out on both sides.
  fx.shape(windBlurredGrass, {
    name: 'grass', dur: PERIOD,
    pos: [0, ground + farHalfH * 0.86],
    size: [halfSpan, farHalfH],
    ...grassPaint, glow: soft ? 0.12 : 0,
    p: grassRow(1, wind * 0.8, blur * 0.85, bladeWidth * 0.9),
    close: { p: { grow: growClose }, alpha: sceneFade },
  });

  // ---- 3. Long tent silhouette with sagging ridge, seams, valance, doorway, awning and guy ropes.
  const tentHalfH = tentHeight * 0.5 * k;
  const tentHalfW = tentWidth * k;
  fx.shape(longTentSilhouette, {
    name: 'tent', dur: PERIOD,
    pos: [0, ground + tentHalfH * 0.86],
    size: [tentHalfW, tentHalfH],
    color: 'secondary', color2: 'primary', color3: 'accent',
    glow: soft ? 0.12 : 0,
    p: { flutter: 0.6 + 0.4 * Math.min(gust, 1.5), rise: 1, scallops: 5 },
    close: { p: { rise: riseClose }, alpha: sceneFade },
  });

  // ---- 4. Foreground grass bending and smearing into wind-blurred streaks.
  fx.shape(windBlurredGrass, {
    name: 'grass', dur: PERIOD,
    pos: [0, ground + nearHalfH * 0.86],
    size: [halfSpan, nearHalfH],
    ...grassPaint, glow: soft ? 0.16 : 0,
    p: grassRow(0, wind, blur, bladeWidth),
    close: { p: { grow: growClose }, alpha: sceneFade },
  });

  // ---- 5. Seeds torn off the grass tips and carried across the meadow.
  const seedN = Math.round(seeds);
  if (seedN > 0) {
    fx.sprites({
      name: 'seeds', sprite: 'mote', rate: seedN * 0.9 * Math.max(fx.intensity, 0.3) * (calm ? 0.6 : 1),
      life: [0.8, 1],
      from: { shape: 'box', w: span * 0.62 * k, h: grassHeight * 0.55 * k, at: [0, ground + grassHeight * 0.62 * k] },
      dir: 0, spread: 0.22, speed: [0.45, 1.15],
      gravity: 0.28, drag: 0.45,
      size: [0.04, 0.075], aspect: [1.4, 2.2],
      rot: [-0.5, 0.5], spin: calm ? 0 : [-1.6, 1.6],
      sizeOver: keys([0, 0], [0.25, 1], [0.78, 0.9], [1, 0]),
      alphaOver: soft ? fade(0.12, 0.35) : undefined,
      color: ['core', 'primary', 'accent'],
      glow: soft ? 0.5 : 0,
      wobble: calm ? undefined : { amp: 0.12, freq: 2.2 },
      close: { size: seedClose },
    });
  }

  fx.sound('wind', { loop: true, volume: 0.32 });
}

export default defineEffect({
  id: 'ambient.long-tent-silhouette',
  title: 'Long tent silhouette, blurring grass',
  category: 'ambient',
  use: 'Place at the centre of a camp clearing to hang a long tent silhouette behind tall grass smeared into wind-blurred streaks.',
  find: {
    en: ['long tent silhouette blurring grass', 'tent silhouette in tall grass', 'wind-blurred grass and tent', 'long canvas tent silhouette', 'tall grass blurred by wind', 'camp meadow backdrop'],
    zh: ['长帐篷剪影与模糊草丛', '风中模糊的长草', '长帐篷轮廓', '营地草浪', '风吹草坪剪影'],
  },
  events: ['ambient.dust'],
  timing: 'loop', duration: PERIOD, release: RELEASE,
  extent: 2.6, extentMax: 3.45,
  kind: 'strips', objects: ['tent', 'sun'],
  params: {
    span: { default: 4.8, min: 3.8, max: 6.2, about: 'Width of the meadow scene in units.' },
    tentWidth: { default: 2.2, min: 1.6, max: 2.9, about: 'Half-width of the long tent silhouette in units.' },
    tentHeight: { default: 2.4, min: 1.9, max: 2.9, about: 'Height of the tent from the ground to its ridge, in units.' },
    grassHeight: { default: 1.2, min: 0.85, max: 1.5, about: 'Height of the tallest foreground grass blades in units.' },
    grassCount: { default: 30, min: 12, max: 40, about: 'Blades of grass spread across the meadow. Rounded to a whole number.' },
    bladeWidth: { default: 1, min: 0.6, max: 1.5, about: 'Thickness of the grass blades and their seed heads.' },
    gust: { default: 1, min: 0.35, max: 1.7, about: 'How hard the wind bends and smears the grass.' },
    cycles: { default: 2, min: 1, max: 4, about: 'Gust waves that roll across the meadow each period. Rounded to a whole number.' },
    sunSize: { default: 0.78, min: 0.5, max: 1.15, about: 'Radius of the low sun behind the tent, in units.' },
    seeds: { default: 18, min: 0, max: 32, about: 'Drifting seed motes per period; 0 for none.' },
  },
  variants: {
    moonlit: {
      about: 'A cool night meadow: silver-blue grass swaying slowly under a small pale moon behind the tent.',
      colors: ['#9fc4ff', '#223a66', '#dcebff', '#f7fbff'],
      params: { sunSize: 0.55, grassHeight: 1.3, grassCount: 26, gust: 0.7, cycles: 1, seeds: 10 },
      speed: 0.75,
    },
    stormy: {
      about: 'A hard gale: dense dark grass bent and smeared across the clearing with a small dim sun and many flying seeds.',
      colors: ['#7d9bb8', '#2b3448', '#b9d0e4', '#e6f0f8'],
      params: { gust: 1.7, cycles: 3, grassCount: 38, grassHeight: 1.45, bladeWidth: 1.15, sunSize: 0.5, seeds: 30, tentWidth: 2.5 },
    },
    goldenHarvest: {
      about: 'Dry golden evening: wide tall straw grass under a huge low sun, with a low tent and a light breeze.',
      colors: ['#ffd15c', '#8a4f1e', '#fff0b8', '#fffbe8'],
      params: { grassHeight: 1.0, grassCount: 32, bladeWidth: 1.2, tentHeight: 2.0, tentWidth: 2.05, sunSize: 1.12, gust: 0.8, cycles: 1, seeds: 22 },
    },
  },
  build(fx) { scene(fx, false); },
  reduced(fx) { scene(fx, true); },
});
