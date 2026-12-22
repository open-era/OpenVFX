import { defineEffect, ease } from '../../core/index.ts';
import { paddedRosette } from '../../shapes/padded-rosette.ts';

const smooth = (x: number) => ease.smooth(Math.max(0, Math.min(1, x)));

export default defineEffect({
  id: 'ambient.embroidery-press',
  title: 'Fingertip pressing embroidery',
  category: 'ambient',
  use: 'Place at the touch point to press a raised embroidered flower into its backing and let the stitches spring back.',
  find: {
    en: ['embroidery bulges under finger', 'press a stitched flower', 'padded thread puckers', 'fingertip dents fabric', 'satin stitch springs back'],
    zh: ['手指按压刺绣隆起', '绣花受压回弹', '指尖压出凹痕', '绣线挤起', '布料起皱'],
  },
  events: ['ui.confirm'],
  timing: 'once', duration: 1.8, extent: 2.25, extentMax: 2.95,
  kind: 'deform', objects: ['backing', 'finger'],
  params: {
    radius: { default: 2.2, min: 1.4, max: 2.9, about: 'Half-size of the embroidered patch and its touch area.' },
    petals: { default: 7, min: 5, max: 9, about: 'Number of padded petals sewn around the central knot.' },
    stitches: { default: 10, min: 6, max: 14, about: 'Parallel satin stitches spanning each petal.' },
    pressure: { default: 0.88, min: 0.38, max: 1.1, about: 'How far the thread bunches and rises around the fingertip.' },
    pad: { default: 0.17, min: 0.125, max: 0.215, about: 'Finger width and the radius of its impression relative to the patch.' },
    hold: { default: 0.42, min: 0.16, max: 0.62, about: 'Seconds the finger rests on the stitches before lifting.' },
    depth: { default: 0.72, min: 0.56, max: 0.85, about: 'Front-to-back depth of the oval fabric patch.' },
  },
  variants: {
    marigold: { about: 'A close-packed orange blossom on blue cloth yields to a slow press.', colors: ['#fa862d', '#263457', '#ffcb4e', '#fff2c2'], params: { petals: 9, hold: 0.62, pad: 0.2 } },
    velvet: { about: 'A deep push into five broad red velvet petals with heavy stitches.', colors: ['#cb3159', '#480f35', '#f6ab78', '#fff1df'], params: { petals: 5, stitches: 6, pressure: 1.1, depth: 0.82 } },
    quickTap: { about: 'A small, finely sewn patch dimples briefly under a narrow finger.', params: { radius: 1.55, pad: 0.13, pressure: 0.55, stitches: 13, hold: 0.18 }, speed: 1.28 },
    silkGlow: {
      about: 'Pale silk petals and knot bloom with warm woven light where the fingertip presses them.',
      colors: ['#ffe9f1', '#3a1038', '#ffd27a', '#ffffff'],
      parts: {
        petals: { blend: 'add', brightness: 1.35 },
        knot: { blend: 'add', brightness: 1.5 },
        finger: { blend: 'add', colors: { accent: '#ffe3d1', secondary: '#c98f76', core: '#fff8f0' } },
      },
      params: { pressure: 1.05, hold: 0.58 },
    },
  },
  build(fx) {
    const { radius, petals, stitches, pressure, pad, hold, depth } = fx.p as Record<'radius' | 'petals' | 'stitches' | 'pressure' | 'pad' | 'hold' | 'depth', number>;
    const phase = fx.rand.range(-0.4, 0.4);
    const lean = fx.rand.range(0.42, 0.64);
    const scale = radius * Math.sqrt(fx.intensity);
    const dur = 1.8;
    const lift = 0.62 + hold;
    const size = (u: number) => scale * smooth(u / 0.135) * smooth((0.93 - u) / 0.14);
    const touch = (t: number) => smooth((t - 0.36) / 0.26) * smooth((lift + 0.24 - t) / 0.24);
    const load = (u: number) => {
      const t = u * dur;
      const spring = smooth((t - lift - 0.17) / 0.1) * smooth((lift + 0.37 - t) / 0.1);
      return pressure * (fx.reduced ? 0.62 * touch(t) : touch(t) - 0.12 * spring);
    };
    const approach = (u: number) => smooth((u * dur - 0.09) / 0.3) * smooth((lift + 0.31 - u * dur) / 0.26);
    const p = { phase, lean, depth, pad, load, approach, petals: Math.round(petals), stitches: Math.round(stitches), travel: fx.reduced ? 0.16 : 0.46 };
    fx.shape(paddedRosette, { name: 'backing', space: 'ground', pos: [0, 0, 0.01], size, dur, color: 'secondary', color2: 'primary', color3: 'accent', glow: 0, p: { ...p, pass: 0 } });
    fx.shape(paddedRosette, { name: 'petals', space: 'ground', pos: u => [0, 0, 0.048 - 0.022 * load(u)], size, dur, color: 'primary', color2: 'secondary', color3: 'core', glow: 0, p: { ...p, pass: 1 } });
    fx.shape(paddedRosette, { name: 'knot', space: 'ground', pos: u => [0, 0, 0.084 - 0.042 * load(u)], size, dur, color: 'accent', color2: 'secondary', color3: 'core', glow: 0, p: { ...p, pass: 2 } });
    fx.shape(paddedRosette, { name: 'finger', facing: 'upright', pos: u => [0, 0.115 * size(u), 0.08], size, dur, color: 'accent', color2: 'secondary', color3: 'core', glow: 0, p: { ...p, pass: 3 } });
    fx.sound('hit', { at: 0.39, volume: 0.13, pitch: 0.76 });
    fx.sound('hit', { at: lift + 0.19, volume: 0.065, pitch: 1.42 });
  },
});
