import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { notebookWave } from '../../shapes/notebook-wave.ts';

type Controls = 'size' | 'lift' | 'waves' | 'speed' | 'rows' | 'margin' | 'fold' | 'weight';

function pageBuilder(calm: boolean) {
  return function build(fx: Fx<Controls>) {
    const { size, lift, waves, speed, rows, margin, fold, weight } = fx.p as Record<Controls, number>;
    const start = fx.rand.angle();
    const cycles = calm ? 1 : Math.round(speed);
    const phase = (u: number) => start + 2 * Math.PI * cycles * u;
    const bend = lift * (calm ? 0.24 : 1);
    const p = { phase, lift: bend, waves, rows: Math.round(rows), margin, fold, weight };
    const scale = size * Math.sqrt(fx.intensity);
    const sheet = {
      space: 'ground' as const,
      size: scale,
      glow: 0,
      close: { size: keys([0, 1], [0.2, 0.92], [0.6, 0.16], [0.76, 0], [1, 0]) },
    };
    const flapLift = (u: number) => 0.09 + 0.12 * bend * (0.5 + 0.5 * Math.sin(phase(u)));
    fx.shape(notebookWave, {
      ...sheet, name: 'paper', pos: [0, 0, 0.02], color: fx.recoloured('paper', true) ? 'primary' : 'core',
      color2: 'primary', color3: 'accent', p: { ...p, layer: 0 },
    });
    fx.shape(notebookWave, {
      ...sheet, name: 'ruling', pos: [0, 0, 0.04], color: 'secondary', color2: 'primary', p: { ...p, layer: 1 },
    });
    fx.shape(notebookWave, {
      ...sheet, name: 'margin', pos: [0, 0, 0.055], color: 'accent', color2: 'secondary', p: { ...p, layer: 2 },
    });
    fx.shape(notebookWave, {
      ...sheet, name: 'corner', pos: u => [0, 0, flapLift(u)], color: 'accent', color2: 'primary', color3: 'secondary', p: { ...p, layer: 3 },
    });
    fx.sound('whoosh', { volume: 0.15, pitch: 1.45 });
  };
}

export default defineEffect({
  id: 'ambient.notebook-wave',
  title: 'Rippling notebook paper wave',
  category: 'ambient',
  use: 'Centre this waving sheet over a journal entry or a school desk to show a breeze catching the page.',
  find: {
    en: ['rippling notebook paper wave', 'ruled paper flutter', 'waving loose leaf sheet', 'wind through a notebook page', 'lined paper ripple', 'dog-eared page'],
    zh: ['笔记本纸张波浪', '横线纸起伏', '活页纸随风飘动', '纸页波纹', '折角笔记纸'],
  },
  events: ['ui.target'],
  timing: 'loop', duration: 3, attack: 0, release: 0.55,
  extent: 2.2, extentMax: 3,
  kind: 'deform', objects: ['paper', 'corner'],
  params: {
    size: { default: 2.2, min: 1.4, max: 3, about: 'Half-size of the space occupied by the waving page.' },
    lift: { default: 0.155, min: 0.055, max: 0.23, about: 'Height of a crest at the free edge of the sheet.' },
    waves: { default: 1.2, min: 0.65, max: 1.85, about: 'Number of bends across the width of the page.' },
    speed: { default: 2, min: 1, max: 4, about: 'Whole waves passing the free edge in three seconds.' },
    rows: { default: 8, min: 5, max: 12, about: 'Number of horizontal writing lines on the sheet.' },
    margin: { default: 0.26, min: 0.2, max: 0.47, about: 'Inset of the double rule from the punched edge.' },
    fold: { default: 0.23, min: 0.13, max: 0.38, about: 'Length of the turned-down corner along each edge.' },
    weight: { default: 0.011, min: 0.008, max: 0.016, about: 'Thickness of the printed lines and margin.' },
  },
  variants: {
    college: { about: 'A closely ruled blue sheet with a red margin for class notes.',
      colors: { core: '#fffdf3', primary: '#94c2ed', secondary: '#2856a3', accent: '#e45062' },
      params: { rows: 12, weight: 0.008, speed: 1, lift: 0.085, fold: 0.15 } },
    gust: { about: 'A quick gust lifts the corner and sends tight ripples through the lines.',
      params: { waves: 1.75, speed: 4, lift: 0.22, fold: 0.34, rows: 6 } },
    memo: { about: 'A small yellow memo with broad lines and no margin for a pinned reminder.',
      colors: { core: '#fff7ab', primary: '#f9cf64', secondary: '#8b5521', accent: '#ed8a38' },
      scale: 0.74, params: { rows: 5, waves: 0.7, weight: 0.013 }, parts: { margin: { off: true } } },
  },
  build: pageBuilder(false),
  reduced: pageBuilder(true),
});
