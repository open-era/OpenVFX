import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { gliderSilhouette } from '../../shapes/glider-silhouette.ts';

type Params = 'span' | 'dip' | 'sag' | 'straighten' | 'depth' | 'width' | 'craft' | 'motes' | 'bank';

/** One flight of the glider: the trail swoops down once and levels into a straight line. */
const DURATION = 2;
/** Height of the final straight line, below the origin so the dip sits centred in the frame. */
const LEVEL = -0.25;
/** Fraction of the play in which the glider crosses the whole path. */
const FLY_END = 0.78;
/** Fraction of the play at which the finished trail starts closing away behind the glider. */
const RELEASE = 0.7;
/** The trail has closed completely and the glider has shrunk away by here, leaving the last frames clean. */
const CLEAR = 0.9;
/** Models are authored with the nose along +x, wings along z and up along +y (view space). */
type Solid = { kind: 'custom'; positions: number[]; indices: number[] };

/** Add a closed prism from a 2D outline. `to3(a, b, side)` maps outline coords and the two faces to 3D. */
function addPrism(out: Solid, outline: readonly (readonly [number, number])[],
  to3: (a: number, b: number, side: number) => [number, number, number]): void {
  const n = outline.length;
  const base = out.positions.length / 3;
  for (const side of [1, -1]) for (const [a, b] of outline) out.positions.push(...to3(a, b, side));
  let ca = 0, cb = 0;
  for (const [a, b] of outline) { ca += a; cb += b; }
  ca /= n; cb /= n;
  const cTop = out.positions.length / 3;
  out.positions.push(...to3(ca, cb, 1));
  const cBot = out.positions.length / 3;
  out.positions.push(...to3(ca, cb, -1));
  const m = out.positions.length / 3;
  let ox = 0, oy = 0, oz = 0;
  for (let i = 0; i < out.positions.length; i += 3) {
    ox += out.positions[i]!; oy += out.positions[i + 1]!; oz += out.positions[i + 2]!;
  }
  ox /= m; oy /= m; oz /= m;
  const tri = (a: number, b: number, c: number): void => {
    const ax = out.positions[3 * a]!, ay = out.positions[3 * a + 1]!, az = out.positions[3 * a + 2]!;
    const bx = out.positions[3 * b]!, by = out.positions[3 * b + 1]!, bz = out.positions[3 * b + 2]!;
    const dx = out.positions[3 * c]!, dy = out.positions[3 * c + 1]!, dz = out.positions[3 * c + 2]!;
    const ux = bx - ax, uy = by - ay, uz = bz - az;
    const vx = dx - ax, vy = dy - ay, vz = dz - az;
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const mx = (ax + bx + dx) / 3 - ox, my = (ay + by + dy) / 3 - oy, mz = (az + bz + dz) / 3 - oz;
    if (nx * mx + ny * my + nz * mz >= 0) out.indices.push(a, b, c);
    else out.indices.push(a, c, b);
  };
  for (let i = 0; i < n; i += 1) {
    const j = (i + 1) % n;
    const tI = base + i, tJ = base + j, bI = base + n + i, bJ = base + n + j;
    tri(cTop, tI, tJ);
    tri(cBot, bJ, bI);
    tri(tI, bI, bJ);
    tri(tI, bJ, tJ);
  }
}

/** A small swept glider: fuselage pod, swept wing, tailplane and fin, about 110 triangles in all. */
function gliderSolid(): Solid {
  const out: Solid = { kind: 'custom', positions: [], indices: [] };
  // Fuselage side profile in right/up, thick along depth (z toward the viewer).
  addPrism(out, [
    [0.58, 0], [0.44, 0.06], [0.18, 0.095], [-0.08, 0.085], [-0.34, 0.05],
    [-0.56, 0.035], [-0.56, -0.025], [-0.30, -0.045], [0.02, -0.065], [0.36, -0.05],
  ], (a, b, side) => [a, b, side * 0.072]);
  // Main wing planform in right/depth, thin vertically.
  addPrism(out, [
    [0.26, 0], [0.08, 0.94], [-0.08, 0.90], [-0.15, 0.16],
    [-0.15, -0.16], [-0.08, -0.90], [0.08, -0.94],
  ], (a, b, side) => [a, side * 0.024, b]);
  // Tailplane planform, smaller and further aft.
  addPrism(out, [
    [-0.40, 0], [-0.52, 0.35], [-0.63, 0.32], [-0.60, 0.10],
    [-0.60, -0.10], [-0.63, -0.32], [-0.52, -0.35],
  ], (a, b, side) => [a, side * 0.018, b]);
  // Vertical fin in right/up.
  addPrism(out, [
    [-0.34, 0.045], [-0.53, 0.28], [-0.63, 0.27], [-0.60, 0.045],
  ], (a, b, side) => [a, b, side * 0.016]);
  return out;
}

const GLIDER_SOLID = gliderSolid();

/** Shared by the normal and reduced builds so parts, colours and sounds never drift apart. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { span, dip, sag, straighten, depth, width, craft, motes, bank } = fx.p;
  const dipEnd = Math.max(0.05, Math.min(1, straighten));
  // Point along the flight at progress t (0 at the start, 1 at the end, in effect units).
  function pathPoint(t: number): [number, number, number] {
    const s = clamp01(t);
    const d = clamp01(s / dipEnd);
    const descend = 1 - ease.smooth(d);
    const trough = Math.sin(Math.PI * d) ** 2;
    const y = LEVEL + dip * descend - sag * trough;
    const z = depth * descend;
    return [span * (2 * s - 1), y, z];
  }
  // Nose slope along the path so the glider points along its own curve and levels out with it.
  function slopeAt(t: number): { pitch: number; yaw: number } {
    const s = clamp01(t);
    const d = clamp01(s / dipEnd);
    const moving = d > 0 && d < 1 ? 1 : 0;
    const dy = moving ? -(dip * 6 * d * (1 - d) + sag * Math.PI * Math.sin(2 * Math.PI * d)) / dipEnd : 0;
    const dz = moving ? -(depth * 6 * d * (1 - d)) / dipEnd : 0;
    const dx = 2 * span;
    return { pitch: Math.atan2(dy, dx), yaw: Math.atan2(-dz, dx) };
  }
  const flight = (u: number): number => clamp01(u / FLY_END);
  const headAt = (u: number): number => flight(u);
  const tailAt = (u: number): number => ease.smooth(clamp01((u - RELEASE) / (CLEAR - RELEASE)));
  const wingHalf = 0.9 * craft;
  const bankScale = calm ? 0.16 : 0.45;

  const trailTaper = (q: number): number =>
    ease.smooth(clamp01(q / 0.16)) * (0.52 + 0.48 * q) * (1 - 0.24 * ease.smooth(clamp01((q - 0.84) / 0.16)));
  const wakeTaper = (q: number): number => ease.smooth(clamp01(q / 0.24)) * (0.35 + 0.65 * q);
  const trailWidth = (u: number): number => width * keys([0, 0.7], [0.06, 1], [0.9, 0.95], [CLEAR, 0.6], [1, 0.5])(u);

  // 1. The main trail ribbon: a band in space tracing the dip and the straight level run.
  fx.ribbon({
    name: 'trail', dur: DURATION, segments: 48, glow: 0.34,
    path: (s: number, _u: number) => pathPoint(s),
    head: headAt, tail: tailAt, width: trailWidth, taper: trailTaper,
    color: ['secondary', 'primary', 'accent', 'core'],
  });

  // 2. Bright inner core line, lifted a hair toward the viewer so it reads inside the band.
  fx.ribbon({
    name: 'trail', dur: DURATION, segments: 40, glow: 0.62,
    path: (s: number, _u: number) => {
      const p = pathPoint(s);
      return [p[0], p[1] - 0.012, p[2] + 0.03];
    },
    head: headAt, tail: tailAt, width: u => width * 0.3 * keys([0, 0.7], [0.06, 1], [0.9, 0.92], [CLEAR, 0.5], [1, 0.4])(u),
    taper: trailTaper, color: ['accent', 'core'],
  });

  // 3. Wingtip vortices: two thin ribbons flanking the trail in depth, behind each wing tip.
  const tailWake = (u: number): number => Math.max(tailAt(u), headAt(u) - 0.55);
  for (const side of [1, -1]) {
    fx.ribbon({
      name: 'wake', dur: DURATION, segments: 32, glow: side > 0 ? 0.42 : 0.32,
      path: (s: number, _u: number) => {
        const p = pathPoint(s);
        return [p[0], p[1] - 0.02, p[2] + side * wingHalf];
      },
      head: headAt, tail: tailWake, width: u => width * 0.3 * keys([0, 0.5], [0.08, 1], [0.9, 0.85], [CLEAR, 0.5], [1, 0.4])(u),
      taper: wakeTaper, color: side > 0 ? ['primary', 'accent'] : ['secondary', 'primary'],
    });
  }

  // 4. The glider itself: a solid mesh riding the path, tipped along the dip and rolled as it banks.
  fx.mesh({
    name: 'glider', space: 'view', geometry: GLIDER_SOLID, variation: 0,
    pos: (u: number): [number, number, number] => pathPoint(flight(u)),
    size: (u: number): number => {
      const p = pathPoint(flight(u));
      const grow = 1 + 0.055 * p[2];
      return craft * grow * keys([0, 1], [0.8, 1], [CLEAR, 0], [1, 0])(u);
    },
    rot: (u: number): number => {
      const t = flight(u);
      const sl = slopeAt(t);
      const d = clamp01(t / dipEnd);
      return sl.pitch * 0.9 + bank * Math.sin(Math.PI * d) * bankScale;
    },
    tilt: (u: number): number => slopeAt(flight(u)).yaw,
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.55, emissive: 0.2,
    fallback: {
      shape: gliderSilhouette,
      spec: {
        pos: (u: number): [number, number, number] => pathPoint(flight(u)),
        size: (u: number): number => {
          const p = pathPoint(flight(u));
          const grow = 1 + 0.055 * p[2];
          return craft * grow * 1.02 * keys([0, 1], [0.8, 1], [CLEAR, 0], [1, 0])(u);
        },
        rot: (u: number): number => {
          const t = flight(u);
          const d = clamp01(t / dipEnd);
          return slopeAt(t).pitch * 0.9 + bank * Math.sin(Math.PI * d) * bankScale;
        },
        color: 'primary', color2: 'secondary', color3: 'accent',
        glow: 0.3, p: { sheen: 0.45 },
      },
    },
  });

  // 5. Slipstream motes shed in a shallow 3D volume around the trail, blown back and sinking a little.
  const count = Math.max(1, Math.round(motes * fx.intensity * (calm ? 0.7 : 1)));
  fx.field({
    name: 'motes', sprite: 'spark', count,
    life: [0.4, 0.8], emit: DURATION * 0.58,
    from3d: {
      shape: 'box', at: [0, LEVEL + dip * 0.45, 0.05 * depth],
      w: span * 1.7, h: Math.max(0.6, dip * 0.9 + 0.4), d: depth * 1.3 + 0.9,
    },
    dir: Math.PI, spread: 0.7, tilt: calm ? 0 : -0.08,
    speed: [0.25, 1.15], gravity: 0.45, drag: 1.5, dragZ: 1.1,
    flow: { strength: calm ? 0.07 : 0.22, scale: 0.55, scroll: 0.8, z: calm ? 0.05 : 0.16 },
    size: [0.055, 0.13], sizeOver: keys([0, 0], [0.1, 1], [0.7, 0.8], [1, 0]),
    alphaOver: keys([0, 0], [0.08, 1], [0.6, 0.75], [1, 0]),
    aspect: [1.3, 2.4], rot: 'velocity', color: ['core', 'accent', 'primary'], glow: 1,
  });

  fx.sound('whoosh', { at: 0.12, volume: 0.5, pitch: 1.05 });
  fx.sound('wind', { at: 0.05, volume: 0.32, pitch: 1.15 });
}

export default defineEffect({
  id: 'trail.glider-dip-level',
  title: 'Glider dip then level trail',
  category: 'trail',
  use: 'Play when a hang glider sweeps across the sky: its ribbon trail swoops down in one dip and straightens into a level line.',
  find: {
    en: ['glider trail dips then straightens', 'glider diving trail', 'swoop then level trail', 'hang glider ribbon wake', 'dip and straighten streak', 'sailplane trail'],
    zh: ['滑翔机拖尾下探后拉直', '滑翔机俯冲后平飞拖尾', '先下弯后拉直的轨迹', '悬挂滑翔机尾迹', '俯冲拉平拖尾'],
  },
  events: ['dash', 'projectile.fire'],
  timing: 'once',
  duration: DURATION,
  center: [0, 0.2],
  extent: 3.2,
  extentMax: 4.5,
  kind: 'trail',
  objects: ['glider'],
  params: {
    span: { default: 2.5, min: 1.6, max: 3.4, about: 'Half the horizontal distance the glider crosses.' },
    dip: { default: 1.05, min: 0.35, max: 1.7, about: 'How far the trail drops from its start height down to the level line.' },
    sag: { default: 0.18, min: 0, max: 0.5, about: 'Extra trough the dip sinks below the level line before it straightens; 0 leaves a plain descent into the line.' },
    straighten: { default: 0.7, min: 0.45, max: 0.86, about: 'Share of the flight taken by the dip before the trail runs level and straight.' },
    depth: { default: 1.1, min: 0.25, max: 1.8, about: 'How far the glider and trail swing toward the viewer in depth during the dip.' },
    width: { default: 0.42, min: 0.2, max: 0.62, about: 'Full width of the main trail ribbon.' },
    craft: { default: 1, min: 0.6, max: 1.4, about: 'Size of the solid glider model.' },
    motes: { default: 210, min: 50, max: 340, about: 'Number of slipstream motes shed around the trail.' },
    bank: { default: 0.6, min: 0.1, max: 1.2, about: 'How strongly the glider rolls as it dips.' },
  },
  variants: {
    calmGlide: {
      about: 'A slow, gentle sky-blue glide with a shallow dip and a broad soft trail.',
      colors: ['#a8e6ff', '#4d8fd6', '#8df5d2', '#ffffff'], speed: 0.85,
      params: { dip: 0.55, sag: 0.1, straighten: 0.6, bank: 0.25, width: 0.55, depth: 0.75, motes: 260, craft: 1.05 },
    },
    steepPlunge: {
      about: 'A fast amber plunge: a deep, steep dip with hard banking and a slim trail.',
      colors: ['#ffb347', '#d94a2b', '#ffe28a', '#fff8e0'], speed: 1.15,
      params: { dip: 1.65, sag: 0.45, straighten: 0.5, bank: 0.9, depth: 1.55, width: 0.33, craft: 0.95, motes: 140 },
    },
    nightDrift: {
      about: 'A large violet glider drifting in deep night, with few motes and a fine pale trail.',
      colors: ['#c8b6ff', '#4a3f8f', '#7ad7ff', '#f4f0ff'], speed: 1.05,
      params: { dip: 0.8, sag: 0.28, straighten: 0.82, depth: 1.35, width: 0.3, craft: 1.3, motes: 80, bank: 0.4 },
    },
    wideSoar: {
      about: 'A broad green soar across the whole sky: long span, wide trail and a slow level finish.',
      colors: ['#b6ff8a', '#2f8f5a', '#e8ff9a', '#ffffff'], speed: 0.95,
      params: { span: 3.25, dip: 1.2, sag: 0.4, straighten: 0.84, width: 0.6, depth: 0.6, craft: 1.15, bank: 0.35, motes: 280 },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
