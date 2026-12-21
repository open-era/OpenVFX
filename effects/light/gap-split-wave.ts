import { defineEffect, fade } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';

export default defineEffect({
  id: 'light.gap-split-wave', category: 'light', title: 'Light wave splitting around a gap',
  use: 'Place at the centre of an opening to send a light pulse from left to right around its two edges.',
  find: {
    en: ['light wave splitting around gap', 'forked wavefront', 'light bending around an opening', 'divided pulse rejoining', 'twin arcs of light'],
    zh: ['光波绕过缺口', '光波分流', '光脉冲绕开空隙后汇合', '双弧光波'],
  },
  kind: 'sweep', objects: [], events: ['hit.heavy'], elemental: true,
  timing: 'once', duration: 1.4, extent: 2.55, extentMax: 3.25,
  params: {
    reach: { default: 2.24, min: 1.85, max: 2.88, about: 'Travel distance on each side of the opening.' },
    gap: { default: 0.81, min: 0.48, max: 1.12, about: 'Clearance from the centre to each passing ray.' },
    span: { default: 1.12, min: 0.72, max: 1.48, about: 'Height of each half of the incoming wave.' },
    width: { default: 0.18, min: 0.12, max: 0.26, about: 'Thickness of the leading crest.' },
    bow: { default: 0.51, min: 0.22, max: 0.78, about: 'How far the tips of the crest sweep back.' },
    wake: { default: 0.54, min: 0.32, max: 0.76, about: 'Fraction of the flight retained as a luminous path.' },
    count: { default: 3, min: 2, max: 4, about: 'Number of crests in the pulse train.' },
    spacing: { default: 0.096, min: 0.065, max: 0.14, about: 'Seconds between successive crests.' },
  },
  variants: {
    needle: { about: 'A fast blue double crest follows a narrow fork with a long pointed tail.', speed: 1.38, colors: ['#277aff', '#5738cc', '#26bcde'], params: { width: 0.17, count: 2, gap: 0.5, span: 1.05, bow: 0.29, wake: 0.67 } },
    eclipse: { about: 'Long violet trails surround a large opening before closing slowly.', colors: ['#ac7bff', '#6135e1', '#fc85d5'], speed: 0.78, params: { gap: 1.1, span: 0.87, reach: 2.7, wake: 0.75 } },
    sunburst: { about: 'Four deep golden crescents separate into broad fans.', colors: ['#ffb421', '#e65323', '#fff892'], params: { bow: 0.75, width: 0.24, span: 1.4, count: 4, spacing: 0.125 } },
  },
  build(fx) {
    const { reach, gap, span, width, bow, wake, count, spacing } = fx.p as Record<
      'reach' | 'gap' | 'span' | 'width' | 'bow' | 'wake' | 'count' | 'spacing', number>;
    const n = Math.round(count);
    const flight = fx.duration * 0.94 - spacing * (n - 1);
    const beam = width * Math.sqrt(fx.intensity) * (1 + 0.33 * fx.look.solid);
    const bright = fade(0.12, 0.21);
    const skew = fx.rand.range(-0.085, 0.085);
    const calm = fx.reduced;
    // A raised cosine meets the single incoming and outgoing ray with a flat tangent.
    const split = (t: number) => Math.cos(Math.min(1, Math.abs(t - 0.5) / 0.35) * Math.PI / 2) ** 2;
    const x = (t: number) => (2 * t - 1) * reach;
    const travel = (u: number, i: number) => calm ? 0.56 + 0.12 * (u - 0.5) - 0.085 * i : u;
    for (const side of [-1, 1]) {
      const height = span * (1 + side * skew);
      const edge = (t: number) => side * gap * split(t);
      const arcZ = (t: number, wing = 0) => 0.08 + 0.36 * split(t) * (1 - 0.28 * wing) + 0.18 * Math.sin(Math.PI * t) * Math.sqrt(Math.max(0, wing));
      for (let j = 0; j < 3; j++) {
        const offset = j === 0 ? 0 : (j * 0.18 + fx.rand.range(-0.04, 0.04)) * height;
        const length = wake * (1 - j * 0.23);
        const end = (u: number) => travel(u, 0);
        fx.ribbon({ name: j === 0 ? 'paths' : 'filaments', space: 'ground', dur: flight, segments: j === 0 ? 28 : 18,
          path: (s, u): [number, number, number] => {
            const t = end(u) - (1 - s) * Math.min(end(u), length);
            return [x(t) - bow * (offset / height) ** 2, edge(t) + side * offset * (1 - 0.38 * split(t)), arcZ(t, offset / height) + 0.04 * j * (1 - s)];
          },
          width: u => beam * (j === 0 ? 0.94 : 0.43) * bright(u),
          taper: s => Math.sin(Math.PI * s * 0.75) * (0.34 + s),
          color: j === 0 ? ['secondary', 'primary', 'accent', 'core'] : ['secondary', 'secondary', 'accent'], glow: 0.62 });
      }
      for (let i = n - 1; i >= 0; i--) {
        const front = (s: number, u: number): [number, number, number] => {
          const t = travel(u, i);
          const wing = s * (1 - 0.135 * i);
          const sweep = bow * wing * wing * Math.sin(Math.PI * t);
          return [x(t) - sweep, edge(t) + side * height * wing * (1 - 0.38 * split(t)), arcZ(t, wing)];
        };
        const crest = (s: number) => Math.sqrt(1 - s ** 2) * (1 + 0.3 * Math.sin(2 * Math.PI * s));
        fx.ribbon({ name: i === 0 ? 'crest' : 'echoes', space: 'ground', at: i * spacing, dur: flight, segments: 14,
          path: front, width: u => beam * bright(u) / (1 + 0.53 * i), taper: crest,
          color: i === 0 ? ['accent', 'primary', 'primary', 'secondary'] : ['primary', 'secondary', 'accent'], glow: 0.47 });
        if (i > 0) {
          // Each echo keeps its own short trace after the leading ray has cleared the gap.
          fx.ribbon({ name: 'echoes', space: 'ground', at: i * spacing, dur: flight, segments: 16,
            path: (s, u): [number, number, number] => {
              const tip = travel(u, i);
              const t = tip - (1 - s) * Math.min(tip, wake * 0.37);
              return [x(t), edge(t), Math.max(0.04, arcZ(t) - 0.03 * i)];
            },
            width: u => beam * 0.52 * bright(u), taper: s => s ** 0.7,
            color: ['secondary', 'primary', 'accent'], glow: 0.4 });
        }
        if (i === 0) {
          if (fx.look.edge > 0.2) {
            fx.shape(glow, { name: 'crest', space: 'ground', facing: 'camera', dur: flight, pos: u => front(0.1, u),
              size: u => beam * 2.45 * bright(u), alpha: u => 0.62 * bright(u), color: 'primary', glow: 0.9 });
          }
          fx.ribbon({ name: 'crest', space: 'ground', dur: flight, segments: 14, path: front,
            width: u => beam * 0.43 * bright(u), taper: s => (1 - s ** 2) * crest(s),
            color: ['core', 'core', 'accent'], glow: 0.85 });
        }
      }
    }
    fx.sound('whoosh', { at: flight * 0.16, volume: 0.46 });
  },
});
