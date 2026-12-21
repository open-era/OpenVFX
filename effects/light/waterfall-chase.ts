import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { cascadeBead } from '../../shapes/cascade-bead.ts';

type Param = 'reach' | 'height' | 'width' | 'bend' | 'count' | 'radius' | 'travel' | 'spray';
const duration = 2.8;
const tau = 2 * Math.PI;

function build(fx: Fx<Param>) {
  const { reach, height, width, bend, count, radius, travel, spray } = fx.p as Record<Param, number>;
  const calm = fx.reduced;
  const flat = fx.look.solid > 0;
  const k = Math.sqrt(fx.intensity);
  const n = Math.round(count);
  const phase = fx.rand.range(-0.4, 0.4);
  const lip = -0.26 * width;
  const bank = keys([0, 0], [0.1, 0.93], [0.32, 1], [0.84, 1], [0.9, 0.82], [0.93, 0]);
  const draining = (u: number) => ease.in(clamp01((u - 0.75) / 0.17));
  const pool = keys([0, 0], [0.16, 1], [0.8, 1], [0.96, 0]);
  const route = (s: number): [number, number] => [
    lip - reach * (1 - s),
    height * (0.23 + 0.77 * ease.smooth(s)) + bend * Math.sin(tau * s + phase) * Math.sin(Math.PI * s),
  ];
  // The water rolls over a rounded shoulder, narrows, then spreads where it hits the pool.
  const stream = (s: number, lane: number, u: number): [number, number] => [
    width * (lane * (0.86 + 0.22 * s ** 5) - 0.26 * (1 - s) ** 9
      + (calm ? 0 : 0.018) * Math.sin(12 * s - 17 * u + lane * 9 + phase) * s),
    height * (1 - s ** 1.4) + 0.055 * width * Math.cos(4 * lane) * (1 - s),
  ];
  if (!flat) {
    fx.shape(glow, { name: 'radiance', dur: duration, pos: [0, height * 0.5],
      size: [width * 1.14, height * 0.78], alpha: u => 0.54 * bank(u),
      color: 'secondary', color2: 'primary', glow: 0.92 });
  }
  for (let i = 0; i < 2; i++) {
    const wave = (u: number) => calm ? 0.25 + i * 0.55 : (3 * u + i * 0.5) % 1;
    fx.shape(ring, { name: 'ripples', dur: duration, pos: [0, -0.025],
      size: [u => width * (0.65 + 0.79 * wave(u)), u => width * (0.12 + 0.18 * wave(u))],
      color: 'primary', color2: 'accent', glow: 0.45,
      p: { radius: 0.66, bloom: 0.12, width: u => 0.1 * pool(u) * Math.sin(Math.PI * wave(u)) },
      alpha: u => pool(u) * Math.sin(Math.PI * wave(u)) });
  }
  for (let i = 0; i < 7; i++) {
    const lane = (i - 3) / 7;
    const thick = fx.rand.range(0.18, 0.245) * width;
    fx.ribbon({ name: 'waterfall', dur: duration, segments: 16, tail: draining,
      path: (s, u) => stream(s, lane, u), width: u => thick * bank(u),
      taper: s => 0.94 + 0.13 * Math.cos(9 * s + i) + 0.32 * s ** 5,
      color: i % 3 === 0 ? ['accent', 'secondary', 'primary'] : ['primary', 'primary', 'secondary'],
      alpha: flat ? 1 : 0.78, glow: 0.32 });
  }
  fx.ribbon({ name: 'waterfall', dur: duration, segments: 20,
    path: s => [lip + width * (s - 0.5) * 0.91, height + 0.055 * width * Math.cos(4 * (s - 0.5))],
    width: u => 0.14 * width * bank(u) * (1 - clamp01((u - 0.72) * 16)),
    taper: s => Math.sin(Math.PI * s) ** 0.5, color: ['accent', 'core', 'primary'], glow: 0.76 });
  for (let i = 0; i < 7; i++) {
    const lane = (i - 3) / 7;
    const thick = fx.rand.range(0.11, 0.21) * width;
    const offset = fx.rand.range(0, 1);
    const front = (u: number) => calm ? offset : (offset + 4 * u) % 1;
    fx.ribbon({ name: 'currents', dur: duration, segments: 8,
      path: (s, u) => stream(s, lane - 0.025, u),
      head: u => clamp01(1.45 * front(u)), tail: u => Math.max(draining(u), clamp01(1.45 * front(u) - 0.45)),
      taper: s => 0.64 + 0.34 * Math.sin(Math.PI * s), width: u => 0.38 * thick * bank(u),
      color: i % 2 ? 'core' : 'accent', glow: 0.65 });
  }
  fx.ribbon({ name: 'guide', dur: duration, segments: 48, path: route,
    tail: u => calm ? 0 : clamp01((duration * u - 2.06 + travel) / travel),
    width: u => radius * (flat ? 0.41 : 0.32) * k * bank(u), taper: s => Math.sin(Math.PI * s) ** 0.45,
    color: ['secondary', 'primary', 'accent'], glow: 0.62 });

  // Each pearl hands its tail to one bright rivulet at the instant it crosses the lip.
  const spacing = (1.94 - travel) / ((n - 1) * travel);
  const tailLength = Math.min(0.16, 0.76 * spacing);
  const bead = radius / Math.sqrt(1 + (radius / (0.54 * reach * spacing)) ** 2);
  const lights = Array.from({ length: n }, (_, i) => {
    const start = 0.03 + i * spacing * travel;
    const r = bead * k * (flat ? 1.24 : 1) * fx.rand.range(0.86, 1.14);
    const lane = fx.rand.range(-0.35, 0.35);
    const point = (s: number): [number, number] => {
      const [x, y] = route(s);
      return [x + lane * width * 0.86 * s ** 6, y];
    };
    const light = keys([0, 0], [0.14, 1], [0.87, 1], [1, 0]);
    const fixed = (i + 0.6) / n;
    const pos = (u: number) => point(calm ? fixed : u);
    const color: 'primary' | 'accent' = i % 2 === 0 ? 'accent' : 'primary';
    fx.ribbon({ name: 'tails', at: start, dur: travel, segments: 10,
      path: (s, u) => point(Math.max(0, (calm ? fixed : u) - (1 - s) * (calm ? 0.05 : tailLength))),
      width: u => r * 0.94 * light(u), taper: s => s ** 0.85, color: ['secondary', color, 'core'], glow: 0.82 });
    fx.ribbon({ name: 'currents', at: start + travel - 0.08, dur: 0.54, segments: 10,
      path: (s, u) => stream(s, lane, (start + travel - 0.08 + u * 0.54) / duration),
      head: u => calm ? 0.36 : clamp01(1.33 * u), tail: u => calm ? 0 : clamp01(1.33 * u - 0.33),
      width: u => r * 0.86 * light(u), taper: s => 1 - 0.65 * s, color: ['core', color, 'core'], glow: 0.85 });
    return { start, pos, r, light, color };
  });
  for (let i = 0; i < 2; i++) {
    fx.ribbon({ name: 'foam', dur: duration * 0.96, segments: 42,
      tail: u => 0.5 * ease.in(clamp01((u - 0.87) / 0.12)),
      head: u => 1 - 0.5 * ease.in(clamp01((u - 0.87) / 0.12)),
      path: (s, u) => [(s - 0.5) * width * (1.28 - 0.22 * i),
        width * (0.025 + 0.045 * i + 0.024 * Math.sin(s * tau * 6 + (calm ? 0 : 15 * u)))],
      width: u => width * (0.2 - 0.08 * i) * pool(u),
      taper: s => Math.sin(Math.PI * s) ** 0.45 * (1.1 + 0.32 * Math.sin(7 * tau * s + i)),
      color: i ? ['primary', 'core', 'accent'] : ['accent', 'primary', 'secondary'], glow: 0.55 });
  }
  for (const { start, pos, r, light, color } of lights) {
    fx.shape(cascadeBead, { name: 'lights', at: start, dur: travel, pos,
      size: u => r * (flat ? 1.36 : 2.85) * light(u), color, color2: 'core',
      p: { radius: flat ? 0.61 : 0.29 }, glow: 0.93 });
  }
  fx.sprites({ name: 'spray', at: 0.26, emit: 1.83, count: Math.round(spray * fx.intensity),
    from: { shape: 'line', from: [-0.43 * width, 0.06], to: [0.43 * width, 0.06] },
    sprite: 'mote', life: [0.31, 0.51], dir: Math.PI / 2, spread: 2.2, speed: calm ? 0.7 : [1.6, 3.3],
    gravity: calm ? 3 : 11, drag: 1.8, size: [0.046 * k, 0.09 * k], sizeOver: keys([0, 0.5], [0.25, 1], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: 0.72 });
  fx.sound('chime', { at: 0.03 + travel, volume: 0.34 });
}

export default defineEffect({
  id: 'light.waterfall-chase', title: 'Light chase to a glowing waterfall', category: 'light',
  use: 'Place at the splash pool to lead the eye up a winding path of lights and over the lip of a luminous waterfall.',
  find: {
    en: ['lights chase toward glowing waterfall', 'trail of lights flowing into a waterfall', 'glowing cascade with chasing orbs', 'winding lights to luminous falls'],
    zh: ['光点追逐奔向发光瀑布', '流光汇入瀑布', '发光水帘与追逐的光球'],
  },
  timing: 'once', duration, events: ['ui.select'], elemental: true, kind: 'lamprow', objects: [],
  center: [-1.46, 1.36], extent: 3.12, extentMax: 3.98,
  params: {
    reach: { default: 3.84, min: 2.8, max: 4.65, about: 'Horizontal run of the trail before the drop.' },
    height: { default: 3, min: 2.25, max: 3.8, about: 'Height of the waterfall above the pool.' },
    width: { default: 1.28, min: 0.84, max: 1.78, about: 'Breadth of the curtain, foam and spreading ripples.' },
    bend: { default: 0.58, min: 0.16, max: 1.02, about: 'Depth of the dip in the winding approach.' },
    count: { default: 7, min: 4, max: 10, about: 'Number of lights that cross the lip in succession.' },
    radius: { default: 0.16, min: 0.105, max: 0.23, about: 'Radius of a light and weight of its tail.' },
    travel: { default: 0.91, min: 0.62, max: 1.22, about: 'Seconds one light takes to reach the waterfall.' },
    spray: { default: 58, min: 24, max: 100, about: 'Number of droplets thrown out of the splash pool.' },
  },
  variants: {
    moonbrook: { about: 'A thin blue fall with four large slow lights marks a quiet stream.',
      colors: ['#36bfff', '#404bc3', '#79ffe9'], speed: 0.78, params: { count: 4, width: 0.88, radius: 0.21, spray: 26 } },
    goldRush: { about: 'A dense rush of gold lights pours over a wide ledge for a reward reveal.',
      colors: ['#ffb42a', '#cf4926', '#fff48a'], speed: 1.24, params: { count: 10, width: 1.72, travel: 0.68, bend: 0.25, spray: 96 } },
    highFalls: { about: 'A tall violet veil and a steep approach draw attention to a high crossing.',
      colors: ['#ad64ff', '#5637ab', '#ff97dc'], params: { height: 3.78, bend: 0.89, reach: 3.2, width: 1.04, travel: 1.14 } },
  },
  build, reduced: build,
});
