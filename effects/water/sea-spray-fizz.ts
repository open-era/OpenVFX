import { defineEffect, fall, keys } from '../../core/index.ts';
import { surfLace } from '../../shapes/surf-lace.ts';

export default defineEffect({
  id: 'water.sea-spray-fizz',
  title: 'White sea spray',
  category: 'water',
  use: 'Place at the waterline where a wave strikes a rock or bow and the spray fizzes away.',
  find: {
    en: ['white sea spray fizzing away', 'breaking surf', 'whitecap foam', 'ocean spray', 'spindrift', 'foamy bow splash'],
    zh: ['白色浪花消散', '海浪飞沫', '浪花泡沫', '船头水花', '白浪碎沫'],
  },
  events: ['hit.heavy'],
  timing: 'once',
  duration: 1.05,
  extent: 2.12,
  extentMax: 2.65,
  kind: 'spray',
  objects: [],
  elemental: true,
  params: {
    count: { default: 42, min: 22, max: 68, about: 'How many salt droplets break off the crest.' },
    speed: { default: 5.9, min: 4.4, max: 7, about: 'How fast the droplets leave the surface.' },
    spread: { default: 0.86, min: 0.42, max: 1.12, about: 'How far the two fans lean out from vertical in radians.' },
    dropSize: { default: 0.063, min: 0.043, max: 0.085, about: 'Thickness of the airborne drops and flecks.' },
    breadth: { default: 1.52, min: 1, max: 2, about: 'How far the foam runs along each side of the waterline.' },
    crest: { default: 0.27, min: 0.15, max: 0.41, about: 'Height of the wash under the foam.' },
    froth: { default: 0.88, min: 0.54, max: 1.08, about: 'Size of the bubbles in the dissolving whitecap.' },
    linger: { default: 0.93, min: 0.64, max: 1.04, about: 'Seconds for the last foam pockets to burst.' },
  },
  variants: {
    blueGlow: {
      about: 'Glowing blue sea spray scatters bright cyan drops above a deep blue wake at night.',
      colors: ['#148bff', '#173acf', '#36e7ff', '#82faff'], glow: 1.8,
      params: { speed: 6.6, dropSize: 0.075, spread: 0.68 },
      parts: { droplets: { blend: 'add' }, fizz: { blend: 'add' } },
    },
    shoreWash: {
      about: 'A broad low wash leaves large bubbles fizzing on the sand.',
      params: { speed: 4.4, spread: 1.1, breadth: 1.95, crest: 0.16, froth: 1.07, linger: 1.04, count: 26 },
    },
    rockStrike: {
      about: 'A steep, dense plume kicks up from a small rock and drains quickly.',
      params: { speed: 7, spread: 0.44, breadth: 1.05, count: 60, crest: 0.39, linger: 0.68 },
    },
    sparklingBrows: {
      about: 'A light sea mist arches two curved rows of bright sparkling beads over a low line of foam.',
      colors: ['#2fd6ff', '#1a7dff', '#ffcf3d', '#fff0b3'], glow: 1.1,
      speed: 0.6, gravity: 0.5, particleSize: 1.3,
      params: { count: 36, speed: 4.6, spread: 0.86, dropSize: 0.085, breadth: 1.02, crest: 0.15, froth: 0.58, linger: 0.9 },
      parts: { sheets: { off: true }, fizz: { off: true } },
    },
    inlandWind: {
      about: 'A steady breeze carries the spray and its droplets inland in one long, low plume.',
      wind: 15, gravity: 0.36, speed: 0.78,
      params: { count: 54, speed: 5.7, spread: 0.58, dropSize: 0.065, breadth: 1.8, crest: 0.19, froth: 0.8, linger: 1.0 },
    },
  },
  build(fx) {
    const { count, speed, spread, dropSize, breadth, crest, froth, linger } = fx.p;
    const k = Math.sqrt(fx.intensity);
    const flat = fx.look.solid > 0;
    const size = dropSize * (flat ? 0.82 : 1.34);
    fx.shape(surfLace, {
      name: 'foam', dur: linger, size: 2.12 * k,
      color: 'primary', color2: 'secondary', color3: 'core', glow: 0.25,
      p: { breadth: breadth / 2.12, crest, froth },
    });
    for (const side of [-1, 1]) {
      const tilt = spread * side * fx.rand.range(0.76, 1.04);
      fx.sprites({
        name: 'sheets', sprite: 'spark', count: count * 0.22 * fx.intensity,
        emit: 0.09, life: [0.17, 0.36], dir: Math.PI / 2 + tilt, spread: 0.38,
        speed: [speed * 0.45, speed * 0.92], gravity: 10, drag: 2.8,
        size: [size * 0.85, size * 1.58], aspect: [1.7, 3.2],
        sizeOver: keys([0, 0.12], [0.28, 1], [0.6, 0.65], [1, 0]),
        color: ['secondary', 'secondary', 'accent', 'core'], glow: 0.38,
      });
      fx.sprites({
        name: 'droplets', sprite: 'mote', count: count * 0.5 * fx.intensity,
        emit: 0.15, life: [0.34, 0.62], dir: Math.PI / 2 + tilt * 0.83, spread: 0.55,
        speed: [speed * 0.56, speed * 1.16], gravity: 10, drag: 2.65,
        size: [size * 0.63, size * 1.45], aspect: [1, 1.5], sizeOver: fall(0.46),
        color: ['accent', 'core', 'core', 'primary'], glow: 0.65,
      });
    }
    // A low second fan skips along the surface as the crest opens into bubbles.
    for (const side of [-1, 1]) {
      fx.sprites({
        name: 'fizz', sprite: 'mote', count: count * 0.62 * fx.intensity,
        at: linger * 0.17, emit: linger * 0.32,
        dir: Math.PI / 2 + side * 1.22, spread: 0.27,
        life: [0.23, 0.49], speed: [breadth * 0.9, breadth * 2.8], gravity: 4, drag: 1.35,
        size: [size * 0.54 * froth, size * 1.26 * froth],
        sizeOver: keys([0, 0.18], [0.45, 1], [0.72, 0.8], [1, 0]),
        color: ['primary', 'secondary', 'secondary', 'core'], glow: 0.48,
      });
    }
    fx.sound('splash' as Parameters<typeof fx.sound>[0]);
  },
});
