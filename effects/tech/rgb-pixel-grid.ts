import { defineEffect, keys, type Fx } from '../../core/index.ts';
import { rgbPixelCells, rgbPixelHalo, rgbPixelScan } from '../../shapes/rgb-pixel-grid.ts';

type Params =
  | 'columns' | 'rows' | 'size' | 'pixelSize' | 'chroma' | 'wave' | 'beats' | 'twinkle'
  | 'glowSize' | 'scanWidth' | 'scanBeats' | 'glints';

function rgbGrid(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p as Record<Params, number>;
  const cols = Math.round(p.columns);
  const rows = Math.round(p.rows);
  const k = Math.sqrt(fx.intensity);
  const size = p.size * k;
  const m = Math.max(cols, rows);
  const pitch = size / (0.5 * m + 0.95);
  const fieldW = cols * pitch;
  const fieldH = rows * pitch;
  const soft = fx.look.edge > 0.2;
  const phase = calm ? 0.24 : fx.rand.next();
  const seed = fx.rand.range(1, 80);
  const scanOffset = calm ? 0.42 : fx.rand.next();
  const beats = Math.max(1, Math.round(p.beats));
  const scanBeats = Math.max(1, Math.round(p.scanBeats));
  const glintRate = p.glints * (calm ? 0.35 : 1);

  const common = {
    cols, rows, fill: p.pixelSize, chroma: p.chroma, wave: p.wave, twinkle: p.twinkle,
    beats, phase, seed, motion: calm ? 0 : 1,
  };

  const close = {
    size: keys([0, 1], [0.5, 1.03], [0.78, 0.78], [1, 0]),
    alpha: soft ? keys([0, 1], [0.62, 1], [1, 0]) : 1,
    p: { power: keys([0, 1], [0.34, 1], [0.8, 0], [1, 0]) },
  };

  fx.shape(rgbPixelHalo, {
    name: 'halo', size: [size, size], color: 'primary', color2: 'secondary', color3: 'accent',
    glow: soft ? 0.85 : 0.12, p: { ...common, power: 1, glow: p.glowSize }, close,
  });
  fx.shape(rgbPixelCells, {
    name: 'pixels', size: [size, size], color: 'primary', color2: 'secondary', color3: 'accent',
    glow: soft ? 0.36 : 0.1, p: { ...common, power: 1 }, close,
  });
  fx.shape(rgbPixelScan, {
    name: 'scan', size: [size, size], color: 'core', color2: 'accent',
    glow: soft ? 0.7 : 0.25, p: { ...common, power: 1, scanWidth: p.scanWidth, scanBeats, scanOffset }, close,
  });

  fx.sprites({
    name: 'glints', sprite: 'mote', rate: glintRate * fx.intensity,
    life: [0.5, 1], from: { shape: 'box', w: fieldW * 0.72, h: fieldH * 0.72 },
    dir: Math.PI / 2, spread: 0.85, speed: [0.1, 0.35], gravity: -0.2, drag: 1.4,
    size: [0.05 * k, 0.095 * k], sizeOver: keys([0, 1], [1, 0.55]),
    alphaOver: (u) => Math.min(1, u / 0.12) * Math.max(0, 1 - u) ** 1.4,
    color: ['core', 'accent', 'primary'], glow: 1,
    close: { size: keys([0, 1], [0.45, 0], [1, 0]), alpha: soft ? keys([0, 1], [0.35, 0], [1, 0]) : 1 },
  });
  fx.sound('hum', { loop: true, volume: 0.14 });
}

export default defineEffect({
  id: 'tech.rgb-pixel-grid',
  title: 'Glowing RGB pixel grid',
  category: 'tech',
  use: 'Place on a screen, control panel or neon wall as a glowing RGB pixel matrix that shimmers while it runs.',
  find: {
    en: ['glowing rgb pixel grid', 'rgb led matrix', 'glowing pixel matrix', 'colorful pixel grid glow', 'rgb pixel wall'],
    zh: ['发光RGB像素网格', 'RGB像素矩阵', '彩色像素灯阵', '发光像素墙'],
  },
  events: ['portal.open'],
  timing: 'loop',
  duration: 3,
  release: 0.6,
  extent: 2,
  extentMax: 2.9,
  kind: 'lamprow',
  objects: [],
  params: {
    columns: { default: 9, min: 5, max: 13, about: 'Number of pixels across the grid.' },
    rows: { default: 6, min: 3, max: 10, about: 'Number of pixels down the grid.' },
    size: { default: 2, min: 1.3, max: 2.9, about: 'Half-size of the glowing grid in game units.' },
    pixelSize: { default: 0.7, min: 0.32, max: 0.86, about: 'Side of each lit square as a share of its cell.' },
    chroma: { default: 1, min: 0, max: 2, about: 'Channel colour shift per row: 0 for straight RGB columns, 2 for the opposite diagonal.' },
    wave: { default: 0.65, min: 0, max: 1, about: 'Depth of the travelling brightness wave; 0 for a steady glow.' },
    beats: { default: 2, min: 1, max: 5, about: 'Whole brightness waves passing across the grid each cycle.' },
    twinkle: { default: 0.35, min: 0, max: 1, about: 'How much single pixels flicker; 0 for none.' },
    glowSize: { default: 0.72, min: 0.25, max: 0.95, about: 'Reach of the glow around each pixel in cell widths.' },
    scanWidth: { default: 1.4, min: 0.6, max: 3.2, about: 'Half-width of the bright scan bar in cells.' },
    scanBeats: { default: 1, min: 1, max: 3, about: 'Whole scan bar passes across the grid each cycle.' },
    glints: { default: 6, min: 1, max: 14, about: 'Flecks of light drifting up from the grid each second.' },
  },
  variants: {
    testBars: {
      about: 'Straight red, green and blue columns sweep cleanly like a display test pattern.',
      colors: ['#ff3b30', '#2bff6a', '#2f7bff'],
      parts: { glints: { off: true } },
      params: { chroma: 0, wave: 0.35, twinkle: 0.1, beats: 1, scanWidth: 0.9, scanBeats: 2, pixelSize: 0.78 },
    },
    rainbowWave: {
      about: 'Wide blended bands of magenta, violet and cyan roll slowly under a heavy broad glow.',
      colors: ['#ff3d9a', '#7b4dff', '#3df2ff'],
      speed: 0.7,
      params: { chroma: 0.5, wave: 1, twinkle: 0.15, beats: 1, scanWidth: 2.4, glowSize: 0.9, glints: 9 },
    },
    dataMatrix: {
      about: 'A dense green matrix of small flickering cells races with fast waves and a quick scan.',
      colors: ['#48ff7c', '#0f7a4c', '#e6ff6a'],
      speed: 1.15,
      params: { columns: 13, rows: 10, size: 2.4, pixelSize: 0.48, chroma: 0.5, wave: 0.55, twinkle: 0.9, beats: 4, scanWidth: 1, scanBeats: 3, glints: 3 },
    },
    miniPanel: {
      about: 'A tiny warm amber five-by-three panel with a narrow slow scan for a small status light.',
      colors: ['#ffc83d', '#ff5a2e', '#ffeaa0'],
      speed: 0.85,
      params: { columns: 5, rows: 3, size: 1.35, pixelSize: 0.78, wave: 0.4, twinkle: 0.2, beats: 1, scanWidth: 1.2, scanBeats: 1, glints: 2 },
    },
  },
  build(fx) { rgbGrid(fx, false); },
  reduced(fx) { rgbGrid(fx, true); },
});
