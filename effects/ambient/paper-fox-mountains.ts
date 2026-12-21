import { defineEffect, fall } from '../../core/index.ts';
import type { Vec3 } from '../../core/index.ts';
import { foxFold } from '../../shapes/fox-fold.ts';

function sweep(t: number, start: number, end: number) {
  const a = Math.max(0, Math.min(1, (t - start) / (end - start)));
  return a * a * (3 - 2 * a);
}

// The sheet is folded along its centre crease in space. Its two halves lean back at different
// angles, like an origami tent opened unevenly, and meet at the crease with a slight paper
// overlap. Flat hosts ignore z and facing, and the two half drawings tile the original sheet
// exactly, so the 2D projection stays as it was.
const FOLD_LEFT = 0.38;
const FOLD_RIGHT = 0.24;
const CREASE_LEFT = -0.012;
const CREASE_RIGHT = 0.012;
const panelFacing = (side: -1 | 1): Vec3 => side < 0
  ? [-Math.sin(FOLD_LEFT), 0, Math.cos(FOLD_LEFT)]
  : [Math.sin(FOLD_RIGHT), 0, Math.cos(FOLD_RIGHT)];
const panelPos = (side: -1 | 1): Vec3 => [0, 0, side < 0 ? CREASE_LEFT : CREASE_RIGHT];
const panelLean = (side: -1 | 1): number => side < 0 ? FOLD_LEFT : FOLD_RIGHT;

export default defineEffect({
  id: 'ambient.paper-fox-mountains',
  title: 'Paper fox becomes mountains',
  category: 'ambient',
  use: 'Play at the centre of a map reveal as a folded fox opens into three snowcapped peaks.',
  find: {
    en: ['paper creature becomes mountains', 'origami fox unfolds into mountains', 'paper animal transformation', 'folded fox mountain range', 'papercraft map reveal'],
    zh: ['纸狐狸变成山脉', '折纸动物化作群山', '纸兽变雪山', '折纸地图展开'],
  },
  events: ['spell.cast'],
  timing: 'once', duration: 2.4, extent: 2.15, extentMax: 2.6,
  kind: 'figure', objects: ['paper', 'markings'],
  params: {
    size: { default: 2, min: 1.45, max: 2.5, about: 'Half size of the unfolded sheet.' },
    ears: { default: 0.76, min: 0.54, max: 0.88, about: 'Height of the two pointed ears before the fold.' },
    summit: { default: 0.73, min: 0.48, max: 0.91, about: 'Height of the mountain spine above the foothills.' },
    span: { default: 0.93, min: 0.69, max: 0.98, about: 'How wide the valley folds spread the range.' },
    pause: { default: 0.28, min: 0.16, max: 0.41, about: 'Share of the play spent showing the fox before it unfolds.' },
    scraps: { default: 16, min: 6, max: 36, about: 'Number of paper clippings flicked from the two folds.' },
    curl: { default: 0.12, min: 0.035, max: 0.25, about: 'Bend of the wind strokes passing across the new peaks.' },
  },
  variants: {
    glacier: { about: 'Long blue ears rise into a steep ridge of glacier ice.', colors: ['#79dcfa', '#3550a0', '#b2f4ff', '#ffffff'], params: { summit: 0.91, span: 0.76, ears: 0.87 }, speed: 0.83 },
    autumn: { about: 'A russet fox scatters a flurry of gold paper across low hills.', colors: ['#ff843b', '#973651', '#ffce68', '#fff3db'], params: { scraps: 34, summit: 0.54, pause: 0.2, curl: 0.21 } },
    pocket: { about: 'A small, quick map fold opens with only a few flecks of paper.', scale: 0.68, speed: 1.35, params: { scraps: 6, ears: 0.57, span: 0.98, pause: 0.17 }, parts: { wind: { off: true } } },
  },
  build(fx) {
    const { size, ears, summit, span, pause, scraps, curl } = fx.p as Record<'size' | 'ears' | 'summit' | 'span' | 'pause' | 'scraps' | 'curl', number>;
    const radius = size * Math.sqrt(fx.intensity);
    const start = pause * 2.4;
    const fold = (u: number) => sweep(u, pause, pause + 0.34);
    const bow = (u: number) => -0.075 * Math.sin(Math.PI * sweep(u, pause - 0.09, pause + 0.14));
    const sheet = (u: number) => radius * (0.32 + 0.68 * sweep(u, 0, 0.12)) * (1 - sweep(u, 0.81, 0.98));
    const p = { ears, summit, span, fold, bow };
    // Two folded paper panels form the fox and the mountain range in space: named one part so a
    // game switches off both halves together.
    for (const side of [-1, 1] as const) {
      fx.shape(foxFold, {
        name: 'paper', dur: 2.4, size: sheet, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
        pos: panelPos(side), facing: panelFacing(side), p: { ...p, part: side },
      });
    }
    for (const side of [-1, 1] as const) {
      fx.shape(foxFold, {
        name: 'markings', dur: 2.4, size: sheet, color: 'secondary', color2: 'core', color3: 'primary', glow: 0,
        pos: panelPos(side), facing: panelFacing(side), p: { ...p, detail: 1, part: side },
      });
    }

    for (const side of [-1, 1]) {
      const lean = panelLean(side as -1 | 1);
      const foldX = side * radius * 0.53 * Math.cos(lean);
      const foldZ = -radius * 0.53 * Math.sin(lean);
      fx.sprites({
        name: 'scraps', at: start + 0.26, emit: 0.23, count: Math.round(scraps * fx.intensity / 2),
        sprite: 'shard', from: { shape: 'disc', r: 0.115 * radius, at: [side * radius * 0.53, 0.23 * radius] },
        flight: { from3d: { shape: 'sphere', at: [foldX, 0.23 * radius, foldZ], r: 0.115 * radius }, tilt: 0.46, dragZ: 1.4, flowZ: 0.07 * radius },
        depthOffset: (q) => (q.r[3] - 0.5) * 0.52 * radius * q.u,
        dir: side < 0 ? 2.4 : 0.74, spread: 0.92, speed: [0.92 * radius, 1.48 * radius], gravity: 2.9 * radius,
        drag: 2.25, life: [0.36, 0.65], size: [0.028 * radius, 0.052 * radius], aspect: [1.1, 1.45],
        spin: [-8, 8], sizeOver: fall(0.38), color: ['core', 'accent', 'primary'], glow: 0.15,
      });
      fx.ribbon({
        name: 'wind', at: start + (side < 0 ? 0.34 : 0.49), dur: 0.80,
        path: (s, u) => [
          radius * side * (0.06 + 0.88 * s),
          radius * (-0.22 + side * 0.095 + curl * Math.sin(5.6 * s + u * 2.1)),
          radius * (0.24 * Math.sin(Math.PI * s) + 0.09 * side * (s - 0.5) + 0.055 * Math.sin(4.4 * s + u * 1.7)),
        ],
        head: u => sweep(u, 0, 0.68), tail: u => sweep(u, 0.24, 1), width: u => radius * 0.035 * Math.sin(Math.PI * u),
        taper: s => Math.sin(Math.PI * s), color: ['accent', 'core', 'primary'], glow: 0.18,
      });
    }
    fx.sound('hit', { at: start + 0.31, volume: 0.24, pitch: 1.45 });
    fx.sound('hit', { at: start + 0.78, volume: 0.16, pitch: 0.72 });
  },
});
