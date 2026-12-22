import { defineEffect } from '../../core/index.ts';

type Point = [number, number];
type Vec3 = [number, number, number];
type Tone = 'accent' | 'primary' | 'secondary' | 'core';
type Stroke = { part: string; tone: Tone; weight: number; points: Point[] };
const duration = 3.2;

/** Sculpted depth profile for the resolved holographic bust in portrait units. */
function bustZ(part: string, tone: Tone, weight: number, vertical: boolean, x: number, y: number): number {
  if (part === 'frame') return -0.34 - 0.14 * x * x;
  if (part === 'collar') return -0.22 + 0.34 * Math.exp(-x * x * 1.15);
  if (part === 'hair') {
    const dome = Math.cos(Math.min(1.45, Math.hypot(x * 0.62, (y - 0.25) * 0.5)));
    return -0.14 + 0.34 * dome - 0.08 * Math.abs(x);
  }
  if (part === 'eyes') {
    const brow = weight > 1.6 ? 0.08 : vertical ? -0.02 : 0.02;
    return 0.34 + brow - 0.24 * x * x;
  }
  // Face: jaw/oval, cheeks, lips and prominent nose bridge/tip.
  if (vertical && weight < 1.0 && tone === 'primary') return 0.40 + 0.24 * Math.exp(-(y + 0.18) * (y + 0.18) * 14);
  if (vertical && weight < 0.95) return 0.38 - 0.2 * x * x;
  if (!vertical && y > -0.4 && y < -0.1) return 0.48 - 0.8 * x * x;
  if (!vertical && y <= -0.4) return 0.45 - 0.9 * x * x;
  return 0.36 - 0.42 * x * x - 0.05 * Math.max(0, y);
}

function smooth(t: number) {
  const a = Math.min(1, Math.max(0, t));
  return a * a * (3 - 2 * a);
}

// Interpolate the drawing through knots, so a lid and its lower lash can meet exactly.
function spline(points: Point[], s: number): Point {
  const f = s * (points.length - 1);
  const i = Math.min(points.length - 2, Math.floor(f));
  const a = points[Math.max(0, i - 1)]!, b = points[i]!;
  const c = points[i + 1]!, d = points[Math.min(points.length - 1, i + 2)]!;
  const v = f - i;
  const k = 0.5 * v * (1 - v);
  const x = smooth(v);
  return [b[0] + x * (c[0] - b[0]) + k * ((1 - v) * (c[0] - a[0]) - v * (d[0] - b[0])),
    b[1] + x * (c[1] - b[1]) + k * ((1 - v) * (c[1] - a[1]) - v * (d[1] - b[1]))];
}

export default defineEffect({
  id: 'ambient.grid-portrait', title: 'Grid morphing into a portrait', category: 'ambient',
  use: 'Centre the grid in a contact window as an incoming transmission resolves into a line portrait.',
  find: {
    en: ['grid morphing into portrait', 'wireframe face reveal', 'lattice turns into a human face', 'digital portrait reconstruction', 'lines forming a head and shoulders'],
    zh: ['网格变成人像', '线框人脸显现', '网格变形为肖像', '数字人像重建', '线条勾勒人物头像'],
  },
  events: ['spell.cast'], timing: 'once', duration, extent: 2.12, extentMax: 3.04,
  kind: 'deform', objects: ['hair', 'face', 'eyes', 'collar'],
  params: {
    radius: { default: 1.86, min: 1.28, max: 2.46, about: 'Half the side of the starting grid in units.' },
    width: { default: 0.065, min: 0.052, max: 0.083, about: 'Weight of a single line in the drawing.' },
    locks: { default: 3, min: 1, max: 5, about: 'Extra grid columns swept into flowing locks on each side.' },
    resolve: { default: 0.55, min: 0.39, max: 0.7, about: 'Fraction of the play before the last strand finds its place.' },
    breadth: { default: 1, min: 0.82, max: 1.12, about: 'Width of the finished portrait relative to the grid.' },
    sweep: { default: 0.26, min: 0.08, max: 0.46, about: 'Offset of the hair part and the sweep across the forehead.' },
    gaze: { default: 0.01, min: -0.09, max: 0.09, about: 'Horizontal shift of both irises inside the eyes.' },
  },
  variants: {
    cameo: { about: 'A small gold cameo with a few bold, tightly swept locks.', colors: ['#ffc46a', '#da7439', '#ffe3a5'], params: { radius: 1.36, width: 0.06, locks: 1, sweep: 0.1 }, speed: 1.15 },
    spectre: { about: 'Fine violet filaments slowly draw a long face looking to the left.', colors: ['#ba99ff', '#7762dc', '#76f1ff'], params: { width: 0.052, locks: 5, breadth: 0.84, resolve: 0.68, gaze: -0.08 }, speed: 0.8 },
    intercept: { about: 'A wide green signal snaps into a sidelong glance and holds.', colors: ['#63ffc4', '#30ab94', '#e2ff76'], params: { breadth: 1.1, gaze: 0.085, resolve: 0.4, sweep: 0.44 }, speed: 1.3 },
  },
  build(fx) {
    const { radius, width, locks, resolve, breadth, sweep, gaze } = fx.p as Record<
      'radius' | 'width' | 'locks' | 'resolve' | 'breadth' | 'sweep' | 'gaze', number>;
    const size = radius / 1.86;
    const columns: Stroke[] = [], rows: Stroke[] = [];
    const parting = sweep + (fx.rand.next() - 0.5) * 0.11;
    const lean = (fx.rand.next() - 0.5) * 0.105;
    const strands = Math.round(locks);
    const calm = fx.reduced;
    // Draw each half from the outside in. Neighbouring columns travel together
    // into the hair, while the inside two become the pupils and nose bridge.
    for (const side of [-1, 1]) {
      const column = (part: string, tone: Tone, weight: number, ...points: Point[]) => {
        const line = { part, tone, weight, points: points.map(([x, y]): Point => [side * x, y]) };
        if (side < 0) columns.push(line); else columns.unshift(line);
      };
      const p = parting * side;
      column('frame', 'accent', 1.05, [1.33, 1.48], [1.72, 1.16], [1.92, 0.52], [1.95, 0.1], [1.86, -0.52], [1.65, -0.92]);
      column('hair', 'primary', 1.65, [p, 1.64], [0.63, 1.7], [1.09, 1.36], [1.31, 0.75], [1.29, 0.09], [1.36, -0.52], [1.61, -0.99], [1.45, -1.29]);
      for (let j = 1; j <= strands; j++) {
        const f = j / (strands + 1);
        const wave = 0.05 * (fx.rand.next() - 0.5);
        column('hair', j % 2 ? 'secondary' : 'accent', 1.15,
          [p, 1.64 - 0.38 * f], [0.63 + 0.15 * p, 1.7 - 0.46 * f], [1.09 - 0.22 * f, 1.36 - 0.55 * f],
          [1.31 - 0.34 * f, 0.75 - 0.42 * f], [1.29 - 0.31 * f, 0.09 - 0.47 * f],
          [1.36 - 0.51 * f + wave, -0.52 - 0.28 * f], [1.61 - 0.5 * f, -0.99 - 0.27 * f], [1.45 - 0.53 * f, -1.29 - 0.11 * f]);
      }
      column('hair', 'primary', 1.9, [p, 1.34], [0.48 + 0.48 * p, 0.99], [0.85, 0.68], [0.94, 0.28], [0.96, -0.27], [0.8, -0.94], [0.95, -1.34]);
      column('face', 'core', 1.24, [0.89, 0.51], [0.91, 0.07], [0.81, -0.37], [0.63, -0.64], [0.24, -0.93], [0, -0.99]);
      column('collar', 'primary', 1.45, [0.5, -0.75], [0.51, -1.12], [0.73, -1.34], [1.36, -1.5], [1.77, -1.83]);
      const iris = 0.45 + side * gaze;
      column('eyes', 'accent', 2.65, [iris, 0.235], [iris, 0.155], [iris, 0.053]);
      if (side < 0) column('face', 'primary', 0.96, [0.24, 0.39], [0.13, 0.29], [0.1, 0.05], [0.17, -0.23], [0.06, -0.29]);
      else column('face', 'secondary', 0.92, [0.72, -0.12], [0.56, -0.16], [0.42, -0.29]);
    }
    columns.reverse();
    const row = (part: string, tone: Tone, weight: number, ...points: Point[]) => rows.push({ part, tone, weight, points });
    row('frame', 'accent', 1.12, [-1.27, 1.55], [-0.68, 1.84], [0, 1.95], [0.68, 1.84], [1.27, 1.55]);
    row('hair', 'primary', 1.35, [-0.98, 0.54], [-0.63, 0.76], [-0.14, 0.92], [parting, 1.34], [parting + 0.26, 0.99], [0.91, 0.62]);
    for (const y of [2, 1, 0]) {
      for (const side of [-1, 1]) {
        const points: Point[] = y === 2 ? [[0.18, 0.36], [0.43, 0.48], [0.64, 0.48], [0.8, 0.39]]
          : y === 1 ? [[0.18, 0.12], [0.36, 0.235], [0.55, 0.25], [0.71, 0.185], [0.8, 0.24]]
            : [[0.18, 0.12], [0.37, 0.025], [0.55, 0.038], [0.71, 0.185]];
        if (side < 0) points.reverse();
        row('eyes', y === 2 ? 'primary' : y === 1 ? 'core' : 'accent', y === 2 ? 1.75 : y === 1 ? 1.45 : 0.84,
          ...points.map(([x, h]): Point => [x * side, h]));
      }
    }
    row('face', 'accent', 1.1, [-0.17, -0.26], [-0.09, -0.275], [0, -0.32], [0.095, -0.28], [0.18, -0.26]);
    row('face', 'accent', 1.53, [-0.32, -0.54], [-0.12, -0.51], [0, -0.54], [0.12, -0.51], [0.32, -0.54]);
    row('face', 'primary', 1.3, [-0.32, -0.54], [-0.13, -0.64], [0.05, -0.66], [0.2, -0.62], [0.32, -0.54]);
    row('collar', 'secondary', 1.1, [-0.54, -1.13], [-0.2, -1.33], [0.1, -1.35], [0.54, -1.13]);
    row('collar', 'accent', 1.85, [-0.69, -1.33], [-0.36, -1.52], [0, -1.64], [0.36, -1.52], [0.69, -1.33]);
    row('collar', 'primary', 1.2, [-1.62, -1.84], [-1.15, -1.65], [-0.72, -1.68], [0, -1.89], [0.72, -1.68], [1.15, -1.65], [1.62, -1.84]);

    for (const lines of [columns, rows]) {
      const vertical = lines === columns;
      lines.forEach(({ part, tone, weight, points }, i) => {
        const axis = 2 * i / (lines.length - 1) - 1;
        const lag = 0.23 + 0.14 * (1 - Math.abs(axis)) + 0.04 * fx.rand.next();
        const iris = vertical && part === 'eyes';
        const morph = (u: number) => calm ? 1 : smooth((u / resolve - lag) / (iris ? 0.52 : 0.59));
        const weightMix = (u: number) => iris ? smooth((morph(u) - 0.85) / 0.15) : morph(u);
        const exit = (u: number) => smooth((u - 0.8 - 0.046 * (1 - Math.abs(axis))) / 0.125);
        fx.ribbon({
          name: part, dur: duration, segments: 2 * (points.length - 1), color: tone,
          glow: tone === 'core' ? 0.38 : 0.16,
          head: u => calm ? 1 : 1 - exit(u) * 0.5,
          tail: u => calm ? 0 : exit(u) * 0.5,
          width: u => width * Math.sqrt(fx.intensity) * (0.96 + (weight - 0.96) * weightMix(u))
            * smooth(u / 0.055) * (1 - exit(u) ** 2),
          taper: s => 0.68 + 0.38 * Math.sin(Math.PI * s) ** 0.55,
          path: (s, u): Vec3 => {
            const m = morph(u);
            const [x, y] = spline(points, s);
            const a = vertical ? axis : 2 * s - 1;
            const b = vertical ? 1 - 2 * s : -axis;
            const scale = size * (1 - (calm ? 0 : 0.08) * exit(u));
            const zGrid = 0.22 - 0.24 * a * a - 0.16 * b * b;
            const zFace = bustZ(part, tone, weight, vertical, x * breadth, y);
            return [scale * ((1 - m) * 1.86 * a + m * (x * breadth - y * lean)),
              scale * ((1 - m) * 1.86 * b + m * (y + x * lean)),
              scale * ((1 - m) * zGrid + m * zFace)];
          },
        });
      });
    }
    fx.sound('whoosh', { at: duration * resolve * 0.27, pitch: 1.31, volume: 0.32 });
  },
});
