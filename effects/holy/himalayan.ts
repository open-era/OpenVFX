import { defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Role } from '../../core/index.ts';
import { flagLine, prayerFlags } from '../../shapes/holy-flags.ts';

/** One period: three seconds, a whole number of drawings at 12 and 15 a second, so stepped themes loop exactly. */
const PERIOD = 3;
/** The five colours of a string, in their order: blue, white, red, green, yellow in the theme's own colours. */
const FIVE: readonly Role[] = ['primary', 'core', 'accent', 'secondary', 'gold'];
/** Depth in z per unit x along the string: the cloth's plane turns toward the viewer as x grows (the tilt's tangent). */
const DEPTH = 0.3;
/** How far that vertical plane is turned out of the flat view, with its sine and cosine. */
const TILT = Math.atan(DEPTH);
const COS_TILT = Math.cos(TILT);
const SIN_TILT = Math.sin(TILT);
/** Depth gap between the five colour panels of the string, and how far each panel breathes in z with the gust. */
const LAYER_Z = 0.06;
const BREATHE = 0.07;

export default defineEffect({
  id: 'holy.himalayan',
  title: 'Prayer flags',
  category: 'holy',
  kind: 'strips',
  objects: ['string'],
  use: 'A string of prayer flags on a ridge, a shrine or a camp: gusts run along it and the flags snap out one after another. Play it over the place; it runs until stopped, and the game can set "gust" live to blow harder.',
  find: {
    en: ['prayer flags', 'himalayan', 'monastery flags', 'wind', 'gust', 'flags on a string', 'bunting', 'shrine', 'mountain pass', 'tibetan flags'],
    zh: ['经幡', '风马旗', '喜马拉雅', '阵风', '旗帜', '彩旗', '寺院'],
  },
  events: ['objective', 'ambient.dust'],
  timing: 'reactive',
  duration: PERIOD,
  release: 0.6,
  attack: 0.25,
  extent: 3.9,
  center: [0, -0.4],
  // Ten flags at the widest spacing and full size make a string 11 units long, and a gust throws the last one out past
  // its end; the threads it frays reach a little further.
  extentMax: 8.6,
  params: {
    flagCount: { default: 6, min: 4, max: 10, about: 'How many flags hang on the string. Rounded to a whole number.' },
    flagSpacing: { default: 0.95, min: 0.6, max: 1.2, about: 'Distance between neighbouring flags along the string, in units.' },
    flagSize: { default: 0.8, min: 0.6, max: 1, about: 'How wide and tall each flag is, as a share of the spacing.' },
    gustSpeed: { default: 9, min: 6, max: 16, about: 'How fast the gust runs along the string, in flags per second.' },
    swing: { default: 1.2, min: 0.5, max: 1.38, about: 'How far a flag is thrown out by the gust, in radians: 0.5 lifts it a little, 1.38 snaps it nearly flat.' },
    breeze: { default: 0.25, min: 0, max: 0.5, about: 'How far the flags sway in the steady breeze between gusts, in radians; 0 hangs them straight.' },
    ripple: { default: 1, min: 0, max: 1.6, about: 'How much the cloth ripples as it settles; 0 keeps it smooth.' },
    fray: { default: 0.4, min: 0, max: 1, about: 'How ragged the hanging edges are; 0 for clean edges.' },
    sag: { default: 0.3, min: 0, max: 0.8, about: 'How far the string sags in the middle, in units; 0 for a taut line.' },
    scraps: { default: 1, min: 0, max: 3, about: 'How many threads and scraps of cloth the gust tears loose; 0 for none.' },
  },
  variants: {
    looseFibers: {
      about: 'Loose linen fibers flutter downwind and slowly settle.',
      colors: ['#dfb989', '#b17c59', '#edcfab', '#fff2d7'], speed: 0.8,
      params: { flagCount: 8, flagSpacing: 0.6, gustSpeed: 6, fray: 1, scraps: 3 },
      parts: {
        string: { off: true }, flags: { off: true },
        gust: { size: 2.5, rotation: -0.38, offset: [-0.35, 0.3] },
        scraps: { size: 3.5, stretch: [0.9, 4.4], rotation: -0.38, offset: [0.5, 2.1] },
      },
    },
    passGust: {
      about: 'Blue-white gusts sweep streaks of loose snow across a mountain pass.',
      colors: ['#78c6ed', '#428cb9', '#a6dff6', '#eefaff'], intensity: 2, density: 2,
      params: { flagCount: 10, flagSpacing: 0.65, gustSpeed: 6, scraps: 2, fray: 0.8, sag: 0 },
      parts: {
        string: { off: true }, flags: { off: true },
        gust: { size: 6, stretch: [1.1, 1], rotation: 0.1 },
        scraps: { size: 3.5, stretch: [1.15, 1.8], rotation: 0.1, offset: [0, 0.55] },
      },
    },
    storm: {
      about: 'A gale over the pass: fast gusts that throw every flag flat, deep ripples and many torn scraps.',
      params: { gustSpeed: 16, swing: 1.38, breeze: 0.45, ripple: 1.6, fray: 0.8, scraps: 2.6 },
    },
    still: {
      about: 'A calm day: a slow, gentle gust, smooth cloth and clean edges, with nothing torn loose.',
      params: { gustSpeed: 6, swing: 0.55, breeze: 0.1, ripple: 0.3, fray: 0, scraps: 0, sag: 0.45 },
    },
    weathered: {
      about: 'Old, sun-bleached flags: faded colours, badly frayed edges and plenty of loose threads.',
      colors: ['#9fb0c4', '#e4dccb', '#bd7e6e', '#86a283', '#cdb870'], params: { fray: 1, scraps: 2.2, ripple: 0.7 },
    },
    festival: {
      about: 'A feast-day string: ten bright flags hung close together on a deep, swaying line.',
      colors: ['#ff8a1f', '#ffe14a', '#ff3f6c', '#2ec4b6', '#7b5cff'], params: { flagCount: 10, flagSpacing: 0.6, sag: 0.55, breeze: 0.35 },
    },
    dawn: {
      about: 'First light on the ridge: warm gold and rose flags in a slow, steady gust.',
      colors: ['#ffb347', '#ffe9a8', '#ff7a59', '#ffd166'], params: { gustSpeed: 7, swing: 0.9, ripple: 0.8 },
    },
    sunset: {
      about: 'Warm sunset light on the string: orange, rose and gold flags glowing in a slow evening breeze.',
      colors: { primary: '#f2542d', core: '#ffd08a', accent: '#e03e6c', secondary: '#ffa33d', gold: '#ffc247' },
      speed: 0.8, brightness: 1.1, saturation: 1.18,
      params: { flagCount: 7, gustSpeed: 6.2, swing: 0.95, breeze: 0.32, ripple: 0.95, sag: 0.38, fray: 0.35 },
    },
  },
  source: 'himalayan/five-colours-in-order',
  build(fx) {
    const n = Math.max(4, Math.round(fx.p.flagCount));
    const sp = fx.p.flagSpacing;
    const size = sp * fx.p.flagSize;
    const sag = fx.p.sag;
    const rate = fx.p.gustSpeed;
    const soft = fx.look.edge > 0.2;
    const pix = fx.look.theme.pixel > 0;
    const chunk = fx.look.chunk;
    const half = (n * sp) / 2;
    // The quad: wide enough for the string and the last flag swung out beyond it, and as tall as the flags hang below
    // the line's ends. Its middle sits just under the line.
    const halfW = half + 1.15 * size + 0.3;
    const halfH = 0.5 * (size + sag + 0.3);
    const midY = 0.15 - halfH;
    const top = halfH - 0.15;
    const crossing = (n - 1) / rate;
    const common = { n, spacing: sp, flag: size, sag, top };
    const close = { size: keys([0, 1], [0.55, 1], [1, 0]) };

    // The string stands in space on a vertical plane turned out of the flat view: it runs level in x and sags in y,
    // and as x grows it comes toward the viewer in depth. 2D hosts ignore the facing and draw the same flat cord and
    // flags as before. The cord the flags hang from, with a knot at each flag, lies on that plane.
    const facing: [number, number, number] = [-SIN_TILT, 0, COS_TILT];
    fx.shape(flagLine, {
      name: 'string', pos: [0, midY, 0], size: [halfW, halfH], facing, color: 'core', glow: 0,
      p: { ...common, width: Math.max(0.035 * chunk, pix ? 0.09 : 0), over: 0.25 },
      close,
    });

    // The flags: one layer for each of the five colours, every fifth flag in each, drawn in the same order as before.
    // Each colour's cloth rides its own parallel panel a little ahead of or behind the cord, so the five layers sit at
    // different distances in space, and each panel breathes in z as the gust blows. The gust runs along the string
    // from the first knot to the last (the plane's tilt carries each snapping flag toward the viewer); the game can
    // blow harder at any time with handle.set('gust', n).
    FIVE.forEach((role, group) => {
      const z = (group - 2) * LAYER_Z;
      const phase = group * 1.1;
      fx.shape(prayerFlags, {
        name: 'flags', pos: (u): [number, number, number] => [0, midY, z + BREATHE * fx.input('gust', 1) * Math.sin(2 * Math.PI * u + phase)],
        size: [halfW, halfH], facing, color: role, color2: 'core', glow: 0,
        p: {
          ...common, time: ramp(0, PERIOD), rate, swing: fx.p.swing, breeze: fx.p.breeze, ripple: fx.p.ripple, fray: fx.p.fray,
          gust: () => fx.input('gust', 1), group,
        },
        close,
      });
    });

    // Threads and scraps torn loose as the gust passes, drifting on downwind and sinking.
    const hang = -0.35 - sag * 0.6;
    fx.sprites({
      name: 'scraps', sprite: 'shard', count: Math.round(14 * fx.p.scraps * (0.4 + fx.p.fray) * fx.intensity), emit: crossing + 0.3, life: [0.7, 1.3],
      from: { shape: 'line', from: [-half, hang], to: [half, hang] }, dir: 0, spread: 1.4, speed: [0.4, 1.3], gravity: 0.7, drag: 0.6,
      depthOffset: p => p.x * DEPTH + (p.r[3] - 0.5) * 0.3,
      size: [0.035, 0.07], sizeOver: pix ? keys([0, 1], [0.7, 1], [1, 0]) : keys([0, 0], [0.12, 1], [1, 0.2]), alphaOver: pix ? undefined : fade(0.1, 0.4),
      rot: [0, 6.28], spin: [-5, 5], color: ['primary', 'core', 'accent', 'secondary'], glow: 0,
    });

    // The gust itself: a few streaks of wind racing along the string with it.
    fx.sprites({
      name: 'gust', sprite: 'spark', count: Math.round(9 * fx.intensity), emit: crossing + 0.15, life: [0.25, 0.45],
      from: { shape: 'line', from: [-half, hang * 0.4], to: [half, hang * 0.4] }, dir: 0, spread: 0.12, speed: [3.5, 5.5], drag: 1.2,
      depthOffset: p => p.x * DEPTH + (p.r[3] - 0.5) * 0.2,
      size: [0.02, 0.045], aspect: [4, 8], sizeOver: pix ? keys([0, 1], [0.8, 1], [1, 0]) : ease.out, alphaOver: pix ? undefined : fade(0.15, 0.5), alpha: 0.7,
      color: ['core', 'primary', 'accent'], glow: soft ? 1 : 0,
    });

    fx.sound('whoosh', { loop: true, volume: 0.25 });
  },
});
