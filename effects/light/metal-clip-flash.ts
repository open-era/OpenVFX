import { defineEffect, ease, keys } from '../../core/index.ts';
import type { Vec3 } from '../../core/index.ts';

// One continuous wire in 3D. Each bend is tangent to both adjacent straight runs, and the inner loop steps slightly forward.
function wire(s: number, length: number, radius: number): [number, number] {
  const section = s * 7;
  const t = section % 1;
  const a = Math.PI * t;
  if (section < 1) return [length * (1.55 * t - 0.55), radius];
  if (section < 2) return [length + radius * Math.sin(a), radius * Math.cos(a)];
  if (section < 3) return [length * (1 - 2 * t), -radius];
  if (section < 4) return [-length - 0.75 * radius * Math.sin(a), -radius * (0.25 + 0.75 * Math.cos(a))];
  if (section < 5) return [length * (1.76 * t - 1), radius * 0.5];
  if (section < 6) return [length * 0.76 + 0.5 * radius * Math.sin(a), 0.5 * radius * Math.cos(a)];
  return [length * (0.76 - 1.52 * (section - 6)), -0.5 * radius];
}

function wireDepth(s: number, x: number, y: number, gauge: number): number {
  const coil = (s < 3 / 7 ? -1 : s < 4 / 7 ? Math.cos(Math.PI * (s * 7 - 3)) * -1 : 1) * gauge * 1.1;
  return coil - 0.32 * x + 0.12 * y;
}

export default defineEffect({
  id: 'light.metal-clip-flash',
  title: 'Metal clip flash',
  category: 'light',
  use: 'Center on a paper clip when it catches the light as a player picks it up or fastens a note.',
  find: {
    en: ['short metal clip flash', 'paperclip glint', 'wire clip shine', 'paper clip sparkle', 'steel clip reflection'],
    zh: ['金属夹短暂闪光', '回形针反光', '曲别针闪光', '金属丝亮斑'],
  },
  events: ['pickup.item'],
  timing: 'once', duration: 0.48,
  extent: 1.42, extentMax: 1.95,
  kind: 'glints', objects: ['clip'],
  params: {
    length: { default: 0.66, min: 0.5, max: 0.85, about: 'Half the distance between the bends in the wire.' },
    radius: { default: 0.34, min: 0.29, max: 0.43, about: 'Radius of the outer bend of the clip.' },
    gauge: { default: 0.11, min: 0.075, max: 0.13, about: 'Thickness of the polished wire.' },
    tilt: { default: 0.56, min: -0.75, max: 1.26, about: 'Inclination of the clip in radians.' },
    reach: { default: 0.51, min: 0.29, max: 0.72, about: 'Length of the longest ray at the bend.' },
    sweep: { default: 0.16, min: 0.115, max: 0.21, about: 'Seconds for the reflection to cross the clip.' },
    rays: { default: 4, min: 3, max: 8, about: 'Number of points on the reflected star.' },
  },
  variants: {
    brass: { about: 'A thick golden clip with a six-point glint for a sealed letter.', colors: ['#ffc455', '#a24a21', '#fff5a9'], params: { rays: 6, gauge: 0.13, tilt: -0.48 } },
    tiny: { about: 'A narrow, quick silver wink for a small inventory icon.', scale: 0.73, speed: 1.25, colors: ['#a3c2db', '#526483', '#e2f8ff'], params: { radius: 0.29, reach: 0.34, tilt: 1.15 } },
    blueSteel: { about: 'A broad blue steel clip with a slow eight-point reflection for a rare find.', colors: ['#368cde', '#202b65', '#79edff'], params: { length: 0.8, radius: 0.42, tilt: 0.04, reach: 0.69, rays: 8, sweep: 0.2 } },
  },
  build(fx) {
    const { length, radius, gauge, tilt, reach, sweep, rays } = fx.p as Record<'length' | 'radius' | 'gauge' | 'tilt' | 'reach' | 'sweep' | 'rays', number>;
    const k = Math.sqrt(fx.intensity);
    const angle = tilt + fx.rand.range(-0.065, 0.065);
    const c = Math.cos(angle), sn = Math.sin(angle);
    const turn = (x: number, y: number): [number, number] => [k * (x * c - y * sn), k * (x * sn + y * c)];
    const appear = keys([0, 0.4], [0.13, 1], [0.62, 1], [0.86, 0.79], [1, 0]);
    const contract = keys([0, 1], [0.62, 1], [0.85, 0.48], [1, 0]);
    const bodyTime = 0.41;
    for (const [color, weight, offset, zLayer] of [['secondary', 1, 0, -0.05], ['primary', 0.72, 0.09, 0.03], ['accent', 0.42, 0.24, 0.11]] as const) {
      fx.ribbon({
        name: 'clip', dur: bodyTime, color, segments: 112, glow: 0,
        path: (s, u): Vec3 => {
          const [lx, ly] = wire(s, length, radius);
          const f = contract(u);
          const [tx, ty] = turn(lx * f, ly * f + offset * gauge * appear(u));
          return [tx, ty, k * (wireDepth(s, lx, ly, gauge) * f + zLayer * gauge * appear(u))];
        },
        width: u => k * gauge * weight * appear(u), taper: () => 1,
      });
    }

    // Parallel reflections arrive slightly apart along the slanted 3D wire runs.
    for (const side of [1, -1]) {
      fx.ribbon({
        name: 'shine', segments: 12, at: side === 1 ? 0.01 : 0.04, dur: sweep, color: ['primary', 'core', 'accent'],
        path: (s, u): Vec3 => {
          const travel = side === 1 ? 1.55 : 2;
          const along = 0.68 * u + 0.32 * s;
          const lx = length * (1 - travel * (1 - along));
          const ly = side * radius;
          const [tx, ty] = turn(lx, ly);
          return [tx, ty, k * (wireDepth(side === 1 ? 0.08 : 0.36, lx, ly, gauge) + 0.16 * gauge)];
        },
        width: u => k * gauge * 1.58 * Math.sin(Math.PI * u), taper: s => Math.sin(Math.PI * s), glow: 0.72,
      });
    }

    const [x, y] = turn(length, radius);
    const bendZ = k * (wireDepth(1 / 7, length, radius, gauge) + 0.16 * gauge);
    const phase = fx.rand.range(-0.24, 0.24);
    const count = Math.round(rays);
    const wink = keys([0, 0], [0.23, 1], [0.45, 0.67], [1, 0]);
    for (let i = 0; i < count; i++) {
      const a = phase + i * 2 * Math.PI / count;
      const span = reach * k * (i % 2 ? 1 : 0.72);
      const zSign = i % 2 ? 0.48 : -0.42;
      fx.ribbon({
        name: 'flash', segments: 8, at: sweep * 0.72, dur: 0.235, color: ['core', 'accent', 'primary'], glow: 0.85,
        path: (s, u): Vec3 => {
          const d = s * span * wink(u), theta = a + 0.24 * ease.outCubic(u);
          const f = contract((sweep * 0.72 + u * 0.235) / bodyTime);
          return [x * f + d * Math.cos(theta), y * f + d * Math.sin(theta), bendZ * f + d * zSign];
        },
        width: u => k * reach * 0.32 * wink(u), taper: s => (1 - s) ** 2,
      });
    }
    fx.sound('hit', { at: sweep, pitch: 1.8, volume: 0.15 });
  },
});
