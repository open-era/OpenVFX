import { defineEffect, keys } from '../../core/index.ts';
import { paperWash } from '../../shapes/paper-shift.ts';

export default defineEffect({
  id: 'ambient.paper-shift',
  title: 'Paper shifting pink to blue',
  category: 'ambient',
  use: 'Play at the centre of a note when fresh dye soaks up the page and changes its colour.',
  find: {
    en: ['paper shifting pink to blue', 'paper changing colour', 'dye soaking into a notebook page', 'wet ink wash on paper'],
    zh: ['纸张从粉色变成蓝色', '纸张变色', '染料浸透纸页', '笔记纸染色'],
  },
  events: ['ui.select'],
  timing: 'once',
  duration: 2.4,
  extent: 1.7,
  extentMax: 2.2,
  kind: 'creep',
  objects: ['paper', 'ruling', 'corner'],
  params: {
    radius: { default: 1.55, min: 1.05, max: 1.95, about: 'Half size of the drawing around the page.' },
    span: { default: 0.61, min: 0.48, max: 0.79, about: 'Width of the sheet relative to its height.' },
    fold: { default: 0.34, min: 0.19, max: 0.48, about: 'Length of the turned corner along the top edge.' },
    rows: { default: 7, min: 4, max: 11, about: 'Number of ruled spaces on the page.' },
    tilt: { default: -0.13, min: -0.32, max: 0.32, about: 'Resting angle of the sheet in radians.' },
    bleed: { default: 0.22, min: 0.09, max: 0.46, about: 'Width of the wet band where the two dyes mix.' },
    soak: { default: 0.55, min: 0.36, max: 0.68, about: 'Fraction of the play taken by the advancing dye.' },
  },
  variants: {
    litmus: { about: 'A narrow test strip turns from red to blue without any ruled lines.', colors: ['#ff5475', '#295ada', '#cac2ff'], params: { span: 0.48, fold: 0.2, tilt: 0.04, bleed: 0.12 }, parts: { ruling: { off: true } }, speed: 1.35 },
    redWick: {
      about: 'Red dye climbs from the bottom of an unlined paper strip.',
      colors: ['#fff8e6', '#c30e25', '#ff6753'], stretch: [0.29, 1],
      params: { radius: 1.7, span: 0.48, fold: 0.19, tilt: 0, bleed: 0.16, soak: 0.65 },
      parts: { ruling: { off: true }, corner: { off: true } },
    },
    sepia: { about: 'A warm amber wash ages a wide cream notebook leaf.', colors: ['#fff1ce', '#bc6224', '#ffbf63'], params: { span: 0.76, rows: 10, tilt: 0.23, bleed: 0.42 }, speed: 0.8 },
    mint: { about: 'A small lilac memo with a deep fold absorbs a quick mint stain.', colors: ['#c983ed', '#23c99c', '#c1ffe8'], params: { radius: 1.18, rows: 4, fold: 0.46, soak: 0.38 } },
  },
  build(fx) {
    const p = fx.p;
    const angle = p.tilt + fx.rand.range(-0.035, 0.035);
    const scale = p.radius * Math.sqrt(fx.intensity);
    const size = keys([0, 0], [0.1, scale * 0.94], [0.16, scale], [0.81, scale], [0.87, scale * 0.88], [0.965, 0], [1, 0]);
    const start = 0.46 - p.soak / 2;
    const front = (u: number) => {
      const t = Math.min(1, Math.max(0, (u - start) / p.soak));
      return 2.88 * t - 1.44;
    };
    for (const [layer, name, z] of [[0, 'paper', 0.015], [3, 'wetEdge', 0.025], [1, 'ruling', 0.035], [2, 'corner', 0.055]] as const) {
      const styled = fx.recoloured(name);
      const flat = !styled && fx.look.solid > 0;
      fx.shape(paperWash, {
        name, space: 'ground', pos: [0, 0, z], dur: 2.4, size, rot: angle, glow: 0,
        color: styled ? 'primary' : flat ? 'bad' : 'accent',
        color2: flat ? 'accent' : 'secondary', color3: styled ? 'accent' : flat ? 'core' : 'primary',
        p: { layer, span: p.span, fold: p.fold, rows: Math.round(p.rows), bleed: p.bleed, front,
          tint: styled ? 0 : flat ? -1 : 1 },
      });
    }
    fx.sound('whoosh', { volume: 0.22 });
  },
});
