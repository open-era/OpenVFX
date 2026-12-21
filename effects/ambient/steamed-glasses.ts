import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { spectacleDew, spectacleFrame, spectacleGlint } from '../../shapes/steamed-glasses.ts';

export default defineEffect({
  id: 'ambient.steamed-glasses',
  title: 'Steam fogging up glasses',
  category: 'ambient',
  use: 'Place at the bridge of a pair of spectacles when hot breath clouds both lenses and beads of moisture form.',
  find: {
    en: ['steam fogging up glasses lenses', 'fogged spectacles', 'breath mist on eyeglasses', 'condensation on both lenses'],
    zh: ['眼镜起雾', '热气蒙住两片镜片', '呼气使眼镜凝结水珠'],
  },
  events: ['ui.ready'],
  timing: 'once', duration: 2.8, extent: 2.2, extentMax: 2.6,
  kind: 'creep', objects: ['frames'],
  params: {
    radius: { default: 2.12, min: 1.62, max: 2.55, about: 'Half span of the glasses and the breath beneath them.' },
    height: { default: 0.305, min: 0.228, max: 0.365, about: 'Lens height as a fraction of the span.' },
    curve: { default: 2.55, min: 1.95, max: 4.2, about: 'Lens profile from round to softly squared.' },
    rim: { default: 0.029, min: 0.018, max: 0.046, about: 'Eyewire and nose bridge thickness.' },
    buildup: { default: 0.37, min: 0.22, max: 0.51, about: 'Fraction of the play spent steaming over.' },
    coverage: { default: 0.97, min: 0.61, max: 1.12, about: 'How far the condensation reaches into the upper corners.' },
    grain: { default: 10, min: 6, max: 16, about: 'Spacing of condensation beads, with more fine beads at high values.' },
    count: { default: 18, min: 7, max: 30, about: 'Puffs of warm breath rising toward each lens.' },
  },
  variants: {
    readers: { about: 'A quick breath clouds the bottom of narrow reading glasses.', speed: 1.35, params: { height: 0.23, curve: 3.85, coverage: 0.68, count: 9 } },
    winter: { about: 'Dense frost on round wire rims clears slowly in the cold.', speed: 0.78, colors: ['#8bdcef', '#315b86', '#cef5ff'], params: { curve: 2, height: 0.36, rim: 0.019, grain: 15, count: 27 } },
    kitchen: { about: 'A sudden warm cloud coats chunky frames with large drops.', colors: ['#f1a771', '#743949', '#ffe4a3'], params: { rim: 0.044, curve: 3.2, buildup: 0.23, grain: 6, coverage: 1.1 } },
    resteam: { about: 'A slow, even haze creeps back over clean lenses as warm breath returns after a wipe.', colors: ['#d8e8f4', '#6f9bbf', '#f4fbff'], speed: 0.9, params: { radius: 2.4, buildup: 0.51, coverage: 1.12, grain: 12, count: 24 } },
  },
  build(fx) {
    const { radius, height, curve, rim, buildup, coverage, grain, count } = fx.p as Record<
      'radius' | 'height' | 'curve' | 'rim' | 'buildup' | 'coverage' | 'grain' | 'count', number>;
    const salt = fx.rand.next();
    const span = radius * Math.sqrt(fx.intensity);
    const size = (u: number) => span * ease.outCubic(clamp01(u / 0.13)) * ease.smooth(clamp01((0.97 - u) / 0.16));
    const wet = (u: number) => coverage * ease.smooth(clamp01((u - 0.085) / buildup))
      * ease.smooth(clamp01((0.84 - u) / 0.27));

    // Two cones of warm air approach the glasses from below and behind the bridge.
    for (const side of [-1, 1]) {
      fx.field({
        name: 'breath', sprite: 'puff', count: count * fx.intensity, at: fx.duration * 0.04,
        from3d: { shape: 'cone', at: [side * 0.17 * span, -0.54 * span, -0.19 * span], r: span * 0.145, h: span * 0.18 },
        dir: Math.PI / 2 - side * 0.44, tilt: 0.32, spread: 0.56,
        emit: fx.duration * buildup * 0.87, life: [0.59, 0.93], speed: [0.35 * span, 0.69 * span],
        gravity: -0.86 * span, drag: 0.7, flow: { strength: 0.055 * span, scale: 2, scroll: 1.5, z: 0.1 * span },
        size: [0.105 * span, 0.186 * span], sizeOver: u => 0.5 + 0.9 * u,
        alphaOver: u => (0.68 - 0.32 * fx.look.solid) * Math.sin(Math.PI * u), color: ['secondary', 'primary', 'accent'], glow: 0,
      });
    }
    fx.shape(spectacleDew, { name: 'condensation', size, color: 'primary', color2: 'accent', color3: 'core',
      p: { height, curve, rim, salt, wet, grain }, glow: 0 });
    fx.shape(spectacleGlint, { name: 'reflections', size, color: 'primary', color2: 'core',
      p: { height, curve, shine: u => 0.22 - 0.14 * ease.smooth(u) + 0.04 * salt }, glow: 0 });
    fx.shape(spectacleFrame, { name: 'frames', size, color: 'secondary', color2: 'primary', color3: 'core',
      p: { height, curve, rim }, glow: 0 });
    fx.sound('whoosh', { at: 0.1, pitch: 0.84, volume: 0.23 });
  },
});
