import { defineEffect, ease } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { pineShade } from '../../shapes/pine-shade.ts';

type Controls = 'radius' | 'trees' | 'height' | 'width' | 'depth' | 'travel' | 'grain' | 'clearing';

function paint(fx: Fx<Controls>, calm: boolean) {
  const { radius, trees, height, width, depth, travel, grain, clearing } = fx.p;
  const span = radius * Math.sqrt(fx.intensity);
  const smooth = (t: number) => ease.smooth(Math.max(0, Math.min(1, t)));
  const size = (u: number) => span * smooth(u / 0.14) * smooth((0.97 - u) / 0.2);
  const seed = fx.rand.range(1, 12);
  const drift = (u: number) => 0.04 + (calm ? 0.24 : travel) * (smooth(u / 0.81) - 0.53);
  const breakup = (u: number) => smooth((u - clearing) / (0.92 - clearing));
  // Upright depth ranks: meadow backdrop, far conifers, and near conifers, each with flush shade and sunbreaks.
  const ranks = [
    { rank: 3, z: -0.16, layers: [[0, 'meadow', 0], [2, 'shadow', 0.015], [3, 'sunbreaks', 0.025]] },
    { rank: 1, z: -0.04, layers: [[1, 'pines', 0], [2, 'shadow', 0.015], [3, 'sunbreaks', 0.025]] },
    { rank: 2, z: 0.14, layers: [[1, 'pines', 0], [2, 'shadow', 0.015], [3, 'sunbreaks', 0.025]] },
  ] as const;
  for (const { rank, z, layers } of ranks) {
    for (const [layer, name, dz] of layers) {
      fx.shape(pineShade, {
        name, size, dur: fx.duration, glow: 0,
        pos: [0, 0, z + dz], facing: 'upright',
        color: name === 'sunbreaks' ? 'accent' : 'primary',
        color2: name === 'sunbreaks' ? 'core' : 'secondary', color3: 'accent',
        p: { layer, rank, seed, trees: Math.round(trees), height, width, depth, grain, drift, breakup,
          tint: fx.recoloured(name) ? 0.65 : 0.33 },
      });
    }
  }
  fx.sound('whoosh', { at: 0.38, pitch: 0.58, volume: 0.14 });
}

export default defineEffect({
  id: 'shadow.cloud-through-pines',
  title: 'Cloud shadow dissolving into trees',
  category: 'shadow', kind: 'shadow', objects: ['meadow', 'pines'],
  use: 'Centre on a forest clearing as a cloud shadow sweeps uphill and breaks into dappled sunlight among the pines.',
  find: {
    en: ['cloud shadow dissolving into trees', 'passing cloud over pine forest', 'dappled shade on treetops', 'sunlight returning to woodland'],
    zh: ['云影消散在树林里', '云影掠过松林', '斑驳树影', '林间阳光重现'],
  },
  events: ['weather.thunder'], timing: 'once', duration: 4,
  extent: 3.1, extentMax: 4.5,
  params: {
    radius: { default: 3.1, min: 1.8, max: 4.5, about: 'Half the span of the woodland patch.' },
    trees: { default: 5, min: 3, max: 8, about: 'Number of pines along the front of the grove.' },
    height: { default: 1, min: 0.7, max: 1.25, about: 'Height of the crowns above the clearing.' },
    width: { default: 1, min: 0.65, max: 1.38, about: 'Spread of the cloud along its path.' },
    depth: { default: 1, min: 0.68, max: 1.45, about: 'How far the shade reaches up the trees.' },
    travel: { default: 1.15, min: 0.55, max: 1.55, about: 'Distance the shadow crosses before it disperses.' },
    grain: { default: 1, min: 0.45, max: 1.75, about: 'Fineness of the gaps in the breaking shadow.' },
    clearing: { default: 0.32, min: 0.17, max: 0.48, about: 'Fraction of the pass before sunlight starts breaking through.' },
  },
  variants: {
    highland: { about: 'A low bank of mist briefly shades a sparse stand of tall evergreens.',
      colors: ['#469781', '#173755', '#c0de8b'], params: { trees: 3, height: 1.22, depth: 0.74, clearing: 0.22 } },
    dusk: { about: 'A broad slow shadow lingers over a crowded violet wood at dusk.',
      colors: ['#996cba', '#392e66', '#ffbc75'], speed: 0.72, params: { trees: 8, width: 1.32, clearing: 0.47, grain: 0.6 } },
    sunshower: { about: 'Quick fine gaps open in a narrow shadow over bright spring grass.',
      colors: ['#6db846', '#185466', '#ffed91'], speed: 1.36, params: { width: 0.7, grain: 1.65, height: 0.8, travel: 1.48 } },
  },
  build(fx) { paint(fx, false); },
  reduced(fx) { paint(fx, true); },
});
