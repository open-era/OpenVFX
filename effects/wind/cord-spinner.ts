import { defineEffect, TAU, keys } from '../../core/index.ts';
import { paperCoil, paperSuspension } from '../../shapes/wind-cord-spinner.ts';

export default defineEffect({
  id: 'wind.cord-spinner',
  title: 'Paper ribbon spinning on a cord',
  category: 'wind',
  use: 'Place the top of the cord at a ceiling hook to keep a curled paper decoration spinning in the breeze.',
  find: {
    en: ['paper ribbon spinning on cord', 'hanging spiral streamer', 'twirling paper swirl decoration', 'suspended paper wind spinner'],
    zh: ['挂绳上旋转的纸带', '螺旋彩带吊饰', '随风转动的纸条'],
  },
  events: ['victory', 'level.complete'],
  timing: 'loop', duration: 4, release: 0.5,
  center: [0, -1.472], extent: 1.62,
  kind: 'strips', objects: ['cord', 'knot'],
  params: {
    cord: { default: 0.64, min: 0.32, max: 0.92, about: 'Length of bare cord above the paper in units.' },
    gauge: { default: 0.039, min: 0.023, max: 0.061, about: 'Half the thickness of the braided thread.' },
    radius: { default: 0.81, min: 0.46, max: 1.04, about: 'Reach of each spiral to either side of the cord.' },
    turns: { default: 2.35, min: 1.35, max: 3.2, about: 'Number of coils cut into the strip of paper.' },
    band: { default: 0.34, min: 0.2, max: 0.41, about: 'Width of the strip as a share of the spacing between coils.' },
    speed: { default: 3, min: 1, max: 5, about: 'Whole revolutions the ribbon makes in four seconds.' },
    sway: { default: 0.09, min: 0, max: 0.19, about: 'Sideways lean of the string; 0 holds the axis still.' },
  },
  variants: {
    corkscrew: { about: 'A narrow, tightly wound strip spins fast in a draught.', params: { radius: 0.5, turns: 3.2, speed: 5, cord: 0.4 } },
    mobile: { about: 'A broad, slow curl hangs on a long thread over a cradle.', params: { speed: 1, turns: 1.48, cord: 0.87, sway: 0.04, band: 0.41 } },
    fiesta: { about: 'A wide pink and gold party swirl swings out in a gust.', colors: ['#f52970', '#892279', '#ffdc64'], params: { radius: 1, sway: 0.18, cord: 0.36, speed: 4 } },
  },
  build(fx) {
    const { cord, gauge, radius, turns, band, speed, sway } = fx.p as Record<'cord' | 'gauge' | 'radius' | 'turns' | 'band' | 'speed' | 'sway', number>;
    const start = fx.rand.angle();
    const breeze = fx.rand.angle();
    const tilt = sway * (fx.reduced ? 0.13 : 1) * Math.min(1.25, Math.sqrt(fx.intensity));
    const lean = (u: number) => tilt * Math.sin(TAU * u + breeze);
    const phase = (u: number) => start + (fx.reduced ? 0.18 * Math.sin(TAU * u) :
      TAU * Math.round(speed) * u + 0.42 * Math.sin(TAU * u + breeze));
    const top = 0.92 - cord / 1.6;
    const close = { size: keys([0, 1], [0.16, 0.94], [0.72, 0.08], [0.86, 0]) };
    const common = { size: 1.6, pos: [0, -1.472] as const, close, glow: 0 };
    fx.shape(paperSuspension, {
      ...common, name: 'cord', color: 'secondary', color2: 'accent', p: { top, lean, gauge: gauge / 1.6 },
    });
    fx.shape(paperCoil, {
      ...common, name: 'paper', color: 'primary', color2: 'secondary', color3: 'accent',
      p: { top, lean, drop: top + 0.74, radius: radius / 1.6, turns, band, phase },
    });
    fx.shape(paperSuspension, {
      ...common, name: 'knot', color: 'accent', color2: 'secondary', color3: 'primary', p: { top, lean, knot: 1 },
    });
    fx.sound('whoosh', { volume: 0.09, pitch: 1.48, loop: true });
  },
});
