import { defineEffect, TAU } from '../../core/index.ts';
import { ghostBird } from '../../shapes/ghost-bird-orbit.ts';

const flight = (calm: boolean): NonNullable<Parameters<typeof defineEffect>[0]['build']> => fx => {
  const { radius, depth, span, fork, beats, length, width, sparks } = fx.p as Record<
    'radius' | 'depth' | 'span' | 'fork' | 'beats' | 'length' | 'width' | 'sparks', number>;
  const k = Math.sqrt(fx.intensity);
  const start = fx.rand.angle();
  const phase = fx.rand.angle();
  const flat = fx.look.solid > 0;
  const angle = (u: number) => start + (calm ? 0.065 * Math.sin(TAU * u) : TAU * u + 0.095 * Math.sin(TAU * 2 * u + phase));
  const point = (a: number, r = 0): [number, number] => [
    k * (radius + r) * Math.cos(a), k * (radius * depth + r) * Math.sin(a),
  ];
  const wake = (s: number, u: number) => angle(u) - length * TAU * (1 - s);
  const vanish = {
    size: (u: number) => Math.max(0, 1 - 2.5 * u) ** 2,
    alpha: (u: number) => Math.max(0, 1 - (2.5 * u) ** 3),
  };
  const arc = (s: number) => 1.36 * Math.sqrt(s) * (1 - 0.45 * s ** 6);
  // A bright spine and two thinner ribbons separate, then rejoin at the tail.
  fx.ribbon({ name: 'wake', close: vanish, segments: 68, width: k * width, taper: arc,
    color: ['secondary', 'gold', 'gold', 'gold', 'core'], glow: 0.56,
    path: (s, u) => point(wake(s, u)) });
  for (const side of [-1, 1]) {
    const reach = side < 0 ? 0.86 : 0.68;
    fx.ribbon({ name: 'streamers', close: vanish, segments: 48, width: k * width * (flat ? 0.56 : 0.52),
      color: side < 0 ? ['secondary', 'secondary', 'gold'] : ['accent', 'accent', 'core'], glow: 0.36,
      taper: s => Math.sin(Math.PI * s) ** 0.6,
      path: (s, u) => {
        const curl = Math.sin(s * 2 * TAU + phase + u * TAU * (calm ? 1 : 2));
        return point(wake(1 - reach * (1 - s), u), side * width * (1.28 + curl * 0.42) * (1 - s ** 4));
      } });
  }
  // Flares shine in place as the bird passes. Their angular speed is slower than the bird's.
  const n = Math.max(1, Math.round(sparks * fx.intensity * (calm ? 0.45 : 1)));
  for (let i = 0; i < n; i++) {
    const seed = (i + fx.rand.range(0.1, 0.9)) / n;
    const offset = fx.rand.range(1.1, 2.55) * (i % 2 ? 1 : -1);
    const size = k * fx.rand.range(0.095, 0.185);
    const age = (u: number) => (seed + u * (calm ? 0 : 2)) % 1;
    const shine = (u: number) => size * (calm ? 0.68 : Math.sin(Math.PI * age(u)) ** 1.6);
    for (const vertical of [true, false]) {
      fx.ribbon({ name: 'glints', segments: 4, close: vanish, width: u => shine(u) * 0.62,
        color: i % 3 ? 'gold' : 'core', glow: 0.8, taper: s => (1 - Math.abs(2 * s - 1)) ** 1.7,
        path: (s, u) => {
          const t = age(u);
          const [x, y] = point(wake(0.92 - 0.76 * t, u), width * offset * Math.sqrt(t));
          const d = (s * 2 - 1) * shine(u);
          return vertical ? [x, y + d] : [x + d * 0.74, y];
        } });
    }
  }
  fx.shape(ghostBird, { name: 'bird', pos: u => point(angle(u)),
    size: u => k * span * 1.23 * (1 - 0.09 * Math.sin(angle(u))),
    close: { size: u => Math.max(0, 1 - 1.32 * u) ** 1.6 },
    rot: u => Math.atan2(depth * Math.cos(angle(u)), -Math.sin(angle(u))),
    color: 'gold', color2: 'core', color3: 'secondary', glow: 0.23,
    p: { fork, beat: u => calm ? 0.85 + 0.09 * Math.sin(TAU * u) : 0.5 + 0.5 * Math.cos(TAU * Math.round(beats) * u + phase) } });
  fx.sound('sparkle', { volume: 0.24, pitch: 1.16 });
};

export default defineEffect({
  id: 'trail.ghost-bird-orbit', title: 'Circling ghost bird with a golden trail', category: 'trail',
  use: 'Place on a protected character or shrine to have a spectral swallow circle it with a trail of gold light.',
  find: {
    en: ['circling ghost bird trails gold', 'orbiting spirit swallow', 'guardian bird with a golden wake', 'spectral bird circling overhead', 'glowing bird flying in circles'],
    zh: ['金色拖尾的幽灵鸟盘旋', '环绕飞行的灵燕', '守护灵鸟', '飞鸟金色光轨', '绕圈的幻影鸟'],
  },
  events: ['buff.defense'], timing: 'loop', duration: 4, release: 0.62,
  extent: 2.55, extentMax: 3.46, kind: 'orbit', objects: ['bird'],
  params: {
    radius: { default: 1.64, min: 1.3, max: 2.24, about: 'Horizontal radius of the flight path.' },
    depth: { default: 0.76, min: 0.58, max: 1, about: 'Height of the orbit relative to its width.' },
    span: { default: 0.83, min: 0.62, max: 1.06, about: 'Half the wingspan at full extension.' },
    fork: { default: 0.78, min: 0.54, max: 0.94, about: 'Length of the two tail feathers relative to the wings.' },
    beats: { default: 6, min: 3, max: 9, about: 'Whole wingbeats per circuit, rounded to the nearest beat.' },
    length: { default: 0.65, min: 0.34, max: 0.83, about: 'Fraction of one circuit left shining behind the bird.' },
    width: { default: 0.175, min: 0.11, max: 0.24, about: 'Breadth of the central trail and spacing of the streamers.' },
    sparks: { default: 13, min: 6, max: 21, about: 'Number of glints scattered along the wake.' },
  },
  variants: {
    moonlit: { about: 'A slow white and blue spirit leaves a narrow silver arc around a shrine.', colors: ['#bceaff', '#5269cc', '#77ebff'], speed: 0.68, params: { width: 0.12, beats: 3, length: 0.8 } },
    scout: { about: 'A small swift guardian banks low with a short tail of sparks.', speed: 1.3, params: { span: 0.64, length: 0.39, depth: 0.6, fork: 0.59, beats: 8, sparks: 7 } },
    sunwing: { about: 'A large firebird draws a broad circle of amber and scarlet light.', colors: ['#ffb528', '#ef4423', '#fff482'], params: { depth: 1, span: 1, width: 0.23, sparks: 20, length: 0.79 } },
  },
  build: flight(false), reduced: flight(true),
});
