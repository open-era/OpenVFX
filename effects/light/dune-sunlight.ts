import { defineEffect, keys } from '../../core/index.ts';
import { duneLight, duneSun } from '../../shapes/dune-sunlight.ts';

export default defineEffect({
  id: 'light.dune-sunlight',
  title: 'Sunlight sparkles on a dune',
  category: 'light',
  use: 'Place at a desert ridge to catch the sun in the wind-rippled sand, or hide the sand over existing terrain.',
  find: {
    en: ['sunlight sparkles on dune', 'desert sand glints', 'sunlit sand dune', 'sunbeams on sparkling sand'],
    zh: ['沙丘上的阳光闪烁', '沙漠金砂反光', '阳光照耀沙丘', '沙粒闪光'],
  },
  events: ['ambient.fireflies'],
  timing: 'loop',
  duration: 4,
  release: 0.6,
  extent: 2.5,
  extentMax: 3.25,
  kind: 'glints',
  objects: ['dune'],
  params: {
    width: { default: 2.5, min: 1.65, max: 3.25, about: 'Half span of the sunlit landscape.' },
    height: { default: 1, min: 0.66, max: 1.23, about: 'Height of the wind-carved peak above its foot.' },
    ripples: { default: 9, min: 4, max: 16, about: 'Number of wind ripples crossing the sunward slope.' },
    count: { default: 7, min: 5, max: 14, about: 'Grains that catch light per half span.' },
    sparkle: { default: 1, min: 0.65, max: 1.35, about: 'Length of the four points on each glint.' },
    cycles: { default: 3, min: 1, max: 6, about: 'Whole shimmer cycles in one pass of the light.' },
    radius: { default: 0.14, min: 0.08, max: 0.21, about: 'Radius of the sun as a fraction of the half span.' },
    reach: { default: 1.02, min: 0.69, max: 1.3, about: 'Length of the shafts falling from the sun.' },
    spread: { default: 1, min: 0.58, max: 1.24, about: 'How widely the sunbeams fan out.' },
  },
  variants: {
    sunlight: {
      about: 'Keep just the warm sun and its long shafts to light an existing scene.',
      parts: { dune: { off: true }, glints: { off: true } },
      colors: ['#ffcc55', '#f39538', '#fff39a', '#fffcea'],
      params: { radius: 0.18, reach: 1.3, spread: 1.22 },
    },
    sunset: {
      about: 'A large copper sun throws narrow rays across a low rose dune at dusk.',
      colors: ['#f28a46', '#803653', '#ffd07a', '#fff0b0'],
      params: { radius: 0.21, height: 0.74, spread: 0.66, cycles: 1, count: 7 },
    },
    saltFlat: {
      about: 'Dense silver points flicker across a pale, shallow salt drift in bright daylight.',
      colors: ['#a5dce5', '#507caa', '#f1eecf', '#ffffff'],
      params: { radius: 0.09, height: 0.68, count: 14, cycles: 5, ripples: 14 },
    },
    goldTip: {
      about: 'A tall golden dune peak pulses with broad gold glints under a small bright sun.',
      colors: ['#ffd700', '#8a5510', '#ffc233', '#fff7cc'],
      glow: 1.8,
      params: { height: 1.23, ripples: 4, count: 5, sparkle: 1.35, cycles: 5, radius: 0.08 },
      parts: { rays: { off: true } },
    },
    goldSlide: {
      about: 'Dense gold sparkles shimmer down a rippled gold dune under a small low sun.',
      colors: ['#ffd54a', '#8f5410', '#ffbb00', '#fff3c4'],
      glow: 1.5,
      params: { height: 1.1, ripples: 12, count: 14, sparkle: 1.35, cycles: 6, radius: 0.1, spread: 0.84 },
      parts: { rays: { off: true } },
    },
  },
  build(fx) { draw(fx, 0); },
  reduced(fx) { draw(fx, 1); },
});

function draw(fx: Parameters<Parameters<typeof defineEffect>[0]['build']>[0], calm: number) {
    const p = fx.p;
    const size = p.width! * Math.sqrt(fx.intensity);
    const flat = fx.look.solid > 0 ? 1 : 0;
    const close = { size: keys([0, 1], [0.22, 0.84], [0.63, 0.14], [0.8, 0]) };
    const sun = { radius: p.radius!, reach: p.reach!, spread: p.spread!, flat, calm };
    const sand = {
      height: p.height!, ripples: p.ripples!, count: p.count!, sparkle: p.sparkle!,
      cycles: calm ? 1 : Math.round(p.cycles!), calm, flat,
    };
    const skyDepth = 0.56 + fx.rand.range(-0.04, 0.04);
    fx.shape(duneSun, {
      name: 'rays', dur: 4, pos: [0, 0, -skyDepth + 0.14], facing: 'upright', size, color: 'accent', color2: 'gold', glow: 0.42,
      p: { ...sun, layer: 1 }, close,
    });
    fx.shape(duneSun, {
      name: 'sun', dur: 4, pos: [0, 0, -skyDepth], facing: 'upright', size, color: 'gold', color2: fx.recoloured('sun') ? 'core' : 'gold', glow: 0.18,
      p: { ...sun, layer: 0 }, close,
    });
    fx.shape(duneLight, {
      name: 'dune', dur: 4, pos: [0, 0, 0], facing: 'upright', size, color: 'gold', color2: 'secondary', color3: 'accent', glow: 0,
      p: { ...sand, layer: 0 }, close,
    });
    fx.shape(duneLight, {
      name: 'glints', dur: 4, pos: [0, 0, 0.07], facing: 'upright', size, color: 'primary', color2: fx.recoloured('glints') ? 'core' : 'light', glow: 0.62,
      p: { ...sand, layer: 1 }, close,
    });
    fx.sound('chime' as Parameters<typeof fx.sound>[0], {});
}
