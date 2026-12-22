import { defineEffect, keys } from '../../core/index.ts';
import { rainbowBand } from '../../shapes/rainbow-band.ts';

type Builder = Parameters<Parameters<typeof defineEffect>[0]['build']>[0];

function spectrum(fx: Builder, calm: boolean) {
  const { radius, width, span, softness, polish, twist, spacing } = fx.p as Record<'radius' | 'width' | 'span' | 'softness' | 'polish' | 'twist' | 'spacing', number>;
  const size = (radius + width * 0.5 + softness * 1.4) * Math.sqrt(fx.intensity);
  const unit = 1 / (radius + width * 0.5 + softness * 1.4);
  const phase = (u: number) => calm || span <= 0.56 ? 0 : u;
  const filamentZ = 0.088 + (fx.rand.next() - 0.5) * 0.016;
  const common = {
    radius: radius * unit, width: width * unit, span, phase,
    softness: softness * unit, polish, drift: twist, spacing: spacing * unit,
  };
  const close = { size: keys([0, 1], [0.18, 0.94], [0.47, 0.44], [0.71, 0]) };
  const emit = (layer: number, name: string, zf: number) => {
    const soft = layer === 0 && fx.look.solid === 0;
    fx.shape(rainbowBand, {
      name, size, dur: 4, facing: 'upright', pos: [0, 0, zf * size],
      color: 'primary', color2: 'secondary', color3: 'accent',
      glow: soft ? 0.8 : 0.08, alpha: soft ? 0.48 : 1,
      p: { ...common, layer, palette: fx.recoloured(name) ? 1 : 0 },
      close,
    });
  };
  // Back aura halo, five tight spectrum slices for real torus-like band thickness, and a proud inner filament echo.
  emit(0, 'aura', -0.078);
  for (const zf of [-0.056, -0.028, 0, 0.028, 0.056]) emit(1, 'spectrum', zf);
  emit(2, 'filament', filamentZ);
  fx.sound('chime' as Parameters<typeof fx.sound>[0], {});
}

export default defineEffect({
  id: 'light.rainbow-ring-shift',
  title: 'Rainbow Ring Shift',
  category: 'light',
  use: 'Center this loop on a selection or reward to glide a continuous rainbow around its outline.',
  find: {
    en: ['smooth rainbow ring shift', 'cycling hue circle', 'prismatic ring', 'rotating spectrum', 'color wheel halo'],
    zh: ['彩虹光环渐变', '流动七彩圆环', '循环变色光圈', '彩虹色轮'],
  },
  events: ['ui.select'],
  timing: 'loop', duration: 4, release: 0.48,
  extent: 1.72, extentMax: 2.5,
  kind: 'orbit', objects: [],
  params: {
    radius: { default: 1.16, min: 0.78, max: 1.58, about: 'Radius to the middle of the band.' },
    width: { default: 0.24, min: 0.13, max: 0.46, about: 'Thickness of the spectrum ribbon.' },
    span: { default: 1, min: 0.45, max: 1, about: 'Fraction of a circle, opening below into a rainbow arch near half a turn.' },
    softness: { default: 0.28, min: 0.13, max: 0.45, about: 'Reach of the light beyond the coloured edges.' },
    polish: { default: 0.54, min: 0.1, max: 1, about: 'Strength of the moving sheen and weight of the inner line.' },
    twist: { default: 0.06, min: -0.18, max: 0.24, about: 'Hue offset in turns from the outer edge to the inner edge.' },
    spacing: { default: 0.078, min: 0.04, max: 0.17, about: 'Distance from the inner edge to the fine echo of the ring.' },
  },
  variants: {
    rainbow: { about: 'A standalone semicircular rainbow with red outside and violet inside for a clearing sky.',
      params: { span: 0.5, width: 0.44, radius: 1.29, softness: 0.17, polish: 0.22 }, parts: { filament: { off: true } } },
    opal: { about: 'A wide, slowly flowing pearl band for a rare treasure.',
      colors: ['#64ebda', '#bd95ff', '#ffb7ae'], speed: 0.55, params: { width: 0.4, polish: 0.95, twist: -0.16 } },
    comet: { about: 'A narrow open arc with a bright detached filament for a charging indicator.',
      params: { span: 0.76, width: 0.14, spacing: 0.14, twist: 0.2 }, speed: 1.6 },
  },
  build(fx) { spectrum(fx, false); },
  reduced(fx) { spectrum(fx, true); },
});
