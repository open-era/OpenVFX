import { clamp01, defineEffect, fall, keys } from '../../core/index.ts';
import type { Vec3 } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { exposure } from '../../shapes/lens.ts';

interface Pellet {
  x: number; y: number; vx: number; vy: number;
  birth: number; radius: number; depth: number; seed: number;
  hit: number; hitX: number; skip: number; floor: number;
}

export default defineEffect({
  id: 'weather.lightning-hail',
  title: 'Hail frozen by lightning',
  category: 'weather',
  use: 'Place at ground level where a flash of lightning catches a squall of hail in midair before the stones skip away.',
  find: {
    en: ['hail streaks frozen by lightning', 'hailstorm freeze frame', 'lightning flash in sleet', 'suspended ice pellets', 'thunderstorm hail bounce'],
    zh: ['闪电定格冰雹', '雷暴冰雹', '闪电照亮冰雹轨迹', '冰粒落地弹起'],
  },
  events: ['strike.lightning', 'weather.thunder'],
  timing: 'once', duration: 1.65, elemental: true,
  center: [0, 2], extent: 2.85, extentMax: 3.65,
  kind: 'drops', objects: [],
  params: {
    count: { default: 58, min: 26, max: 92, about: 'Number of hailstones in the passing squall.' },
    spread: { default: 2.05, min: 1.1, max: 2.55, about: 'Half width of the curtain of ice.' },
    radius: { default: 0.092, min: 0.062, max: 0.125, about: 'Radius of the foreground hailstones.' },
    slant: { default: 2.5, min: -3.4, max: 3.4, about: 'Horizontal speed of the incoming hail, negative from the right.' },
    streak: { default: 0.58, min: 0.26, max: 0.86, about: 'Length of the luminous trails caught in the flash.' },
    freeze: { default: 0.23, min: 0.13, max: 0.32, about: 'Seconds the stones hang motionless in the lightning.' },
    bounce: { default: 0.32, min: 0.17, max: 0.46, about: 'Fraction of downward speed retained in the first skip.' },
    channel: { default: 0.075, min: 0.04, max: 0.12, about: 'Thickness of the lightning channel and its branches.' },
  },
  variants: {
    crosswind: { about: 'A dense gale drives long slashes of sleet to the left.', params: { slant: -3.4, streak: 0.85, count: 83, radius: 0.068 } },
    golfBall: { about: 'Heavy round hail falls almost vertically and kicks high off the ground.', params: { count: 32, radius: 0.103, bounce: 0.46, slant: 0.2, streak: 0.32 } },
    violetStorm: { about: 'A thick violet bolt holds a narrow shower in suspension for longer.', colors: ['#aa88ff', '#654ae8', '#54eafa'], params: { channel: 0.12, freeze: 0.32, spread: 1.32 } },
  },
  build(fx) {
    const { count, spread, radius, slant, streak, freeze, bounce, channel } = fx.p as Record<
      'count' | 'spread' | 'radius' | 'slant' | 'streak' | 'freeze' | 'bounce' | 'channel', number>;
    const calm = fx.reduced;
    const speed = calm ? 0.56 : 1;
    const strike = 0.45;
    const k = Math.sqrt(fx.intensity);
    const impactX = fx.rand.range(-0.28, 0.28);
    const flat = fx.look.solid > 0;
    // The leader zigzags between the hanging trails. Its channel stays lit
    // until the shutter opens, outlasting the thinner forks.
    const leader: Vec3[] = [];
    const side = fx.rand.sign();
    const thickness = channel * k * (calm ? 0.65 : 1) * (flat ? 1.35 : 1);
    for (let j = 0; j <= 18; j++) {
      const u = j / 18;
      const lean = 0.57 * (1 - u) + 0.34 * Math.sin(3 * Math.PI * u);
      const shift = j === 18 ? 0 : fx.rand.range(-0.21, 0.21);
      const z = j === 18 ? 0 : side * Math.sin(u * Math.PI * 2) * 0.42 + fx.rand.range(-0.34, 0.34);
      leader.push([impactX + side * (lean + shift), 4.15 * (1 - u), z]);
    }
    const path = (s: number): Vec3 => {
      const idx = Math.min(17, Math.floor(s * 18));
      const f = s * 18 - idx;
      const [x, y, z] = leader[idx]!;
      const [x1, y1, z1] = leader[idx + 1]!;
      return [x + f * (x1 - x), y + f * (y1 - y), z + f * (z1 - z)];
    };
    const duration = freeze + 0.15;
    const current = keys([0, 0.24], [0.045 / duration, 1], [0.58, 0.7], [1, 0]);
    const bolt = { name: 'bolt', path, segments: 18, at: strike - 0.045, dur: duration,
      head: (u: number) => Math.min(1, u * duration / 0.045), taper: (s: number) => 1.17 - 0.45 * s };
    fx.shape(glow, { name: 'contact', space: 'ground', at: strike, dur: freeze + 0.1, pos: [impactX, 0, 0.02],
      size: [1.12 * k, 0.38 * k], color: 'primary', color2: 'core', alpha: fall(0.16), glow: 0.8 });
    for (const j of (calm ? [5] : [4, 9])) {
      const [x, y, z] = leader[j]!;
      const sign = j === 4 ? -side : side;
      const reach = fx.rand.range(0.76, 1.23);
      const forkZ = fx.rand.range(-0.65, 0.65);
      fx.ribbon({ name: 'forks', at: strike - 0.022, dur: freeze + 0.04, segments: 9,
        path: s => [x + sign * reach * (s + 0.13 * Math.sin(16 * s)), y - 0.96 * s + 0.08 * Math.sin(25 * s), z + forkZ * s + 0.08 * Math.sin(19 * s)],
        head: u => Math.min(1, u * 5), width: u => thickness * (1 - u * u), taper: s => 1 - s,
        color: ['core', 'accent', 'secondary'], glow: 0.76 });
    }
    if (!flat) fx.ribbon({ ...bolt, width: 5.3 * thickness, color: 'secondary', alpha: u => 0.24 * current(u), glow: 1 });
    fx.ribbon({ ...bolt, width: u => 2.05 * thickness * current(u), color: 'primary', glow: 0.64 });
    fx.ribbon({ ...bolt, width: u => thickness * current(u), color: 'core', glow: 1 });
    if (!calm) {
      fx.post(exposure, { name: 'flash', at: strike, dur: 0.19, flash: true,
        color: 'core', color2: 'secondary', p: { peak: 0.26, dip: 0.06, split: 0.32 } });
      fx.light({ name: 'flash', at: strike, dur: 0.3, pos: [impactX, 1.7], radius: 3.3 * k, color: 'accent', intensity: fall(0.1) });
    }

    // The shutter stops the whole flight clock, including births and floor contacts.
    const clock = (t: number) => t - Math.min(freeze, Math.max(0, t - strike));
    const gust = fx.rand.range(0.91, 1.06);
    fx.sim<Pellet[]>({
      name: 'hail',
      init(rng) {
        const stones: Pellet[] = [];
        const n = Math.ceil(count * fx.intensity);
        for (let i = 0; i < n; i++) {
          const birth = rng.range(-0.33, 0.68);
          const depth = rng.next();
          const vx = slant * gust * rng.range(0.82, 1.08) * speed;
          stones.push({
            x: spread * rng.range(-1, 1) - vx * 0.24, y: rng.range(3.65, 4.17),
            vx, vy: 0, birth, depth, radius: radius * (0.66 + 0.56 * depth) * k,
            seed: rng.next(), hit: -1, hitX: 0, skip: 0, floor: rng.range(-0.24, 0.22),
          });
        }
        return stones;
      },
      step(stones, dt, t, _rng, io) {
        const now = clock(t);
        const prev = clock(t - dt);
        if (now <= prev) return;
        const n = Math.round(stones.length * io.density);
        stones.forEach((p, i) => {
          if (i >= n || now <= p.birth || p.skip > 1) return;
          const g = (14 + 6 * p.depth) * speed * speed * io.gravity;
          // An incoming stone can already be partway through its fall on frame one.
          const h = now - (prev <= 0 ? p.birth : Math.max(prev, p.birth));
          if (prev <= p.birth || prev <= 0) p.vy = -4.9 * speed * io.gravity;
          p.x += (p.vx + 0.5 * io.wind * h) * h;
          p.y += (p.vy - 0.5 * g * h) * h;
          p.vx += io.wind * h;
          p.vy -= g * h;
          const floor = (io.floor?.y ?? p.floor) + p.radius;
          if (p.y <= floor && p.vy < 0) {
            p.y = floor;
            p.hit = now;
            p.hitX = p.x;
            p.skip++;
            p.vy *= -(io.floor?.bounce ?? bounce * (0.7 + 0.3 * p.seed));
            p.vx *= 1 - (io.floor?.friction ?? 0.68);
          }
        });
      },
      draw(stones, pen, t, io) {
        const now = clock(t);
        const shutter = clamp01((t - strike + 0.035) / 0.035) * clamp01((strike + freeze + 0.09 - t) / 0.09);
        const veil = clamp01(t / 0.1) * clamp01((1.51 - t) / 0.24);
        const n = Math.round(stones.length * io.density);
        if (veil <= 0) return;
        stones.forEach((p, i) => {
          if (i >= n || now <= p.birth || p.skip > 1) return;
          const age = now - p.birth;
          const since = now - p.hit;
          const scale = veil * clamp01(age / 0.062) * (p.skip ? clamp01(1 - since / 0.42) : 1);
          const r = p.radius * scale;
          if (r <= 0) return;
          const x = p.x, y = Math.max(p.y, io.floor?.y ?? p.floor);
          const paint = p.seed < 0.34 ? 'secondary' : p.seed < 0.7 ? 'primary' : 'accent';
          if (!p.skip) {
            const v = Math.hypot(p.vx, p.vy);
            const len = Math.min(1, v / 8) * streak * scale * (0.82 + 0.38 * shutter) * (calm ? 0.6 : 1);
            const w = r * (flat ? 0.5 : 0.69) * (1 + 0.35 * shutter);
            if (v > 0 && len > 0) pen.mark({
              x: x - p.vx * len / (2 * v), y: y - p.vy * len / (2 * v),
              sprite: 'streak', rot: Math.atan2(p.vy, p.vx), size: w, aspect: len / (2 * w),
              color: paint, alpha: flat ? 1 : 0.65 + 0.35 * shutter, glow: 0.35 + 0.5 * shutter, rand: p.seed,
            });
          } else if (since >= 0 && since < 0.17) {
            const pulse = 1 - since / 0.17;
            const ground = io.floor?.y ?? p.floor;
            pen.mark({ x: p.hitX, y: ground + 0.012, sprite: 'diamond', size: r * pulse * 0.68,
              aspect: 5, rot: 0, color: 'accent', glow: 0.6, rand: p.seed });
            if (!calm) for (const side of [-1, 1]) {
              const rise = (1.8 + side * p.seed - 10 * io.gravity * since) * since;
              if (rise > 0) pen.mark({
                x: p.hitX + (side * 1.76 + 0.5 * io.wind * since) * since, y: ground + rise,
                sprite: 'shard', size: 0.65 * r * pulse, aspect: 1.6, rot: side * (0.85 + since * 9),
                color: side > 0 ? 'primary' : 'core', glow: 0.42, rand: p.seed,
              });
            }
          }
          pen.mark({ x, y, size: r, sprite: 'disc', color: paint, glow: 0.14, rand: p.seed });
          pen.mark({ x: x - 0.18 * r, y: y + 0.22 * r, size: r * (0.46 + 0.23 * shutter),
            sprite: 'diamond', color: 'core', glow: 0.55, rand: p.seed });
          if (!calm && shutter > 0 && p.depth > 0.72 && !p.skip) {
            pen.mark({ x, y, size: r * 2.15 * shutter, sprite: 'star', color: 'accent', glow: 0.85, rand: p.seed });
          }
        });
      },
    });
    fx.feel({ at: strike, shake: 0.13 });
    fx.sound('rain', { pitch: 1.38, volume: 0.33 });
    fx.sound('hit', { at: strike, pitch: 0.58, volume: 0.78 });
  },
});
