import { clamp01, defineEffect } from '../../core/index.ts';

type Stone = {
  x: number; y: number; z: number; vx: number; vy: number; vz: number; r: number; born: number;
  side: number; mast: number; top: number; hit: number; impactY: number; impactZ: number;
  life: number; spin: number; chip: boolean;
};

export default defineEffect({
  id: 'weather.mast-hail', title: 'Hail bouncing off masts', category: 'weather',
  use: 'Place between two mast feet when a squall sends ice pellets glancing sideways off the rigging.',
  find: {
    en: ['freezing pellets bouncing off masts', 'hail ricocheting off ship masts', 'ice pellets striking poles', 'sleet in the rigging', 'hail on a sailboat'],
    zh: ['冰粒撞上桅杆反弹', '冰雹打在船桅上', '桅杆上的冰雹', '船上冻雨飞溅'],
  },
  events: ['hit.light'], timing: 'once', duration: 2.4,
  center: [0, 1.8], extent: 2.65, extentMax: 3.45, elemental: true,
  kind: 'spray', objects: ['rigging', 'masts', 'pennants'],
  params: {
    count: { default: 24, min: 12, max: 40, about: 'Number of hailstones in the squall.' },
    radius: { default: 0.092, min: 0.064, max: 0.14, about: 'Radius of a typical ice pellet.' },
    spacing: { default: 1.7, min: 1.25, max: 2.25, about: 'Distance between the mast feet.' },
    height: { default: 3.55, min: 2.9, max: 4.15, about: 'Height of the mainmast above the deck.' },
    thickness: { default: 0.15, min: 0.105, max: 0.23, about: 'Width of the mast shafts.' },
    approach: { default: 1.05, min: 0.6, max: 1.45, about: 'Horizontal run of the incoming hail before contact.' },
    rebound: { default: 3.7, min: 2.1, max: 5.3, about: 'Sideways kick in units per second after impact.' },
    pennant: { default: 0.69, min: 0.42, max: 1, about: 'Length of the tapered flags at the mastheads.' },
  },
  variants: {
    graupel: { about: 'A dense flurry of small soft pellets with short rebounds.', params: { count: 40, radius: 0.065, rebound: 2.2, approach: 0.65 }, speed: 1.18 },
    iceBalls: { about: 'Large blue chunks knock hard against thick spars and fly far out.', colors: ['#68cbec', '#244683', '#bdeeff', '#f3ffff'], params: { count: 14, radius: 0.14, thickness: 0.22, rebound: 5.1 }, speed: 0.82 },
    barePoles: { about: 'Driving hail strikes two close, unflagged poles without stays.', parts: { pennants: { off: true }, rigging: { off: true } }, params: { spacing: 1.3, height: 3, approach: 1.45, count: 31 } },
  },
  build(fx) {
    const { count, radius, spacing, height, thickness, approach, rebound, pennant } = fx.p as Record<
      'count' | 'radius' | 'spacing' | 'height' | 'thickness' | 'approach' | 'rebound' | 'pennant', number>;
    const calm = fx.reduced;
    const phase = fx.rand.angle();
    const rig = (u: number) => clamp01(Math.min(u * 14, (1 - u) * 5.5));
    const rigTime = { dur: 2.21, alpha: (u: number) => clamp01((1 - u) * 12) };
    const foot = (i: number) => (i - 0.5) * spacing;
    const peak = (i: number) => height * (i === 0 ? 1 : 0.79);
    for (let i = 0; i < 2; i++) {
      const x = foot(i), h = peak(i);
      for (const side of [-1, 1]) {
        const reach = side * spacing * 0.39;
        fx.ribbon({ ...rigTime, name: 'rigging', path: s => [x + reach * (1 - s) * (1 - 0.18 * s), h * 0.77 * s],
          width: u => rig(u) * thickness * 0.37, taper: () => 1, color: 'secondary', segments: 9 });
      }
      fx.ribbon({ ...rigTime, name: 'rigging', path: s => [x + (s - 0.5) * spacing * 0.61, h * (0.746 + s * 0.047)],
        width: u => rig(u) * thickness * 0.59, taper: s => 1 - 0.45 * Math.abs(2 * s - 1), color: 'primary', segments: 4 });
      fx.ribbon({ ...rigTime, name: 'masts', path: s => [x, h * s], color: 'secondary',
        width: u => thickness * rig(u), taper: s => 1.2 - 0.45 * s, segments: 3 });
      fx.ribbon({ ...rigTime, name: 'masts', path: s => [x - thickness * (0.3 - 0.12 * s), h * s], color: 'primary',
        width: u => thickness * 0.37 * rig(u), taper: s => 1.15 - 0.4 * s, segments: 3 });
      for (const level of [0.035, 0.77, 0.98]) {
        fx.ribbon({ ...rigTime, name: 'masts', path: s => [x + (s - 0.5) * thickness * 1.58, h * level],
          color: 'accent', width: u => thickness * 0.61 * rig(u), taper: () => 1, segments: 2 });
      }
      fx.ribbon({ ...rigTime, name: 'pennants', path: (s, u) => [x + pennant * s,
        h * 0.936 + s * (0.055 * Math.sin(6 * s - u * (calm ? 3 : 19) + phase + i) - 0.045)],
        width: u => rig(u) * h * 0.093, taper: s => 1 - s, color: ['accent', 'primary'], segments: 12 });
    }

    // Aim trajectories at different heights, then resolve the actual crossing after wind and gravity.
    const flight = calm ? 0.42 : 0.29;
    const pull = calm ? 6 : 13;
    const lift = fx.look.lift;
    const total = Math.round(count * fx.intensity);
    const drops = Array.from({ length: total }, (_, i) => {
      const index = i % 2, top = peak(index), mast = foot(index);
      const side = fx.rand.next() < 0.78 ? -1 : 1;
      const r = radius * (1 + 0.42 * fx.look.edge) * fx.rand.range(0.76, 1.23);
      const range = approach * fx.rand.range(0.72, 1) * (calm ? 0.59 : 1);
      const target = top * fx.rand.range(0.19, 0.76);
      const fall = Math.min(4.15 - target, fx.rand.range(1.15, 1.83)) * (calm ? 0.56 : 1);
      const born = 0.045 + (i + fx.rand.next() * 0.7) / total * 1.36;
      if (i % 6 === 0) fx.sound('hit', { at: born + flight, pitch: fx.rand.range(1.65, 2.2), volume: 0.16 });
      // Ice approaches the shaft from either side of the deck's centreline.
      const spin = fx.rand.angle();
      const z = Math.sin(spin) * range * 0.95;
      return { x: mast + side * (range + r + thickness * 0.5), y: target + fall, z,
        vx: -side * range / flight, vy: -fall / flight + 0.5 * pull * flight, vz: -z / flight,
        r, born, side, mast, top, hit: -1, impactY: 0, impactZ: 0, life: flight + 0.37, spin, chip: false };
    });
    // The through-going part of the squall crosses in front of and behind both spars.
    fx.field({ name: 'hail', sprite: 'disc', count: total, emit: 1.36,
      from3d: { shape: 'box', at: [-approach * 0.38, height * 0.81, 0], w: spacing * 1.25, h: height * 0.32, d: spacing * 1.65 },
      gravity: pull, dir: 0, spread: 0.24, speed: [0.6 * approach, 1.4 * approach], dragZ: 0.6,
      life: flight + 0.29, size: [radius * 0.56, radius * 0.94], sizeOver: rig, color: ['core', 'primary'] });
    fx.sim({
      name: 'hail',
      init: () => ({ next: 0, live: [] as Stone[] }),
      step(state, dt, t, rng, io) {
        while (state.next < drops.length && drops[state.next]!.born <= t) {
          const d = drops[state.next++]!;
          if (!io.stopped && rng.next() < io.density) state.live.push({ ...d, vy: d.vy * io.gravity });
        }
        state.live = state.live.filter(p => t - p.born < p.life);
        state.live.forEach(p => {
          const oldY = p.y;
          p.vx += io.wind * dt;
          p.vy += (lift - pull * io.gravity) * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.z += p.vz * dt;
          if (io.floor && oldY >= io.floor.y && p.y < io.floor.y) {
            p.y = io.floor.y;
            p.vy = -p.vy * io.floor.bounce;
            p.vx *= 1 - io.floor.friction;
            p.vz *= 1 - io.floor.friction;
          }
          if (p.chip || p.hit >= 0 || p.y < 0 || p.y > p.top) return;
          const edge = thickness * (0.6 - 0.225 * p.y / p.top) + p.r;
          const dx = (p.x - p.mast) * p.side;
          if (dx > edge || dx < -edge || Math.hypot(dx, p.z) > edge) return;
          p.x = p.mast + Math.sqrt(Math.max(0, edge * edge - p.z * p.z)) * p.side;
          p.hit = t;
          p.impactY = p.y;
          p.impactZ = p.z * (1 - p.r / edge);
          p.vx = p.side * rebound * rng.range(0.77, 1.07) * (calm ? 0.5 : 1);
          p.vz = -p.vz * 0.42 + p.z / edge * Math.abs(p.vx);
          p.vy = rng.range(-0.85, 1.1) * io.gravity;
          for (let j = 0; j < (calm ? 1 : 3); j++) {
            state.live.push({ ...p, born: t, chip: true, r: p.r * rng.range(0.38, 0.64),
              vz: p.vz + Math.cos(p.spin + j * 2.1) * rebound * 0.65,
              vx: p.side * rng.range(0.45, 2.35), vy: rng.range(-2.6, 2.6), life: rng.range(0.15, 0.29), spin: rng.angle() });
          }
        });
      },
      draw(state, pen, t) {
        state.live.forEach(p => {
          const age = t - p.born;
          const r = p.r * clamp01(Math.min((p.life - age) / 0.13, (2.21 - t) / 0.19, p.chip ? 1 : age * 20));
          if (r <= 0) return;
          const { x, y, z, vx, vy, vz } = p;
          if (p.chip) {
            pen.mark({ x, y, z, size: r, sprite: 'shard', color: 'accent', rot: p.spin + age * 12, aspect: 1.6 });
            return;
          }
          if (p.hit >= 0 && t - p.hit < 0.14) {
            pen.mark({ x: p.mast + p.side * thickness / 2, y: p.impactY, z: p.impactZ, size: r * (2.55 - 15 * (t - p.hit)),
              sprite: 'star', color: 'core', rot: p.spin, glow: 0.45 });
          }
          const trail = Math.min(0.029, (p.hit >= 0 ? t - p.hit : age) / 2) * (r / p.r);
          pen.mark({ x: x - vx * trail, y: y - vy * trail, z: z - vz * trail, sprite: 'streak', rot: Math.atan2(vy, vx),
            size: r * 0.47, aspect: 1 + Math.hypot(vx, vy) * trail / (r * 0.47), color: p.hit >= 0 ? 'accent' : 'primary' });
          pen.mark({ x, y, z, size: r, sprite: 'disc', color: p.hit >= 0 ? 'accent' : 'primary' });
          pen.mark({ x: x - r * 0.17, y: y + r * 0.18, z, size: r * 0.67, sprite: 'diamond', rot: p.spin + age * 5, color: 'core' });
        });
      },
    });
  },
});
