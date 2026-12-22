import { clamp01, defineEffect, ease, type Fx } from '../../core/index.ts';
import { watercolorFront } from '../../shapes/liquid-watercolor-sweep.ts';

type Knob = 'radius' | 'span' | 'bend' | 'line' | 'tooth' | 'spacing' | 'soak' | 'lean';

function build(fx: Fx<Knob>) {
  const { radius, span, bend, line, tooth, spacing, soak, lean } = fx.p as Record<Knob, number>;
  const size = radius * Math.sqrt(fx.intensity);
  const phase = fx.rand.range(0, 12);
  const calm = fx.reduced;
  const passes = [
    ['firstWash', 'secondary', 'accent', 'primary'],
    ['backrun', 'primary', 'secondary', 'accent'],
    ['lastEdge', 'accent', 'primary', 'secondary'],
  ] as const;
  // Each wet pass catches in a different fold, but all three follow the same paper grain.
  const dur = fx.duration - 2 * spacing;
  for (let i = 0; i < passes.length; i++) {
    const [name, color, color2, color3] = passes[i]!;
    const skew = fx.rand.range(-0.105, 0.105);
    fx.shape(watercolorFront, {
      name, color, color2, color3, space: 'ground', size, at: i * spacing, dur, glow: 0,
      alpha: u => ease.smooth(clamp01((1 - u) / 0.1)),
      p: {
        phase: phase + i * 2.7, lean: lean + skew, tooth, bend, line,
        span: span * (1 - i * 0.16), soak: soak * (1 - i * 0.2),
        front: u => {
          const travel = 0.7 * u + 0.3 * ease.smooth(u);
          return calm ? 0.36 - i * 0.26 + 0.33 * travel : -0.89 + (1.81 + span * (1 - i * 0.16)) * travel;
        },
        wet: u => ease.smooth(clamp01(u / (calm ? 0.28 : 0.13))) * ease.smooth(clamp01((1 - u) / 0.25)),
      },
    });
  }
  fx.sound('drip', { at: 0.06, volume: 0.35, pitch: 0.87 });
}

export default defineEffect({
  id: 'liquid.watercolor-sweep', title: 'Watercolor stain sweep', category: 'liquid',
  use: 'Center on a painted surface to sweep three pooling watercolor outlines across it from left to right.',
  find: {
    en: ['watercolor stain outlines sweeping across', 'watercolour tide lines', 'wet paint edge sweep', 'moving pigment backruns'],
    zh: ['水彩水渍轮廓扫过', '水彩颜料晕染', '水痕横扫纸面'],
  },
  kind: 'sweep', objects: [], events: ['water.splash'], timing: 'once', duration: 2.4,
  extent: 2.5, extentMax: 3.6,
  params: {
    radius: { default: 2.5, min: 1.4, max: 3.6, about: 'Half-size of the patch of wet paper.' },
    span: { default: 0.58, min: 0.32, max: 0.88, about: 'Width of wet pigment following the leading edge.' },
    bend: { default: 0.24, min: 0.08, max: 0.39, about: 'Depth of the scallops along each passing stain.' },
    line: { default: 0.043, min: 0.023, max: 0.078, about: 'Thickness of pigment deposited at the edge.' },
    tooth: { default: 1, min: 0.2, max: 2, about: 'Amount of fraying as paper fibres wick up paint.' },
    spacing: { default: 0.29, min: 0.16, max: 0.46, about: 'Seconds between successive watercolor passes.' },
    soak: { default: 0.9, min: 0.32, max: 1.4, about: 'Strength of the wash between the tide lines.' },
    lean: { default: 0.19, min: -0.52, max: 0.58, about: 'Slant of the moving front across the surface.' },
  },
  variants: {
    dryBrush: { about: 'Narrow ragged lines leave flecks of dry paper visible.', params: { tooth: 2, soak: 0.35, span: 0.33, bend: 0.34, line: 0.028 } },
    flood: { about: 'Broad overlapping blue washes pool behind a heavy edge.', colors: ['#2e97b5', '#204687', '#6dd1bd'], params: { span: 0.86, spacing: 0.19, soak: 1.35, line: 0.07 } },
    sepia: { about: 'Slow angled strokes leave a fine tea stain on a map.', colors: ['#bc743b', '#702f24', '#eca653'], speed: 0.78, params: { lean: -0.48, bend: 0.13, spacing: 0.41, line: 0.032 } },
    cloudBleed: { about: 'Soft blue washes fray at their edges and bleed together into cloudlike blooms.', colors: ['#62aee8', '#2762ad', '#d8edfc'], speed: 0.86, params: { radius: 2.9, span: 0.74, bend: 0.36, line: 0.024, tooth: 1.75, soak: 1.3, spacing: 0.2, lean: 0.13 } },
  },
  build, reduced: build,
});
