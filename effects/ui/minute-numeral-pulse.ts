import { defineEffect, ease, fall } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { disc } from '../../shapes/basic.ts';
import { minuteNumbers, minuteTrack } from '../../shapes/minute-numeral-pulse.ts';

const tick = Math.PI / 30;

function minuteCue(calm: boolean) {
  return (fx: Fx) => {
    const { radius, minute, hour, marks, weight, swell, linger, reach, bezel } = fx.p as Record<
      'radius' | 'minute' | 'hour' | 'marks' | 'weight' | 'swell' | 'linger' | 'reach' | 'bezel', number>;
    const size = radius * Math.sqrt(fx.intensity);
    const polish = fx.rand.range(0, Math.PI);
    const end = fall(0.68, ease.smooth);
    const face = (u: number) => size * end(Math.min(1, u / 0.94));
    const step = (u: number) => ease.outCubic(Math.min(1, u / 0.15));
    const beat = (u: number) => {
      const t = Math.max(0, u - 0.1);
      return ease.outCubic(Math.min(1, t / 0.15)) * (1 - ease.smooth(Math.min(1, Math.max(0, t - 0.15) / linger)));
    };
    const minutes = (u: number) => Math.round(minute) - 1 + (calm ? 1 : step(u));
    const long = (u: number) => tick * minutes(u);
    const short = (u: number) => tick * (5 * Math.round(hour) + minutes(u) / 12);

    fx.shape(minuteTrack, {
      name: 'rim', size: face, color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.05,
      p: { divisions: 12 * Math.round(marks), weight: bezel, polish },
    });
    fx.shape(minuteNumbers, {
      name: 'numerals', size: face, color: 'primary', color2: 'accent', color3: 'core', glow: 0.3,
      p: {
        height: u => 0.089 * (1 + swell * beat(u) * (calm ? 0.18 : 1)),
        weight: u => weight * (1 + 0.18 * beat(u)), beat,
        sweep: u => calm ? 0 : -1.3 + 2.6 * ease.smooth(Math.min(1, Math.max(0, u - 0.1) / (0.15 + 0.55 * linger))),
      },
    });
    for (const isMinute of [false, true]) {
      const bearing = isMinute ? long : short;
      fx.ribbon({
        name: isMinute ? 'minuteHand' : 'hourHand',
        path: (s, u) => {
          const r = face(u) * (s * (reach * (isMinute ? 1 : 0.65) + 0.085) - 0.085);
          return [r * Math.sin(bearing(u)), r * Math.cos(bearing(u))];
        },
        width: u => face(u) * (isMinute ? 0.045 : 0.076), taper: s => 1 - s ** 4,
        color: isMinute ? ['primary', 'accent'] : ['secondary', 'primary'], glow: 0.08,
        alpha: u => end(Math.min(1, u / 0.94)),
      });
    }
    fx.shape(disc, { name: 'pivot', size: u => face(u) * 0.094, color: 'accent', color2: 'core',
      p: { radius: 0.82, hole: -0.1, bloom: 0.15 } });
    fx.sound('sparkle', { at: fx.duration * 0.1, volume: 0.21, pitch: 1.26 });
  };
}

export default defineEffect({
  id: 'ui.minute-numeral-pulse', title: 'Clock number pulse', category: 'ui',
  use: 'Play at the centre of a clock on each minute change, passing the new hour and minute to pulse the twelve numbers as the hand clicks forward.',
  find: {
    en: ['clock numbers pulse each minute', 'minute change', 'clock numerals light up', 'analog clock tick', 'hour digits swell', 'watch face number glow'],
    zh: ['时钟数字每分钟脉动', '分钟切换', '钟面数字发光', '分针跳动', '整分钟提示'],
  },
  events: ['ui.ready'], timing: 'once', duration: 1, extent: 2.4, extentMax: 3.2,
  kind: 'hud', objects: ['rim', 'hourHand', 'minuteHand', 'pivot'],
  params: {
    radius: { default: 2.4, min: 1.65, max: 3.2, about: 'Outer size of the clock in game units.' },
    minute: { default: 10, min: 0, max: 59, about: 'Minute indicated after the hand steps forward.' },
    hour: { default: 10, min: 1, max: 12, about: 'Hour indicated at the end of the step.' },
    marks: { default: 5, min: 1, max: 6, about: 'Number of divisions per hour along the edge.' },
    weight: { default: 0.17, min: 0.13, max: 0.19, about: 'Stroke weight of each numeral relative to its height.' },
    swell: { default: 0.42, min: 0.18, max: 0.51, about: 'Extra fraction of numeral height at the pulse crest.' },
    linger: { default: 0.36, min: 0.19, max: 0.49, about: 'Seconds the lit numerals take to relax at normal speed.' },
    reach: { default: 0.53, min: 0.37, max: 0.55, about: 'Length of the minute hand relative to the clock radius.' },
    bezel: { default: 0.024, min: 0.013, max: 0.048, about: 'Width of the metal rim in clock radii.' },
  },
  variants: {
    brass: { about: 'A brass railway clock with a broad rim and slow amber pulse.', colors: ['#f9c55f', '#a75228', '#fff1b2'],
      params: { bezel: 0.047, weight: 0.18, linger: 0.48, hour: 8, minute: 0 } },
    overlay: { about: 'Only the luminous numbers for a game with its own hands and case.', objects: false,
      colors: ['#49d6da', '#3462de', '#edffff'], params: { swell: 0.5 } },
    compact: { about: 'A small, brisk reminder with bold digits and only twelve index marks.', scale: 0.78, speed: 1.32,
      params: { marks: 1, reach: 0.41, weight: 0.19, minute: 35, hour: 2 }, colors: ['#ff89ac', '#9a62e6', '#ffe092'] },
    prismTicks: {
      about: 'A bright dial whose ticks and numbers flash through a cycling rainbow of colours.',
      colors: [
        { at: 0, color: '#ff2d95' }, { at: 0.17, color: '#ff8a3d' }, { at: 0.34, color: '#ffe93d' },
        { at: 0.5, color: '#4dff7a' }, { at: 0.67, color: '#33d6ff' }, { at: 0.84, color: '#9a5cff' },
        { at: 1, color: '#ff2d95' },
      ],
      speed: 1.1, glow: 1.25,
      params: { bezel: 0.04, marks: 6, weight: 0.18, swell: 0.51, linger: 0.19 },
      parts: {
        rim: {
          colors: [
            { at: 0, color: '#9a5cff' }, { at: 0.25, color: '#ffe93d' }, { at: 0.5, color: '#33d6ff' },
            { at: 1, color: '#ff2d95' },
          ],
          glow: 1.5,
        },
        numerals: {
          colors: [
            { at: 0, color: '#fff6a8' }, { at: 0.25, color: '#ffb13d' }, { at: 0.5, color: '#33e6ff' },
            { at: 0.75, color: '#b06bff' }, { at: 1, color: '#33e6ff' },
          ],
          glow: 1.4, brightness: 1.1,
        },
      },
    },
  },
  build: minuteCue(false), reduced: minuteCue(true),
});
