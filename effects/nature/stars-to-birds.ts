import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/types.ts';
import { starBird } from '../../shapes/star-bird.ts';

const duration = 2.7;
const smooth = (t: number) => ease.smooth(clamp01(t));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

type K = 'stars' | 'gap' | 'starSize' | 'morphAt' | 'flight' | 'climb' | 'beats' | 'wake' | 'motes';

// Seven star seats: a shallow scoop across the sky that dips in the middle and bends
// away from the viewer at both ends, so the constellation itself has depth.
const SEATS: readonly (readonly [number, number, number])[] = [
  [-1.52, 0.80, -0.56],
  [-1.02, 1.10, -0.24],
  [-0.50, 0.96, 0.10],
  [0.02, 0.54, 0.38],
  [0.54, 0.72, 0.20],
  [1.04, 1.22, -0.12],
  [1.50, 1.06, -0.54],
];

function seatAt(i: number, n: number): readonly [number, number, number] {
  const pos = (i * (SEATS.length - 1)) / Math.max(1, n - 1);
  const a = Math.floor(pos);
  const b = Math.min(SEATS.length - 1, a + 1);
  const t = pos - a;
  const p = SEATS[a]!;
  const q = SEATS[b]!;
  return [mix(p[0], q[0], t), mix(p[1], q[1], t), mix(p[2], q[2], t)];
}

interface StarPlan {
  t0: number;
  dur: number;
  m: (u: number) => number;
  wing: (u: number) => number;
  flap: (u: number) => number;
  pos: (u: number) => Vec3;
  rot: (u: number) => number;
  size: (u: number) => number;
  width: (u: number) => number;
  alpha: (u: number) => number;
  trail: (s: number, u: number) => Vec3;
}

function build(fx: Fx) {
  const { stars, gap, starSize, morphAt, flight, climb, beats, wake, motes } = fx.p as Record<K, number>;
  const calm = fx.reduced === true;
  const scale = Math.pow(fx.intensity, 0.17);
  const n = Math.max(1, Math.round(stars));
  const k = starSize * scale;

  const plans: StarPlan[] = [];
  for (let i = 0; i < n; ++i) {
    const base = seatAt(i, n);
    const sx = base[0] * gap + fx.rand.range(-0.05, 0.05);
    const sy = base[1] + fx.rand.range(-0.04, 0.04);
    const sz = base[2] + fx.rand.range(-0.06, 0.06);
    const sideRaw = sx / Math.max(0.001, 1.5 * gap);
    const side = Math.abs(sideRaw) < 0.09 ? (i % 2 ? 1 : -1) : Math.sign(sideRaw);
    const lateral = Math.abs(sideRaw);
    const t0 = i * 0.032 + fx.rand.range(0, 0.018);
    const dur = duration - t0;
    const tm = duration * (morphAt + 0.017 * i) + fx.rand.range(0, 0.025);
    const u0 = clamp01((tm - t0) / dur);
    const span = Math.min(0.3, Math.max(0.12, 1 - u0 - 0.1));
    const flightStart = u0 + span * 0.42;
    const zSign = i % 2 === 0 ? 1 : -1;
    const rangeF = flight * (0.72 + 0.28 * lateral);
    const driftZ = (side * 0.26 + zSign * 0.22) * flight;
    const reach = 0.78 + 0.22 * lateral;
    const beatPhase = fx.rand.range(0, TAU);
    const spin = fx.rand.range(0.55, 1.25) * (i % 2 ? 1 : -1);
    const starAngle = (u: number) => i * 0.45 + (calm ? 0 : spin * u * 1.1);

    const m = (u: number) => smooth((u - u0) / span);
    const fAt = (u: number) => clamp01((u - flightStart) / Math.max(0.05, 1 - flightStart));
    const path3 = (u: number): Vec3 => {
      const f = fAt(u);
      const g = calm ? f * 0.6 : f;
      const e = 0.58 * g + 0.42 * g * g;
      const bob = calm ? 0 : 0.05 * Math.sin(beatPhase + f * beats * TAU) * Math.min(1, f * 3);
      const hump = Math.sin(Math.PI * g) * (calm ? 0.25 : 1);
      return [
        sx + side * rangeF * e,
        sy + climb * (0.42 * g + 0.58 * g * g) * reach + 0.15 * hump + bob,
        sz + driftZ * g + 0.14 * hump * zSign,
      ];
    };
    const heading = (u: number): number => {
      const a = path3(u - 0.014);
      const b = path3(u + 0.014);
      const dx = b[0] - a[0];
      const dy = b[1] - a[1];
      if (Math.abs(dx) < 1e-5 && Math.abs(dy) < 1e-5) return side > 0 ? 0.35 : Math.PI - 0.35;
      return Math.atan2(dy, dx);
    };
    const flap = (u: number) => {
      const f = fAt(u);
      return calm ? 0.22 * Math.cos(f * Math.PI) : Math.cos(beatPhase + f * beats * TAU);
    };
    const wing = (u: number) => smooth((m(u) - 0.18) / 0.62);
    const size = (u: number) => {
      const mm = m(u);
      const f = fAt(u);
      const fl = Math.exp(-(((mm - 0.42) / 0.16) ** 2));
      const twinkle = 0.06 * Math.sin(u * 42 + i * 1.7) * (1 - mm) * (calm ? 0.4 : 1);
      const grow = 0.9 + 0.26 * f;
      return k * smooth(u / 0.055) * (grow + fl * 0.16 + twinkle);
    };
    const width = (u: number) => {
      const f = fAt(u);
      const gate = smooth(f / 0.1) * (1 - smooth((f - 0.84) / 0.16));
      return wake * 1.35 * scale * (0.65 + 0.35 * Math.sin(Math.PI * clamp01(f))) * gate;
    };
    const alpha = (u: number) => 1 - smooth((fAt(u) - 0.82) / 0.18);
    const trail = (s: number, u: number): Vec3 => {
      const f = fAt(u);
      const back = clamp01(f - (1 - s) * 0.44);
      const uBack = flightStart + back * (1 - flightStart);
      return path3(uBack);
    };
    plans.push({
      t0, dur, m, wing, flap,
      pos: (u: number) => path3(u),
      rot: (u: number) => mix(starAngle(u), heading(u), smooth(m(u) * 1.15)),
      size, width, alpha, trail,
    });
  }

  for (const s of plans) {
    fx.ribbon({
      name: 'trails', at: s.t0, dur: s.dur, segments: 16,
      path: s.trail, width: s.width, alpha: s.alpha, taper: (p: number) => Math.pow(p, 0.95),
      color: ['accent', 'primary', 'core'], glow: 0.6,
    });
  }
  for (const s of plans) {
    fx.shape(starBird, {
      name: 'starbirds', at: s.t0, dur: s.dur, pos: s.pos, size: s.size, rot: s.rot,
      alpha: (u: number) => 1 - smooth((u - 0.86) / 0.14),
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.55,
      p: { m: s.m, wing: s.wing, flap: s.flap },
    });
  }
  fx.field({
    name: 'stardust', at: 0.08, emit: 1.55, count: Math.round(motes * fx.intensity),
    sprite: 'mote', life: [0.55, 1.15],
    from3d: { shape: 'box', w: 3.05 * gap, h: 1.15, d: 1.05, at: [0, 0.92, -0.05] },
    speed: [0.06, 0.42], gravity: -0.4, drag: 1.1,
    size: [0.03 * scale, 0.072 * scale], sizeOver: (u: number) => (1 - u) * (1 - u),
    alphaOver: (u: number) => 1 - u * u * u,
    color: ['core', 'accent', 'primary'], glow: 0.8,
  });

  fx.sound('sparkle', { at: 0.08, pitch: 1.3, volume: 0.28 });
  fx.sound('whoosh', { at: duration * morphAt + 0.12, pitch: 1.35, volume: 0.32 });
  fx.sound('sparkle', { at: duration * morphAt + 0.22, pitch: 1.05, volume: 0.3 });
}

export default defineEffect({
  id: 'nature.stars-to-birds',
  title: 'Seven stars become birds',
  category: 'nature',
  use: 'Play at a wish, a night-sky power-up or a constellation chart where seven bright stars flare and unfold into birds flying away.',
  find: {
    en: ['seven stars morph into birds', 'seven stars become birds', 'constellation turns into a flock', 'stars unfold into birds'],
    zh: ['七颗星变成飞鸟', '星星化作鸟群', '星群化为飞鸟', '星星变成小鸟'],
  },
  events: ['charge.release', 'spawn'],
  timing: 'once',
  duration,
  center: [0, 1.05],
  extent: 3.5,
  extentMax: 4.7,
  kind: 'flock',
  objects: [],
  elemental: true,
  params: {
    stars: { default: 7, min: 5, max: 9, about: 'Number of stars that each turn into a bird.' },
    gap: { default: 1, min: 0.72, max: 1.28, about: 'Width of the constellation across the sky.' },
    starSize: { default: 0.6, min: 0.45, max: 0.7, about: 'Half-size of each star and of the bird it becomes.' },
    morphAt: { default: 0.34, min: 0.2, max: 0.5, about: 'Fraction of the run when the first star begins to turn.' },
    flight: { default: 1.3, min: 0.85, max: 1.95, about: 'Distance each bird flies sideways from its star.' },
    climb: { default: 0.95, min: 0.5, max: 1.65, about: 'Height each bird climbs while flying off.' },
    beats: { default: 2.6, min: 1.3, max: 4, about: 'Wing beats per second during the flight.' },
    wake: { default: 0.13, min: 0.06, max: 0.2, about: 'Width of the light trail behind each bird.' },
    motes: { default: 56, min: 14, max: 100, about: 'Stardust specks drifting around the constellation.' },
  },
  variants: {
    sparrows: {
      about: 'Seven quick birds scatter wide on fast wingbeats in bright blue and orange with long bright trails.',
      colors: ['#1f6fe0', '#5a1fa8', '#ff9d00', '#ffffff'],
      speed: 1.2,
      params: { starSize: 0.52, gap: 1.28, flight: 1.9, climb: 0.58, beats: 3.8, wake: 0.2, motes: 90 },
    },
    eagles: {
      about: 'Seven broad slow raptors rise on heavy wingbeats in warm amber and bronze.',
      colors: ['#d48a3a', '#7a3b18', '#ffd77a', '#fff4d6'],
      speed: 0.86,
      params: { starSize: 0.69, gap: 1.15, flight: 1.55, climb: 1.5, beats: 1.6, wake: 0.19, morphAt: 0.28 },
    },
    stardust: {
      about: 'A slow dreamy drift where the stars linger before becoming violet birds amid thick dust.',
      colors: ['#7a55ff', '#4a2bb8', '#ff9be8', '#fdf6ff'],
      speed: 0.78,
      params: { starSize: 0.64, morphAt: 0.48, flight: 1.05, climb: 1.3, beats: 1.9, wake: 0.14, motes: 90 },
    },
  },
  build,
});
