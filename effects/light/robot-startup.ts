import { defineEffect } from '../../core/index.ts';

type Point = [number, number, number];

// Walk the trace by distance so the power front maintains speed around elbows.
function track(points: Point[]) {
  const lengths = [0];
  for (let i = 1; i < points.length; ++i) {
    const [x, y, z] = points[i]!;
    const [a, b, c] = points[i - 1]!;
    lengths.push(lengths[i - 1]! + Math.hypot(x - a, y - b, z - c));
  }
  return (s: number): Point => {
    const distance = s * lengths[lengths.length - 1]!;
    let i = 1;
    while (i < points.length - 1 && lengths[i]! < distance) ++i;
    const [x, y, z] = points[i - 1]!;
    const [a, b, c] = points[i]!;
    const t = (distance - lengths[i - 1]!) / (lengths[i]! - lengths[i - 1]!);
    return [x + (a - x) * t, y + (b - y) * t, z + (c - z) * t];
  };
}

function smooth(t: number) {
  const a = Math.min(1, Math.max(0, t));
  return a * a * (3 - 2 * a);
}

export default defineEffect({
  id: 'light.robot-startup',
  title: 'Sequential glowing robot lines',
  category: 'light',
  use: 'Centre on a robot portrait as its chest powers up, the shoulder and helmet circuits light in order and the eyes switch on.',
  find: {
    en: ['sequential glowing robot lines', 'robot boot sequence', 'mech armor lighting up', 'android power on', 'robot circuit activation', 'neon robot face'],
    zh: ['机器人逐条亮起的光线', '机器人启动', '机甲通电', '机器人电路依次点亮', '机械眼亮起'],
  },
  events: ['ui.confirm'],
  timing: 'once',
  duration: 2,
  extent: 1.95,
  extentMax: 2.35,
  kind: 'glow',
  objects: ['chassis'],
  params: {
    span: { default: 1, min: 0.78, max: 1.25, about: 'Horizontal spread of the shoulder plates and their power rails.' },
    width: { default: 0.09, min: 0.06, max: 0.13, about: 'Thickness of each lit conduit and its bright leading edge.' },
    relay: { default: 1, min: 0.64, max: 1.22, about: 'Time taken for the startup signal to reach the optics.' },
    radius: { default: 0.24, min: 0.16, max: 0.33, about: 'Radius of the hexagonal chest power cell.' },
    aperture: { default: 0.23, min: 0.12, max: 0.36, about: 'Height of the two illuminated eye slits.' },
    aerial: { default: 0.42, min: 0.21, max: 0.66, about: 'Length of the signal mast above the helmet.' },
    bars: { default: 3, min: 1, max: 5, about: 'Number of charge indicators on each breastplate.' },
  },
  variants: {
    sentry: { about: 'A broad armoured guard wakes with narrow crimson eyes and thick rails.',
      colors: ['#ff4829', '#af3455', '#ffba49'], params: { span: 1.24, aperture: 0.13, width: 0.123, bars: 5 } },
    companion: { about: 'A small helper bot with wide mint eyes boots up quickly.',
      colors: ['#32ffc5', '#308dd5', '#fff676'], scale: 0.76, speed: 1.28, params: { span: 0.8, aperture: 0.35, bars: 2, aerial: 0.61 } },
    diagnostic: { about: 'Thin violet wiring comes online slowly without the robot casing.',
      colors: ['#ac8bff', '#5154dd', '#67eaff'], parts: { chassis: { off: true } }, params: { width: 0.065, relay: 1.2, radius: 0.32 } },
  },
  build(fx) {
    const { span, width, relay, radius, aperture, aerial, bars } = fx.p as Record<'span' | 'width' | 'relay' | 'radius' | 'aperture' | 'aerial' | 'bars', number>;
    const lean = fx.rand.range(-0.14, 0.14);
    for (const band of circuits(span, width, relay, radius, aperture, aerial, bars, Math.sqrt(fx.intensity), fx.look.edge, lean, false)) fx.ribbon(band);
    fx.sound('hit', { at: 0.08, volume: 0.22, pitch: 1.4 });
    fx.sound('hit', { at: 1.06 * relay, volume: 0.32, pitch: 1.9 });
  },
  reduced(fx) {
    const { span, width, relay, radius, aperture, aerial, bars } = fx.p as Record<'span' | 'width' | 'relay' | 'radius' | 'aperture' | 'aerial' | 'bars', number>;
    const lean = fx.rand.range(-0.14, 0.14);
    for (const band of circuits(span, width, relay, radius, aperture, aerial, bars, Math.sqrt(fx.intensity), fx.look.edge, lean, true)) fx.ribbon(band);
    fx.sound('hit', { at: 0.08, volume: 0.22, pitch: 1.4 });
    fx.sound('hit', { at: 1.06 * relay, volume: 0.32, pitch: 1.9 });
  },
});

function circuits(span: number, width: number, relay: number, radius: number, aperture: number,
  aerial: number, bars: number, k: number, softness: number, lean: number, calm: boolean) {
    const soft = softness > 0.2;
    const mast = 1.17 + aerial;
    const n = Math.round(bars);
    const shoulder = 1.58 * span;
    type Part = 'chassis' | 'reactor' | 'rails' | 'helmet' | 'eyes' | 'meter' | 'beacon';
    type Paint = 'primary' | 'secondary' | 'accent' | 'core';
    type Curve = (u: number) => number;
    const bands: { name: Part; at: number; dur: number; path: (s: number) => Point; head: Curve; tail: Curve;
      segments: number; taper: Curve; color: Paint; width: Curve; alpha?: number; glow: number }[] = [];

    // Each powered line holds its charge until the shutdown wave eats it from the source.
    function line(name: Part, points: Point[], color: Paint, weight: number, start: number, travel: number, lit = true) {
      const path = track(points.map(([x, y, z]): Point => [x * k, y * k, z * k]));
      const at = start * relay;
      const dur = 1.94 - at;
      const run = travel * relay;
      const segments = points.length === 2 ? 2 : 3 * (points.length - 1);
      const head = (u: number) => calm ? 1 : smooth(u * dur / run);
      const tail = (u: number) => calm ? 0 : smooth((u * dur + at - 1.57) / 0.37);
      const size = (u: number) => weight * k * smooth(u * dur / (calm ? 0.2 : 0.075)) * smooth((1 - u) * dur / 0.34);
      const band = { name, at, dur, path, head, tail, segments, taper: () => 1 };
      if (lit && soft) {
        bands.push({ ...band, color, width: u => size(u) * 2.5, alpha: 0.16, glow: 1 });
      }
      bands.push({ ...band, color, width: size, glow: lit ? 0.78 : 0.1 });
      if (lit && !calm && points.length > 2) {
        bands.push({ ...band, dur: run, head: smooth, tail: u => smooth(Math.max(0, (u - 0.24) / 0.76)),
          color: 'core', width: u => weight * k * 0.73 * Math.sin(Math.PI * u), glow: 1 });
      }
    }

    const shell = (soft ? 0.85 : 1.05) * width;
    for (const side of [-1, 1]) {
      const edge = side * shoulder;
      line('chassis', [[0, -0.26, -0.14], [0.77 * side, -0.26, -0.28], [1.04 * side, 0.01, -0.4], [1.04 * side, 0.87, -0.4],
        [0.74 * side, 1.17, -0.28], [0, 1.17, -0.14]], 'secondary', shell, 0.02, 0.35, false);
      line('chassis', [[1.04 * side, 0.69, -0.4], [1.24 * side, 0.6, -0.48], [1.24 * side, 0.17, -0.48], [1.04 * side, 0.08, -0.4]],
        'secondary', shell, 0.18, 0.19, false);
      line('chassis', [[0.41 * side, -0.26, -0.18], [0.41 * side, -0.49, -0.18], [edge * 0.77, -0.49, -0.34], [edge, -0.85, -0.46],
        [edge, -1.38, -0.46], [edge * 0.66, -1.38, -0.34], [edge * 0.55, -1.54, -0.24], [0, -1.54, -0.12]], 'secondary', shell, 0, 0.28, false);
    }
    line('chassis', [[0, 1.17, -0.14], [lean, mast, -0.22]], 'secondary', shell, 0.24, 0.18, false);

    const cell: Point[] = [];
    for (let i = 0; i <= 6; ++i) {
      const angle = Math.PI * i / 3;
      cell.push([radius * Math.cos(angle), -1 + radius * Math.sin(angle), 0.34]);
    }
    line('reactor', cell, 'accent', width, 0, 0.23);
    line('reactor', [[-radius * 0.38, -1, 0.4], [radius * 0.38, -1, 0.4]], 'core', width * 1.2, 0.04, 0.11);
    for (const side of [-1, 1]) {
      const edge = side * shoulder;
      const lag = side < 0 ? 0 : 0.05;
      line('rails', [[side * radius, -1, 0.3], [edge * 0.34, -1, 0.24], [edge * 0.5, -0.75, 0.12], [edge * 0.72, -0.75, -0.02],
        [edge * 0.87, -0.95, -0.16], [edge * 0.87, -1.21, -0.22]], 'primary', width, 0.16 + lag, 0.38);
      for (let i = 0; i < n; ++i) {
        const x = edge * (0.4 + i * 0.35 / n);
        const mz = 0.2 - 0.22 * (i / Math.max(1, n));
        line('meter', [[x, -1.26, mz], [x + 0.055 * side, -1.09, mz + 0.03]], 'accent', Math.min(0.074, shoulder * 0.23 / n),
          0.33 + 0.35 * i / n + lag, 0.11);
      }
      line('rails', [[side * 0.5 * radius, -1 + radius * 0.866, 0.28], [side * 0.25, -0.61, 0.16], [side * 0.25, -0.26, 0.08],
        [side * 0.66, -0.26, 0.04], [side * 0.88, -0.04, -0.02]], 'accent', width * 0.85, 0.39 + lag, 0.35);
      line('helmet', [[side * 0.88, -0.04, -0.02], [side * 0.88, 0.72, -0.02], [side * 0.65, 0.94, 0.14], [side * 0.23, 0.94, 0.28], [0, 1.17, 0.26]],
        'primary', width, 0.73 + lag, 0.31);
      line('helmet', [[side * 0.88, 0.62, 0.02], [side * 0.66, 0.4, 0.26], [side * 0.53, 0.4, 0.34]], 'accent', width, 0.88 + lag, 0.16);
      line('eyes', [[side * 0.57, 0.4, 0.38], [side * 0.22, 0.4, 0.38]], 'primary', aperture, 1.03 + lag, 0.13);
      line('eyes', [[side * 0.42, 0.4, 0.42], [side * 0.29, 0.4, 0.42]], 'core', aperture * 0.56, 1.09 + lag, 0.1);
    }
    line('beacon', [[0, 1.17, 0.04], [lean, mast, -0.04]], 'primary', width * 0.75, 1.04, 0.13);
    line('beacon', [[lean - 0.09, mast, -0.04], [lean, mast + 0.09, 0.04], [lean + 0.09, mast, -0.04], [lean, mast - 0.09, -0.12], [lean - 0.09, mast, -0.04]],
      'accent', width, 1.15, 0.11);
    return bands;
}
