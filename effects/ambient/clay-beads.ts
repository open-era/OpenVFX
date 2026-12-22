import { defineEffect, ease } from '../../core/index.ts';
import { clayBead } from '../../shapes/clay-bead.ts';

const unit = (x: number) => Math.max(0, Math.min(1, x));
const turn = Math.PI * 2;

export default defineEffect({
  id: 'ambient.clay-beads',
  title: 'Alternating coloured clay beads',
  category: 'ambient',
  use: 'Centre on the reward slot as two colours of handmade beads string themselves into a bracelet.',
  find: {
    en: ['alternating coloured clay beads', 'alternating colored clay beads', 'polymer clay bracelet', 'stringing ceramic beads', 'handmade beaded jewelry'],
    zh: ['交替彩色陶珠', '软陶串珠', '双色手链', '陶珠穿串'],
  },
  events: ['pickup.item'],
  timing: 'once',
  duration: 2,
  extent: 2.1,
  extentMax: 3,
  kind: 'rings',
  objects: ['cord'],
  params: {
    pairs: { default: 6, min: 4, max: 7, about: 'Number of alternating pairs threaded on the loop.' },
    radius: { default: 1.38, min: 0.95, max: 1.85, about: 'Radius of the bracelet in effect units.' },
    plumpness: { default: 1.08, min: 0.76, max: 1.32, about: 'Depth of the clay barrels relative to their spacing.' },
    depth: { default: 0.82, min: 0.62, max: 1, about: 'Foreshortening of the loop, up to a face-on circle.' },
    thread: { default: 0.075, min: 0.04, max: 0.14, about: 'Thickness of the string relative to the loop radius.' },
    band: { default: 0.13, min: 0.045, max: 0.23, about: 'Width of the painted slip band on each bead.' },
    sweep: { default: 0.34, min: 0.12, max: 0.48, about: 'Fraction of the play spent adding the pairs in sequence.' },
  },
  variants: {
    terracotta: { about: 'Chunky earthenware beads with broad cream stripes.', colors: ['#d86a41', '#ffda91', '#328e89', '#ffeac1'], params: { pairs: 4, band: 0.21, plumpness: 1.23 } },
    seedBeads: { about: 'A fine round bracelet of tiny violet and mint beads.', colors: ['#995ce0', '#ffd17b', '#73e6c9', '#fff1c2'], params: { pairs: 7, depth: 1, thread: 0.045, plumpness: 0.86 } },
    festival: { about: 'A wide, low loop strung quickly in bright carnival colours.', colors: ['#f04073', '#47368a', '#fdaa36', '#ffefc4'], params: { depth: 0.64, sweep: 0.14, radius: 1.72, pairs: 7 } },
  },
  build(fx) {
    const { pairs, radius, plumpness, depth, thread, band, sweep } = fx.p as Record<
      'pairs' | 'radius' | 'plumpness' | 'depth' | 'thread' | 'band' | 'sweep', number>;
    const count = Math.round(pairs) * 2;
    const r = radius * Math.sqrt(fx.intensity);
    const step = turn / count;
    const seed = fx.rand.angle();
    const calm = fx.reduced;
    const phase = (u: number) => seed + (calm ? 0 : 0.32 * ease.outCubic(unit(u / 0.69)));
    const close = (u: number) => {
      const t = unit((0.95 - u) / 0.26);
      return t * t * (3 - 2 * t);
    };
    const loop = (u: number) => r * close(u) * (calm ? 1 : 0.65 + 0.35 * ease.outCubic(unit(u / 0.18)));
    const cordEnd = 0.93;
    fx.ribbon({
      name: 'cord', space: 'ground', dur: fx.duration * cordEnd, color: ['secondary', 'core', 'secondary'], glow: 0,
      segments: 73, taper: () => 1,
      path: (s, u) => [loop(u * cordEnd) * Math.cos(turn * s + seed), loop(u * cordEnd) * depth * Math.sin(turn * s + seed), 0.04],
      width: u => thread * loop(u * cordEnd) * unit(u / 0.09) * unit((1 - u) / 0.17),
    });
    for (let i = 0; i < count; i++) {
      const odd = i % 2 === 1;
      const start = i / count * (calm ? 0.06 : sweep);
      const angle = (u: number) => phase(u) + step * i;
      const tilt = (fx.rand.next() - 0.5) * 0.19;
      const spin = (u: number) => Math.atan2(depth * Math.cos(angle(u)), -Math.sin(angle(u))) + tilt;
      const roll = 0.95 + 0.1 * fx.rand.next();
      const size = (u: number) => {
        const t = unit((u - start) / 0.14);
        return loop(u) * Math.sin(step / 2) * roll * (calm ? ease.outCubic(t) : ease.outBack(t));
      };
      fx.shape(clayBead, {
        name: odd ? 'oddBeads' : 'evenBeads', space: 'ground', dur: fx.duration, glow: 0,
        color: odd ? 'accent' : 'primary', color2: 'secondary', color3: 'core',
        pos: u => [loop(u) * Math.cos(angle(u)), loop(u) * depth * Math.sin(angle(u)), 0.06],
        rot: spin,
        size: [u => size(u) * Math.hypot(Math.sin(angle(u)), depth * Math.cos(angle(u))), u => size(u) * plumpness],
        p: {
          band, grain: 0.85, bore: 0.15 + thread * 0.65, side: odd ? -1 : 1,
          lightX: u => Math.cos(2.2 - spin(u)), lightY: u => Math.sin(2.2 - spin(u)),
        },
      });
    }
    for (let j = 0; j < 3; j++) {
      fx.sound('hit', { at: fx.duration * (0.07 + sweep * j / 2), pitch: 1.3 + j * 0.2, volume: 0.12 });
    }
  },
});
