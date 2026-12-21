import { defineEffect, fade } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { whiteClothField } from '../../shapes/white-cloth-field.ts';

type Param = 'columns' | 'rows' | 'wavelength' | 'swing' | 'lean' | 'folds' | 'ripple' | 'pace' | 'gusts' | 'fluff';

const period = 3;

function build(fx: Fx<Param>): void {
  const p = fx.p;
  const calm = fx.reduced;
  const motion = calm ? 0.25 : 1;
  const shrink = (u: number): number => Math.max(0, 1 - u / 0.86) ** 2;
  const quick = (u: number): number => Math.max(0, 1 - u / 0.35) ** 2;
  const close = { size: shrink, alpha: quick };
  const layer = { dur: period, size: calm ? [1.66, 1.78] as const : [3.2, 2.0] as const, glow: 0, close };
  const base = {
    cols: p.columns, rows: p.rows, swing: p.swing, lean: p.lean, folds: p.folds,
    ripple: p.ripple, wavelength: p.wavelength, pace: p.pace, sag: 0.06, motion, fill: calm ? 1 : 0,
  };
  fx.shape(whiteClothField, {
    ...layer, name: 'cloths', color: 'core', color2: 'primary', color3: 'secondary',
    p: { ...base, panel: 0, gusts: p.gusts, curl: 0.6 },
  });
  fx.shape(whiteClothField, {
    ...layer, name: 'lines', color: 'primary', color2: 'secondary', color3: 'core',
    p: { ...base, panel: 1, gusts: p.gusts, curl: 0.6 },
  });
  const streaks = Math.max(2, Math.round(p.gusts * (calm ? 0.5 : 1)));
  fx.shape(whiteClothField, {
    ...layer, name: 'gusts', color: 'primary', color2: 'secondary', color3: 'core', glow: 0.45,
    p: { ...base, panel: 2, gusts: streaks, curl: 0.6 },
  });
  fx.field({
    name: 'motes', sprite: 'mote', rate: Math.round(p.fluff * fx.intensity * (calm ? 0.4 : 1)), life: [0.5, 1.0],
    from: { shape: 'box', w: 4.1, h: 2.2, at: [-0.85, -0.25] }, dir: 0.08, spread: 0.45,
    speed: calm ? [0.2, 0.45] : [0.4, 1.0], gravity: 0.45, drag: 0.15, size: [0.035, 0.07],
    sizeOver: (u: number) => 0.7 + 0.3 * Math.sin(Math.PI * u),
    alphaOver: fade(0.18, 0.35), color: ['core', 'primary', 'secondary'], glow: 0.8,
    close,
  });
  fx.sound('wind', { loop: true, volume: calm ? 0.12 : 0.2, pitch: 1.02 });
}

export default defineEffect({
  id: 'wind.white-cloth-field',
  title: 'Field of waving white cloths',
  category: 'wind',
  use: 'Fill an open courtyard, drying yard or hillside with hundreds of white cloths rippling in a passing breeze.',
  find: {
    en: ['hundreds of waving white cloths', 'field of white cloths in the wind', 'white laundry lines rippling', 'sea of white banners waving', 'rows of white cloths fluttering'],
    zh: ['数百面飘动的白布', '成片白布随风飘扬', '晾衣绳上的白布起伏', '风中白色布海', '白布随风波动'],
  },
  events: ['weather.storm'],
  timing: 'loop',
  duration: period,
  release: 0.5,
  extent: 3.03,
  elemental: true,
  kind: 'wave',
  objects: [],
  params: {
    columns: { default: 20, min: 12, max: 28, about: 'Cloths hanging across each row; rounded to a whole number.' },
    rows: { default: 10, min: 6, max: 14, about: 'Rows of hanging cloths from the top of the field to the bottom; rounded to a whole number.' },
    wavelength: { default: 9, min: 4, max: 18, about: 'Cloths between one gust crest and the next; larger gives a longer, slower swell across the field.' },
    swing: { default: 0.22, min: 0.08, max: 0.34, about: 'How far each cloth swings sideways at its loose hem, as a share of one cloth cell.' },
    lean: { default: 0.1, min: 0.03, max: 0.22, about: 'How far the steady breeze bends every cloth downwind, as a share of one cloth cell.' },
    folds: { default: 1.35, min: 0.8, max: 2.6, about: 'Number of vertical folds creased across each cloth.' },
    ripple: { default: 0.9, min: 0.2, max: 2, about: 'How strongly the folds ripple down each cloth as the gust passes.' },
    pace: { default: 1, min: 1, max: 3, about: 'Wave crests that pass through the field each loop; rounded to a whole number.' },
    gusts: { default: 5, min: 2, max: 8, about: 'Wind streaks streaming across the cloths; rounded to a whole number.' },
    fluff: { default: 60, min: 0, max: 120, about: 'Loose white lint specks drifting on the breeze each second; 0 for none.' },
  },
  variants: {
    gale: {
      about: 'A hard squall tears through: dense cloths whip in fast short folds while thick wind streaks rake the field.',
      colors: ['#bcd4e6', '#4f7391', '#ffffff'], speed: 1.25,
      params: { columns: 22, rows: 11, wavelength: 6, swing: 0.32, lean: 0.2, folds: 1.1, ripple: 1.8, pace: 2, gusts: 8 },
    },
    stillMorning: {
      about: 'A light breeze in morning sun: sparse warm linen cloths hang almost still while thin wind trails drift past.',
      colors: ['#ffd9a3', '#b8793f', '#fffaf0'], speed: 0.65,
      params: { columns: 14, rows: 8, wavelength: 15, swing: 0.12, lean: 0.05, folds: 2.1, ripple: 0.4, pace: 1, gusts: 3, fluff: 35 },
    },
    roseFestival: {
      about: 'A festive dusk: rose-pink folds ripple across packed white cloths with plenty of drifting fluff and lively gusts.',
      colors: ['#ff7fae', '#9b2d6d', '#fff2f7'],
      params: { columns: 26, rows: 12, wavelength: 7, swing: 0.26, lean: 0.13, folds: 1.6, ripple: 1.3, pace: 2, gusts: 6, fluff: 95 },
    },
    giantSheets: {
      about: 'A handful of huge white bed sheets bow slowly in a broad wind, with thick folds and no drifting specks.',
      colors: ['#d9e8ff', '#6480ad', '#f8fbff'], speed: 0.85,
      params: { columns: 12, rows: 6, wavelength: 5, swing: 0.3, lean: 0.18, folds: 2.4, ripple: 0.6, pace: 1, gusts: 4, fluff: 18 },
      parts: { motes: { off: true } },
    },
    moonlit: {
      about: 'Cool night air: deep indigo folds run through pale cloths under moonlight while silver fluff drifts across.',
      colors: ['#7f8fff', '#332d6e', '#eef2ff'], speed: 0.9,
      params: { columns: 20, rows: 10, wavelength: 11, swing: 0.24, lean: 0.11, folds: 1.4, ripple: 1, pace: 1, gusts: 5, fluff: 80 },
    },
  },
  build,
  reduced: build,
});
