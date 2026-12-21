import { defineEffect, ease } from '../../core/index.ts';
import { pixelSample, pixelTones } from '../../shapes/pixelation.ts';

export default defineEffect({
  id: 'screen.pixelation',
  title: 'Pixelation',
  category: 'screen',
  use: 'Play over the whole view on a digital hit to drop the scene to chunky pixels and bring it back into focus.',
  find: {
    en: ['pixelation', 'pixelate screen', 'pixelated view', 'mosaic filter', 'low resolution', 'pixelization', 'blocky screen effect'],
    zh: ['像素化', '画面像素化', '马赛克滤镜', '低分辨率', '像素方块'],
  },
  events: ['hit.heavy'],
  timing: 'once',
  duration: 1,
  extent: 4,
  kind: 'wash',
  objects: [],
  needs: ['scene-image'],
  params: {
    rows: { default: 16, min: 8, max: 42, about: 'Number of pixel rows at the coarsest resolution.' },
    aspect: { default: 1, min: 0.5, max: 2, about: 'Width of one pixel relative to its height.' },
    hold: { default: 0.18, min: 0.08, max: 0.55, about: 'Share of the pulse spent at the lowest resolution.' },
    tint: { default: 0.35, min: 0, max: 0.75, about: 'Colour strength of the mosaic, or 0 for none.' },
    grain: { default: 0.45, min: 0.12, max: 1, about: 'Variation between neighbouring pixel tones.' },
    density: { default: 0.11, min: 0.04, max: 0.35, about: 'Fraction of pixels that catch a second colour.' },
  },
  variants: {
    coarse: { about: 'Hold broad square pixels for a strong loss of detail.', params: { rows: 8, hold: 0.48, grain: 0.8 }, speed: 0.8 },
    handheld: { about: 'Use a fine grid and a green palette for a small retro display.', params: { rows: 36, tint: 0.58, grain: 0.24 }, colors: ['#8caf5c', '#274539', '#e4efa2'] },
    wide: { about: 'Drop into wide violet and cyan blocks for a brief signal error.', params: { aspect: 2, density: 0.34, hold: 0.1 }, speed: 1.4, colors: ['#8668ee', '#442975', '#60e7ed'] },
  },
  build(fx) {
    const { rows, aspect, hold, tint, grain, density } = fx.p as Record<'rows' | 'aspect' | 'hold' | 'tint' | 'grain' | 'density', number>;
    const phase = fx.rand.range(-0.4, 0.4);
    const peak = (0.92 - hold) * 0.38;
    const progress = (u: number) => Math.max(0, Math.min(1, u / peak, (0.92 - u) / (0.92 - peak - hold)));
    const strength = (u: number) => ease.smooth(progress(u));
    const weight = Math.sqrt(fx.intensity);
    const pitch = (u: number) => {
      // Avoid sub-pixel noise on small views while the last grid fades out.
      const levels = Math.max(1, Math.min(3, Math.floor(Math.log2(128 / rows))));
      const subdivisions = fx.reduced ? 1 : Math.round(levels * (1 - progress(u)));
      return weight / (rows * 2 ** subdivisions);
    };
    const grid = { pitch, aspect, phase };
    const palette = { color: 'primary', color2: 'secondary', color3: 'accent' } as const;
    fx.post(pixelSample, { name: 'pixels', ...palette, p: grid, alpha: strength, fallback: 'none' });
    // The same grid supplies the visible pixels even without a scene image.
    fx.post(pixelTones, {
      name: 'pixels', ...palette, p: { ...grid, grain }, alpha: u => strength(u) * tint * weight,
    });
    fx.post(pixelTones, {
      name: 'shadows', ...palette, p: { ...grid, grain, band: 1 }, alpha: u => strength(u) * tint * weight,
    });
    fx.post(pixelTones, {
      name: 'flecks', color: 'accent', color2: 'primary', color3: 'secondary',
      p: { ...grid, grain, density, band: 2 }, alpha: u => strength(u) ** 2 * 0.28 * weight,
    });
    fx.sound('sweep', { pitch: 0.8, volume: 0.25 });
  },
});
