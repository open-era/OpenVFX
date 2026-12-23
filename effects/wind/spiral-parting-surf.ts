import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';

type Param = 'gap' | 'height' | 'radius' | 'turns' | 'spin' | 'spray' | 'foam';

function build(calm: boolean) {
  return (fx: Fx<Param>) => {
    const { gap, height, radius, turns, spin, spray, foam } = fx.p as Record<Param, number>;
    const k = Math.sqrt(fx.intensity);
    const phase = fx.rand.angle();
    const soft = fx.look.edge > 0.2;
    const lift = keys([0, 0.22], [0.24, 1], [0.48, 0.95], [0.8, 0.26], [1, 0]);
    const reach = (u: number) => calm ? 0.78 + 0.22 * u : ease.outCubic(clamp01(u * 1.28));
    const air = keys([0, 0.12], [0.15, 1], [0.52, 0.92], [0.86, 0.25], [1, 0]);

    // A conical helix opens from a narrow foot at the waterline. The second
    // thread only catches light on the upper half of the column.
    for (let j = 0; j < 2; j++) {
      fx.ribbon({
        name: 'whirlwind', dur: 1.12, segments: j ? 44 : 76,
        path: (s, u) => {
          const v = j ? 0.42 + 0.58 * s : s;
          const a = phase + TAU * (v * turns - u * spin * (calm ? 0.06 : 1)) + j * 0.46;
          const r = radius * (0.15 + 0.85 * v) * (0.62 + 0.38 * reach(u)) * (1 + 0.13 * j);
          return [k * (r * Math.cos(a) + 0.21 * v * v), k * (v * (1.5 + 0.46 * reach(u)) + 0.27 * r * Math.sin(a))];
        },
        width: u => k * (j ? 0.065 : 0.175) * air(u),
        taper: s => Math.pow(Math.sin(Math.PI * s), 0.52) * (0.52 + s),
        color: j ? 'core' : ['secondary', 'accent', 'core', 'accent'], glow: soft ? 0.42 : 0,
      });
    }

    // A low spiral skims the surface and widens into the parted channel.
    fx.ribbon({
      name: 'wash', at: 0.035, dur: 0.96, segments: 28,
      path: (s, u) => {
        const a = phase + TAU * (s * 1.18 - u * (calm ? 0.04 : spin * 0.46));
        const r = (0.12 + s * (gap + 0.32)) * (0.4 + 0.6 * reach(u));
        return [k * r * Math.cos(a), k * (0.21 * r * Math.sin(a) - 0.08 * s)];
      },
      width: u => k * 0.11 * air(u), taper: s => Math.sin(Math.PI * s),
      color: ['accent', 'primary', 'core', 'secondary'],
    });

    for (const side of [-1, 1]) {
      const swell = height * fx.rand.range(0.91, 1.07);
      const breakAt = 0.075 + fx.rand.range(0, 0.045);
      const ripple = fx.rand.angle();
      // A broad sloping shoulder joins the lip to the returning wash.
      fx.ribbon({
        name: 'breakers', at: breakAt, dur: 1.16, segments: 12,
        path: (s, u) => {
          const open = reach(u);
          const rise = calm ? 0.78 + 0.14 * lift(u) : 0.15 + 0.85 * lift(u);
          const x = gap * open + (0.12 + 0.79 * s) * (0.62 + 0.38 * open);
          return [side * k * x, k * (swell * rise * 0.84 * s * s - 0.07 * (1 - s))];
        },
        width: u => k * swell * 0.56 * lift(u), taper: s => Math.pow(Math.sin(Math.PI * s), 0.62),
        color: ['secondary', 'primary', 'secondary'],
      });
      // The back runs up a steep face and rolls outwards over a hollow curl.
      // All three bands follow it so the whitecap stays on the moving lip.
      for (let j = 0; j < 3; j++) {
        fx.ribbon({
          name: j === 2 ? 'foam' : 'breakers', at: breakAt, dur: 1.16, segments: j === 2 ? 36 : 25,
          path: (s, u) => {
            const open = reach(u);
            const rise = calm ? 0.78 + 0.14 * lift(u) : 0.15 + 0.85 * lift(u);
            const start = 0.04 + gap * open;
            const t = Math.min(1, s / 0.64);
            const a = Math.max(0, (s - 0.64) / 0.36) * 3.92;
            const x = start + (0.87 * t + 0.26 * Math.sin(a)) * (0.62 + 0.38 * open);
            const y = swell * rise * (t * t * (3 - 2 * t) - 0.26 * (1 - Math.cos(a)));
            const edge = j === 2 ? 0.13 + 0.025 * Math.sin(47 * s + ripple - 5 * u) : j * 0.052;
            return [side * k * (x - edge * Math.sin(a) * lift(u)), k * (y + edge * Math.cos(a) * lift(u))];
          },
          width: u => k * lift(u) * (j === 0 ? 0.49 : j === 1 ? 0.28 : 0.105 * foam),
          taper: s => Math.pow(Math.sin(Math.PI * s), 0.65) * (j === 2 ? 1 + 0.28 * Math.sin(47 * s + ripple) : 1),
          color: j === 0 ? 'secondary' : j === 1 ? ['accent', 'primary', 'primary'] : ['primary', 'core', 'core'],
          glow: soft && j === 2 ? 0.25 : 0,
        });
      }
      for (let i = 0; i < 2; i++) {
        fx.ribbon({
          name: 'wash', at: breakAt + i * 0.1, dur: 1.24, segments: 14,
          path: (s, u) => [side * k * (gap * reach(u) + s * (1.56 - 0.34 * i)),
            k * (-0.06 - 0.19 * i + (0.1 + 0.04 * i) * Math.sin(7 * s - 4 * u + ripple) * lift(u))],
          width: u => k * (0.21 - 0.1 * i) * lift(u), taper: s => Math.sin(Math.PI * s),
          color: i ? 'accent' : ['primary', 'secondary', 'primary'],
        });
      }
      const bead = k * Math.sqrt(foam) * (soft ? 1 : 0.66);
      fx.sprites({
        name: 'spray', at: breakAt + 0.22, emit: 0.24, count: spray * fx.intensity,
        from: { shape: 'disc', r: 0.145 * k, at: [side * k * (gap * 0.8 + 0.92), k * 0.85 * swell] },
        dir: Math.PI / 2 - side * 0.7, spread: 1.18, speed: calm ? [0.28, 0.72] : [0.9, 2.1],
        gravity: calm ? 2 : 5.3, drag: 1.35, life: [0.33, 0.78], sprite: 'mote',
        size: [0.055 * bead, 0.126 * bead], sizeOver: keys([0, 0.4], [0.14, 1], [0.66, 0.7], [1, 0]),
        color: ['core', 'accent', 'primary'], glow: soft ? 0.45 : 0,
      });
    }
    fx.sound('whoosh', { volume: 0.58, pitch: 0.83 });
    fx.sound('whoosh', { at: 0.32, volume: 0.32, pitch: 1.35 });
    fx.feel({ at: 0.26, shake: 0.08 });
  };
}

export default defineEffect({
  id: 'wind.spiral-parting-surf', title: 'Spiral wind parting surf', category: 'wind',
  use: 'Play at the waterline when a twisting gust pushes the surf apart and flings spray off both breakers.',
  find: {
    en: ['spiral wind parting surf', 'waterspout', 'whirlwind splits waves', 'sea spray', 'wind parting water', 'curling breakers'],
    zh: ['旋风分浪', '龙卷风劈开海浪', '水龙卷', '海浪分开', '浪花飞溅', '螺旋风'],
  },
  events: ['spell.cast'], timing: 'once', duration: 1.55, elemental: true,
  extent: 2.55, center: [0, 0.8], extentMax: 3.15, kind: 'vortex', objects: [],
  params: {
    gap: { default: 0.87, min: 0.42, max: 1.34, about: 'Distance each breaker moves away from the eye of the gust.' },
    height: { default: 1.03, min: 0.65, max: 1.46, about: 'Height the curling waves reach above the surface.' },
    radius: { default: 0.94, min: 0.58, max: 1.34, about: 'Radius of the wide mouth of the wind funnel.' },
    turns: { default: 2.45, min: 1.55, max: 3.4, about: 'Number of coils from the water to the top of the gust.' },
    spin: { default: 1.45, min: 0.62, max: 2.35, about: 'Rotations the air makes before the wind dies down.' },
    spray: { default: 15, min: 6, max: 32, about: 'Droplets tossed off each curling wave.' },
    foam: { default: 1, min: 0.6, max: 1.5, about: 'Thickness of the foaming lip and size of the spray beads.' },
  },
  variants: {
    squall: { about: 'A fast, high break with a tight funnel and heavy spray for storm magic.', speed: 1.24, params: { height: 1.43, spray: 30, turns: 3.2, radius: 0.7, spin: 2.2 } },
    shallows: { about: 'A low, leisurely gust across shallow turquoise water.', speed: 0.83, colors: ['#18bda9', '#106999', '#8fffea', '#f2ffff'], params: { height: 0.67, gap: 0.56, turns: 1.75, spray: 7 } },
    seaGate: { about: 'A broad passage in the surf with a wide crown of wind and thick whitecaps.', params: { gap: 1.33, radius: 1.3, foam: 1.48, spin: 0.75 }, parts: { wash: { off: true } } },
    foamStreaks: { about: 'A brisk gust dragging long thin streaks of white foam sideways over the breaker crests.', speed: 1.12, wind: 2.2, colors: ['#22b8d4', '#0d6b94', '#dff9ff', '#ffffff'], params: { foam: 1.48, gap: 0.95, spin: 2.05, turns: 2.05, height: 0.9, radius: 1.05 }, parts: { foam: { stretch: [1.8, 0.48], size: 1.4, glow: 1.35 }, wash: { stretch: [1.22, 0.72] } } },
    rotorWash: {
      about: 'A low, fast rotor wash flattens the water and sweeps a wide split across a shallow puddle.',
      speed: 1.12, stretch: [1.16, 0.78],
      colors: ['#86b39c', '#3f6b5c', '#d8f0e4', '#fbfffc'],
      params: { gap: 1.32, height: 0.66, radius: 1.28, turns: 1.6, spin: 2.3, spray: 32, foam: 0.9 },
      parts: { whirlwind: { off: true }, wash: { size: 1.28 }, foam: { size: 1.12 }, spray: { size: 1.25 } },
    },
    ripCurrent: {
      about: 'A pale foam stream runs seaward through the widened gap between the split breakers while the spiral spins above it.',
      speed: 1.06,
      colors: ['#1e86a8', '#0d4e73', '#d9f6ff', '#ffffff'],
      params: { gap: 1.34, height: 0.98, radius: 0.92, turns: 2.2, spin: 1.9, spray: 26, foam: 1.5 },
      parts: {
        wash: { rotation: -Math.PI / 2, stretch: [0.58, 1.6], offset: [0.16, -0.08], size: 1.7, glow: 1.2 },
        foam: { size: 1.25, glow: 1.15 },
        spray: { size: 1.24, glow: 1.1 },
      },
    },
  },
  build: build(false), reduced: build(true),
});
