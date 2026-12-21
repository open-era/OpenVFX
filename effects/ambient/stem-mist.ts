import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { marshStem, reedVeil } from '../../shapes/ambient-stem-mist.ts';

type Controls = 'span' | 'height' | 'stems' | 'bladeWidth' | 'drift' | 'curl' | 'thickness' | 'coverage';

function makeBuild(motion: number) {
  return function build(fx: Fx<Controls>) {
    const { span, height, stems, bladeWidth, drift, curl, thickness, coverage } = fx.p as Record<Controls, number>;
    const phase = fx.rand.next();
    const flat = fx.look.solid > 0;
    const k = Math.min(1.22, Math.sqrt(fx.intensity));
    const count = Math.round(stems);
    const close = { size: keys([0, 1], [0.26, 0.92], [0.78, 0]) };
    const parts = ['highMist', 'crossingMist', 'lowMist'] as const;
    // Far and near reeds interrupt different banks. No holes remain in the fog
    // when a game hides both rows and supplies its own plants.
    for (let row = 0; row < 3; row++) {
      const name = parts[row]!;
      const layerPhase = phase + row * 0.371;
      fx.shape(reedVeil, {
        name, pos: [0, (0.48 - row * 0.18) * height],
        size: [span * (row === 1 ? 1 : 0.9), thickness * (1 - row * 0.14)],
        color: row === 1 ? 'core' : 'primary', color2: row === 2 ? 'accent' : 'secondary',
        color3: row === 0 ? 'accent' : 'core', glow: 0,
        p: {
          phase: layerPhase, turns: motion * (Math.round(drift) + (row === 2 ? 1 : 0)),
          curl, coverage: coverage * (0.65 + 0.35 * k), depth: 1,
          silver: fx.recoloured(name) ? 0 : 0.91,
        },
        close: flat ? { size: close.size, p: { depth: keys([0, 1], [0.7, 0]) } }
          : { alpha: keys([0, 1], [0.84, 0]), p: { depth: keys([0, 1], [0.86, 0]) } },
      });
      for (let i = row; row < 2 && i < count; i += 2) {
        const x = span * (1.56 * (i / (count - 1) - 0.5) + (fx.rand.next() - 0.5) * 0.14);
        const h = height * (0.63 + 0.37 * fx.rand.next() + row * 0.09);
        const lean = 0.58 * (fx.rand.next() - 0.5);
        const plume = fx.rand.next() > 0.44 ? 1.12 : 0.28;
        fx.shape(marshStem, {
          name: 'stems', pos: [x, h * 0.45 + (1 - row) * height * 0.1],
          size: [0.17 * h, 0.54 * h], color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
          p: {
            lean: u => lean + 0.075 * motion * Math.sin(6.2831853 * (u + x / span + phase)),
            width: bladeWidth, plume, silver: fx.recoloured('stems') ? 0 : 0.72,
          }, close: { size: keys([0, 1], [0.18, 0.94], [0.52, 0]) },
        });
      }
    }
    fx.sound('whoosh', { loop: true, volume: 0.065, pitch: 0.55 });
  };
}

export default defineEffect({
  id: 'ambient.stem-mist', title: 'Grey mist between stems', category: 'ambient',
  use: 'Place at the foot of a reed bed for wisps of grey mist drifting between the stems, or hide the stems over existing vegetation.',
  find: {
    en: ['grey mist drifting between stems', 'gray fog in reeds', 'low marsh haze', 'mist weaving through grass', 'wetland morning fog'],
    zh: ['茎秆间飘动的灰雾', '芦苇丛薄雾', '湿地晨雾', '草间流雾'],
  },
  events: ['weather.fog'], timing: 'loop', duration: 8, release: 1.1,
  kind: 'fog', objects: ['stems'], center: [0, 1.2], extent: 3.1, extentMax: 4.2,
  params: {
    span: { default: 3, min: 2.1, max: 4.1, about: 'Half the width of the drifting banks and the reed bed.' },
    height: { default: 2.8, min: 1.9, max: 3.7, about: 'Height of the tallest stems and the spacing between banks.' },
    stems: { default: 9, min: 5, max: 12, about: 'Number of staggered stems crossing the mist.' },
    bladeWidth: { default: 1, min: 0.62, max: 1.65, about: 'Width of the stalks and the two folded leaves on each.' },
    drift: { default: 1, min: 1, max: 3, about: 'Whole passes of the high bank per loop; the low bank travels faster.' },
    curl: { default: 0.86, min: 0.24, max: 1.28, about: 'How far the wisps curl above and below their path.' },
    thickness: { default: 0.93, min: 0.55, max: 1.28, about: 'Vertical reach of each rolling bank.' },
    coverage: { default: 0.96, min: 0.54, max: 1.23, about: 'How much of the space between stalks fills with fog.' },
  },
  variants: {
    rushes: { about: 'A dense stand of tall rushes with only a thin breath of fog.', params: { stems: 12, height: 3.5, thickness: 0.62, coverage: 0.66 } },
    peatBog: { about: 'Slow, broad green haze between a few short marsh plants.', colors: ['#b6cfaf', '#415c59', '#779a80'], speed: 0.7, params: { height: 2, stems: 6, coverage: 1.2, curl: 0.48 } },
    crosswind: { about: 'Fast silver streamers skim low across an exposed bank.', params: { drift: 3, curl: 0.3, span: 4, thickness: 0.75 }, parts: { highMist: { off: true } } },
    seedFluff: { about: 'Pale seed-down tufts curl tightly and fast around a few slender reeds.', colors: ['#fffaf0', '#f5e2b8', '#b88a55'], speed: 0.9, glow: 1.4, params: { span: 2.2, height: 2.2, stems: 5, bladeWidth: 0.72, drift: 3, curl: 1.28, thickness: 0.55, coverage: 0.85 } },
  },
  build: makeBuild(1), reduced: makeBuild(0),
});
