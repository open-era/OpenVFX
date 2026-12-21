import { defineEffect, keys } from '../../core/index.ts';
import { vignetteExposure } from '../../shapes/vignette-flash.ts';

export default defineEffect({
  id: 'screen.vignette-flash',
  title: 'White flash with dark vignette',
  category: 'screen',
  use: 'Play over the whole view on a heavy hit to bleach the center while the edges fall into shadow.',
  find: {
    en: ['white screen flash dark vignette', 'white flash with dark edges', 'impact whiteout with shadowed corners', 'bright center soft black border'],
    zh: ['白色闪屏暗角', '中心闪白四周变暗', '受击白光暗边', '柔和黑边闪光'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 0.56, extent: 1, kind: 'wash', objects: [],
  params: {
    strength: { default: 0.94, min: 0.42, max: 1, about: 'Peak opacity of the white exposure.' },
    radius: { default: 0.72, min: 0.43, max: 0.79, about: 'Size of the opening as a share of the view.' },
    feather: { default: 0.48, min: 0.24, max: 0.72, about: 'Width of the soft roll from light to shadow.' },
    darkness: { default: 0.89, min: 0.44, max: 1, about: 'Density of the shadow at the outer edges.' },
    decay: { default: 0.46, min: 0.28, max: 0.54, about: 'Seconds until the vignette lifts completely.' },
    reflection: { default: 0.23, min: 0.08, max: 0.42, about: 'Strength of the inner afterimage as sight returns.' },
  },
  variants: {
    blink: { about: 'A wide, quick blink for a glancing blow.', speed: 1.3, params: { radius: 0.79, darkness: 0.54, decay: 0.29, reflection: 0.1 } },
    blackout: { about: 'A small opening with deep, lingering shadows for a knockout.', params: { radius: 0.43, darkness: 1, decay: 0.54, feather: 0.34 }, speed: 0.82 },
    iceGlare: { about: 'A cool blue afterimage spreads under the white glare of an ice strike.', parts: { afterimage: { colors: ['#efffff', '#84eaff', '#4279ed'] } }, params: { reflection: 0.42, feather: 0.69, strength: 0.67 } },
  },
  build(fx) {
    const { strength, radius, feather, darkness, decay, reflection } = fx.p as Record<'strength' | 'radius' | 'feather' | 'darkness' | 'decay' | 'reflection', number>;
    const calm = fx.reduced;
    const k = Math.sqrt(fx.intensity);
    const x = (fx.rand.next() - 0.5) * 0.13;
    const y = (fx.rand.next() - 0.5) * 0.1;
    const aperture = { x, y, feather, radius };
    if (!calm) {
      const tinted = fx.recoloured('flash');
      fx.post(vignetteExposure, {
        name: 'flash', flash: true, dur: 0.19,
        color: tinted ? 'primary' : 'light', color2: tinted ? 'secondary' : 'light', color3: tinted ? 'accent' : 'core',
        alpha: keys([0, 0], [0.16, Math.min(1, strength * k)], [0.34, Math.min(1, strength * k)], [1, 0]),
        p: { ...aperture, layer: 0, bleach: tinted ? 0 : 1, exposure: fx.look.backdrop === 'light' ? 1.95 : 1 },
      });
    }
    const rise = calm ? 0.36 : 0.03 / decay;
    const weight = Math.min(1, darkness * k) * (calm ? 0.55 : 1);
    const echo = Math.min(0.5, reflection * k);
    fx.post(vignetteExposure, {
      name: 'afterimage', dur: decay * 0.88, color: 'primary', color2: 'accent', color3: 'secondary',
      alpha: keys([0, 0], [calm ? 0.42 : 0.36, echo], [0.62, echo * 0.42], [1, 0]),
      p: { ...aperture, layer: 1, radius: u => radius + (calm ? 0 : 0.16 * u) },
    });
    fx.post(vignetteExposure, {
      name: 'shadow', dur: decay, color: 'primary', color2: 'secondary', color3: 'accent',
      alpha: keys([0, 0], [rise, weight], [0.48, weight * 0.66], [0.8, weight * 0.12], [1, 0]),
      p: { ...aperture, layer: 2, depth: fx.recoloured('shadow', true) ? 1 : fx.recoloured() ? 0.46 : 0.085,
        radius: u => radius + (calm ? 0 : 0.24 * u * u) },
    });
    fx.sound('hit', { volume: 0.55 });
  },
});
