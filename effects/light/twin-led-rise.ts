import { defineEffect, keys, fall } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { ledBank } from '../../shapes/twin-led-bank.ts';

export default defineEffect({
  id: 'light.twin-led-rise', category: 'light', title: 'Two LED columns lighting upward',
  use: 'Place the origin between the feet of two indicator towers as a gate or machine powers up.',
  find: {
    en: ['two led columns lighting upward', 'twin LED level meters', 'dual light bars filling from the bottom', 'segmented power up lights'],
    zh: ['两列LED灯从下往上点亮', '双列电平灯', '双排灯条逐格亮起', '充能指示灯'],
  },
  kind: 'glow', objects: ['sockets'], events: ['ui.select'], elemental: true,
  timing: 'once', duration: 1.8, center: [0, 1.5], extent: 2.05, extentMax: 2.85,
  params: {
    count: { default: 10, min: 5, max: 14, about: 'Number of LED lenses in each column.' },
    height: { default: 3, min: 2.3, max: 3.7, about: 'Height of each upright array.' },
    width: { default: 0.66, min: 0.4, max: 0.92, about: 'Width of each bank of lenses.' },
    gap: { default: 0.54, min: 0.16, max: 1.25, about: 'Clear space between the two columns.' },
    fillRatio: { default: 0.67, min: 0.45, max: 0.8, about: 'Fraction of each row occupied by its lens.' },
    rise: { default: 0.94, min: 0.55, max: 1.15, about: 'Seconds for the last pair of lights to switch on.' },
    scatter: { default: 0.62, min: 0.22, max: 1, about: 'Spread of the little sparks at full power.' },
  },
  variants: {
    stereo: { about: 'Tall fine bars run from green to amber for a stereo meter.', colors: ['#23ec94', '#10664e', '#ffad22', '#fcffcd'], params: { count: 14, gap: 0.17, width: 0.48, height: 3.6 } },
    checkpoint: { about: 'Two widely spaced blue posts mark an opening checkpoint.', colors: ['#009bff', '#234097', '#61fffa'], params: { gap: 1.25, width: 0.45, rise: 1.13 } },
    overdrive: { about: 'Five broad red segments lock on quickly for a power boost.', colors: ['#ff2947', '#8c143d', '#ff8730'], params: { count: 5, width: 0.91, height: 2.45, rise: 0.56, scatter: 1 } },
  },
  build(fx) {
    const { count, height, width, gap, fillRatio, rise, scatter } = fx.p as Record<
      'count' | 'height' | 'width' | 'gap' | 'fillRatio' | 'rise' | 'scatter', number>;
    const rows = Math.round(count);
    const calm = fx.reduced;
    const power = Math.sqrt(fx.intensity);
    const shutter = keys([0, 0], [0.055, 1], [0.76, 1], [0.95, 0]);
    const lightLevel = keys([0, 0], [(rise + 0.06) / fx.duration, 0.72], [0.72, 0.5], [0.93, 0]);
    const scan = (u: number) => (u * fx.duration - 0.06) / rise * rows;
    for (const side of [-1, 1]) {
      const x = side * (width + gap) / 2;
      const heat = fx.rand.range(0.85, 1.18) * (calm ? 0.22 : 1);
      const lensWidth = (u: number) => width * 0.5 * shutter(u);
      fx.shape(disc, {
        name: 'footlights', space: 'ground', pos: [x, 0],
        size: [u => width * 0.72 * shutter(u), u => width * 0.29 * shutter(u)],
        color: 'secondary', color2: 'primary', p: { hole: -0.1, radius: 0.76 },
        alpha: keys([0, 0], [0.12, 0.65], [0.64, 0.98], [0.94, 0]), glow: 0.6,
      });
      fx.shape(ledBank, {
        name: 'sockets', pos: [x, height / 2], size: [lensWidth, height / 2],
        color: 'secondary', color2: 'primary', p: { rows, socket: 1, fillRatio }, glow: 0,
      });
      fx.shape(ledBank, {
        name: 'lenses', pos: [x, height / 2], size: [lensWidth, height / 2],
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.45,
        p: { rows, front: scan, heat, fillRatio },
      });
      fx.field({
        name: 'sparks', at: rise + 0.06, sprite: 'spark', count: Math.round(9 * fx.intensity),
        from3d: { shape: 'box', at: [x, height, 0], w: width * 0.68, h: 0.05, d: width * 0.5 },
        dir: Math.PI / 2, spread: 2.3, tilt: side * 0.32, speed: [0.8 * scatter, 2.5 * scatter],
        drag: 2.3, gravity: 2.4, life: [0.22, 0.43], size: [0.055, 0.085], sizeOver: fall(0.16),
        alphaOver: fall(0.15), color: ['core', 'accent', 'primary'], glow: 0.8,
      });
      fx.light({ name: 'lenses', pos: [x, height * 0.55], radius: width * 1.8, color: 'primary',
        intensity: u => power * heat * lightLevel(u) });
    }
    fx.sound('click', { at: 0.06, volume: 0.32, pitch: 1.05 });
    fx.sound('click', { at: rise + 0.06, volume: 0.42, pitch: 1.6 });
  },
});
