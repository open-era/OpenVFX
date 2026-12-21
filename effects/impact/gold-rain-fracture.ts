import { defineEffect, ease, fall, keys, ramp } from '../../core/index.ts';
import { splash } from '../../shapes/matter.ts';
import { fallingPearl, filmSplit, filmWake, giltFilm } from '../../shapes/gold-rain-fracture.ts';

export default defineEffect({
  id: 'impact.gold-rain-fracture',
  title: 'Rain on liquid gold',
  category: 'impact',
  use: 'Place at the centre of a golden pool when a shower breaks its surface into branching cracks.',
  find: {
    en: ['raindrops cracking golden liquid skin', 'rain on liquid gold', 'drops fracturing a metallic film', 'splashes on a gilded puddle'],
    zh: ['雨滴击裂金色液膜', '雨落液态黄金', '金色水面裂纹', '水滴溅起涟漪'],
  },
  events: ['hit.light'],
  timing: 'once', duration: 1.85, extent: 2.58, extentMax: 3.64, center: [0, 0.66],
  kind: 'branch', objects: ['film'],
  params: {
    radius: { default: 2.18, min: 1.6, max: 2.85, about: 'Half width of the liquid film in units, scaling the fractures with it.' },
    depth: { default: 0.52, min: 0.34, max: 0.64, about: 'Depth of the foreshortened pool relative to its width.' },
    count: { default: 4, min: 2, max: 6, about: 'Number of raindrops crossing the surface in succession.' },
    bead: { default: 0.13, min: 0.085, max: 0.18, about: 'Width of each falling bead and the size of its splash.' },
    height: { default: 2.13, min: 1.1, max: 2.7, about: 'Distance each raindrop falls before hitting the film.' },
    interval: { default: 0.21, min: 0.12, max: 0.25, about: 'Seconds between hits, compressed for showers of more than four drops.' },
    spokes: { default: 6, min: 3, max: 8, about: 'Number of main fissures branching from a strike.' },
    width: { default: 0.062, min: 0.034, max: 0.1, about: 'Width of each opening relative to the length of a crack.' },
  },
  variants: {
    drizzle: { about: 'Fine close-spaced drops leave thin hairline cracks in a broad shallow pool.',
      params: { count: 6, interval: 0.16, bead: 0.09, width: 0.035, depth: 0.38 } },
    heavy: { about: 'Two heavy drops punch deep star-shaped holes through a thick layer of gold.',
      params: { count: 2, bead: 0.18, interval: 0.25, depth: 0.62, width: 0.095, spokes: 8 }, speed: 0.84 },
    quicksilver: { about: 'Cold blue drops split a bright silver mirror into a few long facets.',
      colors: ['#aecce8', '#253563', '#66d9ff', '#fbffff'], params: { radius: 2.52, spokes: 4, height: 1.42 }, speed: 1.2 },
  },
  build(fx) {
    const { radius, depth, count, bead, height, interval, spokes, width } = fx.p as Record<
      'radius' | 'depth' | 'count' | 'bead' | 'height' | 'interval' | 'spokes' | 'width', number>;
    const k = Math.sqrt(fx.intensity);
    const r = radius * k;
    const n = Math.round(count);
    const gap = interval * Math.min(1, 3 / (n - 1));
    const travel = 0.36;
    const last = travel + (n - 1) * gap;
    const calm = fx.reduced ? 0.44 : 1;
    const span = last + 0.67;
    const filmSize = keys([0, 0], [0.14, r], [1 - 0.36 / span, r], [1 - 0.17 / span, r * 0.69], [1, 0]);
    const tinted = fx.recoloured('film');
    fx.shape(giltFilm, {
      name: 'film', dur: span, space: 'ground', size: [filmSize, u => filmSize(u) * depth],
      color: 'gold', color2: tinted ? 'secondary' : 'gold', color3: tinted ? 'accent' : 'core',
      p: { flow: 1.12 * calm }, glow: 0,
    });

    // Alternate banks so the next cut does not cover the last impact.
    const side = fx.rand.range(0, 1) < 0.5 ? 1 : -1;
    for (let i = 0; i < n; i++) {
      const at = travel + i * gap;
      const x = r * (i === 0 || i === 5 ? fx.rand.range(-0.09, 0.09) : side * (i % 2 ? 1 : -1) * fx.rand.range(0.31, 0.49));
      const bank = i === 5 ? 0.46 : i < 3 ? -0.21 : 0.23;
      const y = r * depth * (i === 0 ? 0 : bank + fx.rand.range(-0.085, 0.085));
      const size = bead * k * fx.rand.range(0.99, 1.13);
      const reach = r * (i === 0 ? 0.78 : 0.82 - Math.hypot(x, y / depth) / r) * fx.rand.range(0.92, 1.04);
      const dur = last - at + 0.42;
      const phase = fx.rand.angle();
      fx.shape(filmSplit, {
        name: 'cracks', at, dur, space: 'ground', pos: [x, y], size: [reach, reach * depth],
        color: 'secondary', color2: 'core', color3: 'accent', glow: 0,
        p: { spokes: Math.round(spokes), phase, width: u => width * fall(1 - 0.21 / dur)(u),
          reach: keys([0, 0.04], [0.085 / dur, 0.76], [0.18 / dur, 0.94], [1 - 0.16 / dur, 0.94], [1, 0]) },
      });
      fx.shape(filmWake, {
        name: 'ripples', at, dur: 0.4, space: 'ground', pos: [x, y], size: [reach, reach * depth],
        color: 'core', color2: 'secondary', glow: 0, alpha: fall(0.54),
        p: { radius: ramp(0.1, 0.9, ease.outCubic), width: ramp(0.15, 0.022) },
      });
      // Solve the approach backwards from the contact point so the splash and
      // the bead meet on the same frame even when the wind bends the path.
      const lift = height * k * calm * fx.look.gravity;
      const drift = fx.look.wind * travel * travel * 0.5 * calm;
      fx.shape(fallingPearl, {
        name: 'rain', at: at - travel, dur: travel, size: [1.29 * size, 3.42 * size],
        pos: u => [x - drift * (1 - u * u), y + 1.45 * size + lift * (1 - u * u)],
        color: 'primary', color2: 'secondary', color3: 'core', glow: 0.12,
        alpha: keys([0, 0], [0.15, 1], [0.95, 1], [1, 0]),
      });
      // The rim throws up liquid gold as the water punches through it.
      fx.shape(splash, {
        name: 'crown', at, dur: 0.29, pos: [x, y + size * 2.35], size: size * 3.8,
        color: 'core', color2: 'gold', color3: 'secondary', alpha: fall(0.7), glow: 0.09,
        p: { age: ramp(0, 1), lift: 0.9 * calm, spread: 1.1 },
      });
      fx.sprites({
        name: 'droplets', sprite: 'drop', at: at + 0.035, count: 7 * fx.intensity,
        from: { shape: 'point', at: [x, y + size * 0.55] }, life: [0.19, 0.33],
        dir: Math.PI / 2, spread: 2.28, speed: [size * 18 * calm, size * 34 * calm],
        gravity: size * 166 * calm, size: [size * 0.24, size * 0.49], sizeOver: fall(0.48),
        color: ['core', 'gold', 'primary'], rot: 'velocity', glow: 0.17,
      });
      fx.sound('drip', { at, volume: 0.44, pitch: fx.rand.range(0.86, 1.19) });
    }
  },
});
