import { defineEffect, ease, ramp } from '../../core/index.ts';
import { furRim } from '../../shapes/fur-rim.ts';

export default defineEffect({
  id: 'light.warm-fur-rim',
  title: 'Warm rim light on fur',
  category: 'light',
  use: 'Place at the centre of a seated cat to catch its ears, ruff and curled tail in low sunlight.',
  find: {
    en: ['warm rim light on fur', 'backlit cat', 'golden fur outline', 'sunlit guard hairs', 'animal silhouette at sunset'],
    zh: ['毛发暖色轮廓光', '逆光猫咪', '金色毛边', '夕阳下的猫剪影'],
  },
  events: ['spawn'],
  timing: 'sustained', duration: 3, release: 0.55,
  extent: 1.98, extentMax: 3.95,
  kind: 'rim', objects: ['coat'],
  params: {
    radius: { default: 1.45, min: 1.05, max: 1.7, about: 'Size of the cat and the light around it.' },
    tuft: { default: 0.042, min: 0.012, max: 0.068, about: 'Length of loose hairs breaking the contour.' },
    comb: { default: 32, min: 17, max: 47, about: 'Number of locks along the coat.' },
    width: { default: 0.078, min: 0.038, max: 0.127, about: 'Depth of the sunlit band in the fur.' },
    sun: { default: 0.62, min: 0.18, max: 1.6, about: 'Height of the light above the left horizon.' },
    sway: { default: 0.34, min: 0.08, max: 0.65, about: 'How far the light moves during each cycle.' },
    reach: { default: 0.36, min: 0.16, max: 1.32, about: 'Length of the shadow falling to the right.' },
    haloSize: { default: 0.175, min: 0.085, max: 0.26, about: 'How far the glow spreads outside the coat.' },
  },
  variants: {
    longShadow: { about: 'Low amber light casts a long evening shadow to the right.', params: { sun: 0.2, reach: 1.32, radius: 1.15, width: 0.108 }, colors: ['#ffad36', '#823c46', '#593465', '#fff5b7'] },
    moonlit: { about: 'Cool silver light picks out sleek fur under a high moon.', colors: ['#9adfff', '#4c649e', '#8265b5', '#edffff'], params: { sun: 1.45, tuft: 0.014, width: 0.045, reach: 0.19 } },
    shaggy: { about: 'Broad tousled locks glow in a wide pool of honey light.', params: { tuft: 0.067, comb: 18, width: 0.12, haloSize: 0.25 }, speed: 0.68 },
    frozenSnarl: { about: 'Icy light rims stiff frost-bristled fur in cold cyan, for a frozen snarl.', colors: ['#d4fbff', '#24567f', '#9af0ff', '#ffffff'], params: { radius: 1.58, tuft: 0.061, comb: 44, width: 0.047, sun: 0.82, sway: 0.08, reach: 0.24, haloSize: 0.125 }, speed: 0.55, glow: 1.35 },
    paperCutout: { about: 'Crisp warm backlight traces clean cut edges of a flat dark cardstock cutout silhouette with a tight collage drop shadow.', colors: ['#ffc15e', '#3b241a', '#4a2c20', '#fff2c4'], params: { radius: 1.45, tuft: 0.012, comb: 47, width: 0.127, sun: 0.56, sway: 0.08, reach: 0.16, haloSize: 0.16 } },
  },
  build(fx) {
    const p = fx.p;
    const size = p.radius * Math.sqrt(fx.intensity);
    const phase = fx.rand.range(0, 6.2831853);
    const wave = (u: number) => Math.sin(6.2831853*u+phase);
    const close = { size: ramp(1, 0, ease.outCubic) };
    const common = {
      tuft: p.tuft, comb: p.comb, phase, haloSize: p.haloSize,
      width: (u: number) => p.width * (1 + 0.52*p.sway*wave(u)),
      sun: (u: number) => p.sun * (1 + p.sway*wave(u)),
      reach: p.reach,
    };
    fx.shape(furRim, {
      name: 'shadow', pos: [0, 0, -0.16], facing: 'upright', size: size*(1+p.reach), color: 'secondary', glow: 0, close,
      p: { ...common, pass: 0 },
    });
    fx.shape(furRim, {
      name: 'coat', pos: [0, 0, -0.1], facing: 'upright', size: size * 0.88, color: 'accent', color2: 'secondary', color3: 'gold', glow: 0, close,
      p: { ...common, pass: 2 },
    });
    fx.shape(furRim, {
      name: 'coat', pos: [0, 0, 0], facing: 'upright', size, color: 'accent', color2: 'secondary', color3: 'gold', glow: 0, close,
      p: { ...common, pass: 2 },
    });
    fx.shape(furRim, {
      name: 'rim', pos: [0, 0, 0.045], facing: 'upright', size, color: 'gold', color2: 'primary', color3: 'core', glow: 0.14, close,
      p: { ...common, pass: 1 },
    });
    fx.sound('chime' as Parameters<typeof fx.sound>[0], {});
  },
});
