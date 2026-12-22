import { defineEffect } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { crtScanlineRoll } from '../../shapes/crt-scanline-roll.ts';

type Controls = 'rows' | 'bend' | 'width' | 'persistence' | 'grain' | 'contrast' | 'passes';

function scanner(calm: boolean) {
  return function build(fx: Fx<Controls>) {
    const { rows, bend, width, persistence, grain, contrast, passes } = fx.p as Record<Controls, number>;
    const offset = fx.rand.range(0, 1);
    const power = Math.sqrt(fx.intensity);
    // Park the beam in reduced motion; the raster still carries the monitor look.
    const phase = calm ? 0.56 : (u: number) => u * Math.round(passes);
    const raster = { rows, bend, grain, offset, phase, width: width * power, persistence };
    fx.post(crtScanlineRoll, {
      name: 'raster', color: fx.recoloured('raster') ? 'secondary' : 'good', color2: 'secondary',
      alpha: Math.min(0.45, contrast * power), p: { ...raster, layer: 0 },
    });
    fx.post(crtScanlineRoll, {
      name: 'afterglow', color: 'accent', color2: fx.recoloured('afterglow') ? 'primary' : 'good',
      alpha: Math.min(0.9, 0.74 * power), p: { ...raster, layer: 1 },
    });
    fx.post(crtScanlineRoll, {
      name: 'beam', color: fx.recoloured('beam') ? 'primary' : 'good', color2: 'core',
      alpha: Math.min(1, 0.96 * power), p: { ...raster, layer: 2 },
    });
    fx.sound('sweep', { volume: 0.16 });
  };
}

export default defineEffect({
  id: 'screen.crt-scanline-roll',
  title: 'Green CRT scanline roll',
  category: 'screen',
  use: 'Play over a terminal or surveillance feed for a green scanline that rolls upward and leaves a fading trail of phosphor.',
  find: {
    en: ['green crt scanline rolling upward', 'upward raster sweep', 'green phosphor monitor', 'rolling refresh bar', 'retro terminal overlay', 'analog screen scan lines'],
    zh: ['绿色扫描线向上滚动', '显像管扫描线', '绿屏余辉', '老式终端屏幕', '监视器滚屏'],
  },
  events: ['objective'],
  timing: 'loop', duration: 3, attack: 0.12, release: 0.28, extent: 1,
  kind: 'sweep', objects: [],
  params: {
    rows: { default: 54, min: 22, max: 88, about: 'Number of luminous raster rows across the screen height.' },
    bend: { default: 0.055, min: 0, max: 0.16, about: 'How far the rows curve at the edges of the glass, with 0 for a flat display.' },
    width: { default: 0.012, min: 0.006, max: 0.036, about: 'Thickness of the bright refresh line as a fraction of screen height.' },
    persistence: { default: 0.21, min: 0.08, max: 0.46, about: 'Fraction of the screen still glowing behind the beam.' },
    grain: { default: 0.22, min: 0, max: 0.65, about: 'Unevenness of the phosphor cells, with 0 for clean rows.' },
    contrast: { default: 0.18, min: 0.06, max: 0.36, about: 'Strength of the stationary raster over the game image.' },
    passes: { default: 1, min: 1, max: 3, about: 'Whole upward refresh passes per three-second cycle.' },
  },
  variants: {
    greenTerminal: { about: 'A fine emerald refresh line with a long trail for a dark text terminal.', colors: ['#38ff76', '#058437', '#0eea76', '#c7ffda'], params: { rows: 72, width: 0.008, persistence: 0.39, contrast: 0.25 } },
    amberTube: { about: 'A thick amber band rolls over coarse curved rows on an older display.', colors: ['#ffac39', '#a75a1f', '#ff7628', '#fff1ad'], params: { rows: 29, bend: 0.14, width: 0.026, grain: 0.43 } },
    fastSync: { about: 'A cool blue scan races up a flat video feed with little afterglow.', colors: ['#54daff', '#3270df', '#5c93ff', '#edffff'], params: { passes: 3, persistence: 0.095, bend: 0, contrast: 0.09, width: 0.018 } },
    darkStripe: {
      about: 'One soft near-black band rolls up the screen and darkens the picture as it passes.',
      blend: 'multiply',
      colors: ['#1e222c', '#101218', '#232732', '#14161d'],
      params: { bend: 0, width: 0.036, grain: 0 },
      parts: { raster: { off: true }, afterglow: { off: true } },
    },
  },
  build: scanner(false),
  reduced: scanner(true),
});
