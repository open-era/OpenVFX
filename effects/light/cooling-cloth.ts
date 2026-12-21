import { defineEffect, ease, fall } from '../../core/index.ts';
import { thermalWeave } from '../../shapes/cooling-cloth.ts';

export default defineEffect({
  id: 'light.cooling-cloth',
  title: 'Cooling heat gradient on cloth',
  category: 'light',
  use: 'Centre on a fabric patch when it leaves a heat press and the last warmth retreats along its folds.',
  find: {
    en: ['cooling heat gradient cloth', 'hot fabric cooling down', 'heat fading across woven cloth', 'cooling textile folds'],
    zh: ['布料降温渐变', '织物余热消退', '布面热度逐渐降低', '褶皱布料冷却'],
  },
  events: ['ui.ready'],
  timing: 'once', duration: 2, extent: 1.85, extentMax: 2.45,
  kind: 'sweep', objects: ['cloth', 'stitches'], elemental: true,
  params: {
    radius: { default: 1.85, min: 1.15, max: 2.45, about: 'Half span of the draped cloth including the fringe.' },
    folds: { default: 3.6, min: 1.8, max: 6, about: 'Number of pleats across two units of cloth.' },
    sag: { default: 0.13, min: 0.03, max: 0.24, about: 'Drop between the corners and the centre of the hem.' },
    depth: { default: 0.79, min: 0.26, max: 1, about: 'Relief of the folds and the shadows between them.' },
    threads: { default: 16, min: 9, max: 25, about: 'Thread bundles per unit of weave, including the running stitch.' },
    fringe: { default: 0.13, min: 0.05, max: 0.21, about: 'Length of the loose threads below the hem.' },
    cooling: { default: 0.8, min: 0.45, max: 0.94, about: 'Fraction of the play before all the heat has drained away.' },
    slope: { default: 0.46, min: -0.8, max: 0.95, about: 'Tilt of the cooling front across the folds.' },
  },
  variants: {
    heatPress: {
      about: 'A flat pressed sheet loses its orange heat in a quick diagonal sweep.',
      params: { folds: 2, depth: 0.3, sag: 0.04, fringe: 0.05, slope: -0.78, cooling: 0.52 },
      colors: { primary: '#bd5361', secondary: '#512946', accent: '#ffa237', core: '#fff3ba' },
    },
    wool: {
      about: 'A heavy wool throw holds warmth in deep folds above a long knotted fringe.',
      params: { threads: 9, depth: 1, sag: 0.22, fringe: 0.21, folds: 2.6, cooling: 0.94 }, speed: 0.79,
    },
    frostSilk: {
      about: 'A narrow, finely pleated silk scarf cools from icy white into blue.',
      params: { threads: 23, folds: 5.5, sag: 0.08, slope: 0.86 }, stretch: [1, 0.62],
      colors: ['#198dc6', '#30205f', '#59ebff', '#f2ffff'],
    },
    spreadHeat: {
      about: 'Orange warmth spreads across cool cloth folds as the fabric heats up.',
      params: { cooling: 0.9, slope: 0.34, folds: 3.4, depth: 0.78 },
      colors: { primary: '#86b0d4', secondary: '#2a4160', accent: '#c6e2f2', bad: '#ff8800', gold: '#ff9d2e', core: '#ffb95c' },
      reverse: true,
    },
    bodyHeat: {
      about: 'A pale mattress sheet holds a soft central oval of body warmth that lingers and slowly cools away.',
      params: { radius: 2.1, folds: 2, sag: 0.05, depth: 0.3, threads: 18, fringe: 0.05, cooling: 0.94, slope: 0.06 },
      speed: 0.8,
      colors: { primary: '#f2ecdf', secondary: '#c8bfb0', accent: '#fffaf2', bad: '#e2643f', gold: '#ffb066', core: '#fff3d4' },
      parts: { heat: { size: 0.52, stretch: [1.28, 1], offset: [0.13, 0] } },
    },
  },
  build(fx) {
    const { radius, folds, sag, depth, threads, fringe, cooling, slope } = fx.p as Record<
      'radius' | 'folds' | 'sag' | 'depth' | 'threads' | 'fringe' | 'cooling' | 'slope', number>;
    const phase = fx.rand.angle();
    const span = radius * Math.sqrt(fx.intensity);
    const release = fall(0.74, ease.inOut);
    const size = (u: number) => span * release(Math.min(1, u / 0.95));
    const drape = { phase, folds, sag, depth, threads, fringe, slope };
    const warm = !fx.recoloured('heat') && !fx.look.element;
    // The cloth stands upright in space as a vertical panel, turned and leaned a little so its sheet reads as a
    // plate; the heat sheen and the running stitch sit proud of it at their own depths and separate with parallax.
    const facing: readonly [number, number, number] = [-0.18, 0.08, 1];
    fx.shape(thermalWeave, {
      name: 'cloth', size, dur: fx.duration, color: 'secondary', color2: 'primary', color3: 'accent',
      glow: 0, pos: [0, 0, 0], facing, p: { ...drape, layer: 0 },
    });
    fx.shape(thermalWeave, {
      name: 'heat', size, dur: fx.duration, color: warm ? 'bad' : 'secondary', color2: warm ? 'gold' : 'primary',
      color3: warm ? 'core' : 'accent', glow: 0.24, pos: [0, 0, 0.06], facing,
      p: { ...drape, layer: 1, heat: u => Math.max(0, 1 - u / cooling) },
    });
    fx.shape(thermalWeave, {
      name: 'stitches', size, dur: fx.duration, color: 'primary', color2: 'core', color3: 'accent',
      glow: 0, pos: [0, 0, 0.10], facing, p: { ...drape, layer: 2 },
    });
    fx.sound('hit', { pitch: 0.71, volume: 0.12 });
  },
});
