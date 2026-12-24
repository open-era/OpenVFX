import { defineEffect } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';

const duration = 1.85;

function pour(fx: Fx, calm: boolean) {
  const p = fx.p as Record<'width' | 'height' | 'wire' | 'cells' | 'count' | 'size' | 'pour' | 'bounce', number>;
  const half = p.width * 0.5;
  const depth = half * 0.24;
  const fall = p.height * (calm ? 0.46 : 1);
  const gravity = 19 * (calm ? 0.55 : 1);
  const tap = Math.sqrt(2 * fall / gravity);
  const flat = fx.look.solid > 0;
  const meshLife = duration - 0.12;
  const envelope = (t: number) => Math.max(0, Math.min(1, t / 0.12, (meshLife - t) / 0.27));

  // Project a square weave seen from slightly above. The near edge is wider and sits closer in Z.
  const sieveZ = depth * 1.9;
  const point = (x: number, z: number, t: number): [number, number] => {
    const time = Math.max(0, t - tap);
    const sag = (1 - x * x) * (1 - z * z) * depth;
    const flex = calm ? 0 : Math.sin(time * 34) * Math.exp(-time * 5) * 0.19;
    return [x * half * (1 - 0.13 * z), z * depth - sag * (0.09 + flex)];
  };
  const point3 = (x: number, z: number, t: number): [number, number, number] => {
    const [px, py] = point(x, z, t);
    return [px, py, -z * sieveZ];
  };
  function strand(x: number, z: number, dx: number, dz: number, rim: boolean) {
    fx.ribbon({
      name: rim ? 'rim' : 'mesh', dur: meshLife, segments: rim ? 4 : 10,
      path: (s, u) => {
        const t = u * meshLife;
        const [px, py, pz] = point3(x + dx * s, z + dz * s, t);
        const close = Math.min(1, Math.max(0, (meshLife - t) / 0.18));
        return [px * close, py * close, pz * close];
      },
      taper: () => 1,
      width: u => p.wire * (rim ? 1.95 : 1) * Math.sqrt(envelope(u * meshLife)),
      color: rim ? ['secondary', 'primary', 'core', 'primary', 'secondary'] : dx ? 'secondary' : 'primary',
      glow: rim ? 0.16 : 0.04,
    });
  }
  const cells = Math.round(p.cells);
  const rows = Math.round(cells * 0.48);
  for (let i = 1; i < cells; i++) strand(i * 2 / cells - 1, -1, 0, 2, false);
  for (let j = 1; j < rows; j++) strand(-1, j * 2 / rows - 1, 2, 0, false);
  for (const side of [-1, 1]) {
    strand(-1, side, 2, 0, true);
    strand(side, -1, 0, 2, true);
  }

  const count = Math.ceil(p.count * fx.intensity);
  fx.sim({
    name: 'seeds',
    init(rng) {
      return Array.from({ length: count }, (_, i) => {
        const z = rng.range(-0.7, 0.72);
        const x = half * rng.range(-0.69, 0.69);
        const size = p.size * rng.range(0.82, 1.16);
        return {
          start: i / count * p.pour, size, z, x, y: fall * rng.range(0.79, 1.11) + z * depth + size,
          vx: rng.range(-0.36, 0.36), vy: 0, spin: rng.sign() * rng.range(3, 8) * (calm ? 0.24 : 1),
          angle: rng.angle(), kick: rng.sign() * rng.range(0.32, 0.92), bounce: rng.range(0.82, 1.08),
          hit: -1, hx: 0, hy: 0, resting: false,
        };
      });
    },
    step(seeds, dt, t, _rng, io) {
      seeds.forEach(seed => {
        if (t < seed.start) return;
        seed.vx += io.wind * dt;
        seed.x += seed.vx * dt;
        seed.vy -= gravity * io.gravity * dt;
        seed.y += seed.vy * dt;
        seed.angle += seed.spin * dt;
        const edge = half * (1 - 0.13 * seed.z);
        if (seed.hit >= 0 && Math.abs(seed.x) > edge - seed.size && seed.x * seed.vx > 0) {
          seed.x = Math.sign(seed.x) * (edge - seed.size);
          seed.vx *= -0.56;
        }
        const x = seed.x / edge;
        const wire = Math.abs(x) <= 1 ? point(x, seed.z, t)[1] : -Infinity;
        const floor = io.floor && io.floor.y > wire ? io.floor : null;
        const surface = floor ? floor.y : wire;
        if (seed.vy >= 0 || seed.y > surface + seed.size) return;
        seed.y = surface + seed.size;
        const rebound = floor ? floor.bounce : p.bounce * seed.bounce * (calm ? 0.5 : 1);
        seed.vy = -seed.vy * rebound;
        if (seed.hit < 0) {
          seed.hit = t;
          seed.hx = seed.x;
          seed.hy = surface;
          seed.vx += seed.kick * (calm ? 0.25 : 1);
        }
        seed.resting = seed.vy < 0.65;
        if (seed.resting) {
          seed.vy = 0;
          const tilt = seed.angle - 0.26 * seed.z;
          seed.angle -= Math.atan2(Math.sin(2 * tilt), Math.cos(2 * tilt)) * Math.min(0.5, 9 * dt);
        }
        seed.vx *= floor ? 1 - floor.friction : seed.resting ? 0.81 : 0.86;
        seed.spin *= seed.resting ? 0.7 : -0.74;
      });
    },
    draw(seeds, pen, t, io) {
      const n = Math.round(seeds.length * io.density);
      seeds.forEach((seed, i) => {
        if (i >= n) return;
        const age = t - seed.start;
        const scale = Math.min(1, age / 0.08, (duration - 0.19 - t) / 0.25);
        if (scale <= 0) return;
        const { x, y, angle: rot } = seed;
        const size = seed.size * scale;
        const since = t - seed.hit;
        if (!calm && seed.hit >= 0 && since < 0.15) {
          const f = since / 0.15;
          for (const side of [-1, 1]) {
            pen.mark({ sprite: 'spark', color: 'core', x: seed.hx + side * size * (1.2 + 1.8 * f),
              y: seed.hy + size * (0.6 + f), size: size * 0.32 * (1 - f), aspect: 2.4, rot: side * 0.63, glow: 0.48 });
          }
        }
        pen.mark({ sprite: 'disc', x, y, size: size * 0.86, rot, aspect: 1.58, color: i % 3 ? 'accent' : 'primary', glow: 0.04 });
        pen.mark({ sprite: 'disc', x: x - size * 0.16 * Math.sin(rot), y: y + size * 0.16 * Math.cos(rot),
          size: size * (flat ? 0.23 : 0.31), aspect: 2.85, rot, color: 'core', glow: 0.12 });
      });
    },
  });
  fx.sound('pop', { at: tap, volume: 0.35, pitch: 1.76 });
  fx.sound('hit', { at: tap + p.pour * 0.56, volume: 0.17, pitch: 2.3 });
  fx.sound('pop', { at: tap + p.pour, volume: 0.21, pitch: 2.1 });
}

export default defineEffect({
  id: 'nature.seed-mesh-bounce',
  title: 'Seeds bouncing on wire mesh',
  category: 'nature',
  use: 'Place at the centre of a sieve when a handful of seeds falls onto the wires and rattles to a stop.',
  find: {
    en: ['bouncing seeds falling wire mesh', 'grain bouncing on a sieve', 'kernels raining onto a wire screen', 'sifting seeds'],
    zh: ['种子落在铁丝网上弹跳', '筛网筛种子', '谷粒弹起', '谷物落筛'],
  },
  events: ['hit.light'],
  timing: 'once', duration,
  extent: 2.15, extentMax: 2.85, center: [0, 0.78],
  kind: 'grains', objects: ['mesh', 'rim'],
  params: {
    count: { default: 16, min: 7, max: 26, about: 'Number of seeds in the handful.' },
    size: { default: 0.108, min: 0.072, max: 0.154, about: 'Half-width of each striped seed.' },
    height: { default: 2.05, min: 1.2, max: 2.65, about: 'Height of the pour above the mesh.' },
    pour: { default: 0.42, min: 0.16, max: 0.62, about: 'Seconds between the first and last seeds leaving the hand.' },
    bounce: { default: 0.57, min: 0.32, max: 0.75, about: 'Fraction of landing speed returned by the wire.' },
    width: { default: 3.6, min: 2.9, max: 4.6, about: 'Width across the middle of the screen.' },
    cells: { default: 14, min: 9, max: 19, about: 'Openings across the woven surface.' },
    wire: { default: 0.043, min: 0.029, max: 0.056, about: 'Gauge of each wire and its supporting rim.' },
  },
  variants: {
    millet: { about: 'Fine gold millet rains onto a tightly woven sieve.', colors: ['#eba632', '#8a6442', '#ffdc76'], params: { count: 26, size: 0.078, cells: 18, pour: 0.6 } },
    beans: { about: 'A few heavy red beans thump onto a coarse screen.', colors: ['#d67746', '#674444', '#bd3635'], params: { size: 0.15, count: 8, cells: 10, bounce: 0.34 } },
    springy: { about: 'A quick handful rebounds high from taut green wires.', colors: ['#3cab91', '#37718e', '#cced6e'], params: { bounce: 0.74, height: 2.4, pour: 0.2, width: 4.2 } },
    glitterShaker: { about: 'A quick shake scatters fine glittering gold seeds in a wide, sparkling spray.', colors: ['#ffd94a', '#c98a2e', '#fffbe8'], glow: 2.6, params: { count: 26, size: 0.076, height: 1.7, pour: 0.16, bounce: 0.73, width: 4.4, cells: 10, wire: 0.03 } },
    sieveSpirit: { about: 'A glowing spectral sieve sifts fine luminous grains in a long, shimmering drift.', colors: ['#70f4ff', '#7b5cff', '#eaffff'], glow: 2.6, speed: 0.82, intensity: 1.15, particleSize: 1.1, params: { count: 20, size: 0.094, height: 2.35, pour: 0.58, bounce: 0.64, width: 3.9, cells: 16, wire: 0.034 } },
    birdseedGrass: { about: 'Small gold birdseed scatters and bounces across thin green grass blades on the ground instead of a glowing wire sieve.', colors: ['#f0c85e', '#b9843b', '#fff1c4'], parts: { mesh: { colors: { primary: '#63b84a', secondary: '#274a20' }, glow: 0.45 }, rim: { off: true } }, params: { count: 26, size: 0.08, height: 1.95, pour: 0.45, bounce: 0.62, width: 4.6, cells: 16, wire: 0.029 } },
  },
  build(fx) { pour(fx, false); },
  reduced(fx) { pour(fx, true); },
});
