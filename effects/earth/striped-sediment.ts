import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { sedimentBank } from '../../shapes/earth-striped-sediment.ts';

export default defineEffect({
  id: 'earth.striped-sediment',
  title: 'Striped sediment filling inward',
  category: 'earth',
  kind: 'creep',
  objects: [],
  use: 'Play at ground level as receding water leaves striped patches of silt that close from their margins to the centre.',
  find: {
    en: ['striped sediment patches filling inward', 'banded silt deposits', 'sand bars filling from the edges', 'mineral stripes on a drying riverbed', 'inward accretion of mud'],
    zh: ['条纹沉积物从边缘向内填满', '泥沙沉积斑块', '河床淤泥层纹', '向中心聚拢的沙洲'],
  },
  events: ['land'],
  timing: 'once',
  duration: 3.2,
  extent: 2.15,
  extentMax: 3.1,
  elemental: true,
  params: {
    radius: { default: 1, min: 0.7, max: 1.3, about: 'Size of the deposit field relative to the riverbed.' },
    spacing: { default: 1, min: 0.89, max: 1.22, about: 'Separation between the three banks.' },
    breadth: { default: 1, min: 0.7, max: 1.13, about: 'Width of the shoals across the current.' },
    stripes: { default: 3.1, min: 1.8, max: 5.4, about: 'Number of mineral bands per unit of bank width.' },
    roughness: { default: 1, min: 0.36, max: 1.26, about: 'Depth of the scallops cut into each bank.' },
    grit: { default: 28, min: 13, max: 42, about: 'Number of grain cells along a patch radius.' },
    rim: { default: 0.068, min: 0.03, max: 0.14, about: 'Thickness of the freshly deposited inner lip.' },
    fillTime: { default: 1.8, min: 1.1, max: 2.04, about: 'Seconds for the largest hollow to fill with silt.' },
  },
  variants: {
    sandstone: {
      about: 'Ochre sand settles in broad sweeping stripes on a dry wash.',
      colors: ['#d88a45', '#843b25', '#ffdb8d'],
      params: { stripes: 2.4, roughness: 0.64, breadth: 1.1, grit: 17 },
    },
    saltPan: {
      about: 'Fine white mineral crust slowly seals the turquoise shallows.',
      colors: ['#b6e6db', '#377b81', '#fff5db'],
      params: { stripes: 4.8, rim: 0.13, spacing: 1.18, fillTime: 2 }, speed: 0.81,
    },
    ironSilt: {
      about: 'Jagged rust-red streaks quickly pack into narrow gravel banks.',
      colors: ['#ab452c', '#473042', '#ef9b58'],
      params: { breadth: 0.73, fillTime: 1.16, roughness: 1.24, grit: 14, rim: 0.038 },
    },
  },
  build(fx) {
    const { radius, spacing, breadth, stripes, roughness, grit, rim, fillTime } = fx.p as
      Record<'radius' | 'spacing' | 'breadth' | 'stripes' | 'roughness' | 'grit' | 'rim' | 'fillTime', number>;
    const scale = radius * Math.sqrt(fx.intensity);
    // Right and away on the floor. The smaller bars close first, in the lee of the main one.
    const banks = [
      ['mainBank', -0.57, 0.19, 1.37, 1.04, -0.43, 0, 1],
      ['upperShoal', 1.01, 0.79, 0.94, 0.65, 0.54, 0.19, 0.77],
      ['lowerShoal', 0.68, -0.91, 1.06, 0.68, 0.38, 0.34, 0.8],
    ] as const;
    for (const [name, x, y, w, h, turn, at, rate] of banks) {
      const dur = 3.1 - at;
      const phase = fx.rand.next() * 6.28;
      const angle = turn + 0.18 * (fx.rand.next() - 0.5);
      const washStart = 2.08 + 0.27 * rate + 0.34 * at;
      const wash = (u: number) => ease.smooth(clamp01((at + u * dur - washStart) / (2.94 + at * 0.32 - washStart)));
      const size = (u: number) => scale * (1 - ease.inCubic(wash(u)));
      fx.shape(sedimentBank, {
        name, space: 'ground', at, dur, rot: angle,
        pos: [x * spacing * scale, y * spacing * scale],
        size: [u => size(u) * w, u => size(u) * h * breadth],
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
        p: {
          phase, strata: stripes * rate, cut: roughness, grit: grit * rate, lip: rim,
          fillIn: u => {
            const t = clamp01(u * dur / (rate * fillTime));
            return 0.96 * (t * 0.9 + ease.smooth(t) * 0.1) - 0.01;
          },
          wash,
        },
      });
    }
    fx.sound('hit', { at: fillTime, volume: 0.15, pitch: 0.62 });
  },
});
