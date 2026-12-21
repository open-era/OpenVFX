import { defineEffect, ease } from '../../core/index.ts';
import { strawEffigy } from '../../shapes/straw-effigy.ts';
import { disc } from '../../shapes/basic.ts';

export default defineEffect({
  id: 'shadow.straw-figure', category: 'shadow', title: 'Straw figure with a hazy shadow',
  use: 'Play at the feet of a summoned straw decoy as its shadow stretches across the floor and it sheds loose stalks.',
  find: {
    en: ['straw figure hazy shadow', 'straw doll casting a blurry shadow', 'scarecrow shadow', 'bound hay effigy', 'straw decoy'],
    zh: ['稻草人朦胧的影子', '草人投影', '稻草替身', '模糊的草偶阴影'],
  },
  kind: 'shadow', objects: ['figure'], events: ['spawn'],
  timing: 'once', duration: 2.4, center: [0.35, 0.32], extent: 2.22, extentMax: 3.08,
  params: {
    height: { default: 1.36, min: 1.08, max: 1.62, about: 'Half-height of the standing bundle and scale of its footprint.' },
    span: { default: 0.72, min: 0.56, max: 0.8, about: 'Reach of the bound arms on either side.' },
    tuft: { default: 0.13, min: 0.065, max: 0.18, about: 'Flare and unevenness of the loose straw ends.' },
    reach: { default: 0.64, min: 0.35, max: 0.89, about: 'Length of the shadow along the floor relative to the figure.' },
    blur: { default: 0.15, min: 0.06, max: 0.26, about: 'Softness of the shadow away from the feet.' },
    sway: { default: 0.074, min: 0.02, max: 0.12, about: 'Sideways bend of the doll in the breeze.' },
    settle: { default: 0.23, min: 0.13, max: 0.37, about: 'Fraction of the play before the figure stands upright.' },
    count: { default: 19, min: 7, max: 35, about: 'Number of broken stalks carried off the shoulders.' },
  },
  variants: {
    harvest: { about: 'A stout golden harvest doll with heavy tufts in low sunlight.', colors: ['#edb447', '#713526', '#fff2a5'], params: { span: 0.8, reach: 0.88, tuft: 0.18, height: 1.22 } },
    moonlit: { about: 'A tall silver decoy with a still, short shadow for a moonlit field.', colors: ['#90bed4', '#453957', '#dfedff'], params: { height: 1.6, reach: 0.36, sway: 0.025, count: 8 }, speed: 0.74 },
    windswept: { about: 'A fast gust bends a narrow bundle and scatters extra straw.', params: { sway: 0.12, span: 0.58, count: 35, blur: 0.25, settle: 0.14 }, speed: 1.3 },
  },
  build(fx) {
    const { height, span, tuft, reach, blur, sway, settle, count } = fx.p as Record<
      'height' | 'span' | 'tuft' | 'reach' | 'blur' | 'sway' | 'settle' | 'count', number>;
    const phase = fx.rand.range(0, 6.28);
    const slant = fx.rand.range(0.54, 0.7);
    const size = height * Math.sqrt(fx.intensity);
    const stand = (u: number) => ease.outCubic(Math.min(1, u / settle)) * ease.smooth(Math.max(0, Math.min(1, (0.965-u)/0.25)));
    const rise = (u: number) => size * stand(u);
    const bend = (u: number) => sway * Math.sin(9*u + phase);
    const cast = (u: number) => rise(u) * reach * (0.6 + 0.4*ease.smooth(Math.min(1, u/(settle+0.22))));
    fx.shape(disc, {
      name: 'footprint', space: 'ground', size: [u => rise(u)*0.63, u => rise(u)*0.145],
      color: 'secondary', color2: 'primary', p: { radius: 0.82, hole: -0.1, bloom: 0.4 }, alpha: 0.62,
    });
    fx.shape(strawEffigy, {
      name: 'shadow', space: 'ground', pos: u => [0.36*rise(u), -0.77*cast(u)],
      size: [u => 1.58*rise(u), u => 1.18*cast(u)], color: 'dark', color2: 'secondary', color3: 'primary',
      p: { cast: 1, blur, span, tuft, phase, lean: u => bend(u) + slant*(0.64 + 0.36*stand(u)) },
    });
    fx.shape(strawEffigy, {
      name: 'figure', pos: u => [0, 0.77*rise(u)], size: u => 1.1*rise(u),
      color: 'primary', color2: 'secondary', color3: 'accent', p: { span, tuft, phase, lean: bend },
    });
    fx.field({
      name: 'chaff', at: 0.32, count: count*fx.intensity, emit: 1.14, life: [0.45, 0.78], sprite: 'shard',
      from3d: { shape: 'box', at: [0, size*0.9, 0], w: size*span*1.8, h: size*0.45, d: size*0.38 },
      speed: [0.25, 1.12], gravity: 2.9, drag: 0.85, spin: [-5, 5], size: [0.032, 0.055], aspect: [2.2, 3.5],
      sizeOver: u => Math.sin(Math.PI*u), color: ['accent', 'primary', 'secondary'],
    });
    fx.sound('sweep', { at: 0.06, volume: 0.27, pitch: 0.78 });
  },
});
