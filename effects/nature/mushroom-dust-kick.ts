import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { bootcap } from '../../shapes/nature-mushroom-dust-kick.ts';

export default defineEffect({
  id: 'nature.mushroom-dust-kick',
  title: 'Glowing mushroom creature kicks dust',
  category: 'nature',
  use: 'Place at the toe scrape when a little luminous mushroom winds up and boots loose soil to the right.',
  find: {
    en: ['glowing mushroom creature kicks dust', 'toadstool sprite kicking up dirt', 'bioluminescent fungus foot scuff', 'mushroom monster dust kick'],
    zh: ['发光蘑菇精踢起尘土', '蘑菇怪踢沙', '夜光小蘑菇扬尘', '菌菇精灵踢土'],
  },
  events: ['footstep', 'hit.light'],
  timing: 'once', duration: 1.32, center: [0.19, 0.83], extent: 1.87, extentMax: 2.48,
  kind: 'spray', objects: ['mushroom'], elemental: true,
  params: {
    brim: { default: 1, min: 0.76, max: 1.15, about: 'Width of the cap across the gills.' },
    spots: { default: 1, min: 0.57, max: 1.28, about: 'Size of the glowing freckles on the cap.' },
    kick: { default: 0.94, min: 0.58, max: 1.06, about: 'How far the toe flicks up and the cap rocks back.' },
    radiance: { default: 1, min: 0.55, max: 1.26, about: 'Reach of the glow behind the mushroom.' },
    count: { default: 19, min: 7, max: 35, about: 'Number of fine dirt clods thrown clear.' },
    speed: { default: 4.3, min: 3.1, max: 5.5, about: 'Launch speed of the fastest grit in units per second.' },
    dust: { default: 0.19, min: 0.115, max: 0.26, about: 'Radius of the largest tumbling dust puffs.' },
    spread: { default: 0.56, min: 0.28, max: 0.85, about: 'Angular spread of the kicked earth in radians.' },
  },
  variants: {
    button: { about: 'A tiny button mushroom nudges a few crumbs of soil.', scale: 0.72, speed: 1.18, params: { kick: 0.64, brim: 0.8, dust: 0.12, count: 8, speed: 3.2 } },
    mooncap: { about: 'A broad blue nightcap leaves a slow, luminous veil of dust.', colors: ['#42ddd9', '#4646c1', '#e3ffae'], speed: 0.78, params: { brim: 1.14, radiance: 1.24, spots: 1.23, dust: 0.24 } },
    tantrum: { about: 'A fiery little kicker sends a dense fan of dirt flying.', colors: ['#ff713d', '#a62956', '#ffdc61'], params: { kick: 1.05, count: 34, speed: 5.3, spread: 0.83, spots: 0.7 } },
  },
  build(fx) {
    const { brim, spots, kick, radiance, count, speed, dust, spread } = fx.p as Record<'brim' | 'spots' | 'kick' | 'radiance' | 'count' | 'speed' | 'dust' | 'spread', number>;
    const motion = fx.reduced ? 0.66 : 1;
    const tilt = fx.rand.range(-0.055, 0.055);
    const scuff = 0.33;
    const arc = keys([0, 0], [0.237, 0], [0.32, 0.9], [0.365, 1], [0.43, 0.96], [0.56, 0.17], [0.61, 0]);
    const tuck = keys([0, 0], [0.096, 0], [0.2, 1], [0.25, 0], [0.53, 0], [0.62, 0.4], [0.73, 0]);
    const pulse = keys([0, 0.2], [0.22, 0.35], [0.31, 1], [0.57, 0.3], [1, 0]);
    const size = (u: number) => ease.outCubic(clamp01(u / 0.135)) * ease.outCubic(clamp01((0.932 - u) / 0.29));
    const lean = (u: number) => tilt + motion * (0.26 * kick * arc(u) - 0.14 * tuck(u));
    const flat = fx.look.solid > 0;
    fx.shape(glow, {
      name: 'halo', dur: fx.duration, pos: u => [-0.42 - 0.83 * Math.sin(lean(u)) * size(u), 0.846 + 0.41 * size(u)],
      size: u => size(u) * radiance * (1.17 + 0.19 * pulse(u)),
      color: 'primary', color2: 'accent', glow: 0.94,
      alpha: u => (flat ? 0.38 : 0.65) * (0.71 + 0.29 * pulse(u)), p: { power: 2.2 },
    });
    fx.shape(bootcap, {
      name: 'mushroom', dur: fx.duration, pos: [-0.38, 0.846], size: u => 1.28 * size(u),
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.07,
      p: { brim, spots, kick: u => kick * motion * arc(u), tuck: u => motion * tuck(u), lean, light: pulse,
        blink: keys([0, 0], [0.16, 0], [0.2, 1], [0.24, 0], [0.54, 0], [0.59, 1], [0.64, 0]) },
    });
    // The mark hugs the toe for the fast part of the sweep, then closes tail first.
    fx.ribbon({
      name: 'swipe', at: scuff, dur: 0.28, color: ['secondary', 'primary', 'core'], glow: 0.62,
      path: s => [-0.08 + 0.65 * s * kick * motion, 0.063 + 0.48 * (s * kick * motion) ** 2],
      width: u => 0.104 * Math.sin(Math.PI * u), taper: s => Math.sin(Math.PI * s),
      head: u => ease.outCubic(clamp01(u * 1.6)), tail: u => clamp01(1.55 * u - 0.54),
    });
    const v = speed * motion;
    fx.sprites({
      name: 'dust', sprite: 'puff', at: scuff, from: { shape: 'point', at: [0.06, 0.066] },
      count: 18 * fx.intensity, emit: 0.117, life: [0.48, 0.76], speed: [v * 0.37, v * 1.08],
      dir: 0.46, spread: spread * 1.23, drag: 2.28, gravity: -0.45, spin: [-2.8, 2.8],
      size: [dust * 0.54, dust * (flat ? 0.91 : 1.75)], sizeOver: keys([0, 0.18], [0.29, 0.94], [0.55, 1.09], [1, 0]),
      color: ['accent', 'primary', 'secondary'], alphaOver: keys([0, 0.92], [0.46, 0.88], [1, 0]), glow: 0.06,
    });
    fx.sprites({
      name: 'grit', sprite: 'shard', at: scuff, from: { shape: 'point', at: [0.06, 0.06] },
      count: count * fx.intensity, emit: 0.074, life: [0.37, 0.67], speed: [0.64 * v, v],
      dir: 0.74, spread, gravity: 8.3, drag: 1.65, spin: [-8, 8], size: [0.034, 0.067],
      color: ['core', 'accent', 'secondary'], sizeOver: keys([0, 0.6], [0.21, 1], [0.66, 0.81], [1, 0]),
      each(p) { p.size *= clamp01((p.y + 0.035) / 0.095); },
    });
    fx.feel({ at: scuff, shake: 0.055 * kick });
    fx.sound('hit', { at: scuff, volume: 0.36, pitch: 1.34 });
  },
});
