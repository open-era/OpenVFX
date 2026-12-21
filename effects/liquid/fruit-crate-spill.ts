import { clamp01, defineEffect, ease, lerp } from '../../core/index.ts';
import type { Role, Vec2 } from '../../core/index.ts';
import { floodRun, produceCrate } from '../../shapes/fruit-crate-spill.ts';

interface Apple {
  start: number; seat: number; row: number; radius: number; color: Role;
  x: number; y: number; z: number; vx: number; vy: number; vz: number; spin: number; angle: number;
  hit: number; entry: number; depth: number;
}

const life = 2.25;
const windowSize = (t: number, end: number) => ease.outCubic(clamp01(t / 0.15)) * ease.smooth(clamp01((end - t) / 0.39));

export default defineEffect({
  id: 'liquid.fruit-crate-spill',
  title: 'Fruit crate spill',
  category: 'liquid',
  use: 'Place at the waterline when a floating produce crate tips and apples tumble into a flooded street.',
  find: {
    en: ['crate spills fruit into floodwater', 'tipping apple crate', 'fruit splashing into water', 'apples bob downstream', 'flooded market spill'],
    zh: ['木箱翻倒水果落入洪水', '苹果落水溅起水花', '水果随水漂流', '水淹集市'],
  },
  events: ['hit.heavy'], timing: 'once', duration: life, extent: 2.15, extentMax: 2.65, center: [0, 0.8],
  kind: 'spray', objects: ['crate', 'floodwater'],
  params: {
    count: { default: 6, min: 3, max: 9, about: 'Number of apples in the load.' },
    radius: { default: 0.18, min: 0.125, max: 0.23, about: 'Radius of a ripe apple.' },
    tilt: { default: 1.3, min: 1.05, max: 1.58, about: 'Clockwise tip of the crate in radians.' },
    pour: { default: 0.74, min: 0.46, max: 0.96, about: 'Seconds between the first and last apple leaving the lip.' },
    throw: { default: 1.95, min: 1.25, max: 2.55, about: 'Launch speed across the current in units per second.' },
    current: { default: 0.56, min: 0.22, max: 0.85, about: 'Speed of the flowing water and floating apples.' },
    spray: { default: 1, min: 0.52, max: 1.4, about: 'Size and reach of each fan of spray.' },
  },
  variants: {
    windfalls: { about: 'Three big apples roll slowly into a gentle current.', params: { count: 3, radius: 0.23, pour: 0.95, current: 0.24, spray: 0.6 }, speed: 0.85 },
    flashFlood: { about: 'A sudden torrent empties a full crate in a rush of spray.', params: { count: 9, pour: 0.49, tilt: 1.56, current: 0.8, spray: 1.32, radius: 0.14 }, speed: 1.14 },
    orchard: { about: 'Red and gold apples tumble from a pine crate into blue water.', params: { count: 5, throw: 2.28, tilt: 1.12 }, parts: {
      crate: { colors: ['#e8a558', '#743416', '#ffe7a1'] }, fruit: { colors: ['#ed3b29', '#6c231a', '#ffc538', '#fffcc8'] },
      floodwater: { colors: ['#329fc9', '#16487b', '#cbf9ff'] },
    } },
  },
  build(fx) {
    const { count, radius, tilt, pour, throw: launch, current, spray } = fx.p as Record<'count' | 'radius' | 'tilt' | 'pour' | 'throw' | 'current' | 'spray', number>;
    const calm = fx.reduced;
    const phase = fx.rand.angle();
    const flow = current * (calm ? 0.48 : 1);
    const tip = (t: number) => (calm ? -0.77 : 0.08) - (calm ? tilt - 0.77 : tilt + 0.08) * ease.smooth(clamp01((t - 0.08) / 0.51))
      + (calm ? 0 : 0.08 * Math.sin(9 * t + phase) * clamp01(t - 0.5));
    const box = (t: number): Vec2 => [-1.02 + 0.11 * Math.sin(t * 2.7), (calm ? 0.96 : 1.18) - 0.29 * ease.smooth(clamp01((t - 1.17) / 0.54))];
    const flat = fx.look.solid > 0;
    const waterSize = (u: number) => windowSize(u * life, 2.16);
    fx.shape(floodRun, {
      name: 'floodwater', space: 'ground', dur: life, pos: [0, -0.06], size: [u => 2.12 * waterSize(u), u => 0.54 * waterSize(u)],
      color: flat && !fx.recoloured('floodwater') ? 'accent' : 'primary',
      color2: flat && !fx.recoloured('floodwater') ? 'accent' : 'secondary', color3: 'core', glow: 0,
      p: { drift: u => flow * u * life / 2.12, chop: 0.42 + flow },
    });
    const crate = (front: number) => fx.shape(produceCrate, {
      name: 'crate', dur: 1.91, pos: u => box(u * 1.91), rot: u => tip(u * 1.91),
      size: [1.04, 0.74],
      color: 'accent', color2: 'secondary', color3: 'core', glow: 0,
      p: { front, open: u => windowSize(u * 1.91, 1.91) },
    });
    crate(0);

    // A fruit travels with its seat until it reaches the open lip. Record the actual
    // water contact so the fan, wake and bob follow even a wind-blown landing.
    const seatAt = (a: Apple, t: number): Vec2 => {
      const [x, y] = box(t);
      const roll = ease.inOut(clamp01(1 + (t - a.start) / 0.3));
      const dx = lerp(a.seat, 0.49, roll) * windowSize(t, 1.91);
      const dy = lerp(a.row, 0.64, roll) * windowSize(t, 1.91);
      const c = Math.cos(tip(t)), s = Math.sin(tip(t));
      return [x + dx*c - dy*s, y + dy*c + dx*s];
    };
    fx.sim<Apple[]>({
      name: 'fruit',
      init(rng) {
        return Array.from({ length: Math.round(count) }, (_, i) => {
          const rank = i / (Math.round(count) - 1);
          return {
            start: 0.36 + rank * pour, seat: 0.48 - (i % 4) * 0.325, row: 0.33 + (i >= 4 ? 0.25 : 0) + rng.range(-0.04, 0.04),
            radius: radius * rng.range(0.92, 1.11) * (flat ? 0.93 : 1.28), color: (i % 3 === 1) === flat ? 'accent' : 'primary',
            x: 0, y: 0, z: 0, vx: launch * (1.13 - rank * 0.57 + rng.range(-0.08, 0.08)) * (calm ? 0.73 : 1), vy: rng.range(0.18, 0.65),
            vz: rng.range(-0.95, 0.95) * (calm ? 0.3 : 1),
            spin: rng.range(-7, -4) * (calm ? 0.2 : 1), angle: rng.range(-0.6, 0.6),
            hit: -1, entry: 0, depth: 0.045 + (i % 2 ? -0.025 : 0.02) + rng.range(-0.015, 0.015),
          };
        });
      },
      step(apples, dt, t, _rng, io) {
        apples.forEach(a => {
          if (t < a.start) return;
          if (t - dt < a.start) { [a.x, a.y] = seatAt(a, a.start); a.z = 0; }
          if (a.hit >= 0) {
            a.vx += ((flow - a.vx) * 8 + io.wind) * dt;
            a.x += a.vx * dt;
            a.z += Math.sin(phase + a.seat * 3 + t * 1.7) * flow * 0.3 * dt;
            const age = t - a.hit;
            a.y = a.depth + a.radius * (0.36 - 0.66 * Math.sin(22 * age) * Math.exp(-5 * age) + 0.12 * Math.sin(9 * age + phase));
            a.angle *= 1 - 4 * dt;
            return;
          }
          a.vx += io.wind * dt;
          a.vy -= 12 * io.gravity * dt;
          a.x += a.vx * dt;
          a.y += a.vy * dt;
          a.z += a.vz * dt;
          a.angle += a.spin * dt;
          if (io.floor && a.y < io.floor.y && io.floor.y > a.depth) {
            a.y = io.floor.y;
            a.vy = Math.abs(a.vy) * io.floor.bounce;
            a.vx *= 1 - io.floor.friction;
          } else if (a.y <= a.depth + a.radius * 0.4 && a.vy < 0) {
            a.hit = t;
            a.entry = a.x;
            a.vx *= 0.48;
            a.angle = Math.atan2(Math.sin(a.angle), Math.cos(a.angle));
          }
        });
      },
      draw(apples, pen, t, io) {
        const n = Math.round(apples.length * io.density);
        const drawApple = (a: Apple) => {
          const [px, y] = t < a.start ? seatAt(a, t) : [a.x, a.y];
          const x = a.hit >= 0 ? px * waterSize(t / life) : px;
          const z = a.hit >= 0 ? a.z * waterSize(t / life) : a.z;
          const k = windowSize(t, 2.01) * ease.smooth(clamp01((1.94 - Math.abs(px)) / 0.29));
          if (k <= 0.035) return;
          const r = a.radius * k, angle = a.angle + (t < a.start ? tip(t) : 0);
          const s = Math.sin(angle), c = Math.cos(angle);
          const wet = a.hit >= 0;
          const age = t - a.hit;
          if (wet && age < 0.48) {
            const u = age / 0.48;
            pen.mark({ x: a.entry + flow * age, y: a.depth, z, sprite: 'ring', size: k * (0.045 + 0.064 * ease.out(u)), aspect: 4.4, color: 'core', alpha: 1 - u*u, glow: 0 });
          }
          pen.mark({ x, y, z, size: r, sprite: 'disc', color: 'secondary', glow: 0 });
          for (const side of [-1, 1]) {
            pen.mark({ x: x + r * (side * c * 0.26 - 0.14*s), y: y + r * (side * s * 0.26 + 0.14*c), z, size: r * 0.76, sprite: 'disc', color: a.color, glow: 0 });
          }
          pen.mark({ x: x - 0.34*r, y: y + 0.41*r, z, size: r * (flat ? 0.17 : 0.24), aspect: 1.45, rot: 0.8, sprite: 'disc', color: 'core', glow: 0 });
          pen.mark({ x: x - s*r, y: y + c*r, z, size: r * 0.136, aspect: 3.4, rot: angle + 1.57, sprite: 'square', color: 'secondary', glow: 0 });
          pen.mark({ x: x + r*(0.4*c - 1.18*s), y: y + r*(0.4*s + 1.18*c), z, size: r*(flat ? 0.29 : 0.38), aspect: 1.8, rot: angle + 0.44, sprite: 'diamond', color: a.color === 'accent' ? 'primary' : 'accent', glow: 0 });
          if (!wet) return;
          pen.mark({ x, y: a.depth - r*0.38, z, size: r * 0.22, aspect: 5.4, sprite: 'disc', color: 'core', glow: 0 });
          const lift = spray * (calm ? 0.45 : 1) * Math.sqrt(io.intensity);
          for (let j = 0; j < 6; j++) {
            const u = age / (0.34 - 0.034 * (j % 3));
            if (u < 1) {
              const side = j % 2 ? 1 : -1;
              const zside = ((j >> 1) % 3) - 1;
              const dx = side * (0.12 + u * (0.26 + 0.074*j) * lift);
              const dy = u * (1 - u) * (2.7 - 0.22*j) * lift;
              const dz = zside * (0.08 + u * (0.24 + 0.05*j) * lift);
              pen.mark({ x: a.entry + dx + flow * age, y: a.depth + dy, z: z + dz, sprite: 'drop', size: k * (flat ? 0.081 : 0.12) * (1 - u*u), aspect: 2.1, rot: Math.atan2(1 - 2*u, side * 0.44), color: j % 3 ? 'core' : 'primary', glow: 0 });
            }
          }
        };
        for (let i = 0; i < n; i++) drawApple(apples[Math.floor(i * apples.length / n)]!);
      },
    });
    crate(1);
    // Foreground streamers break the waterline in front of the floating load.
    for (let i = 0; i < 4; i++) {
      const x = -1.48 + 0.77 * i;
      const wave = phase + i * 2.4;
      const foamSize = (u: number) => windowSize(u * 2.04, 2.04);
      fx.ribbon({ name: 'foam', space: 'ground', dur: 2.04, color: ['primary', 'core', 'primary'],
        path: (s, u) => [(x + s*0.57 + flow*u*0.52) * foamSize(u), (-0.23 - 0.067*(i%2) + 0.034*Math.sin(5*s + wave - u*flow*12)) * foamSize(u)],
        width: u => 0.057 * foamSize(u), taper: s => Math.sin(Math.PI*s),
      });
    }
    fx.sound('hit', { at: 0.18, volume: 0.32, pitch: 0.72 });
    fx.sound('splash', { at: 0.8, volume: 0.64 });
    fx.sound('drip', { at: 0.79 + pour, volume: 0.4 });
  },
});
