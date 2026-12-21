import { defineEffect } from '../../core/index.ts';
import { gloveBack, gloveCurl, gloveThumb, lever, strain } from '../../shapes/lever-grip.ts';

function smooth(t: number) {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
}

export default defineEffect({
  id: 'ambient.lever-grip',
  title: 'Hand tightening on lever',
  category: 'ambient',
  use: 'Place at the handle of a control lever as a gloved hand clenches and takes up the slack.',
  find: {
    en: ['hand tightening on lever', 'fingers curling around a handle', 'gloved hand gripping throttle', 'clench gear stick', 'grab control lever'],
    zh: ['手握紧操纵杆', '手指收紧', '抓住拉杆', '手套握紧油门杆', '握住换挡杆'],
  },
  events: ['ui.confirm'],
  timing: 'once', duration: 1.4,
  extent: 1.8, extentMax: 1.8,
  kind: 'figure', objects: ['lever', 'glove', 'fingers', 'thumb'],
  params: {
    radius: { default: 0.23, min: 0.16, max: 0.31, about: 'Thickness of the handle under the fingers.' },
    spread: { default: 0.5, min: 0.24, max: 0.75, about: 'How widely the open fingertips fan apart.' },
    cuff: { default: 0.38, min: 0.21, max: 0.56, about: 'Length of the turned wrist cuff.' },
    pull: { default: 0.19, min: 0.06, max: 0.31, about: 'Travel in radians about the socket after the grip locks.' },
    closeTime: { default: 0.46, min: 0.32, max: 0.58, about: 'Fraction of the play before the last finger grips.' },
    count: { default: 4, min: 2, max: 6, about: 'Number of pressure ticks around the knuckles.' },
    reach: { default: 0.38, min: 0.22, max: 0.56, about: 'Length of the strongest pressure tick.' },
  },
  variants: {
    emergencyBrake: { about: 'A fast red brake grab with a hard pull and long stress marks.', colors: ['#ff5935', '#632542', '#ffca40'], speed: 1.35, params: { pull: 0.31, count: 6, reach: 0.53, closeTime: 0.32 } },
    precision: { about: 'A restrained two-tick squeeze for a delicate instrument.', colors: ['#5be5be', '#155363', '#cfebf6'], params: { spread: 0.25, pull: 0.07, radius: 0.17, count: 2, reach: 0.23 }, speed: 0.8 },
    gauntlet: { about: 'A broad brass cuff and heavy handle for a slow industrial shift.', colors: ['#f8bc55', '#643943', '#6c94bc'], params: { cuff: 0.56, radius: 0.31, closeTime: 0.58, spread: 0.74 }, speed: 0.72 },
  },
  build: grip(false),
  reduced: grip(true),
});

function grip(calm: boolean): Parameters<typeof defineEffect>[0]['build'] {
  return fx => {
    const { radius, spread, cuff, pull, closeTime, count, reach } = fx.p as Record<'radius' | 'spread' | 'cuff' | 'pull' | 'closeTime' | 'count' | 'reach', number>;
    const lag = fx.rand.range(0.09, 0.17);
    const size = (u: number) => 1.8 * Math.sqrt(fx.intensity) * smooth(u / 0.15) * smooth((0.98 - u) / 0.24);
    const lean = (u: number) => pull * (calm ? 0.18 * smooth((u - closeTime) / 0.2)
      : 1.16 * smooth((u - closeTime + 0.06) / 0.17) - 0.16 * smooth((u - closeTime - 0.11) / 0.1));
    const resting = calm ? 0.46 : 0;
    const squeeze = (u: number) => resting + (1 - resting) * smooth((u - 0.21) / (closeTime - 0.16));
    const curl = (u: number) => (1 + 3 * lag) * (resting + (1 - resting) * smooth((u - 0.14) / (closeTime - 0.14)));
    const pressure = (u: number) => smooth((u - closeTime + 0.05) / 0.09) * smooth((closeTime + 0.23 - u) / 0.14);
    // Upright layers stacked in depth: palm behind the handle, handle in the palm, fingers wrapping the front,
    // thumb over the fingertips and strain ticks closest. The 2D view mirrors the front projection.
    fx.shape(gloveBack, { name: 'glove', size, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0, pos: [0, 0, -0.2], facing: 'upright', p: { lean, squeeze, cuff } });
    fx.shape(lever, { name: 'lever', size, color: 'secondary', color2: 'accent', color3: 'core', glow: 0, pos: [0, 0, -0.06], facing: 'upright', p: { lean, radius } });
    fx.shape(gloveCurl, { name: 'fingers', size, color: 'primary', color2: 'secondary', color3: 'core', glow: 0, pos: [0, 0, 0.07], facing: 'upright', p: { lean, curl, spread, radius, lag } });
    fx.shape(gloveThumb, { name: 'thumb', size, color: 'primary', color2: 'secondary', color3: 'core', glow: 0, pos: [0, 0, 0.15], facing: 'upright', p: { lean, squeeze, reach: radius + 0.12 } });
    fx.shape(strain, { name: 'pressure', size: u => pressure(u) > 0 ? size(u) : 0, color: 'accent', color2: 'core', glow: 0.35, pos: [0, 0, 0.23], facing: 'upright', p: { lean, pressure, count: Math.round(count), reach } });
    fx.sound('hit', { at: closeTime * 1.4, volume: 0.42, pitch: 0.8 });
  };
}
