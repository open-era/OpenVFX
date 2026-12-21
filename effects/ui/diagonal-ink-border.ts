import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';

const duration = 1.55;
const corners = [[0, 1], [1, 0], [0, -1], [-1, 0]] as const;

export default defineEffect({
  id: 'ui.diagonal-ink-border',
  title: 'Diagonal border ink strokes',
  category: 'ui',
  use: 'Centre on a selected portrait or reward to brush a diamond border around it, leaving the artwork clear.',
  find: {
    en: ['diagonal border ink strokes', 'dry brush diamond frame', 'calligraphic selection border', 'slanted ink brush outline'],
    zh: ['斜向墨笔边框', '水墨菱形画框', '毛笔选中边框', '飞白笔触描边'],
  },
  events: ['ui.confirm'],
  timing: 'once', duration, extent: 2.55, extentMax: 3.45,
  kind: 'trace', objects: [],
  params: {
    radius: { default: 1.85, min: 1.35, max: 2.35, about: 'Distance from the centre to a brush crossing.' },
    width: { default: 0.39, min: 0.18, max: 0.48, about: 'Width of the loaded brush in units.' },
    overrun: { default: 0.16, min: 0.04, max: 0.29, about: 'Fraction of each side flicked past the next corner.' },
    bow: { default: 0.18, min: -0.32, max: 0.52, about: 'Outward curve of each side in brush widths.' },
    bristles: { default: 3, min: 1, max: 5, about: 'Number of fine split brush hairs along each stroke.' },
    spacing: { default: 0.77, min: 0.48, max: 1.16, about: 'Gap from the brush centre to the outer streak in brush widths.' },
    writeTime: { default: 0.67, min: 0.36, max: 0.89, about: 'Seconds for the brush to complete all four sides.' },
  },
  variants: {
    sumi: { about: 'A broad black ink border with slate dry edges on pale paper.', colors: ['#141722', '#363946', '#778291'], params: { width: 0.43, bow: -0.2, bristles: 5 } },
    vermilion: { about: 'Quick red strokes with long gold-tipped flicks for a confirmed choice.', colors: ['#e33822', '#9c1923', '#ffbd4c'], params: { overrun: 0.28, writeTime: 0.39, spacing: 1.03 } },
    finePen: { about: 'A close fine-line frame for a small icon without the spattered corners.', params: { width: 0.19, bristles: 1, radius: 1.48, overrun: 0.06 }, parts: { flecks: { off: true } } },
  },
  build(fx) {
    const { radius, width, overrun, bow, bristles, spacing, writeTime } = fx.p as Record<
      'radius' | 'width' | 'overrun' | 'bow' | 'bristles' | 'spacing' | 'writeTime', number>;
    const calm = fx.reduced;
    const r = radius * Math.sqrt(fx.intensity);
    const hairs = Math.round(bristles);
    for (let i = 0; i < 4; i++) {
      const [ax, ay] = corners[i]!;
      const [bx, by] = corners[(i + 1) % 4]!;
      const nx = (ax + bx) * Math.SQRT1_2, ny = (ay + by) * Math.SQRT1_2;
      const w = width * Math.sqrt(fx.intensity) * fx.rand.range(0.88, 1.1);
      const phase = fx.rand.range(0, 6.28);
      const reach = 1 + overrun * fx.rand.range(0.84, 1.12);
      const start = calm ? 0 : i * writeTime * 0.225;
      const life = duration - 0.1 - start - (calm ? 0 : (3 - i) * 0.032);
      const write = (u: number) => ease.out(clamp01(u * life / (writeTime * (calm ? 0.65 : 0.325))));
      const lift = (u: number) => ease.smooth(clamp01((1 - u) * life / 0.36));
      const pressure = (s: number) => (0.46 + 0.54 * ease.out(clamp01(s * 9))) * (1 - s ** 3.8)
        * (0.95 + 0.13 * Math.sin(17 * s + phase) + 0.09 * Math.sin(63 * s + phase));
      // Each pass starts with a flat heel, bends under pressure and splits beyond the crossing.
      const point = (t: number, lateral: number): [number, number, number] => {
        const offset = w * (lateral + bow * Math.sin(Math.PI * t) + 0.034 * Math.sin(t * 13 + phase));
        // Depth wave around the loop plus a twist across the brush width, four-fold symmetric about the view axis
        // so the 2D projection stays a clean diamond while the frame carves through space.
        const z = r * (0.2 * Math.sin(Math.PI * t) + 0.05 * Math.sin(2 * Math.PI * t)) + w * lateral * 0.6;
        return [r * (ax + (bx - ax) * t) + nx * offset, r * (ay + (by - ay) * t) + ny * offset, z];
      };
      for (let j = -2; j < hairs; j++) {
        const main = j === -2, outer = j === -1;
        const from = main ? -0.045 : outer ? 0.07 : fx.rand.range(-0.08, 0.24);
        const to = main ? reach : outer ? reach * 0.9 : reach * fx.rand.range(0.72, 1.01);
        const lane = main ? 0 : outer ? spacing : (j % 2 ? 1 : -1) * fx.rand.range(0.44, 0.8);
        const weight = main ? 1 : outer ? 0.38 : fx.rand.range(0.1, 0.21);
        const grain = fx.rand.range(0, 6.28);
        fx.ribbon({
          name: main ? 'brush' : outer ? 'outerStroke' : 'bristles', at: start, dur: life,
          path: s => point(from + (to - from) * s, lane * (1 - 0.36 * s) + (main ? 0 : 0.06 * Math.sin(9 * s + grain))),
          head: calm ? 1 : u => clamp01((write(u) * (reach + 0.045) - 0.045 - from) / (to - from)),
          tail: calm ? 0 : u => 1 - lift(u),
          width: u => w * weight * lift(u) * (calm ? write(u) : 1),
          taper: s => pressure(s) * (main ? 1 : 0.84 + 0.32 * Math.sin(28 * s + grain)),
          color: main ? ['secondary', 'primary', 'primary', 'secondary'] : outer ? 'accent' : j % 2 ? 'secondary' : 'accent',
          glow: 0, segments: main ? 32 : outer ? 16 : 10,
        });
      }
      for (let j = 0; j < 3; j++) {
        const size = w * (j === 0 ? 0.38 : fx.rand.range(0.13, 0.25));
        const at = start + (calm ? 0 : writeTime * 0.22);
        const dur = life + start - at - 0.1;
        fx.shape(disc, {
          name: 'flecks', at, dur, pos: point(fx.rand.range(0.77, 1.05), fx.rand.range(0.88, 1.64)),
          size: u => size * ease.out(clamp01(u * dur / 0.1)) * ease.smooth(clamp01((1 - u) * dur / 0.29)),
          color: 'secondary', color2: j ? 'accent' : 'primary', glow: 0, p: { radius: 0.47, hole: -0.1, bloom: 0 },
        });
      }
      if (i % 2 === 0) fx.sound('whoosh', { at: i * writeTime * 0.225, pitch: 1.36 + i * 0.09, volume: 0.17 });
    }
  },
});
