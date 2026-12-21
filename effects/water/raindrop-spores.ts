import { defineEffect, ease, fade, fall, keys, materialPaint, materialShape, ramp } from '../../core/index.ts';
import { splash } from '../../shapes/matter.ts';
import { disc, ring } from '../../shapes/basic.ts';

export default defineEffect({
  id: 'water.raindrop-spores',
  title: 'Raindrop splash with green spores',
  category: 'water',
  use: 'Place at the wet patch where a raindrop strikes moss and frees a cloud of green spores.',
  find: {
    en: ['raindrop splash green spores', 'rain popping spores off moss', 'puddle splash with rising pollen', 'fungal rain burst'],
    zh: ['雨滴溅起绿色孢子', '雨水打在苔藓上', '水花扬起花粉', '雨滴孢子云'],
  },
  events: ['hit.light'],
  timing: 'once', duration: 1.36, center: [0, 0.62], extent: 2.3, extentMax: 2.9,
  kind: 'spray', objects: [], elemental: true,
  params: {
    dropSize: { default: 0.16, min: 0.09, max: 0.24, about: 'Width of the incoming bead from its centre to its rim.' },
    fallTime: { default: 0.22, min: 0.14, max: 0.3, about: 'Seconds until the drop hits and the spores break loose.' },
    radius: { default: 0.8, min: 0.56, max: 1.04, about: 'Size of the splash crown and launch patch in units.' },
    ripple: { default: 1.54, min: 0.95, max: 2.16, about: 'Reach of the outer ripple along the wet surface.' },
    count: { default: 32, min: 12, max: 56, about: 'Number of green spore grains lifted from the patch.' },
    grain: { default: 0.092, min: 0.056, max: 0.12, about: 'Radius of the largest airborne spore.' },
    speed: { default: 3.4, min: 2.1, max: 4.4, about: 'Launch speed of the fastest spore in units per second.' },
    spread: { default: 2.15, min: 1.1, max: 2.8, about: 'Opening angle in radians of the plume above the water.' },
  },
  variants: {
    drizzle: {
      about: 'A small fast bead shakes a few fine spores from a narrow patch.',
      params: { dropSize: 0.14, radius: 0.74, count: 21, grain: 0.084, ripple: 1.44, spread: 1.25 }, speed: 1.25,
      colors: ['#278ac7', '#174779', '#5dc6e8'], parts: { spores: { colors: '#38aa4e' } },
    },
    mossBloom: {
      about: 'A fat drop throws a broad cloud of lime spores over turquoise ripples.',
      params: { dropSize: 0.23, count: 52, spread: 2.75, radius: 1, ripple: 2 },
      colors: ['#29caba', '#196596', '#beff5b'], parts: { spores: { colors: '#98ed34' } },
    },
    nightCaps: {
      about: 'Slow luminous mint spores rise in a tight column from a violet splash.',
      params: { spread: 1.1, speed: 4.3, grain: 0.106, count: 21, fallTime: 0.29 }, speed: 0.82,
      colors: ['#9381ff', '#5548bf', '#66ffe3'], parts: { spores: { colors: '#57ffad' } },
    },
  },
  build(fx) {
    const { dropSize, fallTime, radius, ripple, count, grain, speed, spread } = fx.p as Record<
      'dropSize' | 'fallTime' | 'radius' | 'ripple' | 'count' | 'grain' | 'speed' | 'spread', number>;
    const k = Math.sqrt(fx.intensity);
    const lean = fx.rand.range(-0.23, 0.23);
    const d = dropSize * k;
    const flight = (u: number) => 1 - 0.36 * u - 0.64 * u * u;
    const height = (fx.reduced ? 0.68 : 1.74) * Math.sign(fx.look.gravity) * Math.min(1, Math.sqrt(Math.abs(fx.look.gravity)));
    // Taper the trailing end of the drop to a point; its rounded nose hits the origin on cue.
    fx.ribbon({
      name: 'raindrop', dur: fallTime, width: 1.92 * d, color: ['secondary', 'primary', 'core'],
      path: (s, u) => [lean * flight(u), height * flight(u) + d * (1 - s) * (2.9 + u)],
      taper: s => Math.pow(s, 1.25) * Math.sqrt(1 - s) * 2.85, glow: 0.24,
    });
    fx.shape(disc, {
      name: 'raindrop', dur: fallTime, size: [d * 0.48, d * 0.9], color: 'core', color2: 'core',
      pos: u => [lean * flight(u) - d * 0.34, height * flight(u) + d * 1.04], p: { hole: -0.1, radius: 0.44, bloom: 0 },
    });

    const reach = ripple * k;
    for (const echo of [false, true]) {
      const r = reach * (echo ? 0.71 : 1);
      fx.shape(ring, {
        name: 'ripples', at: fallTime + (echo ? 0.13 : 0), dur: echo ? 0.51 : 0.66,
        space: 'ground', size: [1.16 * r, 0.3 * r], color: echo ? 'secondary' : 'primary', color2: 'accent',
        p: { radius: ramp(0.08, 0.81, ease.outCubic), width: ramp(0.13, 0.03), bloom: 0.45 },
        alpha: fall(0.64), glow: 0.32,
      });
    }
    const crown = radius * k;
    const motion = fx.reduced ? 0.6 : 1;
    fx.shape(splash, {
      name: 'crown', at: fallTime, dur: 0.43, pos: [0, 0.63 * crown], size: crown,
      rot: lean * 0.38, ...materialShape('water'), glow: 0.12, alpha: fall(0.77),
      p: { age: ramp(0, 1), lift: motion, spread: 1 },
    });
    // Spray breaks off the two lips, leaving the centre clear for the smaller grains.
    for (const side of [-1, 1]) {
      fx.sprites({
        name: 'droplets', sprite: 'drop', at: fallTime + 0.055, emit: 0.065,
        from: { shape: 'box', at: [side * 0.37 * crown, 0.19 * crown], w: 0.21 * crown, h: 0.12 * crown },
        count: 6 * fx.intensity, life: [0.28, 0.41], dir: Math.PI / 2 - side * 0.54 + lean * 0.32,
        spread: 0.57, speed: [5.7 * crown * motion, 9 * crown * motion], gravity: 36 * crown * motion,
        size: [0.048 * crown, 0.1 * crown], sizeOver: fall(0.57), rot: 'velocity', velocityStretch: 0.11,
        color: materialPaint('water'), glow: 0.24,
      });
    }

    // The light grains hang in eddies long after the heavier splash has fallen back.
    const launch = speed * (fx.reduced ? 0.55 : 1);
    const living = fx.recoloured('spores', true) ? 'primary' : fx.recoloured() || fx.look.element ? 'accent' : 'good';
    const seedRadius = grain / (1 + 0.38 * fx.look.solid);
    for (const side of [-1, 1]) {
      fx.sprites({
        name: 'spores', sprite: 'disc', count: count * 0.5 * fx.intensity,
        at: fallTime + fx.rand.range(0.025, 0.07), emit: 0.14, life: [0.56, 0.82],
        from: { shape: 'box', at: [side * radius * 0.29, radius * 0.09], w: 0.5 * radius, h: 0.12 * radius },
        dir: Math.PI / 2 - side * 0.23 * spread + lean * 0.36, spread: 0.54 * spread,
        speed: [launch * 0.48, launch], drag: 1.8, gravity: -1.24, wobble: { amp: 0.082, freq: 2.4 },
        size: [seedRadius * 0.57, seedRadius], sizeOver: keys([0, 0.22], [0.2, 1], [0.65, 0.94], [1, 0]),
        alphaOver: fade(0.08, 0.36), color: living, glow: 0.49,
      });
    }
    fx.signal('splash', fallTime);
    fx.sound('hit', { at: fallTime, pitch: 1.7, volume: 0.24 });
  },
});
