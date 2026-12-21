import { defineEffect, ease, fall } from '../../core/index.ts';

export default defineEffect({
  id: 'earth.rising-sand-bars',
  title: 'Rising bars fading to sand',
  category: 'earth',
  use: 'Place at the foot of a sand barrier when a hit raises a row of bars that crumble into drifting grains.',
  find: {
    en: ['rising bars fading to sand', 'vertical bars disintegrate', 'crumbling sand pillars', 'equalizer dissolves into grains'],
    zh: ['升起的条柱化为沙粒', '竖条消散', '沙柱崩解', '均衡器化沙'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 1.65,
  extent: 2.15, extentMax: 2.85, center: [0, 1.05],
  kind: 'grains', objects: [], elemental: true,
  params: {
    bars: { default: 7, min: 4, max: 9, about: 'Number of separate bars across the row.' },
    span: { default: 3.3, min: 2.4, max: 4.1, about: 'Full width of the row in units.' },
    height: { default: 2.45, min: 1.5, max: 3.2, about: 'Height of the tallest bar in units.' },
    fill: { default: 0.64, min: 0.42, max: 0.8, about: 'Fraction of each slot occupied by its bar.' },
    rise: { default: 0.36, min: 0.22, max: 0.48, about: 'Seconds for a bar to reach its crest.' },
    grains: { default: 40, min: 20, max: 60, about: 'Grains released as each bar breaks up.' },
    scatter: { default: 1.12, min: 0.45, max: 1.65, about: 'Maximum sideways speed of the loose sand in units per second.' },
    grit: { default: 0.053, min: 0.035, max: 0.074, about: 'Half-width of the coarsest grains in units.' },
  },
  variants: {
    sandstone: { about: 'Four broad ochre pillars shed a heavy fall of coarse sand.',
      colors: ['#efac47', '#a04727', '#ffe69c'], params: { bars: 4, fill: 0.78, grit: 0.073, grains: 58 } },
    chimes: { about: 'A fine comb of tall, slender bars scatters silver dust.',
      colors: ['#a4deff', '#5c62ac', '#e7ffff'], params: { bars: 9, height: 3.1, fill: 0.46, scatter: 1.55 } },
    ripple: { about: 'A low, quick ripple leaves a narrow curtain of fine grit.',
      speed: 1.3, params: { height: 1.55, rise: 0.23, scatter: 0.52, grit: 0.039, span: 3.95 } },
  },
  build(fx) {
    const { bars, span, height, fill, rise, grains, scatter, grit } = fx.p as Record<
      'bars' | 'span' | 'height' | 'fill' | 'rise' | 'grains' | 'scatter' | 'grit', number>;
    const n = Math.round(bars);
    const pitch = span / n;
    const width = fill * pitch;
    const calm = fx.reduced;
    const lift = calm ? 0.72 : 1;
    const travel = calm ? 0.4 : 1;
    const erosion = 0.43;
    const radius = grit * (1 + 0.78 * fx.look.edge);
    const sweep = fx.rand.sign();
    const fronts: { x: number; h: number; at: number; split: number }[] = [];
    const peak = Math.floor(n / 2);
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const x = (i - (n - 1) / 2) * pitch;
      const shoulder = (0.62 + 0.38 * Math.sin(Math.PI * t)) * fx.rand.range(0.67, 0.94);
      const h = height * lift * (i === peak ? 1 : shoulder);
      const at = (sweep > 0 ? t : 1 - t) * (calm ? 0.025 : 0.14);
      const split = rise + fx.rand.range(0.04, 0.095);
      const dur = split + erosion;
      const crest = (u: number) => h * ease.outCubic(Math.min(1, u * dur / rise));
      const eaten = (u: number) => Math.max(0, (u * dur - split) / erosion);

      // A solid face with a separate bevel that chips away ahead of the front.
      for (let j = 0; j < 2; j++) {
        const dx = j ? width * 0.35 : 0;
        const skew = j ? fx.rand.range(-0.42, 0.42) : 0;
        fx.ribbon({ name: j ? 'shade' : 'bars', at, dur, segments: 6,
          path: (s, u) => {
            const q = eaten(u);
            const bottom = h * (q + skew * q * (1 - q));
            return [x + dx, bottom + (crest(u) - bottom) * s];
          },
          width: width * (j ? 0.3 : 1), taper: () => 1,
          color: j ? ['secondary', 'primary'] : ['secondary', 'primary', 'accent'], glow: 0.08,
        });
      }
      fx.ribbon({ name: 'caps', at, dur, segments: 2,
        path: (s, u) => [x + width * (s - 0.5), crest(u)], taper: () => 1,
        width: u => Math.min(0.24 * width * (1 - eaten(u) ** 3), crest(u) * 0.4),
        color: 'core', glow: 0.32,
      });

      fronts.push({ x, h, at, split });
    }

    // Keep loose sand in one foreground pass across all bars.
    for (const { x, h, at, split } of fronts) {
      // Release successive slices at their actual heights as the fracture passes them.
      for (let band = 0; band < 5; band++) {
        const q = (band + 0.5) / 5;
        fx.sprites({ name: 'sand', at: at + split + band * erosion / 5, emit: erosion / 5,
          from: { shape: 'box', at: [x, h * q], w: width, h: h / 5 },
          sprite: 'mote', count: grains * fx.intensity / 5,
          life: [0.32, 0.49], dir: 0, spread: Math.PI * 2,
          speed: [0.14 * scatter * travel, scatter * travel], gravity: 6.8 * travel, drag: 0.9,
          size: [radius * 0.54, radius], sizeOver: fall(0.55), alphaOver: fall(0.36),
          color: ['accent', 'primary', 'secondary'], glow: 0.12,
        });
      }
    }
    fx.sound('hit', { volume: 0.32, pitch: 0.82 });
  },
});
