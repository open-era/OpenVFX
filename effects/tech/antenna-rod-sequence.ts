import { defineEffect, ease, keys } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { aerialBeacon } from '../../shapes/tech-antenna-rod-sequence.ts';

type Control = 'count' | 'spacing' | 'height' | 'fan' | 'gauge' | 'radius' | 'sweep' | 'linger';

export default defineEffect({
  id: 'tech.antenna-rod-sequence',
  title: 'Sequential glowing antenna rods',
  category: 'tech',
  use: 'Place at the middle of the mounting rail when a transmitter powers up from left to right.',
  find: {
    en: ['sequential glowing antenna rods', 'radio masts lighting up in order', 'transmitter array power up', 'chasing aerial lights'],
    zh: ['天线杆依次发光', '天线阵列逐个点亮', '无线电发射器启动', '信号灯追逐'],
  },
  events: ['ui.ready', 'ui.confirm'],
  timing: 'once',
  duration: 2.45,
  center: [0, 1.1],
  extent: 2.28,
  extentMax: 3.8,
  kind: 'lamprow',
  objects: ['rail', 'masts'],
  params: {
    count: { default: 5, min: 3, max: 7, about: 'Number of antenna rods on the rail.' },
    spacing: { default: 0.64, min: 0.48, max: 0.84, about: 'Distance between neighbouring sockets.' },
    height: { default: 2.42, min: 1.55, max: 3.15, about: 'Height of the tallest mast above the rail.' },
    fan: { default: 0.28, min: 0, max: 0.58, about: 'Outward lean at each end in units; 0 keeps the rods parallel.' },
    gauge: { default: 0.105, min: 0.072, max: 0.15, about: 'Thickness of the rods and their conducting sleeves.' },
    radius: { default: 0.53, min: 0.32, max: 0.69, about: 'Reach of the light around each transmitting tip.' },
    sweep: { default: 1.14, min: 0.77, max: 1.32, about: 'Seconds between the first and last ignition.' },
    linger: { default: 0.62, min: 0.43, max: 0.75, about: 'Seconds that each rod carries a charge.' },
  },
  variants: {
    shortwave: {
      about: 'Three stout amber aerials signal in quick succession on a portable radio.',
      colors: ['#ffb83d', '#994738', '#ff752c'], speed: 1.35,
      params: { count: 3, height: 1.62, gauge: 0.15, spacing: 0.75, fan: 0.46, linger: 0.46 },
    },
    relayBank: {
      about: 'Seven parallel blue masts hold a long overlapping signal for a relay station.',
      colors: ['#68eeff', '#5056c7', '#35cea9'],
      params: { count: 7, fan: 0, spacing: 0.53, gauge: 0.08, sweep: 0.9, linger: 0.75, radius: 0.38 },
    },
    deepSpace: {
      about: 'Tall violet aerials spread wide and transmit slowly with large rings of light.',
      colors: ['#dd87ff', '#674db2', '#ff69a4'], speed: 0.74,
      params: { height: 3.1, fan: 0.58, spacing: 0.8, radius: 0.69, sweep: 1.32 },
    },
  },
  build(fx) {
    const { count, spacing, height, fan, gauge, radius, sweep, linger } = fx.p as Record<Control, number>;
    const n = Math.round(count);
    const k = Math.sqrt(fx.intensity);
    const w = gauge * k;
    const span = (n - 1) * spacing * k / 2;
    const calm = fx.reduced;
    const soft = fx.look.solid === 0;
    const duration = fx.duration - 0.085;
    const end = Math.max(0.78, (0.095 + sweep + linger) / duration);
    const extend = keys([0, 0.7], [0.037, 1], [end, 1], [0.978, 0]);
    const stand = keys([0, 0.78], [0.037, 1], [end + 0.02, 1], [1, 0]);
    const rail = { name: 'rail', dur: duration };
    const masts = { name: 'masts', dur: duration };
    const reach = span + 1.85 * w;
    // The rail runs on a diagonal in depth, so every mast base sits at its own distance from the viewer.
    const depth = 0.50 * k;
    const slope = span > 0 ? depth / span : 0;
    const zAt = (x: number): number => x * slope;
    fx.ribbon({ ...rail, segments: 6, path: s => {
      const x = (2 * s - 1) * reach;
      return [x, 0, zAt(x)];
    },
      width: u => 1.86 * w * stand(u), taper: () => 1, color: ['secondary', 'primary', 'secondary'] });
    fx.ribbon({ ...rail, segments: 4, path: s => {
      const x = (2 * s - 1) * reach;
      return [x, 0.51 * w, zAt(x)];
    },
      width: u => 0.42 * w * stand(u), color: 'accent' });

    const tips: { tip: [number, number, number]; flare: number; arrival: number; time: number }[] = [];
    for (let i = 0; i < n; i++) {
      const side = 2 * i / (n - 1) - 1;
      const x = span * side;
      const lean = side * fan * k;
      const baseZ = side * depth;
      const leanZ = side * fan * k * 0.67;
      const h = height * k * (1 - 0.26 * Math.abs(side) + fx.rand.range(-0.032, 0.032));
      const tip: [number, number, number] = [x + lean, h, baseZ + leanZ];
      const rod = (s: number): [number, number, number] => [x + lean * s, h * s, baseZ + leanZ * s];
      const at = 0.095 + sweep * i / (n - 1);
      const flare = radius * k * fx.rand.range(0.92, 1.04);
      fx.ribbon({ ...masts, path: (s, u) => rod(s * extend(u)), segments: 4, width: u => w * stand(u),
        taper: s => 1.25 - 0.39 * s, color: ['secondary', 'primary', 'secondary'] });
      fx.ribbon({ ...rail, path: s => rod(0.135 * s), segments: 3,
        width: u => 2.65 * w * stand(u), taper: s => 1 - 0.24 * s, color: ['secondary', 'accent', 'secondary'] });
      fx.ribbon({ ...masts, path: (s, u) => rod((0.55 + 0.05 * s) * extend(u)), segments: 2,
        width: u => 1.75 * w * stand(u), color: 'accent' });
      fx.ribbon({ ...masts, path: (s, u) => rod(extend(u) + (2 * s - 1) * w * stand(u) / h),
        segments: 8, taper: s => Math.sqrt(4 * s * (1 - s)), width: u => 2 * w * stand(u),
        color: ['secondary', 'primary', 'secondary'] });

      // The moving contact reaches the terminal before the signal leaves it.
      const rise = calm ? 0.1 : 0.29;
      const head = (u: number) => calm ? 1 : ease.out(Math.min(1, u / rise));
      const energy = keys([0, 0], [rise, 1], [0.46, 0.91], [0.79, 0.42], [1, 0]);
      const tail = (u: number) => calm ? 0 : ease.in(Math.max(0, (u - 0.54) / 0.46));
      fx.ribbon({ name: 'current', at, dur: linger, path: rod, segments: 6, head, tail,
        width: u => w * (calm ? 1.45 : 2.28) * energy(u),
        color: ['accent', 'primary', 'accent'], glow: 0.46 });
      fx.ribbon({ name: 'current', at, dur: linger, path: rod, segments: 4, head, tail,
        width: u => w * 0.87 * energy(u), color: ['primary', 'core'], glow: 0.7 });
      const arrival = at + rise * linger;
      tips.push({ tip, flare, arrival, time: (1 - rise) * linger });
      fx.sound('pop', { at: arrival, pitch: 0.92 + 0.86 * i / (n - 1), volume: 0.18 });
    }

    // Keep the hardware together so all of its ribbons batch before the lit tips.
    for (const { tip, flare, arrival, time } of tips) {
      const pulse = keys([0, 0], [0.17, 1], [0.45, 0.72], [1, 0]);
      fx.shape(aerialBeacon, { name: 'beacons', at: arrival, dur: time, pos: tip,
        size: u => flare * pulse(u), p: { bulb: 0.16 + 1.04 * w / flare },
        color: 'accent', color2: 'primary', color3: 'core', glow: 0.6 });
      fx.shape(ring, { name: 'signal', at: arrival, dur: time, pos: tip, facing: 'upright',
        size: u => flare * (calm ? 0.63 : 1) * (soft ? 1 : Math.min(1, 2.6 * (1 - u))),
        color: 'primary', color2: 'accent',
        p: { radius: u => calm ? 0.74 : 0.24 + 0.62 * ease.outCubic(u),
          width: u => soft ? 0.147 * pulse(u) : 0.19 * Math.min(1, 9 * u), bloom: soft ? 0.86 : 0 }, glow: 0.38 });
    }
  },
});
