import { defineEffect } from '../../core/index.ts';
import { blockFacets, blockFibres, blockKey, blockPlates } from '../../shapes/woodblock-print.ts';

export default defineEffect({
  id: 'screen.woodblock-print', title: 'Woodblock print flat color filter', category: 'screen',
  kind: 'wash', objects: [], needs: ['scene-image'],
  use: 'Hold over the screen for a printed memory: short cuts flatten the scene into patches, with three tinted plates and carved grain even on hosts without a scene image.',
  find: {
    en: ['woodblock print flat color filter', 'woodcut screen wash', 'ukiyo-e print filter', 'carved wood grain', 'flat colour relief print', 'offset ink plates'],
    zh: ['木版画平涂滤镜', '浮世绘滤镜', '木刻版画', '套色木版画', '木纹印刷'],
  },
  events: ['debuff.sleep'],
  timing: 'sustained', duration: 2, attack: 0.32, release: 0.46, extent: 1,
  params: {
    pressure: { default: 0.42, min: 0.18, max: 0.76, about: 'Opacity of the three flat spot inks at the edge of the print.' },
    bands: { default: 4.5, min: 2.6, max: 8, about: 'Number of carved colour bands per half screen height.' },
    cut: { default: 0.021, min: 0.009, max: 0.048, about: 'Height of a flat scene sample and spacing of paper fibres in half screen heights.' },
    tilt: { default: 0.07, min: -0.42, max: 0.42, about: 'Slope of the grain and the carved scene samples.' },
    width: { default: 0.013, min: 0.006, max: 0.032, about: 'Thickness of the key block lines in half screen heights.' },
    slip: { default: 0.014, min: -0.05, max: 0.055, about: 'Diagonal misregistration of the colour plates against the key block.' },
    margin: { default: 0.05, min: 0.018, max: 0.18, about: 'Inset of the double border in half screen heights.' },
    grain: { default: 0.55, min: 0.14, max: 0.95, about: 'Strength of the uninked slivers along the wood grain.' },
  },
  variants: {
    indigo: { about: 'Fine indigo cuts on a pale blue print with a broad margin.', colors: ['#569da9', '#142d55', '#d0e6d6'], params: { margin: 0.135, width: 0.007, bands: 6.5, cut: 0.012 } },
    vermilion: { about: 'Bold red blocks with a visibly offset dark key for a victory print.', colors: ['#db482a', '#40232c', '#ffbf64'], params: { pressure: 0.62, bands: 3.1, width: 0.025, slip: 0.05, tilt: -0.25 } },
    dryProof: { about: 'A faint first impression with coarse ridges and conspicuous paper flecks.', params: { cut: 0.044, tilt: 0.36, grain: 0.92, pressure: 0.24, bands: 7.5, slip: -0.037 } },
  },
  build(fx) {
    const { pressure, bands, cut, tilt, width, slip, margin, grain } = fx.p as Record<
      'pressure' | 'bands' | 'cut' | 'tilt' | 'width' | 'slip' | 'margin' | 'grain', number>;
    const phase = fx.rand.angle();
    const knot = 0.72 * Math.cos(fx.rand.angle());
    const block = { phase, knot, tilt, bands };
    const amount = Math.sqrt(fx.intensity);
    fx.post(blockFacets, { name: 'cuts', p: { phase, cut: cut * amount, tilt }, fallback: 'none' });
    fx.post(blockPlates, { name: 'pigment', color: 'primary', color2: 'secondary', color3: 'accent',
      alpha: Math.min(0.85, pressure * amount), p: { ...block, slip } });
    fx.post(blockFibres, { name: 'cuts', color: 'core', color2: 'accent',
      alpha: Math.min(1, grain * amount), p: { ...block, cut: cut * amount } });
    fx.post(blockKey, { name: 'outlines', color: 'secondary', color2: 'primary',
      alpha: Math.min(1, 0.81 * amount), p: { ...block, width, margin } });
    fx.sound('sweep', { volume: 0.28, pitch: 0.78 });
  },
});
