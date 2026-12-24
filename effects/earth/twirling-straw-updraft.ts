import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Role, RngLike, SimIo, SimSpec, Sprite } from '../../core/index.ts';
import { scuff } from '../../shapes/twirling-straw-updraft.ts';

type Param = 'height' | 'radius' | 'spread' | 'turns' | 'length' | 'count' | 'dust' | 'width';
const DURATION = 2.8;
const STALKS = 6;
const STALK_BASE = 1.2;
const SINK = 0.25;

const smooth = (x: number): number => ease.smooth(clamp01(x));

interface Floater {
  born: number;
  life: number;
  a0: number;
  r0: number;
  r1: number;
  revs: number;
  rise: number;
  y0: number;
  size: number;
  aspect: number;
  rot: number;
  spin: number;
  role: Role;
  wx: number;
  wvx: number;
  gy: number;
  gvy: number;
  age: number;
}

interface FloatCfg {
  count: number;
  emit: number;
  life: readonly [number, number];
  r0: readonly [number, number];
  r1: readonly [number, number];
  rise: readonly [number, number];
  revs: readonly [number, number];
  size: readonly [number, number];
  aspect: readonly [number, number];
  spin: readonly [number, number];
  roles: readonly Role[];
  sprite: Sprite;
  glow: number;
  flat: boolean;
  twinkle: boolean;
  fadeAt: number;
  swirl: number;
  height: number;
  radius: number;
  spread: number;
  turns: number;
}

/** A 3D helix of particles climbing around the updraft: loose chaff bits, dust puffs or lit motes. */
function floater(cfg: FloatCfg): Pick<SimSpec<Floater[]>, 'init' | 'step' | 'draw'> {
  return {
    init(rng: RngLike): Floater[] {
      return Array.from({ length: cfg.count }, () => {
        const born = rng.range(0, cfg.emit);
        const life = Math.min(rng.range(cfg.life[0], cfg.life[1]), Math.max(0.35, DURATION - 0.05 - born));
        return {
          born, life,
          a0: rng.angle(),
          r0: cfg.radius * rng.range(cfg.r0[0], cfg.r0[1]),
          r1: cfg.radius * cfg.spread * rng.range(cfg.r1[0], cfg.r1[1]),
          revs: cfg.turns * cfg.swirl * rng.range(cfg.revs[0], cfg.revs[1]),
          rise: cfg.height * rng.range(cfg.rise[0], cfg.rise[1]),
          y0: rng.range(0.05, 0.14),
          size: rng.range(cfg.size[0], cfg.size[1]),
          aspect: rng.range(cfg.aspect[0], cfg.aspect[1]),
          rot: rng.angle(),
          spin: rng.range(cfg.spin[0], cfg.spin[1]) * rng.sign(),
          role: cfg.roles[rng.int(cfg.roles.length)] ?? 'gold',
          wx: 0, wvx: 0, gy: 0, gvy: 0, age: 0,
        };
      });
    },
    step(items: Floater[], dt: number, t: number, _rng: RngLike, io: SimIo): void {
      const cap = Math.ceil(items.length * io.density);
      for (let i = 0; i < cap; i += 1) {
        const m = items[i]!;
        if (t >= m.born && m.age < m.life) {
          m.age += dt;
          m.wvx += io.wind * dt;
          m.wx += m.wvx * dt;
          m.gvy -= SINK * io.gravity * dt;
          m.gy += m.gvy * dt;
          const floor = io.floor;
          if (floor) {
            const yb = m.y0 + m.rise * Math.pow(clamp01(m.age / m.life), 0.92);
            if (yb + m.gy < floor.y) {
              m.gy = floor.y - yb;
              m.gvy = Math.abs(m.gvy) * floor.bounce;
              m.wvx *= 1 - floor.friction;
            }
          }
        }
      }
    },
    draw(items: Floater[], pen, _t: number, io: SimIo): void {
      const cap = Math.ceil(items.length * io.density);
      for (let i = 0; i < cap; i += 1) {
        const m = items[i]!;
        if (m.age > 0 && m.age < m.life) {
          const u = m.age / m.life;
          const r = m.r0 + (m.r1 - m.r0) * Math.pow(u, 1.32);
          const ang = m.a0 + TAU * m.revs * u;
          const yb = m.y0 + m.rise * Math.pow(u, 0.92);
          const y = Math.max(0.03, yb + m.gy);
          const x = r * Math.cos(ang) + m.wx;
          const z = r * Math.sin(ang);
          const appear = smooth(u / 0.08);
          const fade = 1 - ease.in(clamp01((u - cfg.fadeAt) / (0.99 - cfg.fadeAt)));
          const env = appear * fade;
          const tw = cfg.twinkle ? 0.7 + 0.3 * Math.sin(m.rot + m.age * 8.5) : 1;
          const size = m.size * (0.62 + 0.38 * env) * tw * (cfg.flat ? env : 1);
          if (size > 0.0005) {
            const alpha = cfg.flat ? 1 : env * (cfg.twinkle ? 0.62 + 0.38 * tw : 1);
            pen.mark({ x, y, z, size, aspect: m.aspect, rot: m.rot + m.spin * m.age, sprite: cfg.sprite, color: m.role, alpha, glow: cfg.glow });
          }
        }
      }
    },
  };
}

/** Shared builder for the full and the calm reduced-motion plays. */
function updraft(fx: Fx<Param>, calm: boolean): void {
  const { height, radius, spread, turns, length, count, dust, width } = fx.p as Record<Param, number>;
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const swirl = calm ? 0.22 : 1;

  // ---- 1. Contact mark on the floor: a whorl of kicked dust and chaff turning where the straw lifts.
  const scuffSize = radius * 1.35 + 0.18;
  fx.shape(scuff, {
    name: 'scuff', space: 'ground', dur: DURATION * 0.94, pos: [0, 0, 0.012],
    size: (u) => scuffSize * (0.36 + 0.78 * ease.outCubic(clamp01(u / 0.28))) * (1 - ease.in(clamp01((u - 0.6) / 0.36))),
    color: 'secondary', color2: 'gold', color3: 'accent',
    alpha: flat ? 1 : keys([0, 0], [0.08, 0.95], [0.5, 0.82], [0.86, 0.4], [1, 0]),
    glow: soft ? 0.1 : 0.02,
    p: { radius: 0.84, arms: 3, twist: 7, band: 0.38, spin: calm ? 0.4 : 1.3 },
  });

  // ---- 2. Dust puffs dragged up around the stalks by the updraft.
  fx.sim({
    name: 'dust',
    ...floater({
      count: Math.max(3, Math.round(dust * 0.42 * n)), emit: 0.5, life: [1.1, 2.05],
      r0: [0.15, 0.65], r1: [0.45, 1.0], rise: [0.5, 0.85], revs: [0.3, 0.65],
      size: [0.11 * k, 0.26 * k], aspect: [0.9, 1.3], spin: [-0.7, 0.7],
      roles: ['gold', 'secondary', 'primary', 'core', 'gold', 'accent'],
      sprite: 'puff', glow: soft ? 0.14 : 0.02, flat, twinkle: false, fadeAt: 0.62,
      swirl, height, radius, spread, turns,
    }),
  });

  // ---- 3. Short straw bits and chaff tumbling upward in a widening 3D helix.
  fx.sim({
    name: 'bits',
    ...floater({
      count: Math.max(5, Math.round(count * n)), emit: 0.45, life: [1.25, 2.3],
      r0: [0.12, 0.6], r1: [0.9, 2.0], rise: [0.65, 1.15], revs: [0.55, 1.15],
      size: [0.028 * width * k, 0.056 * width * k], aspect: [2.8 * length, 5.6 * length],
      spin: calm ? [-1.2, 1.2] : [-6, 6],
      roles: ['gold', 'primary', 'gold', 'accent', 'gold', 'secondary', 'gold', 'core'],
      sprite: 'square', glow: soft ? 0.18 : 0.03, flat, twinkle: false, fadeAt: 0.78,
      swirl, height, radius, spread, turns,
    }),
  });

  // ---- 4. Fine lit motes catching the light inside the twirling column.
  fx.sim({
    name: 'motes',
    ...floater({
      count: Math.max(4, Math.round(dust * 0.58 * n)), emit: 0.7, life: [1.1, 2.0],
      r0: [0.1, 0.9], r1: [0.7, 1.6], rise: [0.65, 1.12], revs: [0.7, 1.35],
      size: [0.024 * k, 0.058 * k], aspect: [1, 1.6], spin: [-1.5, 1.5],
      roles: ['core', 'gold', 'accent', 'core', 'gold', 'primary'],
      sprite: 'mote', glow: soft ? 0.5 : 0.08, flat, twinkle: true, fadeAt: 0.62,
      swirl, height, radius, spread, turns,
    }),
  });

  // ---- 5. Long loose straws: tapered ribbons peeling off the ground and whirling up the column in 3D.
  const tints: readonly (readonly Role[])[] = [
    ['secondary', 'gold', 'accent'],
    ['gold', 'primary', 'core'],
    ['gold', 'accent', 'core'],
    ['primary', 'gold', 'secondary'],
    ['accent', 'gold', 'primary'],
    ['secondary', 'primary', 'gold'],
  ];
  for (let i = 0; i < STALKS; i += 1) {
    const phase = (i / STALKS) * TAU + fx.rand.range(-0.35, 0.35);
    const u0 = 0.02 + 0.03 * i + fx.rand.range(-0.01, 0.01);
    const baseR = radius * fx.rand.range(0.34, 0.6);
    const topR = radius * spread * fx.rand.range(0.8, 1.16);
    const topH = height * fx.rand.range(0.84, 1.02);
    const spinTurns = turns * fx.rand.range(0.82, 1.16) * swirl;
    const tumble = fx.rand.range(0.32, 0.62) * swirl;
    const tilt0 = (calm ? 0.92 : 1.24) + fx.rand.range(-0.08, 0.08);
    const halfL = 0.5 * STALK_BASE * length * fx.rand.range(0.82, 1.18) * k;
    const bow = halfL * fx.rand.range(0.1, 0.2) * fx.rand.sign();
    const betaOff = fx.rand.range(-0.5, 0.9);
    const thick = 0.14 * width * fx.rand.range(0.8, 1.2) * k;
    const tint = tints[i % tints.length]!;
    fx.ribbon({
      name: 'stalks', dur: DURATION, segments: 18, glow: soft ? 0.16 : 0.02,
      path: (s, u) => {
        const p = ease.smooth(clamp01((u - u0) / 0.72));
        const ang = phase + TAU * spinTurns * (0.25 * u + 0.75 * p);
        const r = baseR + (topR - baseR) * Math.pow(p, 1.28);
        const cy = 0.14 + (topH - 0.14) * p;
        const chi = tilt0 - 0.46 * p;
        const beta = ang + betaOff + TAU * tumble * p;
        const sinX = Math.sin(chi);
        const dx = sinX * Math.cos(beta);
        const dy = Math.cos(chi);
        const dz = sinX * Math.sin(beta);
        const off = (s - 0.5) * 2 * halfL;
        const arc = bow * Math.sin(Math.PI * s);
        const x = r * Math.cos(ang) + dx * off - Math.sin(beta) * arc;
        const z = r * Math.sin(ang) + dz * off + Math.cos(beta) * arc;
        const y = Math.max(0.045 + 0.03 * Math.sin(Math.PI * s), cy + dy * off);
        return [x, y, z];
      },
      width: (u) => thick * smooth((u - u0) / 0.07) * (1 - ease.in(clamp01((u - 0.78) / 0.15))),
      alpha: keys([0, 1], [0.92, 1], [0.965, 0], [1, 0]),
      taper: (s) => 0.45 + 0.55 * Math.pow(Math.sin(Math.PI * s), 0.4),
      color: tint,
    });
  }

  fx.sound('wind', { at: 0.02, volume: 0.3, pitch: 1.1 });
  fx.sound('whoosh', { at: 0.14, volume: 0.32, pitch: 1.25 });
}

export default defineEffect({
  id: 'earth.twirling-straw-updraft',
  title: 'Twirling straw updraft',
  category: 'earth',
  use: 'Play on a dry floor or field when a sudden updraft picks up a swirl of loose straw and chaff and whirls it upward.',
  find: {
    en: ['loose straw twirling upward', 'straw whirlwind', 'updraft lifting loose straw', 'whirling straw funnel', 'spinning straws spiralling up', 'loose hay chaff rising on a gust'],
    zh: ['散落的稻草旋转上升', '稻草旋风', '稻草被卷起旋转', '草屑向上盘旋', '热风卷起稻草', '干草旋转升空'],
  },
  events: ['spawn'],
  timing: 'once',
  duration: DURATION,
  center: [0, 1.1],
  extent: 2,
  extentMax: 3,
  kind: 'vortex',
  objects: [],
  elemental: true,
  params: {
    height: { default: 2.2, min: 1.5, max: 2.9, about: 'Height the updraft lifts the stalks above the ground, in units.' },
    radius: { default: 0.62, min: 0.4, max: 0.9, about: 'Girth of the whirling column at the ground.' },
    spread: { default: 1.05, min: 0.6, max: 1.55, about: 'How much wider the column opens at the top.' },
    turns: { default: 2.3, min: 0.8, max: 4, about: 'Revolutions a long stalk makes while it climbs.' },
    length: { default: 1.05, min: 0.65, max: 1.55, about: 'Length multiplier of the loose straw stalks and bits.' },
    count: { default: 105, min: 50, max: 220, about: 'Number of short straw bits and chaff pieces in the whirl.' },
    dust: { default: 100, min: 40, max: 200, about: 'Number of dust puffs and lit motes carried up around the stalks.' },
    width: { default: 1, min: 0.7, max: 1.35, about: 'Thickness of the straw stalks and bits relative to the ordinary straw.' },
  },
  variants: {
    harvest: {
      about: 'A tall, dense rustle of ripe golden straw with long stalks and a thick cloud of chaff.',
      colors: ['#f0b645', '#a8661f', '#fff0a8'],
      params: { height: 2.6, radius: 0.72, count: 190, dust: 140, length: 1.25, turns: 2.6 },
    },
    breeze: {
      about: 'A low, gentle dry-grass puff that lifts a few short stalks in slow, narrow turns.',
      colors: ['#b7d47c', '#5e8237', '#f4ffd0'],
      speed: 0.85,
      params: { height: 1.7, radius: 0.48, spread: 0.85, turns: 1.3, count: 65, dust: 60, length: 0.85, width: 0.85 },
    },
    whirlwind: {
      about: 'A fast, tight funnel that spins a heavy storm of pale chaff high into the air.',
      colors: ['#e8d7b0', '#8a6a3f', '#fffbe8', '#ffffff'],
      speed: 1.15,
      params: { height: 2.75, radius: 0.7, spread: 1.25, turns: 3.7, count: 205, width: 1.15 },
    },
    sunlit: {
      about: 'A wide, slow, dust-heavy lift with big golden puffs glowing around a few whirling stalks.',
      colors: ['#ffd27a', '#b0742f', '#fff5c8'],
      params: { height: 1.9, radius: 0.78, spread: 1.35, dust: 190, count: 95, turns: 1.8 },
      parts: { scuff: { size: 1.15 } },
    },
  },
  build(fx) {
    updraft(fx, false);
  },
  reduced(fx) {
    updraft(fx, true);
  },
});
