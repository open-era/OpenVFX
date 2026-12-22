import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { rainRelief, stoneRunlets } from '../../shapes/carved-stone-runoff.ts';

type Params = 'size' | 'streams' | 'width' | 'meander' | 'soak' | 'length' | 'petals' | 'carving' | 'grain';

function runoff(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p;
  const close = { size: keys([0, 1], [0.32, 0.86], [0.77, 0], [1, 0]) };
  const ribbonFade = keys([0, 1], [0.28, 0], [1, 0]);
  const ribbonClose = { size: ribbonFade, alpha: ribbonFade };
  const face = { size: p.size, dur: fx.duration, close, glow: 0, facing: 'upright' as const };
  // Chamfered rear stone slab edge matching rainRelief's octagonal outline behind the front face.
  const corners: readonly (readonly [number, number])[] = [
    [-0.59, -0.73], [0.59, -0.73], [0.72, -0.59], [0.72, 0.59],
    [0.59, 0.73], [-0.59, 0.73], [-0.72, 0.59], [-0.72, -0.59],
  ];
  fx.ribbon({
    name: 'stone', dur: fx.duration, segments: 32, taper: () => 1,
    color: ['secondary', 'secondary'], glow: 0, close: ribbonClose,
    width: 0.14 * p.size,
    path: (s) => {
      const idx = Math.min(7, Math.floor(s * 8));
      const f = s * 8 - idx;
      const [ax, ay] = corners[idx]!, [bx, by] = corners[(idx + 1) % 8]!;
      return [(ax + (bx - ax) * f) * p.size, (ay + (by - ay) * f) * p.size, -0.11 * p.size];
    },
  });
  fx.shape(rainRelief, {
    ...face, name: 'stone', pos: [0, 0, -0.04 * p.size], color: 'primary', color2: 'accent', color3: 'secondary',
    p: { petals: Math.round(p.petals), radius: p.carving, grain: p.grain, neutral: fx.recoloured('stone') ? 0 : 0.73 },
  });

  // Surface water stays in the same cuts. Reverse the feed with gravity and
  // keep whole traversals per cycle so every channel meets its first frame.
  const g = fx.look.gravity;
  const cycles = g === 0 || calm ? 0 : Math.max(1, Math.round(2 * Math.sqrt(Math.abs(g))));
  const start = fx.rand.next();
  const channels = {
    count: Math.max(3, Math.round(p.streams * Math.sqrt(fx.intensity))), breadth: p.width,
    bend: p.meander, soak: p.soak, tail: p.length, reverse: g < 0 ? -1 : 1,
    phase: (u: number) => start + cycles * u,
  };
  fx.shape(stoneRunlets, {
    ...face, name: 'wetTracks', pos: [0, 0, 0.02 * p.size], color: 'secondary', color2: 'primary', p: { ...channels, film: 0, neutral: fx.recoloured('wetTracks') ? 0 : 0.82 },
  });
  fx.shape(stoneRunlets, {
    ...face, name: 'rivulets', pos: [0, 0, 0.06 * p.size], color: 'primary', color2: 'accent', color3: 'core', p: { ...channels, film: 1 },
  });
  fx.sound('rain', { loop: true, volume: Math.min(0.65, 0.055 * channels.count) });
}

export default defineEffect({
  id: 'water.carved-stone-runoff',
  title: 'Rainwater on carved stone',
  category: 'water',
  use: 'Center on a weathered wall to send beads of rain down a carved rosette, leaving dark tracks in the stone.',
  find: {
    en: ['rainwater streaking carved stone', 'wet dark streaks stone', 'rain trickling down masonry', 'water rivulets on relief'],
    zh: ['雨水流过石雕', '石墙湿痕', '石刻上的水珠', '雨水顺墙流下'],
  },
  events: ['weather.rain', 'weather.storm'],
  kind: 'liquid', objects: ['stone'],
  timing: 'loop', duration: 4, release: 0.65, extent: 2, extentMax: 2.6,
  params: {
    size: { default: 2, min: 1.4, max: 2.6, about: 'Half the span of the relief and its runoff field in units.' },
    streams: { default: 6, min: 3, max: 9, about: 'Number of separate paths across the stone.' },
    width: { default: 1, min: 0.65, max: 1.32, about: 'Width of each rivulet and its beaded nose.' },
    meander: { default: 1, min: 0.18, max: 1.6, about: 'How far a stream wanders around pits in the stone.' },
    soak: { default: 1, min: 0.55, max: 1.45, about: 'Width of the dark damp area around each stream.' },
    length: { default: 0.46, min: 0.21, max: 0.82, about: 'Fraction of the slab trailing a running bead as a shining thread.' },
    petals: { default: 8, min: 5, max: 12, about: 'Number of petals cut around the central boss.' },
    carving: { default: 0.62, min: 0.4, max: 0.72, about: 'Radius of the engraved flower relative to the field.' },
    grain: { default: 1, min: 0.25, max: 1.6, about: 'Depth of pitting and chips in the bevel.' },
  },
  variants: {
    darkStreaks: {
      about: 'Slow dark trails soak deeply into pale limestone after rain.',
      colors: ['#bdb7a8', '#24323c', '#8a959d', '#e2eff3'], speed: 0.55,
      params: { streams: 5, soak: 1.4, width: 1.15, length: 0.23, carving: 0.43 },
    },
    downpour: {
      about: 'Dense silver streams wash across a blue slate relief during a storm.',
      colors: ['#81bfe0', '#203751', '#718da7', '#f0ffff'], speed: 1.45,
      params: { streams: 9, length: 0.8, width: 1.24, petals: 12 },
    },
    seep: {
      about: 'A few winding threads seep across a mossy five-petal carving.',
      colors: ['#a0b39a', '#293d38', '#738979', '#d5ffe7'], speed: 0.72,
      params: { streams: 3, width: 0.7, meander: 1.54, petals: 5, grain: 1.5 },
    },
  },
  build(fx) { runoff(fx, false); },
  reduced(fx) { runoff(fx, true); },
});
