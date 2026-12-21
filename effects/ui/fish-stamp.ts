import { defineEffect, ease, fall, keys } from '../../core/index.ts';
import { fishStamp } from '../../shapes/fish-stamp.ts';

export default defineEffect({
  id: 'ui.fish-stamp',
  title: 'Red fish stamp',
  category: 'ui',
  use: 'Stamp a catch on a journal page at the entry centre and let the red print dry to pink before it rubs away.',
  find: {
    en: ['red fish stamp fades pink', 'fish-shaped ink print', 'fading rubber stamp', 'catch journal seal', 'red fish imprint', 'pink fish stamp'],
    zh: ['红鱼印章褪成粉色', '鱼形印记', '钓鱼图鉴盖章', '红色鱼印渐隐', '粉红鱼印章'],
  },
  events: ['ui.confirm'],
  timing: 'once', duration: 1.65,
  // Allow for both the press overshoot and the rotated corners of the tallest block.
  extent: 1.55, extentMax: 3,
  kind: 'glyph', objects: [],
  params: {
    radius: { default: 1.28, min: 0.85, max: 1.75, about: 'Half-width of the stamp block in units.' },
    depth: { default: 1, min: 0.72, max: 1.26, about: 'Height of the fish relative to the block.' },
    fork: { default: 1, min: 0.7, max: 1.35, about: 'Spread of the two lobes of the tail.' },
    grain: { default: 0.58, min: 0.1, max: 1, about: 'How much the paper breaks up the edges and ink.' },
    drying: { default: 0.62, min: 0.32, max: 0.8, about: 'Fraction of the play when the ink reaches its palest shade.' },
    count: { default: 12, min: 4, max: 26, about: 'Ink flecks pushed out by the press.' },
    tilt: { default: 0.14, min: -0.42, max: 0.45, about: 'Angle of the impression in radians.' },
  },
  variants: {
    minnow: { about: 'A slim, quick mark for a small catch.', speed: 1.4, params: { radius: 0.92, depth: 0.73, count: 5, tilt: -0.22 } },
    woodcut: { about: 'A rough, wide-tailed indigo print for a rare catch.', colors: ['#4938af', '#292467', '#99cfff'], params: { grain: 1, fork: 1.32, count: 21, tilt: 0.36 } },
    freshInk: { about: 'A plump, clean impression that stays wet longer.', speed: 0.82, params: { depth: 1.23, grain: 0.15, drying: 0.79, tilt: 0.02 }, parts: { flecks: { off: true } } },
  },
  build(fx) {
    const { radius, depth, fork, grain, drying, count, tilt } = fx.p as Record<'radius' | 'depth' | 'fork' | 'grain' | 'drying' | 'count' | 'tilt', number>;
    const r = radius * Math.sqrt(fx.intensity);
    const rot = tilt + (fx.rand.next() - 0.5) * 0.13;
    const seed = fx.rand.next();
    const press = keys([0, 0.79], [0.042, 1.058], [0.095, 1]);
    const width = (u: number) => r * (fx.reduced ? 1 : press(u));
    const height = (u: number) => width(u) * depth;
    const dry = (u: number) => ease.smooth(Math.min(1, Math.max(0, (u - 0.13) / (drying - 0.13))));
    const release = Math.max(0.6, drying + 0.02);
    // The keyline lasts a little longer, like ink pooled at the edge of the block.
    for (const name of ['print', 'keyline'] as const) {
      const edge = name === 'keyline';
      const dyed = fx.recoloured(name);
      fx.shape(fishStamp, {
        name, dur: fx.duration, size: [width, height], rot, glow: 0,
        color: dyed ? (edge ? 'secondary' : 'primary') : 'bad',
        color2: dyed ? 'secondary' : 'bad', color3: dyed ? 'accent' : 'core',
        p: {
          fork, grain: edge ? grain * 0.65 : grain, seed, edgePass: edge ? 1 : 0, bleach: dyed ? 0 : 1,
          dry: u => dry(u) * (edge ? 0.46 : 1),
          lift: keys([release, 0], [release + (0.965 - release) * 0.54, edge ? 0.23 : 0.4], [0.965, 1]),
        },
        alpha: fall(0.79, ease.in),
      });
    }
    fx.sprites({
      name: 'flecks', sprite: 'mote', at: 0.045, count: count * fx.intensity,
      from: { shape: 'ring', r: 0.48 * r }, life: [0.21, 0.52], speed: [r * 1.6, r * 3.6], drag: 6,
      size: [r * 0.026, r * 0.058], sizeOver: fall(0.28), aspect: [1, 1.55], rot: 'radial',
      color: fx.recoloured('flecks') ? ['secondary', 'primary', 'accent'] : ['bad', 'bad', 'core'], glow: 0,
    });
    fx.sound('hit', { at: 0.045, volume: 0.38, pitch: 1.32 });
  },
});
