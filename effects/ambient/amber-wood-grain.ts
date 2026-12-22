import { defineEffect, keys } from '../../core/index.ts';
import { amberFibres } from '../../shapes/amber-fibres.ts';

export default defineEffect({
  id: 'ambient.amber-wood-grain',
  title: 'Faint amber warmth in wood',
  category: 'ambient',
  use: 'Place on a wooden panel as a touch wakes a soft amber light along its grain.',
  find: {
    en: ['faint amber warmth in wood', 'warm wood grain', 'glowing timber knot', 'faint light in oak'],
    zh: ['木纹微光', '琥珀色暖光', '木头发光', '木节'],
  },
  events: ['ui.confirm'],
  timing: 'once',
  duration: 2.8,
  extent: 2.35,
  extentMax: 2.72,
  kind: 'creep',
  objects: ['surface'],
  params: {
    length: { default: 2.1, min: 1.65, max: 2.44, about: 'Half the length of the lit panel.' },
    depth: { default: 1.19, min: 0.86, max: 1.56, about: 'Half the height across the grain.' },
    grain: { default: 7, min: 4, max: 12, about: 'Number of growth lines per half height.' },
    knot: { default: 0.31, min: 0, max: 0.49, about: 'Knot radius in the grain, 0 for unmarked paper.' },
    spread: { default: 0.66, min: 0.4, max: 1, about: 'How far warmth travels along the fibres.' },
    peak: { default: 0.34, min: 0.2, max: 0.6, about: 'Fraction of the play before the warmth begins to recede.' },
    heat: { default: 0.63, min: 0.32, max: 1, about: 'Brightness of the warm patch and its lit threads.' },
  },
  variants: {
    paper: {
      about: 'Amber warmth fades on blank fibrous paper as a letter cools.',
      colors: ['#efb158', '#ad612b', '#ffe5aa'],
      params: { knot: 0, depth: 1.54, peak: 0.21, spread: 0.92 },
    },
    heartwood: {
      about: 'A dense red glow pools around a large knot in enchanted heartwood.',
      colors: ['#df551c', '#712425', '#ffc281'],
      params: { knot: 0.47, grain: 10, spread: 0.46, heat: 0.94 },
    },
    driftwood: {
      about: 'A cool moonlit glimmer crosses the coarse grain of a washed up plank.',
      colors: ['#599999', '#344869', '#a0fff2'],
      params: { grain: 4, depth: 0.92, peak: 0.54 },
    },
    woodWhorl: {
      about: 'A moving amber light sweeps across a dense swirling wood grain whorl.',
      colors: ['#d98836', '#7a3f1a', '#ffe09e'],
      speed: 1.35,
      params: { length: 2.05, depth: 1.48, grain: 11, knot: 0.49, spread: 0.92, peak: 0.38, heat: 0.84 },
    },
    rimPulse: {
      about: 'A narrow warm pulse runs along a boat gunwale as its rim catches a quick amber swell.',
      colors: ['#ff9a38', '#7a3210', '#ffc25e'],
      stretch: [1.15, 0.4],
      speed: 1.15,
      glow: 2.2,
      parts: { surface: { off: true }, threads: { brightness: 1.1, glow: 1.4 } },
      params: { length: 2.44, depth: 0.86, grain: 5, knot: 0.18, spread: 1, peak: 0.2, heat: 1 },
    },
  },
  build(fx) {
    const { length, depth, grain, knot, spread, peak, heat } = fx.p as Record<
      'length' | 'depth' | 'grain' | 'knot' | 'spread' | 'peak' | 'heat', number>;
    const scale = Math.sqrt(fx.intensity);
    const turn = fx.rand.range(-0.085, 0.085);
    const x = fx.rand.range(-0.23, 0.23);
    const open = keys([0, 0], [0.07, 0.76], [0.16, 1], [0.76, 1], [0.94, 0]);
    const warmth = keys([0, 0], [peak * 0.5, 0.64], [peak, 1], [0.83, 0.13], [0.91, 0]);
    const ends = keys([0, 0], [0.06, 1], [0.82, 1], [0.94, 0]);
    const sizeX = (u: number) => length * scale * ends(u);
    const sizeY = (u: number) => depth * scale * ends(u);
    const emit = (pass: number, name: string, zf: number) => {
      const tinted = fx.recoloured(name);
      const role = pass === 0 ? 'primary' : pass === 1 ? 'secondary' : 'accent';
      fx.shape(amberFibres, {
        name, dur: 2.8, rot: turn, facing: 'upright',
        pos: (u) => [0, 0, zf * sizeY(u)],
        size: [sizeX, sizeY],
        color: role, color2: tinted ? 'secondary' : 'gold',
        color3: tinted ? 'accent' : 'gold', glow: 0,
        p: { grain, knot, x, pass, spread, heat, open, warmth, tinted: tinted ? 1 : 0 },
      });
    };
    // Back-to-front timber slices give the upright wooden plank real 3D thickness; warmth and lit threads hover off the front face.
    for (const zf of [-0.11, -0.055, 0, 0.055, 0.11]) emit(0, 'surface', zf);
    emit(1, 'warmth', 0.13);
    emit(2, 'threads', 0.155);
    fx.sound('sparkle', { at: 0.26, pitch: 0.61, volume: 0.1 });
  },
});
