import { defineEffect, keys } from '../../core/index.ts';
import { sinkingLens, sinkingMist } from '../../shapes/sinking-ripple-blur.ts';

export default defineEffect({
  id: 'screen.sinking-ripple-blur',
  title: 'Sinking ripple blur',
  category: 'screen',
  use: 'Play across the view as a spell clouds vision in a rippling band that sinks from top to bottom and clears behind itself.',
  find: {
    en: ['rippling blur sinking down screen', 'descending wave of defocus', 'downward blur sweep', 'wavy distortion band', 'underwater vision ripple'],
    zh: ['波纹模糊向下沉', '屏幕模糊波从上往下扫过', '下沉水波失焦', '波浪形扭曲带'],
  },
  events: ['hit.heavy'],
  needs: ['scene-image'],
  timing: 'once', duration: 1.5, extent: 1,
  elemental: true, kind: 'shimmer', objects: [],
  params: {
    height: { default: 0.32, min: 0.16, max: 0.48, about: 'Fraction of the screen height covered by the soft band.' },
    waves: { default: 1.9, min: 0.75, max: 3.1, about: 'Number of broad undulations across the screen.' },
    swell: { default: 0.13, min: 0.035, max: 0.18, about: 'Vertical excursion of the ripples in half-screen heights.' },
    drift: { default: 0.72, min: 0.15, max: 1.45, about: 'Sideways wave cycles during the descent.' },
    strength: { default: 1, min: 0.45, max: 1.65, about: 'Spread of the optical blur and density of its mist.' },
    wake: { default: 0.85, min: 0, max: 1.5, about: 'Visibility of the trailing ripples, 0 for none.' },
  },
  variants: {
    undertow: { about: 'A slow, rolling blue swell for a plunge into deep water.', speed: 0.72,
      colors: ['#39c4cd', '#16467e', '#b6fff9'], params: { waves: 0.95, height: 0.46, swell: 0.18, strength: 1.35 } },
    scan: { about: 'A narrow fast scan with fine corrugations and no lingering wake.', speed: 1.4,
      colors: ['#9dffcd', '#288975', '#defba1'], params: { height: 0.17, swell: 0.04, waves: 3.1, wake: 0 } },
    fever: { about: 'A hot double ripple with a strong trailing echo for dizzy spells.',
      colors: ['#ff8365', '#95235c', '#ffd87d'], params: { drift: 1.37, waves: 2.7, strength: 1.48, wake: 1.45 } },
    backwash: { about: 'A cool teal water tint whose broad ripples roll back up the screen for a rewind.',
      colors: ['#48e6d0', '#0d4a5e', '#e0fff7'], reverse: true,
      params: { height: 0.48, waves: 2.35, swell: 0.18, drift: 1.25, strength: 1.3, wake: 1.35 } },
  },
  build(fx) {
    const { height, waves, swell, drift, strength, wake } = fx.p as Record<'height' | 'waves' | 'swell' | 'drift' | 'strength' | 'wake', number>;
    const calm = fx.reduced;
    const phase = fx.rand.range(0, 2 * Math.PI);
    const weight = Math.sqrt(fx.intensity);
    const fade = calm ? keys([0, 0], [0.36, 0.63], [0.56, 0.63], [0.95, 0])
      : keys([0, 0], [0.14, 1], [0.79, 1], [0.96, 0]);
    const p = {
      height, waves, phase, strength: strength * weight, swell: calm ? swell * 0.5 : swell,
      travel: (u: number) => u * drift * (calm ? 0.4 : Math.PI * 2),
      center: (u: number) => (calm ? 0.07 : 1.36) * (1 - 2 * u) - 0.06 * Math.sin(Math.PI * u),
    };
    if (!calm) fx.post(sinkingLens, { name: 'blur', fallback: 'none', alpha: fade, p });
    fx.post(sinkingMist, { name: 'blur', color: 'primary', color2: 'secondary', alpha: fade, p: { ...p, strip: 0 } });
    fx.post(sinkingMist, { name: 'crest', color: 'primary', color2: 'accent',
      alpha: u => weight * fade(u), p: { ...p, strip: 1 } });
    fx.post(sinkingMist, { name: 'wake', color: 'accent', color2: 'secondary',
      alpha: u => wake * weight * fade(u), p: { ...p, strip: 2 } });
    fx.sound('sweep', { at: 0.1, pitch: 0.77, volume: 0.36 });
  },
});
