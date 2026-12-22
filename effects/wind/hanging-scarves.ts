import { defineEffect, keys, TAU, type Fx, type Role } from '../../core/index.ts';
import { foldedScarf } from '../../shapes/wind-hanging-scarves.ts';

type Knobs = 'count' | 'spacing' | 'length' | 'width' | 'sway' | 'gusts' | 'fringe' | 'overlap' | 'ripple';

function display(calm: boolean) {
  return function build(fx: Fx<Knobs>) {
    const { count, spacing, length, width, sway, gusts, fringe, overlap, ripple } = fx.p as Record<Knobs, number>;
    const n = Math.round(count);
    const span = 0.5 * (n - 1) * spacing + 0.61;
    const start = fx.rand.angle();
    const cycles = calm ? 1 : Math.round(gusts);
    const force = (calm ? 0.13 : 1) * Math.min(1.14, Math.sqrt(fx.intensity));
    const rail = 1.52;
    const vanish = keys([0, 1], [0.55, 0.84], [0.82, 0]);
    const close = { size: vanish, alpha: keys([0, 1], [0.64, 1], [0.81, 0]) };
    const retract = keys([0, 1], [0.22, 0.82], [0.62, 0]);
    const gather = keys([0, 1], [0.32, 0.92], [0.62, 0]);
    const breeze = (u: number) => start + TAU * cycles * u;
    // As the wind lifts the hems, the load eases near the middle of the support.
    const support = (x: number, u: number) => rail - (1 - (x / span) ** 2) *
      (0.105 + 0.13 * sway * force * Math.cos(2 * breeze(u) - 0.6 * x));

    // Slim streamlines behind the cloth mark the gust as it travels along the rack.
    for (let j = 0; j < 2; j++) {
      fx.ribbon({
        name: 'draft', head: 1, tail: 0, segments: 26, glow: 0.12,
        close: { size: keys([0, 1], [0.34, 0]), alpha: keys([0, 1], [0.31, 0]) },
        path(s, u) {
          const a = breeze(u) - 2.7 * j;
          const x = span * (0.96 * (s - 0.5) + 0.41 * force * Math.sin(a) + 0.1 * (2 * j - 1));
          return [x, 0.64 - 1.22 * j + 0.16 * Math.sin(s * 4.6 - a) + ripple * Math.sin(s * 8 - a * 2), -0.55 - 0.3 * j + 0.22 * Math.sin(s * 5.2 - a)];
        },
        width: u => ((fx.look.theme.pixel > 0 ? 0.13 : 0.071) + 0.22 * ripple) * (0.8 + 0.2 * Math.sin(breeze(u) - 2.7 * j)),
        taper: s => Math.sin(Math.PI * s), color: ['secondary', 'primary', 'core'],
      });
    }
    fx.ribbon({
      name: 'rail', head: 1, tail: 0, segments: 18, width: 0.105, taper: () => 1,
      path(s, u) {
        const x = span * (2 * s - 1);
        return [x, support(x, u), 0];
      },
      color: ['secondary', 'accent', 'secondary'], glow: 0, close,
    });

    const wool: readonly Role[] = ['primary', 'accent', 'secondary'];
    for (let i = 0; i < n; i++) {
      const lengthHere = length * fx.rand.range(0.92, 1.02) * (i % 2 ? 1 : 0.93);
      const halfHeight = lengthHere / 1.55;
      const x = (i - (n - 1) * 0.5) * spacing;
      const lag = 0.6 * i + fx.rand.range(-0.16, 0.16);
      const wave = ripple * force;
      const swing = sway * force * fx.rand.range(0.88, 1);
      const halfWidth = 1.18 * swing + 1.1 * width + wave + 0.08;
      const z = (i - (n - 1) * 0.5) * 0.3 * (i % 2 ? 1 : -1) * 0.8 + (i % 2 ? 0.1 : -0.1);
      fx.shape(foldedScarf, {
        name: 'scarves', pos: u => [x, support(x, u) - 0.86 * halfHeight, z], facing: 'upright', size: [halfWidth, halfHeight],
        color: wool[i % 3]!, color2: wool[(i + 1) % 3]!, color3: 'core', glow: 0,
        close: { size: keys([0, 1], [0.63, 1], [0.75, 0]), p: { drop: retract, breadth: gather, swing: retract, ripple: retract } },
        p: {
          breadth: width / (2 * halfWidth), side: i % 2 ? -1 : 1, fringe,
          shortEnd: overlap + fx.rand.range(-0.035, 0.035), pattern: i % 2 ? 0 : 1,
          phase: u => breeze(u) - lag + 0.24 * Math.sin(TAU * u + start),
          swing: swing / halfWidth, ripple: wave / halfWidth,
        },
      });
    }
    fx.sound('whoosh', { loop: true, volume: 0.1 });
  };
}

export default defineEffect({
  id: 'wind.hanging-scarves', category: 'wind', title: 'Hanging scarves swaying in wind',
  use: 'Place at the centre of a market display to stir the fringed ends of scarves folded over a rail.',
  find: {
    en: ['hanging scarves swaying in wind', 'scarves blowing in a breeze', 'fluttering scarf ends', 'striped wool scarves on a rack', 'fringed winter scarf'],
    zh: ['挂着的围巾随风摇摆', '随风飘动的围巾', '围巾流苏飘扬', '架子上的条纹围巾', '针织围巾'],
  },
  kind: 'strips', objects: ['rail', 'scarves'], events: ['weather.storm'],
  timing: 'loop', duration: 6, attack: 0, release: 0.56, extent: 2.78, extentMax: 4.6,
  params: {
    count: { default: 3, min: 2, max: 4, about: 'Number of scarves looped over the rail.' },
    spacing: { default: 1.38, min: 1.16, max: 1.72, about: 'Distance between neighbouring folds.' },
    length: { default: 3.24, min: 2.55, max: 3.85, about: 'Drop of the longest tail from the rail to the border.' },
    width: { default: 0.54, min: 0.38, max: 0.66, about: 'Width of one flat strip of wool.' },
    sway: { default: 0.51, min: 0.16, max: 0.8, about: 'Sideways travel of a loose end in a gust.' },
    gusts: { default: 2, min: 1, max: 4, about: 'Number of full swings in six seconds.' },
    fringe: { default: 0.082, min: 0.042, max: 0.12, about: 'Tassel length as a fraction of the long tail.' },
    overlap: { default: 0.67, min: 0.47, max: 0.82, about: 'Length of the front fold relative to the back.' },
    ripple: { default: 0.082, min: 0.025, max: 0.145, about: 'Depth of the smaller travelling waves in the cloth and air.' },
  },
  variants: {
    cashmere: { about: 'Two wide scarves with deep folds barely stir in a sheltered shop.', params: { count: 2, width: 0.65, overlap: 0.8, sway: 0.2, gusts: 1, ripple: 0.03 }, colors: ['#bd4259', '#704475', '#f5bd72'] },
    crosswind: { about: 'Quick gusts lift the short ends and whip long tassels out to either side.', params: { sway: 0.8, gusts: 4, fringe: 0.12, overlap: 0.48, ripple: 0.14 } },
    market: { about: 'Four slim silk scarves hang in a bright row across a vendor’s stall.', params: { count: 4, width: 0.41, length: 2.75, spacing: 1.24, fringe: 0.05 }, colors: ['#089e98', '#d54934', '#f6b629'] },
  },
  build: display(false), reduced: display(true),
});
