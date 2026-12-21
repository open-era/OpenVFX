import { defineEffect, keys } from '../../core/index.ts';
import { needleGlint } from '../../shapes/needle-glint.ts';

export default defineEffect({
  id: 'light.needle-glint',
  title: 'Glint along a steel needle',
  category: 'light',
  use: 'Centre on a sewing needle as it catches the light, with its eye to the left and its point to the right.',
  find: {
    en: ['moving highlights on steel needle', 'glint sliding down a sewing needle', 'needle shaft reflection', 'light gliding from eye to point'],
    zh: ['钢针上移动的高光', '缝衣针反光', '针身掠过的亮光', '针眼到针尖的闪光'],
  },
  events: ['item.drop'],
  timing: 'once', duration: 1.32, extent: 2.4, extentMax: 3.15,
  kind: 'pathpulse', objects: ['needle'],
  params: {
    length: { default: 2.4, min: 1.55, max: 3.15, about: 'Half the length of the needle and its sweep in units.' },
    angle: { default: -0.48, min: -1.35, max: 1.35, about: 'Tilt of the shaft in radians from horizontal.' },
    gauge: { default: 0.043, min: 0.028, max: 0.061, about: 'Shaft radius relative to half the needle length.' },
    point: { default: 0.38, min: 0.18, max: 0.66, about: 'Length of the ground taper relative to the half-length.' },
    span: { default: 0.24, min: 0.11, max: 0.36, about: 'Reach of the reflected strip along the needle.' },
    ray: { default: 0.24, min: 0.1, max: 0.38, about: 'Length of the crossing rays at the brightest glint.' },
    crossing: { default: 0.46, min: 0.32, max: 0.62, about: 'Fraction of the play when the glint reaches the middle.' },
  },
  variants: {
    embroidery: {
      about: 'A short gilt embroidery needle with a broad, lingering reflection.',
      params: { length: 1.8, gauge: 0.059, point: 0.22, angle: 0.34, span: 0.34 }, speed: 0.78,
      colors: ['#d18b36', '#74421f', '#ffd888', '#fffad8'],
    },
    fineSteel: {
      about: 'A fine horizontal sliver with a quick pinpoint of light for delicate work.',
      params: { length: 2.86, gauge: 0.038, angle: 0, span: 0.17, ray: 0.2, point: 0.54 }, speed: 1.32,
      colors: ['#91a7bd', '#506887', '#c0e5fc', '#ffffff'],
    },
    backlight: {
      about: 'A long blue needle catches a bright reflection travelling back up from the tip.',
      reverse: true, params: { angle: -1.1, length: 2.86, ray: 0.34, crossing: 0.56 },
      colors: ['#549eb8', '#293d7c', '#74efff', '#efffff'],
    },
    strobe: {
      about: 'A cold white needle caught in hard timed flashes, its glint held nearly still between them.',
      speed: 0.75, fps: 4, glow: 1.6, brightness: 1.12,
      colors: ['#e6f0ff', '#55627d', '#b8e0ff', '#ffffff'],
    },
  },
  build(fx) {
    const { length, angle, gauge, point, span, ray, crossing } = fx.p as Record<
      'length' | 'angle' | 'gauge' | 'point' | 'span' | 'ray' | 'crossing', number>;
    const open = keys([0, 0], [0.08, 0.92], [0.13, 1], [0.79, 1], [0.87, 0.72], [0.95, 0]);
    const sweep = keys([0, -1.18], [0.12, -0.8], [crossing, 0], [0.78, 0.85], [0.92, 1.3]);
    const travel = (u: number) => fx.reduced ? 0.11 + 0.12 * sweep(u) : sweep(u);
    const flare = keys([0, 0], [0.17, 0], [0.25, 0.53], [crossing, 1], [0.68, 0.42], [0.79, 0]);
    const size = (u: number) => length * Math.sqrt(fx.intensity) * open(u);
    // A narrow quad leaves room for the crossing rays without spinning empty corners past the tip.
    const shared = { size: [size, (u: number) => 0.45 * size(u)] as const, rot: angle, dur: fx.duration, facing: 'floor' as const };
    const surface = { gauge, point, travel, span, phase: fx.rand.range(0, Math.PI * 2) };
    fx.shape(needleGlint, {
      ...shared, name: 'needle', pos: [0, 0.04, 0], color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { ...surface, pass: 0, silver: fx.recoloured('needle') ? 0 : 0.74 },
    });
    fx.shape(needleGlint, {
      ...shared, name: 'reflection', pos: [0, 0.065, 0], color: 'accent', color2: 'primary', color3: 'core', glow: 0.36,
      p: { ...surface, pass: 1 },
    });
    fx.shape(needleGlint, {
      ...shared, name: 'glint', pos: [0, 0.09, 0], color: 'primary', color2: 'accent', color3: 'core', glow: 0.76,
      p: { ...surface, pass: 2, ray: u => ray * flare(u) * (fx.reduced ? 0.54 : 1) },
    });
    fx.light({
      name: 'glint', space: 'ground', color: 'accent', radius: length * 1.1,
      intensity: u => 0.9 * flare(u) * Math.min(fx.intensity, 2),
    });
    fx.sound('sparkle', { at: fx.duration * crossing, volume: 0.2, pitch: 1.34 });
  },
});
