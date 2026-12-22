import { defineEffect, keys, TAU, type Fx } from '../../core/index.ts';
import { cloudRibbon } from '../../shapes/stretching-cloud-bands.ts';

type Controls = 'bands' | 'span' | 'depth' | 'spacing' | 'squeeze' | 'cycles' | 'billow' | 'drift';

function banks(motion: number) {
  return (fx: Fx<Controls>) => {
    const { bands, span, depth, spacing, squeeze, cycles, billow, drift } = fx.p as Record<Controls, number>;
    const rows = Math.round(bands);
    const k = Math.sqrt(fx.intensity);
    const start = fx.rand.next() * TAU;
    const end = keys([0, 1], [0.18, 0.92], [0.5, 0.32], [0.68, 0], [1, 0]);
    for (let i = 0; i < rows; i++) {
      const tier = i / (rows - 1);
      const middle = 1 - Math.abs(2 * tier - 1);
      const phase = start + 1.97 * i + 0.38 * fx.rand.next();
      const offset = fx.rand.next() * TAU;
      const side = tier < 0.5 ? -1 : 1;
      const home = side * (0.55 + 0.35 * fx.rand.next()) * (1 - 0.8 * middle);
      const height = (0.5 - tier) * spacing * (rows - 1);
      const reach = span * (0.73 + 0.24 * middle + 0.03 * fx.rand.next());
      const angle = (u: number) => TAU * u * Math.round(cycles) + phase;
      const strain = (u: number) => squeeze * motion * Math.cos(angle(u));
      // Short banks gather upward before the next gust pulls their tops flat.
      fx.shape(cloudRibbon, {
        name: i === 0 ? 'highClouds' : i === rows - 1 ? 'lowClouds' : 'middleClouds',
        pos: u => [k * (home + drift * motion * Math.sin(angle(u))),
          k * (height + 0.09 * motion * Math.sin(angle(u) + offset))],
        size: [u => k * reach * (1 + strain(u)),
          u => k * depth * (0.78 + 0.22 * middle) / (1 + 0.83 * strain(u))],
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.08,
        p: { offset, billow, roll: u => 1.4 * motion * Math.sin(angle(u)),
          shear: u => 0.09 * motion * Math.cos(angle(u) + offset) },
        close: { size: end },
      });
    }
    fx.sound('whoosh', { loop: true, volume: 0.12, pitch: 0.62 });
  };
}

export default defineEffect({
  id: 'weather.stretching-cloud-bands',
  title: 'Stretching cloud bands',
  category: 'weather',
  use: 'Place in the open sky behind a level to show gusts pulling cloud banks into long streaks and squeezing them back into billows.',
  find: {
    en: ['sky cloud bands stretching squeezing', 'elastic clouds', 'cloud layers squashing and stretching', 'rolling cloud banks', 'wind sheared sky'],
    zh: ['天空云带拉伸挤压', '云层伸缩', '风吹云带', '翻滚的层云'],
  },
  events: ['weather.storm'],
  timing: 'loop', duration: 6, release: 0.85,
  extent: 4.5, extentMax: 6.1,
  kind: 'fog', objects: [], elemental: true,
  params: {
    bands: { default: 3, min: 3, max: 5, about: 'Number of cloud banks stacked across the sky.' },
    span: { default: 2.95, min: 2, max: 3.65, about: 'Half-length of the central bank at rest.' },
    depth: { default: 0.86, min: 0.53, max: 1.04, about: 'Vertical thickness of the gathered vapour.' },
    spacing: { default: 1.68, min: 1.25, max: 2, about: 'Vertical distance between neighbouring banks.' },
    squeeze: { default: 0.37, min: 0.14, max: 0.48, about: 'How far the tips pull apart and the cloud tops flatten.' },
    cycles: { default: 1, min: 1, max: 3, about: 'Whole stretch and squeeze cycles in six seconds.' },
    billow: { default: 1, min: 0.62, max: 1.17, about: 'Height of the individual lobes above each shelf.' },
    drift: { default: 0.36, min: 0.1, max: 0.62, about: 'Sideways travel as the gust moves through each band.' },
  },
  variants: {
    cirrus: { about: 'Thin silvery streaks linger high above a calm scene.', colors: ['#bbdefa', '#7999c2', '#f3fcff'], speed: 0.65,
      params: { depth: 0.55, span: 3.55, billow: 0.65, squeeze: 0.2, spacing: 1.33 } },
    squall: { about: 'A quick succession of strong gusts bunches up four storm fronts.', colors: ['#7488aa', '#343864', '#c2d2ef'],
      params: { bands: 4, squeeze: 0.47, cycles: 2, drift: 0.61, billow: 1.16 } },
    afterglow: { about: 'Five terraced banks catch peach light from a setting sun.', colors: ['#ff977e', '#8d5387', '#ffe5a1'],
      params: { bands: 5, span: 2.6, spacing: 1.29, depth: 0.7, drift: 0.16 } },
    overcast: { about: 'Soft gray banks drift close and blur into one level ceiling for dull weather.', colors: ['#848a91', '#535860', '#aeb3ba'],
      speed: 0.75, edge: 1, glow: 0.7, opacity: 0.86,
      params: { bands: 3, spacing: 1.25, depth: 1.04, squeeze: 0.14, billow: 0.68, drift: 0.22 },
      parts: { highClouds: { offset: [0.12, -0.86] }, lowClouds: { offset: [-0.12, 0.86] } } },
  },
  build: banks(1),
  reduced: banks(0.14),
});
