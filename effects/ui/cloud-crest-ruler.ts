import { defineEffect } from '../../core/index.ts';
import { surveyedCloud } from '../../shapes/surveyed-cloud.ts';

const square = () => 1;
const duration = 2.4;
const reach = (t: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);

export default defineEffect({
  id: 'ui.cloud-crest-ruler',
  title: 'Cloud crest ruler',
  category: 'ui',
  use: 'Center on a patch of sky to measure three cloud tops in ascending order during an altitude survey.',
  find: {
    en: ['sky ruler marking cloud crests', 'cloud top altitude scale', 'flight height gauge', 'measure cumulus peaks', 'weather survey overlay'],
    zh: ['天空标尺标记云顶', '云层高度测量', '飞行高度刻度', '积云顶端标记', '气象测绘'],
  },
  events: ['ui.confirm'],
  timing: 'once',
  duration,
  center: [0, 2.05],
  extent: 2.5,
  extentMax: 3.1,
  kind: 'sweep',
  objects: ['clouds'],
  params: {
    height: { default: 2.05, min: 1.8, max: 2.6, about: 'Half the height of the calibrated mast.' },
    span: { default: 2.7, min: 2.1, max: 3.45, about: 'Horizontal reach of the farthest measurement.' },
    divisions: { default: 4, min: 2, max: 6, about: 'Number of minor intervals per major division.' },
    weight: { default: 0.075, min: 0.055, max: 0.11, about: 'Stroke weight of the scale and its sight lines.' },
    cloudSize: { default: 0.94, min: 0.68, max: 1.16, about: 'Size of the cloud banks beneath the altitude marks.' },
    pointer: { default: 0.16, min: 0.1, max: 0.24, about: 'Half-width of the diamond over each measured summit.' },
    interval: { default: 0.35, min: 0.22, max: 0.45, about: 'Seconds between successive altitude readings.' },
  },
  variants: {
    quickCheck: { about: 'A compact, fast gauge for a glance at the flight ceiling.', scale: 0.8, speed: 1.35, params: { divisions: 2, interval: 0.22, weight: 0.1, span: 2.1 } },
    highCirrus: { about: 'Fine cool graduations and small distant clouds for high-altitude flight.', colors: ['#70deff', '#465cb4', '#bcffec'], params: { height: 2.6, cloudSize: 0.68, divisions: 6, span: 3.4 } },
    sunset: { about: 'Broad peach banks and amber markers for a slow dusk reading.', colors: ['#ffad78', '#ac527b', '#ffdf73'], speed: 0.82, params: { cloudSize: 1.16, pointer: 0.23, interval: 0.44 } },
  },
  build(fx) {
    const { height, span, divisions, weight, cloudSize, pointer, interval } = fx.p as Record<
      'height' | 'span' | 'divisions' | 'weight' | 'cloudSize' | 'pointer' | 'interval', number>;
    const x = -span * 0.59;
    const lift = 2.05;
    const stroke = weight * Math.sqrt(fx.intensity);
    const steps = 6 * Math.round(divisions);
    const end = (u: number) => reach((0.94 - u) / 0.23);
    const depthSlots = [0.76, -0.82, 0.44];
    fx.ribbon({ name: 'mast', dur: duration, segments: 2, path: s => [x, lift + (2 * s - 1) * height, 0],
      taper: square, head: u => reach(u / 0.29), tail: u => 1 - end(u), width: u => stroke * 1.45 * end(u),
      color: ['secondary', 'primary', 'accent'], glow: 0.22 });
    for (let i = 0; i <= steps; i++) {
      const fraction = i / steps;
      const y = lift + (2 * fraction - 1) * height;
      const major = i % Math.round(divisions) === 0;
      const length = (major ? 0.48 : 0.22) * height / 2.05;
      const show = (u: number) => reach((u - 0.14 * fraction) / 0.12) * reach((0.82 + 0.1 * fraction - u) / 0.18);
      fx.ribbon({ name: 'ticks', dur: duration, segments: 2, path: s => [x - length * s, y, 0], head: show, taper: square,
        width: u => stroke * (major ? 1.15 : 0.65) * show(u), color: major ? 'accent' : 'primary', glow: 0.15 });
    }
    for (let i = 0; i < 3; i++) {
      const anchor = x + span * ((i === 1 ? 0.62 : i === 0 ? 0.86 : 1) + fx.rand.range(-0.055, 0.055));
      const cz = depthSlots[i]! * span * 0.28 + fx.rand.range(-0.08, 0.08);
      const dx = anchor - x;
      const reach3 = Math.hypot(dx, cz) || 1;
      const y = lift + (i - 1) * height * 2 / 3;
      const radius = cloudSize * fx.rand.range(0.9, 1.04);
      const lean = fx.rand.range(-0.18, 0.18);
      const start = (0.24 + interval * i) / duration;
      const lock = start + 0.13;
      const open = (u: number) => reach((u - start) / 0.13);
      const leave = (u: number) => reach((0.86 + 0.035 * i - u) / 0.16);
      const retract = (u: number) => reach((0.79 + 0.035 * i - u) / 0.12);
      const mark = (u: number) => reach((u - lock + 0.02) / 0.075) * reach((0.715 + 0.035 * i - u) / 0.075);
      // Volumetric cumulus bank staggered in depth around the survey mast; 2D uses surveyedCloud unchanged.
      fx.volume({ name: 'clouds', material: 'steam', fallback: surveyedCloud, dur: duration,
        pos: [anchor, y - 0.4 * radius, cz],
        size: u => radius * reach((u - i * 0.045) / 0.19) * leave(u),
        thickness: 0.66, density: 0.9, turbulence: 0.32, flow: 0.05,
        color: 'primary', color2: 'secondary', color3: 'core', p: { lean, lit: mark } });
      fx.ribbon({ name: 'sights', dur: duration, segments: 2, path: s => [x + s * dx, y, s * cz],
        head: u => open(u) * retract(u), taper: square, width: u => stroke * 0.88 * retract(u),
        color: ['secondary', 'accent', 'accent'], glow: 0.28 });
      // A folded pennant on the scale aimed along each cloud's azimuth and a diamond above the summit.
      fx.ribbon({ name: 'flags', dur: duration, segments: 2,
        path: s => [x + 1.6 * pointer * s * (dx / reach3), y, 1.6 * pointer * s * (cz / reach3)],
        head: u => open(u) * retract(u), width: u => 1.7 * pointer * open(u) * retract(u), taper: s => 1 - s, color: 'accent' });
      fx.ribbon({ name: 'markers', dur: duration, segments: 2, path: (s, u) => [anchor, y + 2 * pointer * s * mark(u), cz],
        head: mark, width: u => 2 * pointer * mark(u), taper: s => 1 - Math.abs(2 * s - 1), color: ['accent', 'core', 'accent'], glow: 0.32 });
      fx.sound('hit', { at: lock * duration, volume: 0.14, pitch: 1.15 + i * 0.22 });
    }
  },
});
