import { defineEffect, ease } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { towTube, towGear, tugPlate } from '../../shapes/aircraft-towbar.ts';

const duration = 1.65;
const phase = (x: number) => ease.smooth(Math.max(0, Math.min(1, x)));

export default defineEffect({
  id: 'ambient.aircraft-towbar',
  title: 'Aircraft towbar under tension',
  category: 'ambient',
  use: 'Place midway between the nose gear and the tug as the driver takes up slack and starts towing along +x.',
  find: {
    en: ['aircraft towbar straightening under tension', 'pushback tug taking up slack', 'nose gear tow hitch alignment', 'rigid drawbar swinging straight', 'airplane ground handling'],
    zh: ['飞机牵引杆受力摆正', '飞机前轮牵引', '牵引车拉直拖杆', '机场地勤拖车对正'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration, extent: 3.15, extentMax: 4,
  kind: 'cord', objects: ['noseGear', 'bumper'],
  params: {
    span: { default: 3.3, min: 2.55, max: 3.95, about: 'Distance between the two hitch pins.' },
    gauge: { default: 0.21, min: 0.15, max: 0.29, about: 'Half height of the steel coupling sleeve.' },
    yaw: { default: 0.51, min: 0.24, max: 0.68, about: 'Initial angle of the bar off the towing axis in radians.' },
    pull: { default: 0.83, min: 0.54, max: 1.04, about: 'Seconds until the tug takes the full load.' },
    gear: { default: 0.77, min: 0.56, max: 0.97, about: 'Size of the paired nose wheels and fork.' },
    bands: { default: 4, min: 2, max: 7, about: 'Number of reflective slashes around the barrel.' },
    travel: { default: 0.32, min: 0.14, max: 0.62, about: 'Forward travel of the coupled rig after alignment.' },
  },
  variants: {
    heavy: { about: 'A broad slow coupling and large nose wheels for a heavy aircraft.', params: { gauge: 0.29, gear: 0.97, pull: 1.03, bands: 3 }, colors: ['#ffa321', '#364463', '#e9ebf1'] },
    compact: { about: 'A short thin bar for a light apron tractor making a quick pickup.', params: { span: 2.55, gauge: 0.16, gear: 0.58, yaw: 0.28, pull: 0.56 }, colors: ['#6cdede', '#19515e', '#d3f7ff'] },
    wideTurn: { about: 'A long striped drawbar swings in from a tight turn before rolling out.', params: { yaw: 0.68, span: 3.9, bands: 6, travel: 0.57 }, colors: ['#fa5936', '#522348', '#ffdf70'] },
  },
  build(fx) {
    const { span, gauge, yaw, pull, gear, bands, travel } = fx.p as Record<
      'span' | 'gauge' | 'yaw' | 'pull' | 'gear' | 'bands' | 'travel', number>;
    const calm = fx.reduced;
    const side = fx.rand.sign();
    const start = side * yaw * fx.rand.range(0.87, 1.03) * (calm ? 0.38 : 1);
    const pin = gauge * fx.rand.range(1.03, 1.19);
    const k = Math.sqrt(fx.intensity);
    const size = (u: number) => k * phase((u - 0.028) / 0.075) * phase((0.936 - u) / 0.16);
    const angle = (u: number) => start * (1 - phase((u * duration - 0.09) / (pull - 0.09)));
    const shift = (u: number) => travel * (calm ? 0.2 : 1) * (phase((u * duration - pull) / 0.55) - 0.5);
    // The nose pin is the pivot. Every fitting shares its local frame on the ground, so the shaft never stretches.
    const point = (u: number, along: number, across = 0, lift = 0): [number, number, number] => {
      const a = angle(u), z = size(u);
      return [z * (shift(u) - span / 2 + along * Math.cos(a) - across * Math.sin(a)),
        z * (along * Math.sin(a) + across * Math.cos(a)), z * lift];
    };
    const tractor = 0.42 + gauge * 0.84;
    fx.shape(towGear, { name: 'noseGear', space: 'ground', dur: duration, size: u => gear * size(u),
      pos: u => [point(u, 0)[0] - gear * 0.66 * size(u), 0, 0.04 * size(u)],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0 });
    fx.shape(tugPlate, { name: 'bumper', space: 'ground', dur: duration, size: u => tractor * size(u),
      pos: u => { const [x, y] = point(u, span); return [x + tractor * 0.7 * size(u), y, 0.04 * size(u)]; },
      color: 'accent', color2: 'secondary', color3: 'primary', glow: 0 });
    fx.shape(towTube, { name: 'shaft', space: 'ground', dur: duration,
      size: [u => size(u) * span * 0.625, u => size(u) * gauge * 2.5], pos: u => point(u, span / 2, 0, 0.08), rot: angle,
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { bands: Math.round(bands), aspect: span / (2 * gauge),
        shine: u => calm ? -1 : -0.25 + 1.55 * phase((u * duration - pull + 0.08) / 0.34) } });
    // The locking sleeve slides up to the shoulder and stops as the load transfers.
    for (const edge of [-1, 1]) {
      fx.ribbon({ name: 'collar', space: 'ground', dur: duration * 0.936, segments: 2, taper: () => 1,
        path: (s, u) => point(u * 0.936, span * (0.69 + 0.095 * phase((u * 0.936 * duration - pull + 0.24) / 0.24))
          + edge * gauge * 0.21, (s - 0.5) * 1.86 * gauge, 0.115),
        width: u => gauge * 0.44 * size(u * 0.936), color: edge < 0 ? 'secondary' : 'core', glow: 0 });
    }
    for (const station of [0, span]) {
      fx.shape(disc, { name: 'hitches', space: 'ground', dur: duration, pos: u => point(u, station, 0, 0.11), size: u => size(u) * pin,
        color: 'secondary', color2: 'primary', glow: 0, p: { radius: 0.91, hole: -0.1, bloom: 0 } });
      fx.shape(disc, { name: 'hitches', space: 'ground', dur: duration, pos: u => point(u, station, 0, 0.145), size: u => size(u) * pin * 0.63,
        color: 'accent', color2: 'core', glow: 0, p: { radius: 0.85, hole: -0.1, bloom: 0 } });
      // Short opposing witness strokes appear only at the instant both eyes seat.
      for (const sign of [-1, 1]) {
        fx.ribbon({ name: 'tension', space: 'ground', at: pull - 0.045, dur: 0.37, segments: 4, taper: s => 1 - 0.68 * s,
          path: (s, u) => {
            const t = ease.smooth(u);
            const reach = pin * (1.23 + (0.95 * t + 1.85 * s) * (calm ? 0.38 : 1));
            return point((pull - 0.045 + u * 0.37) / duration, station + (station ? -1 : 1) * reach * 0.65, sign * reach, 0.16);
          },
          width: u => size((pull - 0.045 + u * 0.37) / duration) * gauge * 0.89 * Math.sin(Math.PI * ease.smooth(u)),
          color: ['core', 'secondary'], glow: 0.14 });
      }
    }
    fx.signal('taut', pull);
    fx.feel({ at: pull, shake: 0.055 });
    fx.sound('hit', { at: pull, volume: 0.42, pitch: 0.76 });
  },
});
