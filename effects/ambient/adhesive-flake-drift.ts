import { defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { gluePatch, paperSheet } from '../../shapes/adhesive-flake.ts';

type Controls = 'flakes' | 'size' | 'drift' | 'flutter' | 'fan' | 'sheet' | 'patch' | 'wear' | 'crumbs';

// Forty drawings at 15 fps and 32 at 12 fps, so the stepped themes land on a whole step.
const duration = 2.4;

function drifting(calm: boolean) {
  return function build(fx: Fx<Controls>) {
    const { flakes, size, drift, flutter, fan, sheet, patch, wear, crumbs } = fx.p as Record<Controls, number>;
    const k = Math.sqrt(fx.intensity);
    const flat = fx.look.solid > 0;
    const pixel = fx.look.theme.pixel > 0;
    const weight = size * (calm ? 1.08 : 1) * (flat ? (pixel ? 0.94 : 1.06) : 1.5);
    const curlWeight = size * (calm ? 1.08 : 1) * (flat ? (pixel ? 0.92 : 1.04) : 1.35);
    const crumbWeight = size * (calm ? 1.08 : 1) * (flat ? (pixel ? 0.94 : 1.06) : 1.4);
    const flutterNow = flutter * (calm ? 0.32 : 1);
    const phase = fx.rand.next() * TAU;
    const phase2 = fx.rand.next() * TAU;
    const fade = keys([0, 0], [0.07, 1], [0.74, 1], [1, 0]);
    const grow = keys([0, 0.3], [0.1, 1], [0.78, 0.92], [1, 0]);

    // 1. Paper sheet (object): lies flat on the floor, then clears away once the scales have left.
    fx.shape(paperSheet, {
      name: 'paper',
      space: 'ground',
      pos: [0, 0],
      size: [0.98 * sheet, 0.6 * sheet],
      color: 'primary',
      color2: 'secondary',
      color3: 'core',
      alpha: keys([0, 1], [0.86, 1], [0.98, 0]),
      glow: 0,
      p: { sheen: 0.5, curl: 0.9 },
    });

    // 2. Torn glue footprints left on the sheet where the scales lifted off.
    const patches = [
      { x: -0.38, y: 0.14, r: 0.34, seed: 0.13, rot: 0.32, at: 0.14 },
      { x: 0.27, y: -0.17, r: 0.39, seed: 0.57, rot: -0.44, at: 0.42 },
      { x: 0.04, y: 0.31, r: 0.25, seed: 0.86, rot: 1.08, at: 0.7 },
    ];
    for (let i = 0; i < patches.length; i += 1) {
      const q = patches[i]!;
      const r = q.r * 1.1 * sheet * patch;
      const seed = q.seed + fx.rand.range(-0.1, 0.1);
      const at = q.at;
      fx.shape(gluePatch, {
        name: 'residue',
        space: 'ground',
        at,
        dur: duration - at,
        pos: [(q.x + fx.rand.range(-0.04, 0.04)) * sheet, (q.y + fx.rand.range(-0.03, 0.03)) * sheet],
        rot: q.rot + fx.rand.range(-0.2, 0.2),
        size: [
          (u: number): number => r * (0.86 + 0.14 * ease.outCubic(u)),
          (u: number): number => r * 0.62 * (0.86 + 0.14 * ease.outCubic(u)),
        ],
        color: 'accent',
        color2: 'secondary',
        color3: 'core',
        alpha: keys([0, 0], [0.16, 1], [0.82, 1], [1, 0]),
        glow: 0.05,
        p: { wear: Math.min(1, wear * (0.88 + 0.12 * i)), gloss: 0.72, seed },
      });
    }

    // 3. Loose adhesive scales: thin flakes lifting off the sheet, rolling edge-on and drifting off in depth.
    fx.sprites({
      name: 'flakes',
      sprite: 'shard',
      count: Math.max(8, Math.round(flakes * fx.intensity)),
      emit: 0.72,
      life: [1.15, 1.55],
      from: { shape: 'box', w: 1.5 * sheet, h: 0.84 * sheet, at: [0, 0.02 * sheet] },
      flight: { from3d: { shape: 'sphere', at: [0, 0.08 * sheet, 0], r: 0.46 * sheet }, tilt: 0.26, dragZ: 1.4, flowZ: 0.16 * flutterNow },
      dir: 0.95,
      spread: 1.9 * fan,
      speed: [0.62 * drift * k, 1.55 * drift * k],
      gravity: 0.55,
      drag: 1.25,
      wobble: { amp: 0.04 * flutterNow, freq: 0.8 },
      rot: [-Math.PI, Math.PI],
      spin: [-2.4 * flutterNow, 2.4 * flutterNow],
      size: [0.04 * weight, 0.082 * weight],
      aspect: [1.05, 1.6],
      sizeOver: grow,
      alphaOver: fade,
      color: ['core', 'accent', 'primary', 'secondary'],
      glow: 0.08,
      each(p) {
        const face = Math.abs(Math.cos(p.r[0] * TAU + p.age * flutterNow * (1.7 + p.r[1] * 1.3) + phase));
        p.aspect *= 0.36 + 0.64 * face;
        p.rot += 0.5 * face * (p.r[3] - 0.5);
      },
    });

    // 4. The big curling scales: fewer, slower and larger, rolling face-on as they peel away.
    fx.sprites({
      name: 'curls',
      sprite: 'shard',
      count: Math.max(3, Math.round(flakes * 0.19 * fx.intensity)),
      emit: 0.62,
      life: [1.35, 1.75],
      from: { shape: 'box', w: 1.38 * sheet, h: 0.78 * sheet, at: [-0.03 * sheet, 0.03 * sheet] },
      flight: { from3d: { shape: 'sphere', at: [0, 0.09 * sheet, 0], r: 0.44 * sheet }, tilt: 0.2, dragZ: 1.15, flowZ: 0.12 * flutterNow },
      dir: 0.82,
      spread: 1.5 * fan,
      speed: [0.46 * drift * k, 1.15 * drift * k],
      gravity: 0.62,
      drag: 1.15,
      wobble: { amp: 0.035 * flutterNow, freq: 0.7 },
      rot: [-Math.PI, Math.PI],
      spin: [-1.7 * flutterNow, 1.7 * flutterNow],
      size: [0.075 * curlWeight, 0.125 * curlWeight],
      aspect: [1.1, 1.7],
      sizeOver: keys([0, 0.26], [0.1, 1], [0.8, 0.94], [1, 0]),
      alphaOver: keys([0, 0], [0.06, 1], [0.76, 1], [1, 0]),
      color: ['accent', 'core', 'primary', 'secondary'],
      glow: 0.1,
      each(p) {
        const face = Math.abs(Math.cos(p.r[0] * TAU + p.age * flutterNow * (1.15 + p.r[1] * 0.9) + phase2));
        p.aspect *= 0.3 + 0.7 * face;
        p.rot += 0.65 * face * (p.r[3] - 0.5);
      },
    });

    // 5. Fine adhesive crumbs and dust specks lifting between the scales.
    fx.sprites({
      name: 'crumbs',
      sprite: 'mote',
      count: Math.round(crumbs * fx.intensity),
      emit: 0.68,
      life: [0.85, 1.3],
      from: { shape: 'box', w: 1.48 * sheet, h: 0.8 * sheet, at: [0, 0.03 * sheet] },
      flight: { from3d: { shape: 'sphere', at: [0, 0.07 * sheet, 0], r: 0.46 * sheet }, tilt: 0.32, dragZ: 1.6, flowZ: 0.2 * flutterNow },
      dir: 0.98,
      spread: 2.15 * fan,
      speed: [0.38 * drift * k, 1.2 * drift * k],
      gravity: 0.45,
      drag: 1.5,
      wobble: { amp: 0.03 * flutterNow, freq: 1.0 },
      rot: [-Math.PI, Math.PI],
      spin: [-2.8 * flutterNow, 2.8 * flutterNow],
      size: [0.015 * crumbWeight, 0.03 * crumbWeight],
      aspect: [1, 1.45],
      sizeOver: keys([0, 0.4], [0.1, 1], [0.74, 0.9], [1, 0]),
      alphaOver: keys([0, 0], [0.09, 1], [0.68, 1], [1, 0]),
      color: ['core', 'accent', 'primary', 'secondary'],
      glow: 0.16,
    });

    fx.sound('sweep', { at: 0.05, pitch: 1.78, volume: 0.16 });
    fx.sound('hiss', { at: 0.22, pitch: 1.35, volume: 0.07 });
  };
}

export default defineEffect({
  id: 'ambient.adhesive-flake-drift',
  title: 'Adhesive flakes drifting off paper',
  category: 'ambient',
  use: 'Place on a paper label or sticker when its adhesive film dries and cracks and loose scales lift off the sheet and drift away.',
  find: {
    en: ['adhesive flakes drifting off paper', 'glue scales peeling off a sheet', 'dried sticker residue flaking away', 'loose sticky flakes lifting off paper', 'adhesive film flaking in the breeze'],
    zh: ['纸面胶屑飘落', '干燥胶膜起皮飘走', '贴纸胶屑脱落', '纸上的胶皮碎屑飘起'],
  },
  events: ['pickup.item', 'item.drop'],
  timing: 'once',
  duration,
  center: [0.45, 0.2],
  extent: 1.5,
  extentMax: 2.15,
  kind: 'motes',
  objects: ['paper'],
  params: {
    flakes: { default: 38, min: 12, max: 78, about: 'Loose adhesive scales lifting off the sheet; the big curling ones follow in proportion.' },
    size: { default: 1, min: 0.65, max: 1.45, about: 'Size of the adhesive scales.' },
    drift: { default: 1, min: 0.55, max: 1.5, about: 'How briskly the scales carry off the sheet.' },
    flutter: { default: 1, min: 0.25, max: 2, about: 'How quickly the scales roll and curl edge-on as they drift.' },
    fan: { default: 1, min: 0.6, max: 1.45, about: 'Width of the fan the scales drift through.' },
    sheet: { default: 1, min: 0.78, max: 1.28, about: 'Size of the paper sheet the flakes lift from.' },
    patch: { default: 1, min: 0.5, max: 1.5, about: 'Size of the torn glue footprints left behind on the paper.' },
    wear: { default: 0.7, min: 0.25, max: 1, about: 'Raggedness of the torn glue left behind.' },
    crumbs: { default: 14, min: 0, max: 34, about: 'Fine adhesive crumbs drifting up between the scales; 0 for none.' },
  },
  variants: {
    slowCurl: {
      about: 'A few broad warm scales curl off slowly in a narrow, lazy lift.',
      colors: ['#ffe2b0', '#c98a4e', '#ffb347', '#fff6dc'],
      speed: 0.74,
      params: { flakes: 26, size: 1.34, drift: 0.7, flutter: 0.55, fan: 0.95, patch: 1.2, crumbs: 8 },
    },
    gust: {
      about: 'A brisk cool gust scatters many small pale scales and thick crumbs across the frame.',
      colors: ['#dff4ff', '#3f6fa8', '#7fd4ff', '#ffffff'],
      speed: 1.22,
      params: { flakes: 76, size: 0.84, drift: 1.32, flutter: 1.7, fan: 1.38, patch: 0.88, crumbs: 32 },
    },
    broadSheet: {
      about: 'A wide teal label leaves heavy torn glue footprints as a few large scales lift away.',
      colors: ['#e5f7ea', '#3f7a63', '#77d3a4', '#f6fff8'],
      speed: 0.86,
      params: { sheet: 1.24, flakes: 32, size: 1.4, drift: 0.9, flutter: 0.62, fan: 0.86, patch: 1.4, wear: 0.92, crumbs: 6 },
    },
    cleanPeel: {
      about: 'A pink glossy label sheds clean scales and brilliant residue with no crumbs at all.',
      colors: ['#ffe6f0', '#a63f6d', '#ff8bb3', '#fff4fa'],
      speed: 1.08,
      params: { flakes: 42, size: 0.95, drift: 0.98, flutter: 1.15, fan: 1.08, patch: 1.35, wear: 0.4, crumbs: 0 },
    },
  },
  build: drifting(false),
  reduced: drifting(true),
});
