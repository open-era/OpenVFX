import { bump, defineEffect, keys } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { causticPool, causticWeb } from '../../shapes/caustics.ts';
import { rippleGlint } from '../../shapes/ripple-glint.ts';

type Params = 'radius' | 'form' | 'cells' | 'ripple' | 'width' | 'glints' | 'sweep' | 'gaze';
type Point = [number, number];
type Part = 'face' | 'hair';
/** One refracted thread of the portrait, drawn as a caustic filament. */
type Stroke = { part: Part; weight: number; hot: boolean; points: Point[] };

const DURATION = 3.2;
/** Half-span of the straight caustic grid, in portrait units, before it converges into the face. */
const GRID = 1.06;

const HALO_TONE: readonly Role[] = ['secondary', 'primary', 'secondary'];
const HAIR_TONE: readonly Role[] = ['secondary', 'primary', 'accent', 'primary', 'secondary'];
const FACE_TONE: readonly Role[] = ['primary', 'accent', 'primary'];
const HOT_TONE: readonly Role[] = ['primary', 'accent', 'core', 'accent', 'primary'];
const DROP_TONE: readonly Role[] = ['core', 'accent', 'primary'];

/** Smooth 0..1 ramp with eased ends. */
function smooth(t: number): number {
  const a = Math.min(1, Math.max(0, t));
  return a * a * (3 - 2 * a);
}

/** Interpolate through knots so a face stroke stays round. */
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

const meanX = (pts: Point[]): number => pts.reduce((sum, p) => sum + p[0], 0) / pts.length;
const meanY = (pts: Point[]): number => pts.reduce((sum, p) => sum + p[1], 0) / pts.length;

/** The portrait's threads in front-facing local coordinates, y up: columns are top to bottom, rows left to right. */
function createStrokes(sweep: number, gaze: number): { columns: Stroke[]; rows: Stroke[] } {
  const columns: Stroke[] = [];
  const rows: Stroke[] = [];
  // The top of the hair is swept to one side, so the parting slides across the forehead.
  const shear = (p: Point): Point => [p[0] + sweep * smooth((p[1] - 0.2) / 0.68), p[1]];
  const col = (part: Part, weight: number, hot: boolean, ...points: Point[]) =>
    columns.push({ part, weight, hot, points: part === 'hair' ? points.map(shear) : points });
  const row = (part: Part, weight: number, hot: boolean, ...points: Point[]) =>
    rows.push({ part, weight, hot, points: part === 'hair' ? points.map(shear) : points });

  // Hair silhouettes and locks flowing down both sides.
  col('hair', 1.45, false, [-0.06, 0.88], [-0.36, 0.84], [-0.58, 0.65], [-0.7, 0.36], [-0.71, 0.06], [-0.74, -0.3], [-0.77, -0.66]);
  col('hair', 1.45, false, [0.06, 0.88], [0.36, 0.84], [0.58, 0.65], [0.7, 0.36], [0.71, 0.06], [0.74, -0.3], [0.77, -0.66]);
  col('hair', 1.15, false, [-0.1, 0.78], [-0.33, 0.73], [-0.49, 0.58], [-0.58, 0.37], [-0.59, 0.13], [-0.56, -0.12], [-0.61, -0.44]);
  col('hair', 1.15, false, [0.1, 0.78], [0.33, 0.73], [0.49, 0.58], [0.58, 0.37], [0.59, 0.13], [0.56, -0.12], [0.61, -0.44]);
  col('hair', 0.85, false, [-0.19, 0.7], [-0.34, 0.62], [-0.45, 0.46], [-0.48, 0.28]);
  col('hair', 0.85, false, [0.19, 0.7], [0.34, 0.62], [0.45, 0.46], [0.48, 0.28]);
  // Jaw and chin.
  col('face', 1.35, false, [-0.66, 0.03], [-0.62, -0.26], [-0.49, -0.51], [-0.29, -0.69], [-0.1, -0.78], [0.0, -0.8]);
  col('face', 1.35, false, [0.66, 0.03], [0.62, -0.26], [0.49, -0.51], [0.29, -0.69], [0.1, -0.78], [0.0, -0.8]);
  // Irises.
  col('face', 2.3, true, [-0.31 + gaze, 0.265], [-0.3 + gaze, 0.215], [-0.27 + gaze, 0.17]);
  col('face', 2.3, true, [0.31 + gaze, 0.265], [0.3 + gaze, 0.215], [0.27 + gaze, 0.17]);
  // Nose bridge and one wing.
  col('face', 0.95, false, [0.03, 0.27], [0.01, 0.1], [-0.02, -0.05], [-0.05, -0.155]);
  col('face', 0.85, false, [-0.04, -0.04], [-0.13, -0.08], [-0.18, -0.155]);

  // Crown and swept fringe.
  row('hair', 1.5, false, [-0.36, 0.84], [-0.12, 0.9], [0.14, 0.9], [0.4, 0.83], [0.58, 0.65]);
  row('hair', 1.05, false, [0.02, 0.74], [0.2, 0.74], [0.4, 0.66], [0.54, 0.5]);
  // Brows.
  row('face', 1.65, false, [-0.17, 0.34], [-0.27, 0.405], [-0.39, 0.405], [-0.48, 0.335]);
  row('face', 1.65, false, [0.17, 0.34], [0.27, 0.405], [0.39, 0.405], [0.48, 0.335]);
  // Eyelids.
  row('face', 1.35, true, [-0.46, 0.22], [-0.37, 0.3], [-0.24, 0.3], [-0.145, 0.235]);
  row('face', 0.85, false, [-0.46, 0.22], [-0.36, 0.15], [-0.24, 0.15], [-0.145, 0.235]);
  row('face', 1.35, true, [0.46, 0.22], [0.37, 0.3], [0.24, 0.3], [0.145, 0.235]);
  row('face', 0.85, false, [0.46, 0.22], [0.36, 0.15], [0.24, 0.15], [0.145, 0.235]);
  // Nose base.
  row('face', 1.05, false, [-0.185, -0.155], [-0.09, -0.2], [0.01, -0.2], [0.09, -0.17]);
  // Lips and chin.
  row('face', 1.5, true, [-0.25, -0.305], [-0.13, -0.28], [-0.04, -0.325], [0.05, -0.285], [0.15, -0.325], [0.25, -0.305]);
  row('face', 1.25, true, [-0.23, -0.315], [-0.13, -0.405], [0.01, -0.43], [0.14, -0.4], [0.23, -0.315]);
  row('face', 1.05, false, [-0.16, -0.74], [0.0, -0.8], [0.16, -0.74]);

  return { columns, rows };
}

/** Shared builder for normal and calm (reduced-motion) playback. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { radius, form, cells, ripple, width, glints, sweep, gaze } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const pixel = fx.look.theme.pixel > 0;
  const scale = radius * 0.82;
  const phase = fx.rand.next() * Math.PI * 2;
  const seedB = fx.rand.next() * Math.PI * 2;
  const spin = (fx.rand.next() - 0.5) * 0.9;
  const cycle = calm ? 0.35 : 1.35;
  const exitAt = (u: number) => smooth((u - 0.86) / 0.11);

  // ---- 1. Refracted pool wash underneath the caustic net (soft themes only: no beige puddle in toon or pixel)
  if (soft) {
    fx.shape(causticPool, {
      name: 'pool', space: 'ground',
      size: (u) => radius * 1.02 * smooth(u / 0.1) * (1 - smooth((u - 0.86) / 0.11)),
      color: 'primary', color2: 'secondary', glow: 0.45,
      alpha: (u) => smooth(u / 0.12) * (1 - smooth((u - 0.84) / 0.12)),
      p: { radius: 0.86, cycles: 2, glow: 0.95 },
    });
  }

  // ---- 2. Rippling cellular water caustics that ripple the whole patch before and around the face
  const webWidth = (pixel ? 0.13 : flat ? 0.16 : 0.11) * (width / 0.07) * (0.85 + 0.15 * k);
  fx.shape(causticWeb, {
    name: 'web', space: 'ground', size: radius,
    color: 'core', color2: 'primary', color3: 'secondary', glow: 0.8,
    alpha: keys([0, 0], [0.05, 1], [0.22, 1], [0.55, 0.58], [0.84, 0.54], [0.93, 0.52], [0.985, 0], [1, 0]),
    p: {
      cells: cells * (pixel ? 0.62 : flat ? 0.88 : 1),
      cycles: calm ? 0 : 2,
      width: webWidth,
      warp: ripple * (calm ? 0.35 : 1),
      strength: 1,
      spin,
      offset: 0,
      radius: keys([0, 0.86], [0.16, 0.92], [0.55, 0.86], [0.84, 0.8], [0.93, 0.58], [1, 0]),
    },
  });

  // ---- 3. The frame's straight caustic grid ripples and converges into the facial features (`face`, `hair`)
  const { columns, rows } = createStrokes(sweep, gaze);
  type Placed = {
    stroke: Stroke; axis: number; lag: number; off: number; vertical: boolean;
    path: (s: number, u: number) => [number, number, number];
    taper: (s: number) => number; width: (u: number) => number;
  };
  const placed: Placed[] = [];
  const groups: [Stroke[], boolean][] = [[columns, true], [rows, false]];
  for (const [list, vertical] of groups) {
    const ordered = vertical
      ? [...list].sort((a, b) => meanX(a.points) - meanX(b.points))
      : [...list].sort((a, b) => meanY(b.points) - meanY(a.points));
    ordered.forEach((stroke, i) => {
      const axis = ordered.length > 1 ? (2 * i) / (ordered.length - 1) - 1 : 0;
      const radial = Math.min(1, Math.hypot(meanX(stroke.points) / 0.8, (meanY(stroke.points) + 0.08) / 1.0));
      const lag = 0.05 + 0.3 * (1 - radial) + 0.05 * fx.rand.next();
      const off = fx.rand.next() * Math.PI * 2;
      const base = width * k * stroke.weight;
      const z = stroke.part === 'hair' ? 0.03 : 0.015;
      const path = (s: number, u: number): [number, number, number] => {
        const r = calm ? 1 : Math.min(1, Math.max(0, u / form));
        const m = calm ? 1 : smooth((r - lag) / (1 - lag));
        const ex = exitAt(u);
        const mm = m * (1 - ex * 0.6);
        const f = spline(stroke.points, s);
        const gx = vertical ? axis * GRID : GRID * (2 * s - 1);
        const gy = vertical ? GRID * (1 - 2 * s) : -axis * GRID;
        let x = (1 - mm) * gx + mm * f[0];
        let y = (1 - mm) * gy + mm * f[1];
        const t = u * Math.PI * 2 * cycle;
        const amp = ripple * (calm ? 0.35 : 1) * (0.11 * ((1 - m) * 0.95 + m * 0.14) + ex * 0.13);
        x += amp * (0.62 * Math.sin(3.1 * y + t + phase) + 0.38 * Math.sin(4.4 * x - 2.1 * y - 0.72 * t + seedB));
        y += amp * (0.62 * Math.cos(2.7 * x + 1.15 * t + seedB) + 0.38 * Math.sin(3.6 * y + 2.3 * x + 0.6 * t + phase));
        return [x * scale, y * scale, z];
      };
      const taper = (s: number) => Math.pow(Math.sin(Math.PI * s), 0.52) * (0.82 + 0.18 * Math.sin(19 * s + off));
      const pulseW = (u: number) => (calm ? 1 : 0.9 + 0.1 * Math.cos(Math.PI * 2 * cycle * u + off));
      placed.push({
        stroke, axis, lag, off, vertical, path, taper,
        width: (u) => base * smooth(u / 0.055) * (1 - exitAt(u) ** 2) * pulseW(u),
      });
    });
  }
  // Soft halo pass first, then the hot caustic core pass, so all ribbons merge into one continuous draw item.
  for (const p of placed) {
    fx.ribbon({
      name: p.stroke.part, space: 'ground', path: p.path, segments: 2 * (p.stroke.points.length - 1),
      head: (u) => 1 - exitAt(u) * 0.5, tail: (u) => exitAt(u) * 0.5,
      width: (u) => p.width(u) * 1.6, taper: p.taper, color: HALO_TONE, glow: 0.12,
    });
  }
  for (const p of placed) {
    const tone = p.stroke.hot ? HOT_TONE : p.stroke.part === 'hair' ? HAIR_TONE : FACE_TONE;
    fx.ribbon({
      name: p.stroke.part, space: 'ground', path: p.path, segments: 2 * (p.stroke.points.length - 1),
      head: (u) => 1 - exitAt(u) * 0.5, tail: (u) => exitAt(u) * 0.5,
      width: p.width, taper: p.taper, color: tone, glow: p.stroke.hot ? 0.8 : 0.5,
    });
  }

  // ---- 4. Bright caustic knots where the water light focuses on the formed face, and rising light droplets
  if (glints > 0) {
    const knot = radius * (flat ? 0.05 : 0.075) * k;
    const knots: [number, number, number][] = [
      [-0.3 + gaze, 0.24, 0.0],
      [0.3 + gaze, 0.24, 0.0],
      [-0.02, -0.2, 0.45],
      [0.0, -0.33, 1.1],
      [0.32 + sweep * 0.6, 0.74, 1.6],
      [-0.5, -0.52, 2.2],
    ];
    knots.forEach(([x, y, shift], i) => {
      const ph = fx.rand.next() * Math.PI * 2;
      const tw = (u: number) => (0.5 + 0.5 * Math.cos(Math.PI * 2 * (calm ? 0.45 : 1.9) * u + ph + shift)) ** 2;
      fx.shape(rippleGlint, {
        name: 'sparkles', space: 'ground',
        pos: [x * scale, y * scale, 0.04 + 0.004 * i],
        size: (u) => knot * smooth((u - form * 0.5) / 0.12) * (1 - exitAt(u))
          * (calm ? 0.62 + 0.12 * Math.sin(Math.PI * 2 * u + ph) : 0.3 + 0.95 * tw(u)),
        color: 'accent', color2: fx.recoloured('sparkles', true) ? 'primary' : 'core',
        glow: 0.85, p: { waist: 0.29 },
      });
    });

    const drop = Math.sqrt(radius / 2.1) * k;
    fx.sprites({
      name: 'droplets', sprite: 'mote',
      count: Math.max(1, Math.round(glints * 4.2 * fx.intensity)),
      at: DURATION * 0.04, emit: DURATION * 0.36, life: [0.65, 1.2],
      from: { shape: 'disc', r: radius * 0.52 },
      flight: { from3d: { shape: 'sphere', at: [0, radius * 0.3, 0], r: radius * 0.26 }, tilt: 0.5, dragZ: 0.7, flowZ: 0.07 },
      speed: [0.06, 0.24], gravity: -0.42, drag: 0.8,
      wobble: { amp: 0.05 * drop, freq: 2.2 },
      size: [0.034 * drop, 0.072 * drop], sizeOver: bump(0.36),
      alphaOver: keys([0, 0], [0.15, 1], [0.6, 1], [1, 0]),
      color: DROP_TONE, glow: 0.95,
    });
  }

  // ---- 5. Light pooled on the floor at the formed face
  fx.light({
    name: 'light', pos: [0, 0], color: 'primary',
    radius: radius * 2.2 + 0.6,
    intensity: (u) => 0.66 * k * smooth(u / 0.14) * (1 - smooth((u - 0.84) / 0.12)),
  });

  fx.sound('whoosh', { at: DURATION * form * 0.22, pitch: 1.6, volume: 0.28 });
  fx.sound('sparkle', { at: DURATION * form * 0.92, pitch: 1.35, volume: 0.26 });
}

export default defineEffect({
  id: 'light.face-caustics',
  title: 'Caustic face',
  category: 'light',
  kind: 'lightcast',
  objects: [],
  use: 'Cast a scrambling pool of water caustics on a floor so its rippling grid gathers into a luminous face and breaks back into scattered light.',
  find: {
    en: ['caustics forming a face', 'water caustics portrait', 'refracted light face', 'pool light turns into a face', 'rippling light reveals a face', 'caustic face projection'],
    zh: ['焦散形成人脸', '水波光斑聚成人脸', '光影汇聚成面孔', '水底焦散人像', '波光人脸'],
  },
  events: ['spell.cast'],
  timing: 'once',
  duration: DURATION,
  extent: 2.25,
  extentMax: 3.1,
  elemental: true,
  params: {
    radius: { default: 2.1, min: 1.5, max: 2.9, about: 'Half-size of the lit caustic patch and the face it forms, in units.' },
    form: { default: 0.58, min: 0.34, max: 0.78, about: 'Fraction of the play by which the rippling grid has gathered into the face.' },
    cells: { default: 2.7, min: 1.6, max: 4.6, about: 'Density of the cellular caustic net underneath the portrait.' },
    ripple: { default: 1, min: 0.3, max: 1.8, about: 'How strongly the water ripples the threads and the caustic web.' },
    width: { default: 0.07, min: 0.042, max: 0.1, about: 'Thickness of each focused caustic filament.' },
    glints: { default: 9, min: 0, max: 22, about: 'Number of caustic knots and rising light droplets; 0 for none.' },
    sweep: { default: 0.16, min: 0.02, max: 0.36, about: 'How far the hair is swept to one side across the forehead.' },
    gaze: { default: 0, min: -0.12, max: 0.12, about: 'Horizontal shift of both irises inside the eyes.' },
  },
  variants: {
    deepPool: {
      about: 'Slow fine blue caustics on a deep pool gather narrowly into a quiet face.',
      colors: ['#2b7bff', '#0a2a6e', '#9fe8ff'],
      speed: 0.85,
      params: { cells: 4.2, width: 0.055, ripple: 1.5, glints: 16, form: 0.72, radius: 2.1 },
    },
    sunshimmer: {
      about: 'Bright golden sunlight and bold threads snap quickly into a warm shimmering face.',
      colors: ['#ffc23d', '#c96a12', '#fff0b8'],
      speed: 1.15,
      params: { cells: 2.4, width: 0.08, ripple: 0.7, glints: 12, form: 0.46, radius: 2.0 },
    },
    silverMoon: {
      about: 'Pale silver moonlight with long swept hair and thin threads draws a small still face.',
      colors: ['#6fa8e8', '#2c5a9a', '#eff8ff'],
      speed: 0.9,
      params: { cells: 2.0, width: 0.05, ripple: 0.5, glints: 5, form: 0.68, radius: 1.75, sweep: 0.32, gaze: -0.07 },
    },
    clearMirror: {
      about: 'Mint light with the caustic net and droplets switched off, so the face alone glows on the floor.',
      colors: ['#39d9bd', '#0f7f72', '#d9fff5'],
      params: { cells: 3.2, ripple: 0.55, width: 0.07, glints: 6, form: 0.45, radius: 1.9, sweep: 0.08, gaze: 0.08 },
      parts: { web: { off: true }, droplets: { off: true } },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
