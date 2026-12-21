import { defineEffect, clamp01, ease, fade } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';

type Controls = 'width' | 'height' | 'pieceSize' | 'spread' | 'drift' | 'buoyancy' | 'peel' | 'turn';
type Block = {
  x: number; y: number; z: number; vx: number; vy: number; vz: number;
  start: number; life: number; spin: number; axis: readonly [number, number, number];
  radius: number; breeze: number; lift: number;
};
type FaceMark = { x: number; y: number; z: number; size: number; aspect: number; rot: number; color: Role };

// The long diagonals of three rhombi meet around one corner. The three local
// axes start in an isometric pose and tumble together about one random axis,
// so every cube's faces are the projection of a body turning in space.
const faces: readonly Role[] = ['accent', 'primary', 'secondary'];
const FLAT = Math.sqrt(2 / 3);
const PITCH = Math.sqrt(1 / 3);
const base: readonly (readonly [number, number, number])[] = [0, 1, 2].map((k) => {
  const a = k * (2 * Math.PI / 3);
  return [Math.cos(a) * FLAT, Math.sin(a) * FLAT, PITCH] as const;
});

function driftBody(fx: Fx<Controls>, calm: boolean) {
  const { width, height, pieceSize, spread, drift, buoyancy, peel, turn } = fx.p;
  const motion = calm ? 0.32 : 1;
  const radius = Math.min(width / 6.9, height / 8) * pieceSize;
  // Cube size from the body radius: cubes just overlap their neighbours in the lattice,
  // so the assembled silhouette stays whole while every cube still reads on its own.
  const unit = 0.6;
  const chunk = fx.look.chunk;
  const depth = 0.19 * width;
  const bands = ['crown', 'middle', 'base'];
  for (const [band, name] of bands.entries()) {
    // Two raised tips, a broad middle and two feet share a staggered lattice.
    const sites: [number, number][] = [];
    const rows = band === 0 ? [0, 1] : band === 1 ? [2] : [3, 4];
    for (const row of rows) {
      const columns = row % 2 ? [-1.5, -0.5, 0.5, 1.5] : row === 2 ? [-1, 0, 1] : [-1, 1];
      for (const col of columns) sites.push([col / 4, (2 - row) * 0.1875]);
    }
    fx.sim<{ blocks: Block[]; ready: boolean }>({
      name,
      init: () => ({ blocks: [], ready: false }),
      step(state, dt, t, rng, io) {
        if (!state.ready) {
          state.ready = true;
          const count = Math.round(sites.length * io.density * Math.sqrt(io.intensity));
          for (let i = 0; i < count; i++) {
            const [u, v] = sites[Math.floor((i + 0.5) * sites.length / count)]!;
            const start = 0.025 + peel * (0.46 - v - u * 0.28 + rng.range(0, 0.17));
            const side = u || rng.range(-0.18, 0.18);
            const ax = rng.range(-1, 1), ay = rng.range(-1, 1), az = rng.range(-0.7, 0.7);
            const len = Math.hypot(ax, ay, az) || 1;
            state.blocks.push({
              x: u * width, y: (v + 0.5) * height, z: rng.range(-depth, depth),
              vx: motion * spread * (side * 3.5 + rng.range(-0.55, 0.55)),
              vy: motion * spread * (0.44 + v * 1.55 + rng.range(-0.38, 0.38)),
              vz: motion * spread * rng.range(-0.62, 0.62),
              start, life: Math.min(fx.duration - start - 0.06, rng.range(0.93, 1.32)),
              spin: calm ? 0 : turn * rng.range(-1, 1), axis: [ax / len, ay / len, az / len],
              radius: radius * rng.range(0.91, 1.08),
              breeze: rng.range(0.58, 1.28), lift: rng.range(0.55, 1.3),
            });
          }
        }
        const drag = Math.exp(-1.55 * dt);
        for (const b of state.blocks) {
          if (t >= b.start && t < b.start + b.life) {
            b.vx = b.vx * drag + dt * (io.wind + motion * drift * b.breeze);
            b.vy = b.vy * drag + dt * (motion * buoyancy * b.lift - 1.45 * io.gravity);
            b.vz = b.vz * drag;
            b.x += b.vx * dt;
            b.y += b.vy * dt;
            b.z += b.vz * dt;
            if (io.floor && b.y < io.floor.y) {
              b.y = io.floor.y;
              b.vy = Math.abs(b.vy) * io.floor.bounce;
              b.vx *= 1 - io.floor.friction;
            }
          }
        }
      },
      draw(state, pen, t) {
        const marks: FaceMark[] = [];
        for (const b of state.blocks) {
          const age = Math.max(0, t - b.start);
          const u = age / b.life;
          const shrink = u < 1 ? 1 - ease.inOut(clamp01((u - 0.48) / 0.52)) : 0;
          const geom = unit * b.radius * shrink;
          if (geom > 0.0001) {
            const edge = geom * Math.sqrt(6);
            const a = b.spin * age;
            const c = Math.cos(a), sn = Math.sin(a);
            const [kx, ky, kz] = b.axis;
            const e = base.map(([x, y, z]): [number, number, number] => {
              const kd = kx * x + ky * y + kz * z;
              const cx = ky * z - kz * y;
              const cy = kz * x - kx * z;
              const cz = kx * y - ky * x;
              return [
                x * c + cx * sn + kx * kd * (1 - c),
                y * c + cy * sn + ky * kd * (1 - c),
                z * c + cz * sn + kz * kd * (1 - c),
              ];
            });
            const sign = e.map((v) => (v[2] >= 0 ? 1 : -1));
            for (let f = 0; f < 3; f++) {
              const i = (f + 1) % 3, j = (f + 2) % 3;
              // The two edges of this face leave the cube corner nearest the viewer.
              const ax = -sign[i]! * edge * e[i]![0], ay = -sign[i]! * edge * e[i]![1];
              const bx = -sign[j]! * edge * e[j]![0], by = -sign[j]! * edge * e[j]![1];
              const lx = ax - bx, ly = ay - by;
              const sx = ax + bx, sy = ay + by;
              const ll = Math.hypot(lx, ly);
              if (ll >= 1e-5) {
                const ux = lx / ll, uy = ly / ll;
                const perp = Math.abs(sy * ux - sx * uy);
                if (perp >= 1e-5) {
                  marks.push({
                    x: b.x + 0.5 * edge * sign[f]! * e[f]![0],
                    y: b.y + 0.5 * edge * sign[f]! * e[f]![1],
                    z: b.z + 0.5 * edge * sign[f]! * e[f]![2],
                    size: (0.5 * perp) / (0.86 * chunk),
                    aspect: ll / perp,
                    rot: Math.atan2(ly, lx),
                    color: faces[f]!,
                  });
                }
              }
            }
          }
        }
        // Painter order from the 3D depth: far faces and cubes first. In the flat host the mark's screen
        // plane is z=0 (ortho2d maps world z straight to clip depth), so the depth stays in the order.
        marks.sort((p, q) => p.z - q.z);
        for (const m of marks) {
          pen.mark({ x: m.x, y: m.y, sprite: 'diamond', size: m.size, aspect: m.aspect, rot: m.rot, color: m.color, glow: 0 });
        }
      },
    });
  }
  // Loose voxel crumbs shed from the body's volume as the release travels down it.
  fx.field({
    name: 'crumbs', sprite: 'square',
    from3d: { shape: 'box', at: [0, height * 0.5, 0], w: width * 0.86, h: height * 0.88, d: depth * 1.7 },
    at: 0.02, emit: Math.min(0.66, peel + 0.16), count: Math.round(34 * fx.intensity), life: [0.5, 0.98],
    size: [0.026, 0.055], speed: [0.12 * motion, 0.45 * motion], gravity: -0.35 * motion, drag: 1.4,
    flow: { strength: 0.22, z: 0.14, scale: 0.9, scroll: 0.5 },
    color: ['core', 'accent', 'primary', 'secondary'], alphaOver: fade(0.15, 0.55), glow: 0.45,
  });
  fx.sound('sweep', { volume: 0.42, pitch: 1.2 });
  fx.sound('sparkle', { at: peel * 0.75, volume: 0.27, pitch: 1.45 });
}

export default defineEffect({
  id: 'death.voxel-drift', title: 'Body drifting into cubes', category: 'death',
  use: 'Hide a defeated creature and play at its feet with its body colours to turn its silhouette into drifting cubes.',
  find: {
    en: ['enemy breaking apart into drifting cubes of its own colour', 'voxel death', 'body disintegrates into cubes', 'pixel block dissolve', 'enemy crumbles into floating blocks'],
    zh: ['敌人碎成自身颜色的漂浮方块', '体素死亡', '角色方块消散', '像素解体'],
  },
  events: ['death.enemy'], kind: 'debris', objects: [], elemental: true,
  timing: 'once', duration: 1.85, center: [0.55, 1.4], extent: 2.5, extentMax: 4.6,
  params: {
    width: { default: 1.5, min: 1, max: 2.1, about: 'Width of the assembled creature in units.' },
    height: { default: 1.8, min: 1.2, max: 2.5, about: 'Height from the feet to the crown in units.' },
    pieceSize: { default: 1, min: 0.68, max: 1.36, about: 'Size of each cube relative to the spacing of the body grid.' },
    spread: { default: 1.55, min: 0.55, max: 2.5, about: 'Speed at which the outer columns part in units per second.' },
    drift: { default: 1.75, min: -2.6, max: 3.4, about: 'Sideways acceleration carrying the cubes left or right.' },
    buoyancy: { default: 2.65, min: 0.55, max: 4.2, about: 'Upward acceleration of the pieces against gravity.' },
    peel: { default: 0.42, min: 0.14, max: 0.68, about: 'Seconds for the release to travel from the crown to the feet.' },
    turn: { default: 1.8, min: 0.2, max: 4, about: 'Maximum tumble of a loose cube in radians per second.' },
  },
  variants: {
    crosswind: { about: 'A swift crosswind carries the loose blocks to the left.', params: { drift: -2.6, peel: 0.21, spread: 1.1 } },
    rubble: { about: 'Heavy chunks split low and sink instead of floating away.', params: { buoyancy: 0.55, pieceSize: 1.28, drift: 0.35, turn: 3 }, gravity: 1.65 },
    ascent: { about: 'Small cubes lift slowly in a narrow column above the body.', params: { spread: 0.65, drift: 0.2, buoyancy: 4, pieceSize: 0.8, peel: 0.6 }, speed: 0.8 },
  },
  build(fx) { driftBody(fx, false); },
  reduced(fx) { driftBody(fx, true); },
});
