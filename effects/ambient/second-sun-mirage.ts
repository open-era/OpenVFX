import { defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { secondSunAbove, secondSunHeat, secondSunMirage, secondSunSky } from '../../shapes/second-sun-mirage.ts';

type Params =
  | 'width' | 'skyHeight' | 'bandCount' | 'discSize' | 'sunHeight' | 'mirageSize'
  | 'stretch' | 'slices' | 'bandWobble' | 'flicker' | 'ripples' | 'glints';

/**
 * A horizon scene: the real sun sits low over the line and below it a second, mirage sun flickers in wobbling
 * horizontal slices, with wavy heat lines and tiny glints over the hot ground. `calm` is the reduced-motion
 * version: the slices ripple slowly and gently, still visible as a shimmering second sun.
 */
function make(fx: Fx<Params>, calm: boolean): void {
  const { width, skyHeight, bandCount, discSize, sunHeight, mirageSize, stretch, slices, bandWobble, flicker, ripples, glints } =
    fx.p as Record<Params, number>;
  const W = width;
  const H = skyHeight;
  const n = fx.intensity;
  const solid = fx.look.solid > 0 ? 1 : 0;
  const calmFlag = calm ? 1 : 0;

  // The mirage hangs directly below the horizon: its top just touches the line.
  const rx = mirageSize;
  const ry = rx * stretch;
  const depth = ry * 1.02;
  const D = depth + ry;
  const sunR = discSize;
  const sunH = sunHeight * H;
  const rayLen = 0.82;
  const sunTop = sunH + sunR * 2.7 + 0.15;
  // Half-height of the ground layers, and the scale that turns units into quad fractions.
  const U = (D + 1.35 * rx) / 0.9;
  const Uheat = D * 1.04;
  const mx = Math.max(W, rx * ((2.25 + 0.95 * bandWobble) / 0.9));

  // ---- the sky above the horizon: a dome of colour bands standing on the line
  fx.shape(secondSunSky, {
    name: 'sky',
    size: [W / 0.97, H / 0.92],
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: 0,
    p: { grow: 1, bands: Math.round(bandCount), blur: 0.6, haze: 1, solid },
    close: {
      size: keys([0, 1], [0.25, 0.85], [0.85, 0], [1, 0]),
      p: { grow: (e) => 1 - ease.smooth(Math.min(1, e / 0.85)) },
    },
  });

  // ---- the first sun: a low disc with a soft halo and a fan of rays, cut by the horizon
  fx.shape(secondSunAbove, {
    name: 'sun',
    size: [W, Math.max(sunTop, 0.6)],
    color: 'accent', color2: 'core',
    glow: 0.5,
    p: { x: 0, h: sunH / Math.max(sunTop, 0.6), r: sunR / Math.max(sunTop, 0.6), rays: 6, rayLen, rayWidth: 0.26, halo: 1, solid },
    close: {
      size: keys([0, 1], [0.3, 1], [0.85, 0], [1, 0]),
      p: { h: (e) => 1 - 3.0 * ease.smooth(Math.min(1, e / 0.8)) },
    },
  });

  // ---- wavy heat shimmer lines over the ground under the horizon
  fx.shape(secondSunHeat, {
    name: 'heat',
    size: [W, Uheat],
    color: 'accent', color2: 'core', color3: 'secondary',
    glow: 0.45,
    p: { x: 0, rows: Math.round(ripples), band: 1, wobble: bandWobble, speed: flicker, solid, calm: calmFlag },
    close: { size: keys([0, 1], [0.2, 0.86], [0.85, 0], [1, 0]) },
  });

  // ---- the second sun: a rippling, flickering mirage broken into horizontal slices below the horizon
  fx.shape(secondSunMirage, {
    name: 'mirage',
    size: [mx, U],
    color: 'accent', color2: 'core', color3: 'secondary',
    glow: 0.75,
    p: {
      x: 0, depth: depth / U, r: rx / U, stretch, slices: Math.round(slices), wobble: bandWobble, flicker,
      gap: 0.34, halo: 1, solid, calm: calmFlag,
    },
    close: {
      size: keys([0, 1], [0.2, 0.86], [0.85, 0], [1, 0]),
      p: { wobble: (e) => 1 + 0.9 * ease.smooth(e) },
    },
  });

  // ---- tiny sparks of light flickering over the mirage column
  const rate = glints * n;
  if (rate > 0) {
    fx.sprites({
      name: 'glints', sprite: 'flare', rate, life: [0.25, 0.5],
      from: { shape: 'box', w: Math.max(rx * 1.7, 0.45), h: D * 0.26, at: [0, -D * 0.83] },
      speed: 0, rot: 0, aspect: [1.2, 1.9], size: [0.05, 0.085],
      sizeOver: keys([0, 0.15], [0.4, 1], [1, 0]),
      alphaOver: keys([0, 0.15], [0.4, 1], [1, 0]),
      color: ['core', 'accent', 'secondary'], glow: 0.9,
      close: { size: keys([0, 1], [0.55, 0]) },
    });
  }

  fx.sound('wind', { loop: true, volume: 0.16, pitch: 0.78 });
}

export default defineEffect({
  id: 'ambient.second-sun-mirage',
  title: 'Second sun flickering below horizon',
  category: 'ambient',
  use: 'Place at a low desert or water horizon for a heat mirage that paints a flickering second sun beneath the setting sun.',
  find: {
    en: ['second sun flickering below horizon', 'flickering mirage sun', 'mirage sun below the horizon', 'heat shimmer twin sun', 'phantom sun over hot ground'],
    zh: ['地平线下闪烁的第二个太阳', '海市蜃楼太阳', '热浪中的幻日', '地平线下的幻日'],
  },
  events: ['ambient.dust'],
  kind: 'sky',
  objects: ['sky', 'sun'],
  timing: 'sustained',
  duration: 4,
  release: 1,
  attack: 0.8,
  extent: 5,
  center: [0, 0],
  extentMax: 11.8,
  params: {
    width: { default: 4.6, min: 2.6, max: 8, about: 'Half the width of the sky and the shimmering ground below it, in units.' },
    skyHeight: { default: 2.6, min: 1.4, max: 4.2, about: 'Height of the sky above the horizon, in units.' },
    bandCount: { default: 4, min: 2, max: 7, about: 'How many bands of colour the sky sorts into. Rounded to a whole number.' },
    discSize: { default: 0.3, min: 0.18, max: 0.62, about: 'Radius of the sun above the horizon, in units.' },
    sunHeight: { default: 0.2, min: 0.06, max: 0.4, about: 'Height of the sun above the horizon as a share of the sky height.' },
    mirageSize: { default: 1.15, min: 0.45, max: 1.7, about: 'Horizontal radius of the mirage second sun below the horizon, in units.' },
    stretch: { default: 1.5, min: 0.7, max: 2.4, about: 'How far the mirage sun is stretched downward below the horizon.' },
    slices: { default: 7, min: 2, max: 14, about: 'How many rippling horizontal slices the mirage sun breaks into. Rounded to a whole number.' },
    bandWobble: { default: 0.6, min: 0.05, max: 1.6, about: 'How far the mirage slices ripple sideways and the heat lines wave.' },
    flicker: { default: 1, min: 0.3, max: 2.4, about: 'Speed of the mirage flicker and the heat shimmer.' },
    ripples: { default: 4, min: 1, max: 10, about: 'How many wavy heat shimmer lines cross the ground below the horizon. Rounded to a whole number.' },
    glints: { default: 6, min: 0, max: 28, about: 'Tiny sparks of light flickering over the mirage per second; 0 for none.' },
  },
  variants: {
    heatWave: {
      about: 'A hot, restless mirage: a tall wavy twin sun with many breaking slices and busy heat lines.',
      colors: ['#ff9a3c', '#b83a5e', '#ffd27a', '#fff4d6'],
      params: { stretch: 2.1, bandWobble: 1.25, slices: 11, ripples: 8, flicker: 1.7 },
    },
    stillDusk: {
      about: 'A calm violet dusk with a wide, barely rippling second sun and only a few slow slices.',
      colors: ['#7a5cc4', '#2c2456', '#ffb27a', '#fff2e0'],
      params: { flicker: 0.45, bandWobble: 0.25, slices: 4, ripples: 3, glints: 5 },
    },
    blazingTwin: {
      about: 'A large blazing second sun that nearly matches the real one, with abundant flickering glints.',
      colors: ['#ff7a2a', '#8a1f2e', '#ffd24a', '#fffbe8'],
      params: { mirageSize: 1.4, stretch: 1.1, discSize: 0.52, sunHeight: 0.26, glints: 24, flicker: 1.3 },
    },
    mini: {
      about: 'A small compact horizon for a corner of the screen or a distant backdrop.',
      params: { width: 2.8, skyHeight: 1.6, discSize: 0.24, mirageSize: 0.62, stretch: 1.3, ripples: 3, slices: 5, glints: 6 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
