import { defineEffect } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { pipeLamp } from '../../shapes/pipe-lamp.ts';

const turn = Math.PI * 2;

function lights(calm: boolean) {
  return function build(fx: Fx) {
    const { span, bend, bore, count, bulb, glint, beats } = fx.p as Record<
      'span' | 'bend' | 'bore' | 'count' | 'bulb' | 'glint' | 'beats', number>;
    const k = Math.sqrt(fx.intensity);
    const n = Math.round(count);
    const close = { size: (u: number) => Math.max(0, 1 - u * 1.6) ** 2,
      alpha: (u: number) => Math.max(0, 1 - u * 1.5) };
    const path = (s: number): [number, number, number] =>
      [span * (s - 0.5), bend * Math.sin(turn * s), -bend * 0.78 * Math.cos(turn * s)];

    // Set the polished edge in from the wall along the local normal, even on steep bends.
    const rail = (s: number): [number, number, number] => {
      const [x, y, z] = path(s);
      const slope = turn * bend * Math.cos(turn * s);
      const inset = bore * 0.32 / Math.hypot(span, slope);
      return [x - slope * inset, y + span * inset, z + bore * 0.14];
    };
    const collar = (s: number) => {
      const t = Math.min(s, 1 - s);
      return t < 0.036 ? 1.55 : t < 0.055 ? 1.17 : 1;
    };
    const pipe = { name: 'pipe', path, segments: 80, head: 1, tail: 0, close };
    fx.ribbon({ ...pipe, width: bore, taper: collar, color: 'secondary', glow: 0 });
    const reflection = (u: number) => Math.sin(turn * u) * (calm ? 0.025 : 0.09);
    fx.ribbon({ ...pipe, width: u => bore * (0.64 + reflection(u)), taper: () => 1, color: 'primary', glow: 0.12 });
    fx.ribbon({ ...pipe, name: 'sheen', path: rail, width: u => bore * (0.16 - reflection(u)), taper: () => 1, color: 'accent', glow: 0.2 });

    for (const end of [0.025, 0.975]) {
      const [x, y, z] = path(end);
      const slope = turn * bend * Math.cos(turn * end);
      const depth = bore * 0.86 / Math.hypot(span, slope);
      const flange = (t: number): [number, number, number] =>
        [x - (2 * t - 1) * slope * depth, y + (2 * t - 1) * span * depth, z];
      const rim = { ...pipe, path: flange, segments: 4, taper: () => 1 };
      fx.ribbon({ ...rim, width: bore * 0.68, color: 'secondary' });
      fx.ribbon({ ...rim, width: bore * 0.36, color: ['primary', 'accent', 'primary'] });
    }

    // Walk the pipe by distance so the bulbs stay evenly spaced through both elbows.
    const lengths = [0];
    let length = 0;
    for (let i = 1; i <= 80; i++) {
      const [, y] = path(i / 80);
      const [, prev] = path((i - 1) / 80);
      length += Math.hypot(span / 80, y - prev);
      lengths.push(length);
    }
    let segment = 1;
    const start = fx.rand.next();
    for (let i = 0; i < n; i++) {
      const distance = length * (0.1 + 0.8 * i / (n - 1));
      while (segment < 80 && lengths[segment]! < distance) segment++;
      const a = lengths[segment - 1]!;
      const [bx, by, bz] = path((segment - 1 + (distance - a) / (lengths[segment]! - a)) / 80);
      const pos: [number, number, number] = [bx, by, bz + bore * 0.12];
      const phase = start + i * 0.382 + (fx.rand.next() - 0.5) * 0.13;
      const cycles = calm ? 1 : Math.round(beats) + (i % 3 === 0 ? 1 : 0);
      const radius = bulb * (0.9 + 0.2 * fx.rand.next()) * Math.min(1.35, k);
      const pulse = (u: number) => (0.5 + 0.5 * Math.cos(turn * (cycles * u - phase))) ** (calm ? 1 : 4);
      const shine = (u: number) => calm ? 0.36 + 0.16 * pulse(u) : pulse(u);
      const tint = i % 3 === 1 ? 'primary' : 'accent';
      const spacing = 0.8 * length / (n - 1);
      const cross = Math.min(0.72, 0.61 * spacing / (radius * glint));
      const box = Math.max(4.2, glint * 1.47);
      fx.shape(pipeLamp, { name: 'bulbs', pos, close, color: tint, color2: 'core',
        color3: fx.look.solid > 0 ? 'secondary' : 'core', glow: 0.52,
        size: u => radius * box * (0.55 + 0.45 * shine(u)),
        p: { shine, crossSpan: cross,
          glass: u => (0.7 + 0.49 * shine(u)) / (box * (0.55 + 0.45 * shine(u))),
          ray: u => glint * (0.16 + shine(u)) / (box * (0.55 + 0.45 * shine(u))) },
      });
    }
    fx.sound('pop', { volume: 0.18, pitch: 1.5 });
  };
}

export default defineEffect({
  id: 'light.pipe-twinkles',
  title: 'Twinkling lights along a curved pipe',
  category: 'light',
  kind: 'glow',
  objects: ['pipe', 'sheen'],
  use: 'Center this on a winding conduit to mark an active route with individually twinkling lamps.',
  find: {
    en: ['twinkling lights curving pipe', 'sparkling bulbs along a bent tube', 'winding conduit lights', 'curved pipe fairy lights'],
    zh: ['弯管上闪烁的灯光', '沿管道闪亮的灯串', '弯曲管线指示灯'],
  },
  events: ['ambient.fireflies'],
  timing: 'loop', duration: 3, release: 0.45, elemental: true,
  extent: 2.65, extentMax: 3.4,
  params: {
    span: { default: 4.6, min: 3.6, max: 5.8, about: 'Distance between the two pipe openings.' },
    bend: { default: 0.82, min: 0.32, max: 1.18, about: 'Height of each bend above or below the middle.' },
    bore: { default: 0.31, min: 0.15, max: 0.4, about: 'Width of the pipe between the end collars.' },
    count: { default: 9, min: 5, max: 12, about: 'Number of lamps spaced along the pipe.' },
    bulb: { default: 0.15, min: 0.1, max: 0.19, about: 'Radius of each glass bulb before it brightens.' },
    glint: { default: 3.4, min: 2, max: 4.6, about: 'Length of the star rays in bulb radii.' },
    beats: { default: 2, min: 1, max: 4, about: 'Base number of twinkles per lamp in each loop.' },
  },
  variants: {
    marquee: { about: 'A close row of quick pink and gold lights outlines a shallow curve.',
      colors: ['#f34b88', '#692659', '#ffc246', '#fff9c0'], params: { count: 12, bend: 0.44, beats: 4, bulb: 0.12 } },
    deepSea: { about: 'Five cool beacons slowly brighten on a thick, deeply bent pipe.',
      colors: ['#1787af', '#123768', '#5fffd1'], params: { count: 5, bend: 1.12, bore: 0.33, beats: 1, bulb: 0.19 } },
    fairyWire: { about: 'Fine amber lights with long star points follow a narrow winding wire.',
      colors: ['#ef952c', '#903d29', '#ffe488'], params: { span: 3.8, bore: 0.15, glint: 4.6, bulb: 0.12, count: 7 } },
  },
  build: lights(false),
  reduced: lights(true),
});
