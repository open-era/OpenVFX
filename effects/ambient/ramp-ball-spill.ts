import { defineEffect } from '../../core/index.ts';

interface Ball {
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  birth: number; r: number; spin: number;
}

function clamp(v: number) { return Math.max(0, Math.min(1, v)); }

// Equal masses, normal impulse only. Sideways glances split a bunch into different lanes.
function separate(a: Ball, b: Ball) {
  const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
  const d = Math.hypot(dx, dy, dz);
  if (d >= a.r + b.r || d < 0.0001) return;
  const nx = dx / d, ny = dy / d, nz = dz / d;
  const overlap = (a.r + b.r - d) * 0.5;
  const kick = Math.max(0, (a.vx - b.vx) * nx + (a.vy - b.vy) * ny + (a.vz - b.vz) * nz) * 0.72;
  a.x -= overlap * nx; a.y -= overlap * ny; a.z -= overlap * nz;
  b.x += overlap * nx; b.y += overlap * ny; b.z += overlap * nz;
  a.vx -= kick * nx; a.vy -= kick * ny; a.vz -= kick * nz;
  b.vx += kick * nx; b.vy += kick * ny; b.vz += kick * nz;
}

export default defineEffect({
  id: 'ambient.ramp-ball-spill',
  title: 'Yellow balls spilling down a ramp',
  category: 'ambient',
  use: 'Place the origin on the floor under the chute when a hopper releases a batch of balls.',
  find: {
    en: ['yellow balls spilling down ramp', 'balls rolling down a slope', 'marbles tumbling out of a chute', 'bouncing ball cascade'],
    zh: ['黄球沿斜坡滚下', '小球从滑道涌出', '弹珠滚落', '球群弹跳'],
  },
  events: ['hit.light'],
  timing: 'once', duration: 2.6, center: [0, 1.2], extent: 2.6, extentMax: 3,
  kind: 'debris', objects: ['ramp', 'trim'],
  params: {
    count: { default: 15, min: 6, max: 24, about: 'Number of balls released from the hopper.' },
    radius: { default: 0.17, min: 0.115, max: 0.235, about: 'Mean radius of each ball.' },
    rise: { default: 1.42, min: 0.88, max: 1.95, about: 'Vertical drop from the head of the ramp to its lip.' },
    run: { default: 2.8, min: 2.15, max: 3.25, about: 'Horizontal run of the chute to its open end.' },
    release: { default: 1.14, min: 0.62, max: 1.38, about: 'Seconds between the first and last balls entering the chute.' },
    bounce: { default: 0.65, min: 0.25, max: 0.9, about: 'Share of vertical speed kept on each floor bounce.' },
    rail: { default: 0.18, min: 0.11, max: 0.28, about: 'Thickness of the sloping side board.' },
  },
  variants: {
    marbles: { about: 'A dense rush of tiny glass marbles from a short chute.', params: { count: 24, radius: 0.12, run: 2.2, release: 0.78 }, colors: ['#55e5ff', '#3368bb', '#bf96ff'] },
    rubber: { about: 'Large red rubber balls spring high off the floor.', params: { count: 8, radius: 0.23, bounce: 0.89, rise: 1.8 }, parts: { balls: { colors: '#ff4938' } } },
    trickle: { about: 'A few widely spaced balls roll along a shallow incline.', params: { count: 6, rise: 0.9, release: 1.38, run: 3.2, rail: 0.12 }, speed: 0.82 },
    yarnBalls: { about: 'Chunky rose wool balls with cream flecks tumble and bounce down a wooden ramp.', colors: ['#c94d63', '#ecd5ac', '#8a5a3b', '#fff6e8'], params: { count: 14, radius: 0.2, rise: 1.5, run: 2.75, release: 1.02, bounce: 0.78, rail: 0.2 } },
  },
  build(fx) {
    const { count, radius, rise, run, release, bounce, rail } = fx.p as Record<'count' | 'radius' | 'rise' | 'run' | 'release' | 'bounce' | 'rail', number>;
    const end = fx.duration, lip = 0.72, height = 0.48, start = lip - run;
    const slope = rise / run, norm = Math.hypot(1, slope);
    const open = (u: number) => clamp(Math.min(u * 16, (0.975 - u) * 8));
    const line = (x: number) => height + (lip - x) * slope;
    const calm = !!fx.reduced, phase = fx.rand.angle();
    const paint = fx.recoloured('balls') ? 'primary' : 'gold';
    const total = Math.round(count * fx.intensity);

    const board = { dur: end - 0.14, alpha: open };
    fx.ribbon({ ...board, name: 'footprint', space: 'ground', path: s => [start + (2.35 - start) * s, 0],
      width: u => 0.32 * open(u), taper: s => Math.sin(Math.PI * s), color: 'secondary', alpha: u => 0.55 * open(u) });
    // Two posts, a continuous deck, and a contrasting strip along the running surface.
    for (const f of [0.09, 0.88]) {
      const x = start + f * run;
      fx.ribbon({ ...board, name: 'ramp', path: s => [x, line(x) * s], width: u => rail * 0.66 * open(u),
        color: ['secondary', 'accent', 'secondary'], taper: () => 1 });
    }
    fx.ribbon({ ...board, name: 'ramp', path: s => [start + run * s, line(start + run * s) - rail * norm * 0.5],
      width: u => rail * open(u), color: 'secondary', taper: () => 1 });
    fx.ribbon({ ...board, name: 'trim', path: s => [start + run * s, line(start + run * s)],
      width: u => rail * 0.36 * open(u), color: 'accent', taper: () => 1 });

    // Short glints flick off the open chute as the batch comes through.
    fx.field({ name: 'glints', sprite: 'spark', count: total * 2, emit: release, at: 0.13,
      from3d: { shape: 'box', at: [start + 0.28, line(start + 0.28) + radius, 0], w: 0.16, h: radius, d: 0.36 },
      dir: 1.72, spread: 2.3, speed: calm ? 0.65 : [1.25, 2.6], gravity: 8, life: [0.15, 0.29],
      size: [0.035, 0.065], sizeOver: u => 1 - u * u, color: ['core', 'accent'], glow: 0.45 });
    fx.sim({
      name: 'balls',
      init(rng) {
        // Emit from a narrow box across the mouth of the chute, above the inclined contact plane.
        return Array.from({ length: total }, (_, i): Ball => {
          const x = start + rng.range(0, 0.18), z = rng.range(-0.34, 0.34);
          const r = radius * rng.range(0.88, 1.12);
          return { x, y: line(x) + r * norm + rng.range(0.1, 0.55), z, r,
            vx: rng.range(0.9, 1.5), vy: 0, vz: rng.range(-0.36, 0.36), spin: phase + rng.angle(),
            birth: release * i / Math.max(1, total - 1) };
        });
      },
      step(balls, dt, t, _rng, io) {
        const n = Math.round(balls.length * io.density);
        balls.forEach((b, i) => {
          if (i >= n || t < b.birth || b.x > 2.55) return;
          b.vy -= dt * (calm ? 8 : 14) * io.gravity;
          b.vx += dt * io.wind;
          b.x += dt * b.vx; b.y += dt * b.vy; b.z += dt * b.vz;
          b.spin -= b.vx * dt / b.r;
          for (let j = 0; j < i; j++) {
            const other = balls[j]!;
            if (other.x < 2.55 && t >= other.birth) separate(other, b);
          }
          if (b.x <= lip && b.x >= start - b.r) {
            if (Math.abs(b.z) > 0.4) { b.z = Math.sign(b.z) * 0.4; b.vz *= -0.65; }
            const surface = line(b.x) + b.r * norm;
            if (b.y < surface) {
              b.y = surface;
              const impulse = Math.max(0, -b.vy - b.vx * slope) * (calm ? 1 : 1.24) / (norm * norm);
              b.vx += impulse * slope; b.vy += impulse;
            }
          }
          const floor = io.floor?.y ?? 0;
          if (b.y < floor + b.r) {
            b.y = floor + b.r;
            if (b.vy < 0) {
              b.vy *= -(io.floor?.bounce ?? (calm ? 0.14 : bounce));
              b.vx *= 1 - (io.floor?.friction ?? 0.34);
            }
          }
        });
      },
      draw(balls, pen, t, io) {
        const visible = balls.slice(0, Math.round(balls.length * io.density)).sort((a, b) => a.z - b.z);
        visible.forEach(b => {
          const r = b.r * clamp(Math.min((t - b.birth) * 12, (end - 0.1 - t) * 3.6, (2.5 - b.x) * 2, (b.x - start + 0.4) * 3));
          if (r <= 0) return;
          // Keep the contact lanes legible in side view and the whole batch inside a shallow camera slab.
          const { x } = b, y = b.y - b.z * 0.19, z = Math.tanh(b.z) * 0.009;
          const size = r * (1 + 0.5 * fx.look.edge);
          if (fx.look.theme.pixel > 0) pen.mark({ x, y, z, size: size * 1.09, sprite: 'disc', color: 'ink' });
          pen.mark({ x, y, z, size, sprite: 'disc', color: paint });
          pen.mark({ x: x - 0.32 * r, y: y + 0.35 * r, z, size: 0.26 * r, sprite: 'disc', color: 'core' });
          pen.mark({ x: x + 0.62 * r * Math.cos(b.spin), y: y + 0.62 * r * Math.sin(b.spin), z,
            size: 0.14 * r, sprite: 'disc', color: 'secondary' });
        });
      },
    });
    for (const at of [0.16, 0.16 + release * 0.44, 0.16 + release * 0.85]) {
      fx.sound('hit', { at, pitch: fx.rand.range(1.45, 1.85), volume: 0.16 });
    }
  },
});
