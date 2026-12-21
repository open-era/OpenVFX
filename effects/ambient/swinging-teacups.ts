import { defineEffect, keys, TAU, type Fx, type Vec2 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { teaChina } from '../../shapes/swinging-teacups.ts';

type Setting = 'count' | 'cupSize' | 'spacing' | 'drop' | 'swing' | 'cycles' | 'cordWidth' | 'handle';

const hang = (motion: number) => function build(fx: Fx<Setting>) {
  const { count, cupSize, spacing, drop, swing, cycles, cordWidth, handle } = fx.p as Record<Setting, number>;
  const n = Math.round(count);
  const pitch = spacing * cupSize;
  const half = (n - 1) * pitch / 2;
  const phase = fx.rand.range(-0.45, 0.45);
  const drive = motion * swing * Math.min(1.25, Math.sqrt(fx.intensity));
  const beat = (u: number) => TAU * Math.round(cycles) * u + phase;
  const angle = (u: number) => drive * Math.sin(beat(u));
  const close = { size: keys([0, 1], [0.26, 1], [0.66, 0.32], [0.84, 0]) };
  const wire = { head: 1, tail: 0, taper: () => 1, segments: 4,
    close: { size: keys([0, 1], [0.18, 0.9], [0.42, 0]), alpha: keys([0, 1], [0.32, 1], [0.42, 0]) } };
  const end = half + 0.43 * cupSize;
  const railWidth = 0.14 + cordWidth * 0.7;
  fx.ribbon({ ...wire, name: 'rail', width: railWidth, color: 'secondary',
    path: s => [(2 * s - 1) * end, 0.05] });
  const shine = (u: number) => 0.56 * end * Math.sin(beat(u)) * motion;
  fx.ribbon({ ...wire, name: 'rail', width: railWidth * 0.32, color: ['accent', 'core', 'accent'],
    taper: s => Math.sin(Math.PI * s), segments: 16,
    path: (s, u) => [shine(u) + (2 * s - 1) * end * 0.43, 0.05 + railWidth * 0.26] });

  for (let i = 0; i < n; i++) {
    const pivot = i * pitch - half;
    const size = cupSize * fx.rand.range(0.95, 1.025);
    const length = drop + fx.rand.range(-0.07, 0.07);
    const tilt = (u: number) => angle(u) * 0.64 - drive * 0.16 * Math.cos(beat(u));
    const knot = (u: number): Vec2 => [pivot + length * Math.sin(angle(u)), -length * Math.cos(angle(u))];
    // A short bridle splits at the knot; both ends ride the tilted lip.
    const local = (u: number, x: number, y: number): Vec2 => {
      const [a, b] = knot(u);
      const c = Math.cos(tilt(u)), s = Math.sin(tilt(u));
      return [a + size * (x * c - y * s), b + size * (x * s + y * c)];
    };
    fx.ribbon({ ...wire, name: 'cords', width: cordWidth, color: ['accent', 'secondary'],
      path: (s, u) => [pivot + s * length * Math.sin(angle(u)), -s * length * Math.cos(angle(u))] });
    for (const side of [-1, 1]) {
      fx.ribbon({ ...wire, name: 'cords', width: cordWidth * 0.92, color: 'secondary',
        path: (s, u) => local(u, side * s * 0.675, -0.57 * s) });
    }
    fx.shape(ring, { name: 'eyelets', size: 0.28 * cupSize, pos: u => [0.035 * Math.sin(angle(u)) + pivot, 0],
      color: 'core', color2: 'accent', p: { radius: 0.4, width: 0.24, bloom: 0 }, close: wire.close });
    fx.shape(teaChina, { name: 'cups', pos: u => local(u, 0.14, -0.95), rot: tilt, size,
      color: 'core', color2: 'secondary', color3: i % 2 ? 'primary' : 'accent',
      p: { handle, flower: fx.rand.angle(), glint: u => -0.24 * tilt(u) }, close });
  }
  fx.sound('hit', { volume: 0.08, pitch: 1.72 });
};

export default defineEffect({
  id: 'ambient.swinging-teacups', category: 'ambient', title: 'Hanging teacups swinging together',
  use: 'Place the midpoint of the rail under a shelf to make a row of porcelain teacups swing in unison.',
  find: {
    en: ['hanging teacups swinging together', 'tea cups swaying in unison', 'dangling china cups', 'swinging crockery rack'],
    zh: ['悬挂的茶杯一起摇摆', '同步摆动的茶杯', '吊着的瓷杯', '茶杯架晃动'],
  },
  events: ['ambient.dust'], kind: 'cord', objects: ['rail', 'eyelets', 'cups'],
  timing: 'loop', duration: 3, release: 0.52, center: [0, -1.48], extent: 4.1, extentMax: 7.2,
  params: {
    count: { default: 3, min: 2, max: 4, about: 'Number of cups on the rail.' },
    cupSize: { default: 0.92, min: 0.72, max: 1.06, about: 'Size of the china and its bridle in units.' },
    spacing: { default: 2.15, min: 2.04, max: 2.52, about: 'Distance between eyelets in cup sizes.' },
    drop: { default: 1.84, min: 1.15, max: 2.55, about: 'Length of each cord down to its fork.' },
    swing: { default: 0.39, min: 0.12, max: 0.58, about: 'Peak angle of the cords in radians.' },
    cycles: { default: 1, min: 1, max: 3, about: 'Whole swings per loop, rounded to preserve the rhythm.' },
    cordWidth: { default: 0.102, min: 0.067, max: 0.15, about: 'Thickness of the cord and matching rail trim.' },
    handle: { default: 1, min: 0.76, max: 1.17, about: 'Width of the open handle on each cup.' },
  },
  variants: {
    pair: { about: 'Two large cups rock on short cords under a small shelf.', params: { count: 2, cupSize: 1.06, drop: 1.2, spacing: 2.28 } },
    gust: { about: 'A sudden breeze sends four small cups into a brisk, wide swing.', params: { count: 4, cupSize: 0.76, swing: 0.56, cycles: 2 } },
    willow: { about: 'Blue and white cups move gently at the ends of long fine threads.', colors: ['#498ed6', '#163973', '#73b8e5', '#fffaf1'], params: { drop: 2.48, swing: 0.17, cordWidth: 0.07 }, speed: 0.75 },
  },
  build: hang(1), reduced: hang(0.16),
});
