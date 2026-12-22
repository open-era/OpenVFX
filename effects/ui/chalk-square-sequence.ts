import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import { chalkSquare } from '../../shapes/chalk-square-sequence.ts';

type Knob = 'count' | 'side' | 'gap' | 'weight' | 'tooth' | 'hold' | 'dust' | 'stagger';

export default defineEffect({
  id: 'ui.chalk-square-sequence',
  title: 'Chalk squares flashing sequentially',
  category: 'ui',
  use: 'Center on a puzzle hint to light up a row of hand-drawn chalk squares from left to right.',
  find: {
    en: ['chalk squares flashing sequentially', 'chalk boxes light up in order', 'hopscotch square flashes', 'chalkboard memory sequence', 'hand drawn square chase'],
    zh: ['粉笔方格依次闪亮', '黑板方框逐个点亮', '跳房子格子闪光', '手绘方块顺序提示'],
  },
  events: ['ui.confirm'],
  kind: 'lamprow', objects: [],
  timing: 'once', duration: 2.45, extent: 2.85, extentMax: 4.75,
  params: {
    count: { default: 4, min: 3, max: 5, about: 'Number of chalk squares in the sequence.' },
    side: { default: 1, min: 0.74, max: 1.2, about: 'Side of a square in game units.' },
    gap: { default: 0.36, min: 0.24, max: 0.54, about: 'Space between strokes in square widths.' },
    weight: { default: 0.155, min: 0.095, max: 0.235, about: 'Breadth of the chalk nib relative to each square.' },
    tooth: { default: 0.82, min: 0.24, max: 1, about: 'Roughness of the edges and scattered chalk grain.' },
    hold: { default: 0.42, min: 0.28, max: 0.54, about: 'Seconds before a lit patch rubs away completely.' },
    dust: { default: 9, min: 4, max: 18, about: 'Number of crumbs kicked up at each beat.' },
    stagger: { default: 0.1, min: 0.025, max: 0.34, about: 'Alternating height of the squares in side lengths.' },
  },
  variants: {
    playground: { about: 'Five pastel boxes step up and down like a playground chalk trail.', colors: ['#85ebdd', '#5495cb', '#ffb48d'], params: { count: 5, side: 0.84, stagger: 0.33, tooth: 1 } },
    countdown: { about: 'Three bold gold marks hold longer for a ready signal.', colors: ['#ffbd40', '#c66e30', '#fff08c'], params: { count: 3, side: 1.2, weight: 0.225, hold: 0.54 } },
    fineLine: { about: 'A compact fine pencil row gives a quiet hint without loose dust.', params: { side: 0.78, gap: 0.26, weight: 0.1, stagger: 0.03, tooth: 0.36 }, parts: { dust: { off: true } } },
    crystalPlates: {
      about: 'Four icy crystal plates turn together in a row, each glowing and flashing in turn.',
      colors: ['#bff6ff', '#5ad4ff', '#f2fdff'], glow: 2.2, speed: 0.9, spin: 0.52,
      params: { tooth: 0.24, weight: 0.21, hold: 0.5, side: 1.02, gap: 0.3, stagger: 0.025 },
      parts: { ticks: { off: true } },
    },
  },
  build(fx) {
    const { count, side, gap, weight, tooth, hold, dust, stagger } = fx.p as Record<Knob, number>;
    const n = Math.round(count);
    const unit = side * (0.75 + 0.25 * Math.sqrt(fx.intensity));
    const calm = fx.reduced;
    const period = 1.48 / (n - 1);
    const envelope = keys([0, 0.45], [0.065, 1], [0.84, 1], [0.925, 0]);
    for (let i = 0; i < n; i++) {
      const x = unit * (i - (n - 1) / 2) * (1 + gap);
      const y = unit * ((i % 2 ? 1 : -1) * stagger + fx.rand.range(-0.025, 0.025));
      const z = unit * ((i % 2 ? 1 : -1) * (0.06 + stagger * 0.3));
      const rot = fx.rand.range(-0.09, 0.09) * tooth;
      const salt = fx.rand.range(1, 12);
      const at = 0.16 + period * i;
      const life = calm ? 0.6 : hold;
      const lit = (u: number) => ease.smooth(clamp01(u / (calm ? 0.43 : 0.15))) * (1 - ease.smooth(clamp01((u - 0.36) / 0.64)));
      const beat = (u: number) => lit((u * fx.duration - at) / life);
      const radius = unit / 1.36;
      const popZ = (u: number) => z + (calm ? 0 : 0.1 * unit * beat(u));
      fx.shape(chalkSquare, {
        name: 'outlines', pos: u => [x, y, popZ(u)], rot, facing: 'upright',
        size: u => radius * envelope(u) * (1 + (calm ? 0 : 0.08) * beat(u)),
        color: i % 2 ? 'accent' : 'primary', color2: 'secondary', color3: 'core', glow: 0.08,
        p: { tooth, salt, weight: u => weight * (1 + 0.42 * beat(u)), heat: beat },
      });
      fx.shape(chalkSquare, {
        name: 'hatching', at, dur: life, pos: [x, y, z - 0.05 * unit], rot, facing: 'upright',
        size: u => radius * (calm ? 0.82 : 1.06) * ease.smooth(lit(u)),
        color: 'accent', color2: 'secondary', color3: calm ? 'accent' : 'core', glow: calm ? 0 : 0.28,
        p: { tooth, salt, patch: 1, heat: u => 0.54 * lit(u) ** 3 },
      });
      // Paired emphasis ticks, like the strokes around an answer circled on a board.
      const tilt = fx.rand.range(-0.12, 0.12);
      for (const sign of [-1, 1]) {
        for (const lane of [-1, 0, 1]) {
          const slope = lane * 0.54 + tilt;
          const reach = unit * (lane === 0 ? 0.31 : 0.21) * (calm ? 0.52 : 1);
          const zSlope = calm ? 0 : lane === 0 ? 0.42 : -0.3;
          fx.ribbon({
            name: 'ticks', at, dur: life, segments: 3, color: ['secondary', 'accent'], glow: 0.14,
            width: u => unit * weight * 0.62 * lit(u), taper: s => 1.1 - 0.6 * s,
            path: (s, u) => {
              const length = s * reach * lit(u);
              return [
                x + lane * unit * 0.25 + slope * length,
                y + sign * (unit * 0.7 + length),
                z + (calm ? 0 : 0.1 * unit * lit(u)) + zSlope * length,
              ];
            },
          });
        }
      }
      fx.sprites({
        name: 'dust', at: at + 0.055, sprite: 'mote', count: dust * fx.intensity,
        from: { shape: 'ring', r: unit * 0.52, at: [x, y] },
        depthOffset: p => z + 0.05 * unit + (p.r[3]! - 0.5) * 0.68 * unit,
        life: [0.2, 0.4], speed: calm ? 0.14 : [0.8 * unit, 1.85 * unit], drag: 4, gravity: calm ? 0.4 : 2.8,
        size: [0.023 * unit, 0.061 * unit], sizeOver: u => 1 - u * u, alphaOver: u => 1 - u,
        color: ['core', 'accent', 'secondary'], glow: 0.22,
      });
      fx.sound('hit', { at, pitch: 1.24 + i * 0.15, volume: 0.12 });
    }
  },
});
