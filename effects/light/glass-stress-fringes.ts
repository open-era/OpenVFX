import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { stressPlate } from '../../shapes/glass-stress-fringes.ts';

export default defineEffect({
  id: 'light.glass-stress-fringes',
  title: 'Rainbow stress colors in glass',
  category: 'light',
  use: 'Center on a glass panel under pressure to reveal the colored stress contours before it cracks.',
  find: {
    en: ['rainbow stress colors in glass', 'photoelastic fringes', 'polarized glass strain pattern', 'stress birefringence', 'tempered glass under pressure', 'isochromatic bands'],
    zh: ['玻璃应力彩虹纹', '光弹性条纹', '偏振光下的玻璃', '应力双折射', '钢化玻璃应力斑', '等色线'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 2.4, extent: 2.5, extentMax: 3.55,
  kind: 'sweep', objects: ['glass'],
  params: {
    radius: { default: 2.22, min: 1.48, max: 2.86, about: 'Half span of the glass sample in world units.' },
    aspect: { default: 0.7, min: 0.48, max: 0.88, about: 'Pane height relative to its width.' },
    orders: { default: 4.8, min: 2.6, max: 7.2, about: 'Number of interference orders at peak compression.' },
    offset: { default: 0.19, min: -0.38, max: 0.48, about: 'Horizontal separation of the opposing pressure points from the center line.' },
    contact: { default: 0.23, min: 0.13, max: 0.38, about: 'Breadth of each load where it presses into the glass.' },
    loading: { default: 0.46, min: 0.29, max: 0.63, about: 'Fraction of the play taken to reach full pressure.' },
    bevel: { default: 0.05, min: 0.028, max: 0.095, about: 'Width of the polished edge as a fraction of the pane half height.' },
    tilt: { default: -0.12, min: -0.29, max: 0.29, about: 'Rotation of the sample in radians.' },
  },
  variants: {
    vise: { about: 'An upright square sample compressed between wide, aligned jaws.', params: { aspect: 0.88, offset: 0, tilt: 0, orders: 6.6, contact: 0.34 } },
    slide: { about: 'A slim microscope slide with sparse contours around staggered contacts.', params: { aspect: 0.48, contact: 0.16, orders: 3.3, offset: 0.44, tilt: 0.22 }, speed: 0.8 },
    strainMap: { about: 'Only the tight stress fringes remain to overlay an existing window.', parts: { glass: { off: true }, reflection: { off: true } }, params: { orders: 6.9, offset: -0.28, tilt: 0 } },
    yellowPlastic: { about: 'A broad yellow stress stripe across a matte plastic sheet under aligned pressure.', colors: ['#ffff00', '#d8b800', '#fff7a8', '#fffbd0'], parts: { reflection: { off: true } }, params: { aspect: 0.88, orders: 2.6, offset: 0, contact: 0.13, tilt: 0, bevel: 0.06 } },
  },
  build(fx) {
    const { radius, aspect, orders, offset, contact, loading, bevel, tilt } = fx.p as Record<
      'radius' | 'aspect' | 'orders' | 'offset' | 'contact' | 'loading' | 'bevel' | 'tilt', number>;
    const span = radius * Math.sqrt(fx.intensity);
    const shift = fx.rand.range(-0.105, 0.105);
    const bias = fx.rand.range(0.83, 1.17);
    const smooth = (x: number) => ease.smooth(clamp01(x));
    const width = (u: number) => span * ease.outCubic(clamp01(u / 0.16)) * smooth((0.96 - u) / 0.19);
    const height = (u: number) => width(u) * aspect;
    const load = (u: number) => smooth((u - 0.05) / (loading - 0.05)) * smooth((0.92 - u) / 0.29);
    const pressure = (u: number) => orders * (fx.reduced ? 0.77 + 0.08 * load(u) : 0.14 + 0.86 * load(u));
    const sweep = (u: number) => (fx.reduced ? -0.42 : 2.4 * smooth((u - 0.08) / 0.76) - 1.2);
    const panel = { size: [width, height] as const, rot: tilt, dur: fx.duration };
    const optics = { aspect, offset, contact, bevel, shift, bias, pressure, sweep };
    fx.shape(stressPlate, { ...panel, name: 'glass', color: 'secondary', color2: 'primary', color3: 'core', glow: 0,
      p: { ...optics, layer: 0 } });
    fx.shape(stressPlate, { ...panel, name: 'fringes', color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { ...optics, layer: 1, dispersion: fx.recoloured('fringes') ? 0 : 1 } });
    fx.shape(stressPlate, { ...panel, name: 'reflection', color: 'core', color2: 'primary', color3: 'accent', glow: 0.18,
      p: { ...optics, layer: 2 } });
    fx.sound('sweep', { at: 0.09 * fx.duration, volume: 0.17, pitch: 1.22 });
    fx.sound('sparkle', { at: loading * fx.duration, volume: 0.23, pitch: 1.35 });
  },
});
