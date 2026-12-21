import { clamp01, defineEffect } from '../../core/index.ts';

// Centre lines of a staghorn fan: root, two control points, tip and basal diameter.
// Long horizontal shoulders between upright fingers catch the powder.
type Arm = [number, number, number, number, number, number, number, number, number];
const arms: Arm[] = [
  [0, 0, -0.13, 0.51, 0.2, 0.83, -0.07, 1.55, 0.46],
  [-0.04, 1.42, -0.33, 2.08, 0.36, 2, 0.19, 2.83, 0.26],
  [0.11, 2.24, 0.29, 2.3, 0.63, 2.34, 0.57, 2.66, 0.17],
  [-0.12, 1.83, -0.26, 2.14, -0.62, 2.01, -0.53, 2.57, 0.2],
  [-0.49, 2.2, -0.68, 2.28, -0.85, 2.23, -0.86, 2.47, 0.13],
  [-0.01, 0.41, -0.22, 0.99, -1.14, 0.55, -1.22, 1.45, 0.34],
  [-1.21, 1.36, -1.32, 1.64, -1.08, 1.84, -1.24, 2.2, 0.19],
  [-1.24, 1.52, -1.49, 1.67, -1.72, 1.48, -1.69, 1.99, 0.17],
  [-1.63, 1.71, -1.75, 1.72, -1.94, 1.65, -1.97, 1.89, 0.12],
  [-0.78, 0.84, -0.42, 1.15, -0.93, 1.36, -0.64, 1.86, 0.22],
  [-0.75, 1.38, -0.63, 1.48, -0.39, 1.41, -0.42, 1.68, 0.14],
  [-0.95, 0.96, -1.19, 1.28, -1.87, 0.66, -1.91, 1.42, 0.21],
  [-1.52, 1.02, -1.56, 1.14, -1.42, 1.2, -1.52, 1.39, 0.13],
  [0.02, 0.77, 0.34, 1.34, 1.15, 0.86, 1.12, 1.85, 0.32],
  [1.08, 1.55, 1.15, 1.98, 0.74, 2.02, 0.98, 2.38, 0.2],
  [1.02, 1.94, 1.18, 2.06, 1.43, 1.91, 1.38, 2.24, 0.13],
  [1.06, 1.48, 1.38, 1.7, 1.83, 1.44, 1.79, 1.99, 0.19],
  [0.53, 1.15, 0.84, 1.52, 0.44, 1.6, 0.54, 2.1, 0.22],
  [0.55, 1.76, 0.48, 1.9, 0.25, 1.8, 0.3, 2.04, 0.13],
  [0.02, 0.32, 0.46, 0.76, 1.43, 0.17, 1.48, 1.16, 0.33],
  [1.41, 0.85, 1.53, 1.08, 1.98, 0.82, 2.01, 1.43, 0.18],
  [0.79, 0.58, 1.01, 0.78, 0.79, 0.8, 0.93, 1, 0.15],
];

function cubic(a: number, b: number, c: number, d: number, s: number) {
  const t = 1 - s;
  return t * t * t * a + 3 * s * t * (t * b + s * c) + s * s * s * d;
}

function smooth(t: number) {
  const u = clamp01(t);
  return u * u * (3 - 2 * u);
}

interface Flake {
  x: number; y: number; vx: number; vy: number; radius: number; phase: number;
  age: number; landed: number; crystal: boolean;
}

type Params = 'spread' | 'height' | 'thickness' | 'rate' | 'size' | 'speed' | 'drift' | 'blanket';

export default defineEffect({
  id: 'weather.snow-dusting-coral',
  title: 'Snow dusting coral branches', category: 'weather',
  use: 'Place at the foot of a reef to let a passing flurry settle on the forks of a staghorn coral.',
  find: {
    en: ['snow dusting coral branches', 'snowflakes settling on staghorn coral', 'snow covered reef', 'marine snow on coral tips'],
    zh: ['珊瑚枝上落雪', '积雪的鹿角珊瑚', '海雪飘落', '珊瑚礁覆雪'],
  },
  events: ['spawn'], timing: 'once', duration: 4, elemental: true,
  extent: 2.4, center: [0, 1.95], extentMax: 2.95,
  kind: 'motes', objects: ['coral', 'ridges'],
  params: {
    spread: { default: 1, min: 0.76, max: 1.22, about: 'Horizontal spread of the fan and its snowfall.' },
    height: { default: 1, min: 0.78, max: 1.17, about: 'Height of the upright fingers relative to the base.' },
    thickness: { default: 1, min: 0.72, max: 1.23, about: 'Girth of the branches and their raised ridges.' },
    rate: { default: 57, min: 24, max: 88, about: 'Number of flakes entering the water each second.' },
    size: { default: 0.064, min: 0.041, max: 0.087, about: 'Radius of the largest falling flakes.' },
    speed: { default: 1.85, min: 1.3, max: 2.65, about: 'Settling speed in still water in units per second.' },
    drift: { default: 0.38, min: 0.08, max: 0.74, about: 'Sideways sway of suspended snow in the current.' },
    blanket: { default: 1.32, min: 0.84, max: 1.8, about: 'Width of the snow pillows formed on contact.' },
  },
  variants: {
    firstSnow: { about: 'Sparse fine snow on a thin, tall stand of coral.', params: { rate: 27, size: 0.045, thickness: 0.77, spread: 0.8, height: 1.12 } },
    deepReef: { about: 'A broad blue fan under a slow drift of luminous sea snow.', colors: ['#259cb8', '#30387a', '#63dfce', '#edffff'], params: { spread: 1.17, height: 0.85, speed: 1.35, drift: 0.66 } },
    redStaghorn: { about: 'A scarlet colony catching thick cushions of fresh snow.', colors: ['#ec5448', '#892442', '#ffa875', '#f4ffff'], params: { rate: 82, size: 0.079, blanket: 1.66, thickness: 1.12 } },
  },
  build(fx) {
    const { spread, height, thickness, rate, size, speed, drift, blanket } = fx.p as Record<Params, number>;
    const calm = fx.reduced;
    const duration = fx.duration;
    const sway = fx.rand.range(-0.075, 0.075);
    const half = spread * 2.13;
    const top = 2.85 * height + 1.08;
    const vanish = (u: number) => 1 - smooth((u - 0.82) / 0.15);
    const widthAt = (u: number) => smooth(u / 0.058) * Math.sqrt(vanish(u));
    const retreat = (u: number) => 1 - smooth((u - 0.87) / 0.09);

    // Keep separate shelves at each horizontal sample. A flake carried under
    // an overhang can still lodge on a lower branch.
    const step = 0.012;
    const shelves = Array.from({ length: Math.ceil(2 * half / step) + 1 }, () => [] as number[]);
    const surface = new Float32Array(shelves.length);
    // Each arm is a branch in the water column too: it forks from its parent's
    // depth and bows out of the fan, so the colony has front and back faces.
    const sampled: { x: Float32Array; y: Float32Array; z: Float32Array }[] = [];
    for (const [x0, y0, x1, y1, x2, y2, x3, y3, diameter] of arms) {
      surface.fill(-1);
      const bend = fx.rand.range(-0.08, 0.08);
      const y = (s: number) => cubic(y0, y1, y2, y3, s) * height;
      const x = (s: number) => cubic(x0, x1, x2 + bend, x3, s) * spread + sway * y(s);
      const w = diameter * thickness;
      const taper = (s: number) => (1 - 0.42 * s + 0.06 * Math.sin(13 * s)) * Math.sqrt(clamp01((1 - s) * 11));
      const sx = new Float32Array(49), sy = new Float32Array(49);
      for (let i = 0; i <= 48; i++) { sx[i] = x(i / 48); sy[i] = y(i / 48); }
      let rootZ = 0, nearest = Infinity;
      for (const prev of sampled) {
        for (let i = 0; i < prev.x.length; i++) {
          const d = (prev.x[i]! - sx[0]!) ** 2 + (prev.y[i]! - sy[0]!) ** 2;
          if (d < nearest) { nearest = d; rootZ = prev.z[i]!; }
        }
      }
      const lean = Math.atan2(sx[48]!, Math.max(0.35, sy[48]!));
      const index = sampled.length;
      const swing = (-0.32 * Math.sin(lean * 1.85) + 0.14 * Math.sin(index * 2.31 + 0.6)) * spread;
      const bow = 0.11 * Math.cos(index * 1.73 + 0.4) * spread;
      const z = (s: number) => rootZ + swing * s ** 1.35 + bow * Math.sin(Math.PI * s);
      const sz = new Float32Array(49);
      for (let i = 0; i <= 48; i++) {
        const s = i / 48;
        const cx = sx[i]! + half;
        const cy = sy[i]!;
        const r = w * taper(s) * 0.46;
        const zs = z(s);
        sz[i] = zs;
        for (let j = Math.max(0, Math.ceil((cx - r) / step)); j <= (cx + r) / step && j < surface.length; j++) {
          const dx = j * step - cx;
          surface[j] = Math.max(surface[j]!, cy + Math.sqrt(Math.max(0, r * r - dx * dx)));
        }
      }
      surface.forEach((level, j) => { if (level >= 0) shelves[j]!.push(level); });
      sampled.push({ x: sx, y: sy, z: sz });
      fx.ribbon({ name: 'coral', path: (s, u) => [x(s) * retreat(u), y(s) * retreat(u), z(s) * retreat(u)], segments: diameter > 0.24 ? 12 : 8, alpha: retreat,
        width: u => w * widthAt(u), taper, color: ['secondary', 'secondary', 'primary', 'primary'], glow: 0 });
      fx.ribbon({ name: 'ridges', path: (s, u) => [x(s) * retreat(u) - w * taper(s) * 0.12 * widthAt(u), y(s) * retreat(u), z(s) * retreat(u)], segments: diameter > 0.24 ? 12 : 8, alpha: retreat,
        width: u => w * 0.55 * widthAt(u), taper: s => taper(s) * smooth(s * 5),
        color: ['primary', 'accent', 'accent'], glow: 0.05 });
    }

    const fall = speed * (calm ? 0.7 : 1);
    const pillow = blanket * (fx.look.theme.pixel > 0 ? 1.24 : 1.72);
    const flakeSize = size * (1 + 0.55 * fx.look.edge);
    const powder = fx.recoloured('snow', true) ? 'primary' : 'core';
    fx.sim({
      name: 'snow',
      init: () => ({ flakes: [] as Flake[], pending: 0 }),
      step(state, dt, t, rng, io) {
        if (t < duration * 0.7 && !io.stopped) {
          state.pending += dt * rate * io.density * io.intensity;
          while (state.pending >= 1) {
            state.pending--;
            const x = rng.range(-half, half);
            const y = top - rng.range(0, t < 0.32 ? 1.55 : 0.46);
            state.flakes.push({ x, y, vx: 0, vy: 0, phase: rng.angle(), age: 0, landed: -1,
              radius: flakeSize * rng.range(0.58, 1), crystal: rng.next() < 0.22 });
          }
        }
        state.flakes.forEach(f => {
          f.age += dt;
          if (f.landed >= 0) return;
          const flow = Math.sin(f.phase + f.age * 4.8) * drift * (calm ? 0.22 : 1);
          f.vx += (io.wind + 5 * (flow - f.vx)) * dt;
          f.vy -= 5 * (fall * io.gravity + f.vy) * dt;
          f.x += f.vx * dt;
          const old = f.y;
          f.y += f.vy * dt;
          if (io.floor && old >= io.floor.y && f.y < io.floor.y) {
            f.y = io.floor.y;
            f.vy *= -io.floor.bounce;
            f.vx *= 1 - io.floor.friction;
          }
          const column = shelves[Math.round((f.x + half) / step)];
          if (column && f.vy < 0) {
            for (const level of column) {
              const hit = level + f.radius * 0.28;
              if (old >= hit && f.y <= hit) {
                f.y = hit;
                f.landed = t;
              }
            }
          }
        });
      },
      draw(state, pen, t) {
        const end = 1 - smooth((t / duration - 0.8) / 0.1);
        const shrink = retreat(t / duration);
        for (const f of state.flakes) {
          const settled = f.landed >= 0;
          const press = settled ? smooth((t - f.landed) / 0.14) : 0;
          const fringe = smooth((half + 0.12 - Math.abs(f.x)) / 0.23) * smooth((f.y + 0.1) / 0.48) * smooth((top + 0.1 - f.y) / 0.18);
          const r = f.radius * smooth(f.age / 0.15) * end * fringe;
          if (r > 0) pen.mark({ x: settled ? f.x * shrink : f.x, y: settled ? f.y * shrink : f.y,
            size: r * (1 - 0.12 * press), sprite: !settled && f.crystal ? 'star' : 'disc',
            aspect: 1 + (pillow - 1) * press, rot: settled ? 0 : f.phase + f.age,
            color: powder, glow: settled ? 0.03 : 0.22, rand: f.phase / (2 * Math.PI) });
        }
      },
    });
    fx.sound('rain', { volume: 0.12, pitch: 0.8 });
  },
});
