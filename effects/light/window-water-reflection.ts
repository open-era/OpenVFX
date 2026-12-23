import { bump, clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import {
  litWindowRow,
  waterReflection,
  waterRipples,
  windowHalo,
} from '../../shapes/window-water-reflection.ts';

type Params =
  | 'windowCount'
  | 'span'
  | 'windowHeight'
  | 'arch'
  | 'flicker'
  | 'streakLength'
  | 'waveFreq'
  | 'waveAmp'
  | 'glitter';

/** Three seconds: 45 frames at 15 fps (toon) and 36 frames at 12 fps (pixel) for seamless stepped loops. */
const PERIOD = 3;
/** Seconds the closing contraction takes after stop(). */
const RELEASE = 0.6;
/** Waterline Y coordinate in world units: windows sit above, reflections stretch below. */
const WATERLINE = 0.48;

/** Solid closing curve over release (0 at stop, 1 at end), reaching 0 cleanly before the release finishes. */
function closeShut(flat: boolean): (e: number) => number {
  return (e) => {
    const v = 1 - ease.in(clamp01(e / 0.62));
    return flat && v < 0.22 ? 0 : v;
  };
}

/**
 * Shared builder for normal and reduced-motion (`calm`) plays.
 * In `calm` mode, the candlelight flicker and travelling wave drift hold gently still while
 * keeping the glowing windows, rippled water reflections, glints, light and sounds clearly visible.
 */
function make(fx: Fx<Params>, calm: boolean): void {
  const { windowCount, span, windowHeight, arch, flicker, streakLength, waveFreq, waveAmp, glitter } = fx.p;
  const n = fx.intensity;
  const k = Math.sqrt(n);
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const isPixel = fx.look.theme.pixel > 0;
  const shut = closeShut(flat);
  const calmFlag = calm ? 1 : 0;

  // Pixel art draws chunky 3 px blocks: keep wave density slightly looser so reflection bars stay crisp.
  const effWaveFreq = waveFreq * (isPixel ? 0.68 : flat ? 0.85 : 1);
  const winHalfW = span * 1.06;
  const winHalfH = windowHeight * 0.78;
  const winCenterY = WATERLINE + 0.08 + winHalfH * 0.88;

  const reflHalfW = span * 1.12;
  const reflHalfH = streakLength * 0.54;
  const reflCenterY = WATERLINE - reflHalfH + 0.04;

  // ---- 1. Warm light spill behind the lit windows (accent + secondary)
  fx.shape(windowHalo, {
    name: 'halo',
    pos: [0, winCenterY],
    size: [winHalfW * 1.12, winHalfH * (soft ? 1.56 : 1.32)],
    color: 'accent',
    color2: 'secondary',
    color3: 'primary',
    alpha: soft ? 0.76 : 1,
    glow: soft ? 0.88 : 0,
    p: { count: windowCount, flicker, calm: calmFlag, open: 1 },
    close: { p: { open: shut }, size: keys([0, 1], [0.65, 0]) },
  });

  // ---- 2. Horizontal water surface wavelets & shoreline sheen (secondary + accent + primary)
  fx.shape(waterRipples, {
    name: 'ripples',
    pos: [0, reflCenterY],
    size: [reflHalfW * 1.04, reflHalfH * 1.02],
    color: 'secondary',
    color2: 'accent',
    color3: 'primary',
    alpha: soft ? 0.62 : 1,
    glow: soft ? 0.32 : 0,
    p: { waveFreq: effWaveFreq, waveAmp, calm: calmFlag, open: 1 },
    close: { p: { open: shut }, size: keys([0, 1], [0.68, 0]) },
  });

  // ---- 3. Hero rippling vertical columns of mirrored window light broken across the water
  fx.shape(waterReflection, {
    name: 'reflection',
    pos: [0, reflCenterY],
    size: [reflHalfW, reflHalfH],
    color: 'primary',
    color2: 'accent',
    color3: 'secondary',
    alpha: soft ? 0.94 : 1,
    glow: soft ? 0.88 : 0,
    p: { count: windowCount, flicker, waveFreq: effWaveFreq, waveAmp, calm: calmFlag, open: 1 },
    close: { p: { open: shut }, size: keys([0, 1], [0.7, 0]) },
  });

  // ---- 4. Row of flickering lit window panes above the waterline (primary + core/accent + secondary mullions)
  fx.shape(litWindowRow, {
    name: 'windows',
    pos: [0, winCenterY],
    size: [winHalfW, winHalfH],
    color: 'primary',
    color2: fx.recoloured('windows', true) ? 'accent' : 'core',
    color3: 'secondary',
    alpha: 1,
    glow: soft ? 0.78 : 0,
    p: {
      count: windowCount,
      arch,
      flicker,
      calm: calmFlag,
      mullion: isPixel ? 0.16 : 0.14,
      open: 1,
    },
    close: { p: { open: shut }, size: keys([0, 1], [0.68, 0]) },
  });

  // ---- 5. Specular water-surface glints twinkling over the reflected light (max life 1 s divides PERIOD 3 s)
  if (glitter > 0) {
    const glintScale = Math.sqrt(span / 2.3);
    fx.sprites({
      name: 'glints',
      sprite: 'flare',
      rate: glitter * n,
      life: [0.5, 1],
      from: { shape: 'box', w: span * 1.55, h: streakLength * 0.76, at: [0, reflCenterY] },
      speed: [0.04, 0.16],
      drag: 9,
      size: [0.07 * glintScale, 0.13 * glintScale],
      sizeOver: bump(0.45),
      alphaOver: flat ? keys([0, 1], [0.85, 1], [1, 0]) : bump(0.45),
      spin: calm ? 0 : [-1, 1],
      color: ['accent', 'primary', 'secondary'],
      glow: soft ? 0.95 : 0,
      close: { size: keys([0, 1], [0.35, 0]) },
    });
  }

  // ---- 6. Warm flickering ambient light cast across the water
  fx.light({
    name: 'light',
    pos: [0, WATERLINE],
    color: 'primary',
    radius: span * 1.8 + 1.2,
    intensity: (u) => {
      const wave = calm ? 0 : Math.sin(u * Math.PI * 2) * 0.18 + Math.sin(u * Math.PI * 4 + 1.1) * 0.1;
      return (0.78 + flicker * wave) * k;
    },
    close: { alpha: keys([0, 1], [0.68, 0]) },
  });

  // ---- Gentle night water lap and subtle specular shimmer sound
  fx.sound('rain', { loop: true, volume: 0.22, pitch: 0.72 });
  fx.sound('sparkle', { at: 0.2, volume: 0.18, pitch: 0.95 });
}

export default defineEffect({
  id: 'light.window-water-reflection',
  title: 'Window lights on water',
  category: 'light',
  kind: 'reflect',
  objects: ['windows'],
  use: 'A row of warmly flickering building or castle windows reflected as rippling light columns across dark water. Place along a lakefront, moat or harbor shoreline and stop it when leaving.',
  find: {
    en: [
      'flickering window lights on water',
      'window reflection on water',
      'water reflection lights',
      'harbor lights on water',
      'castle windows reflection',
      'flickering castle windows',
      'shimmering lights on lake',
      'lit windows over water',
      'night water reflections',
    ],
    zh: [
      '水面窗光倒影',
      '闪烁窗灯倒影',
      '湖面灯光倒影',
      '城堡窗户灯光',
      '水面波光倒影',
      '夜景水面倒影',
    ],
  },
  events: ['ambient.fireflies'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  elemental: true,
  extent: 2.9,
  center: [0, 0.05],
  extentMax: 4.5,
  params: {
    windowCount: { default: 4, min: 2, max: 6, about: 'Number of flickering windows lined up along the skyline.' },
    span: { default: 2.35, min: 1.3, max: 3.4, about: 'Half-width of the window row and its water reflection, in units.' },
    windowHeight: { default: 0.62, min: 0.32, max: 0.88, about: 'Height of each lit window pane above the waterline, in units.' },
    arch: { default: 0.45, min: 0, max: 1, about: 'Window top shape: 0 for flat rectangular panes, 1 for tall pointed castle arches.' },
    flicker: { default: 0.72, min: 0.15, max: 1, about: 'Depth of the candlelight flicker dancing inside the windows and reflections.' },
    streakLength: { default: 1.85, min: 0.8, max: 2.65, about: 'How far the shimmering reflected light columns stretch down across the water, in units.' },
    waveFreq: { default: 5, min: 2.5, max: 9, about: 'Density of the horizontal water wavelets breaking up the reflected light.' },
    waveAmp: { default: 0.55, min: 0.15, max: 1, about: 'How strongly water ripples sway and break apart the mirrored light columns.' },
    glitter: { default: 10, min: 0, max: 22, about: 'Sparkling specular glints twinkling across the water each second; 0 for none.' },
  },
  variants: {
    castleWindows: {
      about: 'Flickering golden-yellow pointed castle windows glowing warmly in the dark, with water reflections switched off.',
      colors: ['#ffd84a', '#d97a00', '#ffaa22', '#fff7cc'],
      params: { windowCount: 5, span: 2.5, windowHeight: 0.82, arch: 1, flicker: 0.9, glitter: 0 },
      parts: {
        reflection: { off: true },
        ripples: { off: true },
        glints: { off: true },
        windows: { offset: [0, -0.58], stretch: [1.08, 1.32] },
        halo: { offset: [0, -0.58], stretch: [1.08, 1.32] },
      },
    },
    stormyHarbor: {
      about: 'Choppy harbor water tearing wide dockside window lights into jagged amber and teal shimmer streaks with brisk glints.',
      colors: ['#ff9c38', '#1f6f8b', '#ffd166', '#fff2cc'],
      params: { windowCount: 6, span: 3, windowHeight: 0.42, arch: 0, flicker: 0.85, streakLength: 2.3, waveFreq: 8.5, waveAmp: 0.95, glitter: 20 },
    },
    harborWake: {
      about: 'Slow broad harbor swells rolling through long amber and cyan reflections, bending them in a wide passing wake with gentle glints.',
      colors: ['#ffb347', '#1a7f9e', '#7fd8ff', '#fff6d8'],
      speed: 0.55,
      glow: 1.1,
      params: { windowCount: 5, span: 2.9, windowHeight: 0.5, arch: 0.2, flicker: 0.55, streakLength: 2.45, waveFreq: 2.6, waveAmp: 1, glitter: 8 },
      parts: {
        reflection: { stretch: [1.06, 1.1] },
      },
    },
    stillPond: {
      about: 'Calm mirror-like pond reflections beneath two cottage windows in cool moonlit blue with gentle slow swells.',
      colors: ['#8fc0ff', '#2f5396', '#c8e2ff', '#f4f9ff'],
      speed: 0.65,
      params: { windowCount: 2, span: 1.6, windowHeight: 0.65, arch: 0.1, flicker: 0.25, streakLength: 2.1, waveFreq: 3, waveAmp: 0.2, glitter: 4 },
    },
    lanternCanal: {
      about: 'Festive crimson and gold arched canal windows casting vivid flickering ribbons over lively night ripples.',
      colors: ['#ff4b4b', '#8c1d40', '#ffb703', '#fff0c2'],
      glow: 1.25,
      params: { windowCount: 5, span: 2.75, windowHeight: 0.58, arch: 0.85, flicker: 0.9, streakLength: 1.9, waveFreq: 6.5, waveAmp: 0.72, glitter: 16 },
    },
    hauntedMoat: {
      about: 'Eerie emerald Gothic tower windows flickering irregularly above dark rippling moat water.',
      colors: ['#3ee08a', '#165b4c', '#98ff6b', '#e2ffe8'],
      params: { windowCount: 3, span: 2.1, windowHeight: 0.78, arch: 1, flicker: 1, streakLength: 2.15, waveFreq: 4, waveAmp: 0.65, glitter: 6 },
    },
    twinklingCity: {
      about: 'Wide modern city windows twinkling cool cyan and white with warm gold glints across shimmering harbour water.',
      colors: ['#a8ecff', '#183a7a', '#ffc857', '#fffdf2'],
      speed: 1.25,
      params: { windowCount: 6, span: 3.4, windowHeight: 0.72, arch: 0, flicker: 1, streakLength: 2.55, waveFreq: 6, waveAmp: 0.6, glitter: 22 },
    },
    coastalFort: {
      about: 'Warm arched fort windows rippling gently across dark tidal moat water, with only the lit panes reflected and no walls.',
      colors: ['#ffc15a', '#1c3a5c', '#ffe08a', '#fff8dc'],
      speed: 0.8,
      glow: 1.05,
      params: { windowCount: 4, span: 2.25, windowHeight: 0.68, arch: 0.9, flicker: 0.6, streakLength: 2.2, waveFreq: 4.2, waveAmp: 0.58, glitter: 9 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
