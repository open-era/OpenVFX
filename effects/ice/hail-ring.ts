import { defineEffect, ease, keys } from '../../core/index.ts';

const tau = 2 * Math.PI;

const storm = (calm: boolean): Parameters<typeof defineEffect>[0]['build'] => fx => {
  const { radius, count, stoneSize, turns, bandWidth, depth, scatter } = fx.p as Record<
    'radius' | 'count' | 'stoneSize' | 'turns' | 'bandWidth' | 'depth' | 'scatter', number>;
  const start = fx.rand.range(0, tau);
  const n = Math.max(3, Math.round(count * Math.sqrt(fx.intensity)));
  const orbit = (u: number) => radius * (calm ? 1 : 0.72 + 0.28 * ease.outCubic(Math.min(1, u * 5)) + 0.14 * u ** 5);
  const spin = (u: number) => tau * turns * (calm ? 0.045 : 1) * (1.4 * u - 0.4 * u * u);
  const swell = keys([0, 0], [0.09, 1], [0.62, 0.95], [0.8, 0.56], [0.94, 0]);

  // Each gust has a broad leading shoulder and a thin slipstream peeling off its back.
  for (let i = 0; i < 3; i++) {
    const phase = start + i * tau / 3;
    const span = fx.rand.range(1.75, 2.4);
    for (let j = 0; j < 3; j++) {
      const lane = (j - 1) * 0.105;
      fx.ribbon({
        name: j === 1 ? 'wind' : 'streamers', dur: 1.4, segments: 28,
        path: (s, u) => {
          const a = phase + spin(u) + (s - 1) * span * (1 - j * 0.12) + j * 0.23;
          const r = orbit(u) * (0.94 + lane + 0.15 * s + 0.035 * Math.sin(4 * s + phase));
          return [r * Math.cos(a), depth * r * Math.sin(a), -r * Math.sin(a) * 0.72 + (j - 1) * 0.09];
        },
        width: u => bandWidth * (j === 1 ? 1 : j === 0 ? 0.42 : 0.26) * swell(u),
        taper: s => Math.sin(Math.PI * s) * (0.36 + 1.25 * s),
        color: j === 1 ? ['secondary', 'primary', 'core'] : j === 0 ? 'accent' : 'primary',
        glow: 0.32,
      });
    }
  }

  for (let i = 0; i < n; i++) {
    const phase = start + tau * (i + fx.rand.range(-0.25, 0.25)) / n;
    const lane = fx.rand.range(-1, 1) * scatter;
    const size = stoneSize * fx.rand.range(0.65, 1.23);
    const roll = fx.rand.range(0, tau);
    const delay = fx.rand.range(0.01, 0.12);
    const envelope = keys([0, 0], [delay, 0], [delay + 0.1, 1], [0.68 + delay, 1], [0.84 + delay * 0.6, 0]);
    const angle = (u: number) => phase + spin(u) - lane * 0.55 * Math.sin(spin(u));
    const reach = (u: number) => orbit(u) * (1 + lane + 0.045 * Math.sin(roll + 2 * spin(u)));
    const half = (u: number) => size * envelope(u) * (1 - 0.16 * Math.sin(angle(u)));
    // Short cut-ended ribbons tumble across the orbit. The cap shares the same local axes.
    for (let face = 0; face < 2; face++) {
      fx.ribbon({
        name: 'hail', dur: 1.4, segments: 8,
        path: (s, u) => {
          const a = angle(u);
          const r = reach(u);
          const b = roll + spin(u) * 1.65;
          const x = half(u) * (face ? 1.34 * s - 0.82 : 2 * s - 1);
          const y = half(u) * (face ? 0.25 : 0);
          return [r * Math.cos(a) + x * Math.cos(b) - y * Math.sin(b),
            depth * r * Math.sin(a) + x * Math.sin(b) + y * Math.cos(b),
            -r * Math.sin(a) * 0.72 + lane * 0.35 + x * Math.sin(b * 0.7) * 0.35 + (face ? 0.03 * half(u) : 0)];
        },
        width: u => half(u) * (face ? 0.74 : 1.76),
        taper: s => Math.min(1, 0.33 + s * 2.6, 0.48 + (1 - s) * 1.8),
        color: face ? 'core' : i % 3 === 0 ? ['accent', 'secondary'] : ['primary', 'secondary'],
        glow: face ? 0.4 : 0.06,
      });
    }
  }
  fx.sound('hit', { volume: 0.32, pitch: 1.4 });
};

export default defineEffect({
  id: 'ice.hail-ring',
  title: 'Hail ring',
  category: 'ice',
  use: 'Center a brief whirlwind of tumbling hailstones on a frost spell or an icy area attack.',
  find: {
    en: ['spinning hail in wind ring', 'orbiting hailstones', 'ice cyclone', 'hail whirlwind', 'swirling ice pellets'],
    zh: ['风环中旋转的冰雹', '冰雹旋风', '环绕冰粒', '寒冰风环'],
  },
  events: ['spell.cast'],
  timing: 'once', duration: 1.5, elemental: true,
  extent: 2.45, extentMax: 3.5,
  kind: 'rings', objects: [],
  params: {
    radius: { default: 1.72, min: 1.18, max: 2.35, about: 'Radius of the circulating wind.' },
    count: { default: 10, min: 5, max: 14, about: 'Number of hailstones carried around the ring.' },
    stoneSize: { default: 0.19, min: 0.09, max: 0.23, about: 'Half length of a typical hailstone.' },
    turns: { default: 1.35, min: 0.5, max: 2.2, about: 'Revolutions before the wind breaks up.' },
    bandWidth: { default: 0.19, min: 0.1, max: 0.32, about: 'Breadth of the main wind strokes.' },
    depth: { default: 0.74, min: 0.48, max: 1, about: 'Vertical depth of the tilted orbit.' },
    scatter: { default: 0.16, min: 0.04, max: 0.26, about: 'Spread of the stones across the wind.' },
  },
  variants: {
    sleet: { about: 'Small, fast pellets race along a narrow gust for a passing squall.', params: { count: 14, stoneSize: 0.09, bandWidth: 0.11, turns: 2 }, speed: 1.2 },
    boulders: { about: 'A handful of large ice chunks turn slowly in heavy wind for a stronger spell.', params: { count: 6, stoneSize: 0.23, turns: 0.7, bandWidth: 0.29 }, speed: 0.8 },
    polarHalo: { about: 'A round blue halo holds the hail close to its rim for a defensive cast.', colors: ['#39bcfc', '#395bca', '#88edff'], params: { depth: 1, scatter: 0.04, radius: 1.35 } },
  },
  build: storm(false),
  reduced: storm(true),
});
