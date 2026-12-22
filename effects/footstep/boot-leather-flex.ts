import { defineEffect, ease } from '../../core/index.ts';
import { bootLeather } from '../../shapes/boot-leather-flex.ts';

function smooth(t: number) {
  return ease.smooth(Math.max(0, Math.min(1, t)));
}

export default defineEffect({
  id: 'footstep.boot-leather-flex',
  title: 'Boot leather bulges then relaxes',
  category: 'footstep',
  use: 'Centre on the ankle when a planted foot pushes out the leather above the instep and the wrinkles settle back.',
  find: {
    en: ['boot leather bulges then relaxes', 'creases stretch across ankle', 'leather boot flex', 'boot upper swells and settles', 'wrinkled riding boot under pressure'],
    zh: ['皮靴鼓起后回落', '靴筒皮革拉伸', '脚踝处皮革褶皱', '靴面受压回弹'],
  },
  events: ['land'],
  timing: 'once', duration: 1.8, extent: 1.6, extentMax: 2.15,
  kind: 'deform', objects: ['upper', 'sole', 'trim'],
  params: {
    radius: { default: 1.6, min: 1.08, max: 2.15, about: 'Half-size of the boot drawing in world units.' },
    pressure: { default: 0.29, min: 0.12, max: 0.39, about: 'Outward travel of the leather at the front of the ankle.' },
    peak: { default: 0.36, min: 0.24, max: 0.5, about: 'Fraction of the play until the leather pulls taut.' },
    height: { default: 0.08, min: -0.04, max: 0.23, about: 'Height of the pressure point above the instep.' },
    folds: { default: 4, min: 2, max: 6, about: 'Number of creases gathered around the ankle.' },
    breadth: { default: 0.34, min: 0.28, max: 0.4, about: 'Half-width of the unstrained boot shaft.' },
    polish: { default: 0.7, min: 0.22, max: 1, about: 'Strength of reflected light on the stretched hide and toe.' },
  },
  variants: {
    saddle: { about: 'A broad saddle-brown work boot yields slowly under a heavy step.',
      colors: ['#be6630', '#522529', '#ffc276'], params: { breadth: 0.39, peak: 0.48, pressure: 0.37, polish: 0.42 } },
    patent: { about: 'A slim polished midnight boot shows two crisp creases high on the ankle.',
      colors: ['#42648d', '#141c3c', '#a9eaff'], params: { height: 0.2, folds: 2, breadth: 0.29, polish: 1, pressure: 0.19 } },
    softSuede: { about: 'Soft red suede bunches in many small folds close to the foot.',
      colors: ['#dc5054', '#641e42', '#ffd6a2'], params: { height: -0.03, folds: 6, peak: 0.26, polish: 0.24, radius: 1.3 } },
  },
  build(fx) {
    const { radius, pressure, peak, height, folds, breadth, polish } = fx.p as Record<
      'radius' | 'pressure' | 'peak' | 'height' | 'folds' | 'breadth' | 'polish', number>;
    const bias = fx.rand.range(-0.065, 0.065);
    const reach = radius * Math.sqrt(fx.intensity);
    const size = (u: number) => reach * smooth(u / 0.11) * smooth((0.97 - u) / 0.17);
    const load = (u: number) => smooth((u - 0.12) / (peak - 0.12)) * (1 - smooth((u - peak - 0.06) / (0.71 - peak)));
    const p = { breadth, height, polish, bias, folds: Math.round(folds),
      push: (u: number) => pressure * (fx.reduced ? 0.38 : 1) * load(u),
      pull: (u: number) => (fx.reduced ? 0.42 : 1) * load(u - 0.035) };
    const body = { size, dur: 1.8, glow: 0, facing: 'upright' as const };
    // Interleaved back-to-front slices give the boot solid 3D width while keeping sole, trim and front creases clean.
    for (const zf of [-0.14, -0.07, 0, 0.07, 0.14]) {
      fx.shape(bootLeather, { ...body, name: 'upper', pos: (u) => [0, 0, zf * size(u)], color: 'primary', color2: 'secondary', color3: 'accent', p: { ...p, part: 0 } });
      fx.shape(bootLeather, { ...body, name: 'sole', pos: (u) => [0, 0, (zf + 0.002) * size(u)], color: 'secondary', color2: 'primary', color3: 'accent', p: { ...p, part: 1 } });
      fx.shape(bootLeather, { ...body, name: 'trim', pos: (u) => [0, 0, (zf + 0.004) * size(u)], color: 'accent', color2: 'secondary', color3: 'primary', p: { ...p, part: 2 } });
    }
    fx.shape(bootLeather, { ...body, name: 'creases', pos: (u) => [0, 0, 0.156 * size(u)], color: 'primary', color2: 'secondary', color3: 'accent', p: { ...p, part: 3 } });
    fx.sound('hit', { at: 0.21, volume: 0.14, pitch: 0.65 });
  },
});
