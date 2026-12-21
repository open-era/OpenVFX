import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';

type Point = [number, number];
type Bend = [number, number, number, number, number, number];
type Stroke = [number, number, Point, ...Bend[]];

// Each line starts at a separate wet spot. Cubics meet with a common tangent
// inside a line; the overlaps between lines are where the drops pool.
const writing: Stroke[] = [
  [0, 0.31, [-1.25, 0.91], [-1.32, 0.54, -1.53, -0.75, -1.91, -0.65]],
  [0.09, 0.46, [-2.06, 0.46], [-2.28, 0.87, -0.36, 1.47, -0.52, 0.61],
    [-0.59, 0.24, -1.13, 0.11, -1.45, 0.14]],
  [0.34, 0.36, [-1.41, 0.14], [-1.02, 0.24, -1.18, -0.91, -0.65, -0.52],
    [-0.58, -0.47, -0.55, -0.38, -0.49, -0.28]],
  [0.46, 0.39, [0.08, 0.12], [-0.09, 0.48, -0.66, -0.09, -0.5, -0.47],
    [-0.36, -0.8, 0.03, -0.18, 0.13, 0.23]],
  [0.64, 0.27, [0.13, 0.23], [0.02, -0.15, -0.22, -0.98, 0.47, -0.21],
    [0.57, -0.1, 0.62, 0.06, 0.66, 0.21]],
  [0.77, 0.27, [0.66, 0.21], [0.5, -0.25, 0.28, -0.92, 0.94, -0.16],
    [1.03, -0.05, 1.07, 0.07, 1.11, 0.22]],
  [0.92, 0.28, [1.11, 0.22], [1.07, 0.01, 0.93, -0.42, 0.89, -0.55],
    [1.09, -0.13, 1.38, 0.4, 1.59, 0.18]],
  [1.06, 0.27, [1.59, 0.18], [1.76, -0.02, 1.1, -1.09, 2.18, -0.11]],
  [1.23, 0.44, [1.97, -0.7], [1.28, -0.49, -1.29, -0.87, -1.62, -1.15],
    [-1.85, -1.35, -0.78, -1.18, -0.29, -1.03]],
];

function point(start: Point, bends: Bend[], s: number): Point {
  const z = s * bends.length;
  const i = Math.min(bends.length - 1, Math.floor(z));
  const prev = bends[i - 1];
  const [x, y] = prev ? [prev[4], prev[5]] : start;
  const [a, b, c, d, e, f] = bends[i]!;
  const t = z - i, r = 1 - t;
  return [r ** 3 * x + 3 * r * t * (r * a + t * c) + t ** 3 * e,
    r ** 3 * y + 3 * r * t * (r * b + t * d) + t ** 3 * f];
}

export default defineEffect({
  id: 'water.rain-script', title: 'Raindrops into handwriting', category: 'water',
  use: 'Center on a message reveal to let falling drops join into the cursive word Rain and sign it with a flourish.',
  find: {
    en: ['raindrops turning into handwriting', 'rain writing', 'water drops form letters', 'liquid cursive', 'wet ink signature', 'rain calligraphy'],
    zh: ['雨滴化作手写字', '雨水写字', '水滴汇成文字', '雨滴书法', '水墨签名'],
  },
  events: ['spell.cast'], timing: 'once', duration: 3.2, elemental: true,
  extent: 2.52, extentMax: 3.25, center: [0, 0.47], kind: 'trace', objects: [],
  params: {
    span: { default: 1, min: 0.76, max: 1.26, about: 'Horizontal stretch of the handwriting and the shower.' },
    nib: { default: 0.158, min: 0.11, max: 0.21, about: 'Width of the heavy downstrokes in units.' },
    height: { default: 1.63, min: 0.75, max: 2.26, about: 'Distance the writing drops fall before joining the letters.' },
    bead: { default: 0.107, min: 0.072, max: 0.155, about: 'Radius of the water beads feeding each stroke.' },
    cadence: { default: 1, min: 0.66, max: 1.18, about: 'Time between landings relative to the natural writing rhythm.' },
    spray: { default: 4, min: 1, max: 8, about: 'Number of tiny droplets shed at each landing.' },
    slant: { default: 0.04, min: -0.14, max: 0.24, about: 'Extra lean of the hand to the right per unit of height.' },
  },
  variants: {
    drizzle: { about: 'Fine, widely spaced silver-blue droplets write a narrow note.', speed: 0.84,
      colors: ['#6acbff', '#3375be', '#a6fff4'], params: { span: 0.81, nib: 0.112, bead: 0.075, spray: 1, cadence: 1.17 } },
    downpour: { about: 'A quick shower of fat drops makes a bold, broad signature.',
      params: { height: 2.16, bead: 0.152, nib: 0.177, span: 1.2, spray: 8, cadence: 0.69 } },
    gilded: { about: 'Low drops of gold draw a long leaning inscription without stray spray.',
      colors: ['#ffc249', '#db662d', '#fff5a1'], params: { slant: 0.23, height: 0.88, span: 1.13 }, parts: { spray: { off: true } } },
  },
  build(fx) {
    const { span, nib, height, bead, cadence, spray, slant } = fx.p as Record<
      'span' | 'nib' | 'height' | 'bead' | 'cadence' | 'spray' | 'slant', number>;
    const k = Math.sqrt(fx.intensity);
    const lean = slant + fx.rand.range(-0.035, 0.035);
    const tilt = fx.rand.range(-0.025, 0.042);
    const place = ([x, y]: Point): Point => [(x * span + y * lean) * k, (y + tilt * x) * k];
    // Graceful S-curve in depth shared across strokes so joined letters meet cleanly in 3D space.
    const depthAt = (x: number, y: number, bow = 0): number =>
      (Math.sin(x * 0.65) * 0.62 + Math.cos(y * 1.15) * 0.16) * k + bow;
    const place3 = (p: Point, bow = 0): [number, number, number] => {
      const [px, py] = place(p);
      return [px, py, depthAt(px, py, bow)];
    };
    const quiet = fx.reduced;
    const dry = (t: number) => 1 - ease.out(clamp01((t - 2.85) / 0.22));
    const fall = 0.48;
    const dot = [0.78, 0.58] as Point;
    const strokes: Stroke[] = [...writing, [1.36, 0.18, dot]];
    for (const [offset, length, start, ...bends] of strokes) {
      const isDot = !bends.length;
      const [x, y, z] = place3(start, isDot ? 0.18 * k : 0);
      const land = fall + offset * cadence;
      const flight = fall * Math.min(1, cadence) * fx.rand.range(0.81, 1);
      const distance = k * height * fx.look.gravity * fx.rand.range(0.8, 1) * (quiet ? 0.13 : 1);
      const drift = (quiet ? 0.05 : 1) * (fx.look.wind * flight ** 2 * 0.5 + k * fx.rand.range(-0.13, 0.13));
      const zDrift = (quiet ? 0.05 : 1) * k * fx.rand.range(-0.42, 0.42);
      const radius = bead * k * fx.rand.range(0.84, 1.14);
      const reach = (u: number): [number, number, number] => [
        x - drift * (1 - u * u),
        y + distance * (1 - u * u),
        z - zDrift * (1 - u * u),
      ];
      const swell = (u: number) => radius * ease.out(clamp01(5 * u));
      // The hanging thread feeds the rounded head, then contracts into it at contact.
      fx.ribbon({ name: 'rain', at: land - flight, dur: flight, segments: 9,
        path: (s, u) => reach(Math.max(0, u - (1 - s) * 0.31 * clamp01((1 - u) * 12))),
        width: u => 1.84 * swell(u), taper: s => s ** 1.1, color: ['secondary', 'primary', 'accent'], glow: 0.22 });
      fx.shape(disc, { name: 'rain', at: land - flight, dur: flight, pos: reach, size: u => 1.65 * swell(u),
        color: 'primary', color2: 'core', p: { radius: 0.59, hole: -0.1, bloom: 0 }, glow: 0.22 });
      const linger = isDot ? 3.12 - land : 0.25 * cadence;
      fx.shape(disc, { name: isDot ? 'dot' : 'pools', at: land, dur: linger, pos: [x, y, z],
        size: u => radius * (isDot ? 1.86 * dry(land + u * linger + (quiet ? 0 : 0.17)) : (1.72 + 0.6 * Math.sin(5 * u)) * (1 - u)),
        color: 'accent', color2: 'core', p: { radius: 0.59, hole: -0.1, bloom: 0 }, glow: 0.22 });
      fx.sprites({ name: 'spray', at: land, count: spray * fx.intensity, from: { shape: 'point', at: [x, y] },
        sprite: 'mote', dir: Math.PI / 2, spread: 2.65, life: [0.17, 0.34], gravity: 8 * k,
        speed: [0.85 * k, 2.05 * k], size: [radius * 0.28, radius * 0.53], sizeOver: u => 1 - u * u,
        color: ['core', 'accent', 'primary'], glow: 0.35,
        depthOffset: p => z + (p.r[3] - 0.5) * 0.9 * (0.25 + 0.75 * p.u) });
      if (!isDot) {
        const flourish = offset === 1.23;
        const dur = 3.12 - land;
        const path = (s: number): [number, number, number] => {
          const bow = flourish ? Math.sin(s * Math.PI) * 0.46 * k : 0;
          return place3(point(start, bends, s), bow);
        };
        const sheenPath = (s: number): [number, number, number] => {
          const [px, py, pz] = path(s);
          return [px, py, pz + 0.045];
        };
        const head = (u: number) => clamp01(u * dur / (length * cadence));
        const breadth = nib * k * (flourish ? 0.76 : 1) * fx.rand.range(0.94, 1.06);
        const contrast = fx.look.theme.pixel > 0 ? 0.14 : 0.24;
        const pressure = (s: number) => {
          const [a, b] = path(Math.max(0, s - 0.005));
          const [c, d] = path(Math.min(1, s + 0.005));
          const down = (b - d) / Math.max(0.0001, Math.hypot(c - a, d - b));
          return (1 - contrast + contrast * down) * (0.68 + 0.32 * Math.sin(Math.PI * s) ** 0.55);
        };
        const tail = (u: number) => quiet ? 0 : clamp01((land + dur * u - 2.5 - 0.27 * offset) / 0.24);
        const name = flourish ? 'flourish' : 'letters';
        const band = { at: land, dur, path, head, tail, segments: bends.length * 12, taper: pressure };
        fx.ribbon({ ...band, name, width: u => breadth * dry(land + dur * u),
          color: ['primary', 'secondary', 'primary'], glow: 0.14 });
        fx.ribbon({ ...band, path: sheenPath, name: 'sheen', width: u => breadth * 0.4 * dry(land + dur * u),
          color: ['accent', 'primary', 'accent'], glow: 0.32 });
      }
    }
    fx.sound('rain', { volume: 0.38 });
  },
});
