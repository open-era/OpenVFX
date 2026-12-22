import { defineEffect, keys, TAU, type Fx } from '../../core/index.ts';

type Controls = 'count' | 'spacing' | 'reach' | 'radius' | 'depth' | 'weight' | 'stride' | 'reflection';

function crossing(fx: Fx<Controls>, reduced: boolean) {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const n = Math.round(p.count);
  const flat = fx.look.solid > 0;
  const beat = reduced ? 2 : 6;
  const phase = fx.rand.angle();
  const close = {
    size: keys([0, 1], [0.23, 0.76], [0.58, 0]),
    alpha: keys([0, 1], [0.36, 1], [0.58, 0]),
  };
  const lens = (s: number) => Math.sin(Math.PI * s) ** 0.65;
  // The oblique view is already projected, including the walkers' feet.
  const water = { close, taper: lens, glow: 0.08 };

  // The camera keeps pace with the group. Past footfalls slip aft at the
  // same rate in every lane, but each walker is at a different point in a stride.
  for (let i = 0; i < n; i++) {
    const row = i - (n - 1) / 2;
    const x = k * (1.16 + row * 0.59 + 0.12 * Math.sin(phase + i * 4));
    const y = -row * p.spacing * k;
    const zWalker = row * p.spacing * k * 0.44;
    const waterTilt = 0.92;
    const h = (1 + 0.085 * row) * k;
    const offset = phase / TAU + i * 0.39;
    const gait = (u: number) => (beat * u + offset) * Math.PI;
    const stride = (u: number) => p.stride * (reduced ? 0.18 : 1) * Math.cos(gait(u));
    const bob = (u: number) => (reduced ? 0.008 : 0.04) * Math.cos(2 * gait(u));
    const weight = p.weight * h * (flat ? 1.29 : 1.4);

    // A long, glassy patch between the two diverging banks of the wake.
    for (const side of [-1, 1]) {
      const reach = p.reach * (0.79 + 0.13 * Math.sin(phase + i * 2 + side));
      fx.ribbon({
        ...water, name: 'slick', segments: 6,
        path: (s, u) => {
          const dy = side * k * p.depth * (0.19 + 0.87 * (1 - s) ** 0.68 + 0.09 * Math.sin(s * 8 + TAU * u + i));
          return [x - k * reach * (1 - s), y + dy, zWalker - dy * waterTilt];
        },
        width: u => weight * (1.06 + 0.18 * Math.sin(TAU * u + side + i)),
        color: ['secondary', 'primary', 'secondary'], alpha: flat ? 1 : 0.52,
      });
      fx.ribbon({
        ...water, name: 'sheen', segments: 3,
        path: (s, u) => {
          const dy = k * side * p.depth * (0.67 + 0.05 * s + 0.08 * Math.sin(TAU * u + s * 4 + i));
          return [x - k * p.reach * (0.74 + 0.29 * s + 0.10 * Math.sin(offset + side) + 0.03 * Math.sin(TAU * u + offset)), y + dy, zWalker - dy * waterTilt];
        },
        width: weight * 0.69, color: ['primary', 'accent', 'primary'], glow: 0.24,
      });
    }

    // Three successive steps. The open ends of each arc turn back into the
    // slick, leaving unbroken water between the oldest crests.
    for (let j = 0; j < 3; j++) {
      const age = (u: number) => (((reduced ? 0 : beat * u) + offset + j) % 3) / 3;
      const lift = keys([0, 0], [0.09, 1], [0.4, 0.93], [0.8, 0.44], [1, 0]);
      function arc(s: number, u: number, rim: number): [number, number, number] {
        const t = age(u);
        const a = Math.PI + (s - 0.5) * (4.9 - 1.17 * t);
        const radius = p.radius * (0.21 + t * (1.45 - 0.66 * t));
        const d = radius * (1 + 0.028 * Math.sin(4 * a + i + 5 * t));
        const dy = k * ((d * p.depth + rim) * Math.sin(a) + 0.07 * Math.sin(offset + 4 * t));
        return [x + k * (0.08 - (p.reach - 0.6 * p.radius) * t + (d + rim) * Math.cos(a)), y + dy, zWalker - dy * waterTilt];
      }
      fx.ribbon({
        ...water, name: 'ripples', segments: 10, path: (s, u) => arc(s, u, 0),
        width: u => weight * 1.36 * lift(age(u)), color: ['primary', 'secondary', 'primary'],
      });
      fx.ribbon({
        ...water, name: 'crests', segments: 6, path: (s, u) => arc(0.2 + s * 0.6, u, p.weight * 0.48),
        width: u => weight * lift(age(u)), color: ['accent', 'core', 'primary', 'accent'], glow: 0.25,
      });
    }

    // Short horizontal slices of reflected colour break up under the knees.
    for (let j = 0; j < 5; j++) {
      const v = j / 4;
      const shimmer = (u: number) => Math.sin(2 * gait(u) - 3 * v + j);
      fx.ribbon({
        ...water, name: 'reflections', segments: 2,
        path: (s, u) => {
          const dy = -h * p.reflection * (0.12 + v * 0.86 + 0.025 * shimmer(u));
          return [x + h * ((s - 0.5) * (0.68 - 0.33 * v) + 0.07 * shimmer(u) - 0.32 * v), y + dy, zWalker + 0.02 - dy * 0.86];
        },
        width: u => h * p.reflection * (0.19 - 0.07 * v + 0.025 * shimmer(u)),
        color: j % 2 ? 'primary' : 'secondary', alpha: flat ? 1 : 0.74,
      });
    }

    // Side-on hikers: alternate knees below a belted coat, a load on the
    // back and a hand swinging a long walking staff just ahead of the body.
    const figure = { name: 'waders', close, segments: 3, glow: 0, taper: () => 1 };
    for (const side of [-1, 1]) {
      fx.ribbon({
        ...figure, path: (s, u) => [x + h * (side * (0.07 + stride(u) * (1 - s)) + 0.06 * Math.sin(Math.PI * s)),
          y + h * s * (0.54 + bob(u)), zWalker + side * h * 0.12], width: h * 0.155,
        color: side < 0 ? 'secondary' : ['primary', 'secondary'],
      });
    }
    fx.ribbon({
      ...figure, path: (s, u) => [x + h * (0.07 * s - 0.04), y + h * (0.35 + s * 0.72 + bob(u)), zWalker + h * 0.03 * Math.sin(Math.PI * s)],
      width: h * 0.44, taper: keys([0, 1], [0.28, 0.8], [0.8, 1], [1, 0.56]),
      color: ['secondary', 'primary', 'accent'],
    });
    fx.ribbon({
      ...figure, path: (s, u) => [x + h * (0.06 * s - 0.29), y + h * (0.56 + s * 0.56 + bob(u)), zWalker - h * 0.06],
      width: h * 0.26, taper: keys([0, 0.6], [0.2, 1], [0.85, 1], [1, 0.55]),
      color: ['primary', 'accent', 'primary'],
    });
    fx.ribbon({
      ...figure, path: (s, u) => [x + h * 0.105, y + h * (1.015 + s * 0.33 + bob(u)), zWalker + h * 0.02],
      width: h * 0.3, taper: keys([0, 0.52], [0.3, 1], [0.84, 1], [1, 0.54]),
      color: ['secondary', 'primary', 'secondary'],
    });
    fx.ribbon({
      ...figure, path: (s, u) => [x + h * (s * 0.59 - 0.2), y + h * (1.265 - s * 0.055 + bob(u)), zWalker + h * (0.02 + 0.04 * Math.sin(Math.PI * s))],
      width: h * 0.092, taper: lens, color: ['accent', 'core', 'accent'],
    });
    fx.ribbon({
      ...figure, path: (s, u) => [x + h * (0.52 + stride(u) * 0.64 - 0.15 * s), y + h * s * (1.02 + bob(u)), zWalker + h * 0.16],
      width: h * 0.051, color: ['primary', 'accent'],
    });
    fx.ribbon({
      ...figure, segments: 3, path: (s, u) => [x + h * (0.045 + s * (0.36 + 0.64 * stride(u))),
        y + h * (0.95 - 0.2 * s - 0.16 * Math.sin(s * Math.PI) + bob(u)), zWalker + h * (0.06 + 0.1 * s)],
      width: h * 0.125, color: ['accent', 'primary', 'core'],
    });
    fx.ribbon({
      ...water, name: 'waterline', segments: 6,
      path: (s, u) => {
        const dy = h * (0.055 * Math.cos(s * TAU) + bob(u) * 0.42);
        return [x + h * (s - 0.5) * 1.18, y + dy, zWalker + 0.03 - dy * waterTilt];
      },
      width: weight * 1.23, color: ['primary', 'core', 'accent', 'core'], glow: 0.26,
    });
  }
  fx.sound('rain', { loop: true, volume: 0.1, pitch: 0.7 });
}

export default defineEffect({
  id: 'water.wading-team-wake',
  title: 'Wading team wake',
  category: 'water',
  use: 'Follow the middle of a group crossing shallow water to leave gentle overlapping ripples that settle behind them.',
  find: {
    en: ['calm water behind wading team', 'group crossing shallows', 'gentle footstep wakes', 'hikers fording a river', 'quiet ripples behind walkers'],
    zh: ['队伍涉水后的平静水面', '徒步渡河', '浅水脚步涟漪', '多人涉水尾波'],
  },
  events: ['water.splash'],
  timing: 'loop', duration: 4, release: 0.72,
  kind: 'rings', objects: ['waders'], elemental: true,
  extent: 3.15, extentMax: 4.42, center: [0, 0.36],
  params: {
    count: { default: 3, min: 2, max: 4, about: 'How many people leave tracks across the shallows.' },
    spacing: { default: 1.22, min: 1.06, max: 1.57, about: 'Distance between neighbouring tracks.' },
    reach: { default: 3.26, min: 2.4, max: 4.05, about: 'How far the water carries a footprint before it settles.' },
    radius: { default: 0.94, min: 0.62, max: 1.25, about: 'How wide the ripples spread from each footfall.' },
    depth: { default: 0.41, min: 0.29, max: 0.55, about: 'Apparent depth of the arcs and the smooth lane between them.' },
    weight: { default: 0.075, min: 0.05, max: 0.115, about: 'Thickness of the wet rims and reflected streaks.' },
    stride: { default: 0.21, min: 0.09, max: 0.32, about: 'Swing of each knee and walking pole.' },
    reflection: { default: 0.62, min: 0.36, max: 0.91, about: 'Length of the broken reflections below the walkers.' },
  },
  variants: {
    scoutingPair: { about: 'Two scouts take careful short steps through clear shallows.', speed: 0.76, params: { count: 2, reach: 2.5, stride: 0.12, spacing: 1.52 } },
    floodedTrail: { about: 'Four hikers leave broad dark tracks in a flooded trail.', colors: ['#459caa', '#184d68', '#b6eee1'], params: { count: 4, weight: 0.1, radius: 1.18, depth: 0.5 } },
    moonlit: { about: 'Thin silver ripples stretch behind long reflections on a moonlit ford.', colors: ['#699cee', '#344480', '#bdeaff'], params: { reflection: 0.88, reach: 3.85, weight: 0.055, depth: 0.31 }, speed: 0.64 },
  },
  build(fx) { crossing(fx, false); },
  reduced(fx) { crossing(fx, true); },
});
