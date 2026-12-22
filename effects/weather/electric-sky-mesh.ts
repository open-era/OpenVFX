import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Vec3 } from '../../core/index.ts';
import { burst, glow } from '../../shapes/basic.ts';

type Point = Vec3;
type Controls = 'span' | 'depth' | 'cells' | 'width' | 'kink' | 'flicker' | 'flare';

// A moving pocket of charge and its weaker return stroke. Only nearby wires peak together.
function charge(u: number, phase: number, beats: number, calm: boolean): number {
  if (calm) return 0.32 + 0.09 * Math.sin(TAU * (u + phase));
  const t = TAU * (u * beats - phase);
  return (0.5 + 0.5 * Math.cos(t)) ** 10 + 0.47 * (0.5 + 0.5 * Math.cos(t - 1.48)) ** 18;
}

export default defineEffect({
  id: 'weather.electric-sky-mesh',
  title: 'Electric sky mesh',
  category: 'weather',
  use: 'Place above the skyline to hang a flickering net of lightning over a charged storm front.',
  find: {
    en: ['flickering electric mesh in sky', 'overhead lightning lattice', 'sky full of crackling wires', 'electric storm net', 'web of lightning arcs'],
    zh: ['天空中闪烁的电网', '雷电织网', '高空闪电网', '电弧天幕'],
  },
  events: ['weather.storm'], elemental: true, timing: 'loop', duration: 3, release: 0.65,
  extent: 4.2, extentMax: 5.4, kind: 'branch', objects: [],
  params: {
    span: { default: 3.7, min: 2.7, max: 4.8, about: 'Half width of the canopy in world units.' },
    depth: { default: 1.85, min: 1.2, max: 2.5, about: 'Vertical reach from the middle to the outer strands.' },
    cells: { default: 6, min: 4, max: 8, about: 'Number of diamond openings across the web.' },
    width: { default: 0.055, min: 0.035, max: 0.088, about: 'Thickness of each conducting strand.' },
    kink: { default: 0.095, min: 0.025, max: 0.16, about: 'Sideways fracture of arcs between junctions.' },
    flicker: { default: 4, min: 2, max: 6, about: 'Charge waves crossing the canopy per three seconds.' },
    flare: { default: 0.32, min: 0.17, max: 0.48, about: 'Size of starbursts at live intersections.' },
  },
  variants: {
    horizon: { about: 'Stretch fine, closely spaced wires into a low band above a distant horizon.', params: { span: 4.8, depth: 1.2, cells: 8, width: 0.039, flare: 0.2 } },
    overload: { about: 'Send thick surges through a coarse web as the storm peaks.', params: { cells: 4, width: 0.084, kink: 0.15, flare: 0.47, flicker: 6 }, hue: 46 },
    veil: { about: 'Hang a tall, slow curtain of nearly straight filaments over a quiet scene.', params: { depth: 2.5, span: 2.9, kink: 0.028, flicker: 2 }, speed: 0.6, hue: -55 },
  },
  build(fx) {
    const { span, depth, cells, width, kink, flicker, flare } = fx.p as Record<Controls, number>;
    const calm = !!fx.reduced;
    const flat = fx.look.solid > 0;
    const n = Math.round(cells);
    const beats = Math.round(flicker);
    const energy = Math.sqrt(fx.intensity);
    const stroke = width * energy * (fx.look.theme.pixel > 0 ? 2.1 : flat ? 1.75 : 1.4);
    const phase = fx.rand.next();
    const close = { size: flat ? keys([0, 1], [0.29, 0.64], [0.54, 0]) : keys([0, 1], [0.32, 0.55], [0.76, 0]) };
    const rows: Point[][] = [];
    // Adjacent folds share the exact same 3D anchors, arching into a curved overhead storm canopy.
    for (let r = 0; r < 5; r++) {
      const row: Point[] = [];
      const inset = r % 2;
      for (let i = 0; i <= n - inset; i++) {
        const t = (2 * i + inset) / n - 1;
        const x = span * (t * (1 - 0.032 * (r - 2) ** 2) + (fx.rand.next() - 0.5) * 0.43 / n);
        const y = depth * ((r - 2) * 0.46 + 0.22 * (1 - t * t) + (fx.rand.next() - 0.5) * 0.18);
        const z = depth * (0.48 * (1 - t * t) - 0.16 * (r - 2) ** 2 + (fx.rand.next() - 0.5) * 0.22);
        row.push([x, y, z]);
      }
      rows.push(row);
    }

    // Interleave two rows into a continuous zigzag. Across the four folds these enclose diamonds.
    for (let fold = 0; fold < 5; fold++) {
      const spine = fold === 4;
      const points: Point[] = [];
      const long = rows[fold % 2 ? fold + 1 : fold]!;
      const short = rows[fold % 2 ? fold : fold + 1];
      if (spine) points.push(...rows[2]!);
      else for (let i = 0; i <= n; i++) {
        points.push(long[i]!);
        if (i < n) points.push(short![i]!);
      }
      const offset = phase + fold * 0.19;
      const steps = 3;
      const segments = (points.length - 1) * steps;
      const bends = Array.from({ length: segments + 1 }, () => fx.rand.next() * 2 - 1);
      const bendsZ = Array.from({ length: segments + 1 }, () => fx.rand.next() * 2 - 1);
      const path = (s: number, u: number): Point => {
        const q = s * (points.length - 1);
        const i = Math.min(points.length - 2, Math.floor(q));
        const f = q - i;
        const [x, y, z] = points[i]!;
        const [a, b, c] = points[i + 1]!;
        const j = Math.round(s * segments);
        const shake = calm ? 0 : 0.52 * Math.sin(TAU * (u * beats + j * 0.37 + offset));
        const shakeZ = calm ? 0 : 0.48 * Math.cos(TAU * (u * beats + j * 0.29 + offset));
        const d = Math.sin(Math.PI * f) * kink * (bends[j]! + shake);
        const dz = Math.sin(Math.PI * f) * kink * Math.hypot(a - x, b - y) * (bendsZ[j]! + shakeZ);
        return [x + (a - x) * f - (b - y) * d, y + (b - y) * f + (a - x) * d, z + (c - z) * f + dz];
      };
      const surge = (u: number) => charge(u, offset, beats, calm);
      const band = { path, segments, head: 1, tail: 0,
        close: { ...close, alpha: keys([0, 1], [0.35, 1], [0.7, 0]) },
        taper: (s: number) => 0.85 + 0.15 * Math.sin(s * Math.PI) };
      fx.ribbon({ ...band, name: 'corona', color: 'secondary', glow: flat ? 0 : 0.65,
        width: u => stroke * (flat ? 1.65 : 3.6) * (0.8 + surge(u)), alpha: flat ? 1 : 0.26 });
      fx.ribbon({ ...band, name: spine ? 'conduit' : 'web', glow: 0.82,
        color: spine ? ['primary', 'core', 'accent', 'core', 'primary'] : ['secondary', 'primary', 'accent', 'primary', 'secondary'],
        width: u => stroke * (spine ? 1.02 : 0.9) * (0.88 + (spine ? 0.8 : 1.15) * surge(u)) });
    }

    for (let i = 0; i < n; i++) {
      const pos = rows[i % 2 ? 3 : 1]![i]!;
      const offset = phase + i / n;
      const size = (u: number) => flare * energy * (0.36 + charge(u, offset, beats, calm));
      if (!flat && i % 2 === 0) fx.shape(glow, { name: 'junctions', pos, size: u => size(u) * 2.3,
        color: 'primary', color2: 'accent', alpha: 0.53, glow: 0.9, close });
      fx.shape(burst, { name: 'junctions', pos, size: u => size(u) * (flat ? 1.85 : 1.55), color: 'accent', color2: 'core', glow: 0.85,
        p: { radius: 0.61, spikes: 5, sharp: 1.8, inner: 0.36, jitter: 0.15 }, close });
    }
    fx.sound('rain', { loop: true, pitch: 1.6, volume: 0.12 });
    fx.sound('thunder', { at: 0.35, volume: 0.24, pitch: 1.15 });
  },
});
