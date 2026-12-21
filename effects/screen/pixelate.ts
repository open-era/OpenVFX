import { defineEffect, ease } from '../../core/index.ts';
import { pixelSample, pixelTint } from '../../shapes/pixelate.ts';

export default defineEffect({
  id: 'screen.pixelate',
  title: 'Pixelate',
  category: 'screen',
  use: 'Briefly drop the whole view to chunky pixels after a digital hit, then restore detail one block at a time.',
  find: {
    en: ['pixelate', 'pixelation', 'pixelated screen', 'mosaic filter', 'blocky resolution', 'low resolution effect', 'pixel blur'],
    zh: ['像素化', '全屏马赛克', '像素滤镜', '低分辨率', '方块模糊'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 1.2, extent: 4,
  kind: 'shimmer', objects: [], needs: ['scene-image'],
  params: {
    block: { default: 0.54, min: 0.22, max: 1.1, about: 'Height of the coarsest pixel in effect units.' },
    ratio: { default: 1, min: 0.55, max: 2, about: 'Pixel width relative to height; 1 makes square pixels.' },
    hold: { default: 0.26, min: 0.08, max: 0.45, about: 'Share of the play spent at the coarsest resolution.' },
    scatter: { default: 0.36, min: 0.04, max: 0.85, about: 'How far neighbouring blocks stagger their resolution changes.' },
    tint: { default: 0.24, min: 0.1, max: 0.68, about: 'Strength of the three-colour mosaic over the sampled image.' },
    contrast: { default: 0.44, min: 0.12, max: 0.9, about: 'Break broad patches of similar colour into individual flecks.' },
  },
  variants: {
    fine: { about: 'A short interruption with finely sampled pixels and crisp colour changes.', speed: 1.45, params: { block: 0.24, tint: 0.36, contrast: 0.72, hold: 0.16 } },
    chunky: { about: 'Large square blocks hold the view at very low resolution.', params: { block: 1.05, hold: 0.44, scatter: 0.11, contrast: 0.26 } },
    dataLoss: { about: 'Wide, strongly tinted blocks lose detail out of step.', params: { ratio: 1.92, tint: 0.53, scatter: 0.8, contrast: 0.78 }, colors: ['#52edee', '#372976', '#fd869d'] },
  },
  build(fx) {
    const { block, ratio, hold, scatter, tint, contrast } = fx.p as Record<'block' | 'ratio' | 'hold' | 'scatter' | 'tint' | 'contrast', number>;
    const k = Math.sqrt(fx.intensity);
    const phase = fx.rand.range(1, 24);
    const power = (u: number) => ease.smooth(Math.max(0, Math.min(1, u / 0.23, (0.95 - u) / (0.72 - hold))));
    const grid = { block: block * k, ratio, scatter, phase, power: fx.reduced ? 1 : power };
    fx.post(pixelSample, { name: 'pixels', fallback: 'none', p: grid, alpha: u => Math.min(1, 3 * power(u)) });
    // The main pixel colour and the scene sample form one part, even without a scene image.
    for (const [band, name, color] of [[0, 'shadows', 'secondary'], [1, 'pixels', 'primary'], [2, 'highlights', 'accent']] as const) {
      fx.post(pixelTint, {
        name, color, p: { ...grid, band, contrast },
        alpha: u => Math.min(0.88, tint * k * (fx.reduced ? 1.45 : 1)) * power(u),
      });
    }
    fx.sound('hit', { volume: 0.26, pitch: 1.45 });
  },
});
