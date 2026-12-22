import { defineEffect, ease, keys, ramp } from '../../core/index.ts';
import { dustShaft, powderPrint } from '../../shapes/spotlight-dust-puff.ts';

export default defineEffect({
  id: 'smoke.spotlight-dust-puff',
  title: 'White dust puff in spotlight',
  category: 'smoke',
  use: 'Place at the contact point where a footfall or a slap shakes loose a puff of powder in a shaft of stage light.',
  find: {
    en: ['white dust puff in spotlight', 'stage light powder cloud', 'chalk dust in a light beam', 'spotlit dust motes'],
    zh: ['聚光灯下的白色尘雾', '舞台光束中的粉尘', '扬起的白粉', '光柱里的浮尘'],
  },
  events: ['hit.heavy'],
  timing: 'once',
  duration: 1.35,
  extent: 2.1,
  extentMax: 2.35,
  kind: 'vapour',
  objects: [],
  params: {
    lean: { default: 0.55, min: -0.8, max: 0.95, about: 'Tilt the beam from the right through vertical to the left.' },
    aperture: { default: 1, min: 0.6, max: 1.26, about: 'Width of the light cone and the pool at its foot.' },
    radius: { default: 0.32, min: 0.2, max: 0.45, about: 'Size of the rolling powder lobes.' },
    speed: { default: 4.2, min: 2.6, max: 5.6, about: 'Initial speed of the dust leaving the point of contact.' },
    count: { default: 36, min: 14, max: 68, about: 'Number of bright grains in the air.' },
    hang: { default: 0.86, min: 0.56, max: 1.08, about: 'How long the powder hangs in the beam, in seconds.' },
    imprint: { default: 0, min: 0, max: 1, about: 'How much of a dusty handprint replaces the light pool, 0 for none.' },
  },
  variants: {
    handprint: {
      about: 'A slap leaves a white chalk handprint as the dust rolls away.',
      colors: ['#ffffff', '#b6c1cf', '#e3ebf5', '#ffffff'],
      parts: { spotlight: { off: true } },
      params: { imprint: 1, hang: 0.58, count: 25, radius: 0.22, speed: 5.2 },
    },
    footlights: {
      about: 'A wide amber flood catches a low, heavy burst of stage dust.',
      colors: ['#ffc16b', '#c57245', '#ffdf81', '#fff4db'],
      params: { aperture: 1.26, lean: -0.75, speed: 3.2, radius: 0.44, count: 18 },
    },
    moonbeam: {
      about: 'A narrow blue shaft reveals fine powder drifting slowly in still air.',
      colors: ['#95caff', '#586ccd', '#a4faff', '#efffff'],
      params: { aperture: 0.65, lean: 0.1, radius: 0.21, speed: 2.7, count: 64, hang: 1.08 },
      speed: 0.75,
    },
    dustMound: {
      about: 'A straight shaft from a hole overhead lights a warm mound of settled dust on the floor.',
      colors: ['#ffe2a8', '#b0824a', '#fff0c8', '#ffe8b4'],
      parts: { deposit: { size: 1.55 }, puff: { size: 1.2 } },
      params: { lean: 0, aperture: 0.68, radius: 0.45, speed: 2.6, count: 18, hang: 0.64 },
    },
  },
  build(fx) {
    const k = Math.sqrt(fx.intensity);
    const { lean, aperture, radius, speed, count, hang, imprint } = fx.p;
    const flat = fx.look.solid > 0;
    const beam = keys([0, 0.25], [0.1, 1], [0.53, 0.94], [0.95, 0]);
    fx.shape(dustShaft, {
      name: 'spotlight', dur: 1.29, size: u => 2.1 * k * (flat ? Math.min(1, beam(u) * 3) : 1),
      color: 'primary', color2: 'secondary', glow: 0.36,
      alpha: u => flat ? 1 : beam(u) * 0.52,
      p: { lean, aperture: u => aperture * (flat ? beam(u) : 1) },
    });
    fx.shape(powderPrint, {
      name: 'deposit', dur: 1.3, size: (1.15 * aperture + 0.22 * imprint) * k,
      color: fx.recoloured('deposit', true) ? 'primary' : 'core', color2: 'accent', glow: 0.18,
      alpha: u => flat ? 1 : (0.58 + 0.42 * imprint) * beam(u),
      p: { print: imprint, spread: keys([0, 0.18], [0.1, 1], [0.66, 1], [0.95, 0]) },
    });
    if (!flat) {
      fx.sprites({
        name: 'billow', sprite: 'glow', count: 10 * fx.intensity, emit: 0.08,
        life: [hang * 0.62, hang], dir: Math.PI / 2, spread: 1.26,
        speed: [speed * 0.19, speed * 0.77], gravity: -0.96, drag: 4.6,
        size: [radius, radius * 1.66], sizeOver: ramp(0.12, 1.32, ease.outCubic),
        color: fx.recoloured('billow', true) ? 'primary' : 'core', glow: 0.06,
        alpha: 0.48, alphaOver: keys([0, 0], [0.16, 1], [0.45, 0.68], [1, 0]),
      });
    }
    // Two fans peel away from a denser centre; the powder brakes long before the grains fall.
    for (const side of [-1, 1]) {
      fx.sprites({
        name: 'puff', sprite: 'puff', count: 6 * fx.intensity, emit: 0.09,
        life: [hang * 0.57, hang], dir: Math.PI / 2 + side * 0.99, spread: 0.57,
        speed: [speed * 0.46, speed], gravity: -0.85, drag: 4.8,
        size: [radius * 0.58, radius], sizeOver: keys([0, 0.18], [0.26, 1], [0.63, 1.18], [1, 0.45]),
        color: ['accent', 'core', 'core', 'secondary'], glow: 0.16,
        alpha: 0.72, alphaOver: keys([0, 0.25], [0.15, 1], [0.47, 0.74], [1, 0]),
      });
    }
    fx.sprites({
      name: 'billow', sprite: 'puff', count: 7 * fx.intensity, emit: 0.12,
      life: [hang * 0.64, hang], dir: Math.PI / 2, spread: 0.68,
      speed: [speed * 0.42, speed * 0.86], gravity: -1.3, drag: 4.5,
      size: [radius * 0.52, radius * 1.11], sizeOver: ramp(0.12, 1.17, ease.outCubic),
      color: fx.recoloured('billow', true) ? 'primary' : 'core', glow: 0.18,
      alphaOver: keys([0, 0.4], [0.13, 1], [0.44, 0.8], [1, 0]),
    });
    fx.sprites({
      name: 'grains', sprite: 'mote', count: count * fx.intensity, emit: 0.14,
      life: [0.48, 1.16], dir: Math.PI / 2, spread: 1.43, speed: [speed * 0.55, speed * 1.38],
      gravity: 2.1, drag: 3.7, size: [0.024, 0.063], sizeOver: ramp(1, 0.34),
      color: ['core', 'accent', 'core'], glow: 0.48,
      alphaOver: keys([0, 0.1], [0.12, 1], [0.59, 0.9], [1, 0]),
    });
    fx.sound('hit', { volume: 0.28, pitch: 0.73 });
  },
});
