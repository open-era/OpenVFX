import { clamp01, defineEffect, ease, keys, TAU, type Fx, type Vec2 } from '../../core/index.ts';

function stroke(fx: Fx, calm: boolean) {
  const p = fx.p as Record<'count' | 'pull' | 'strokeTime' | 'radius' | 'depth' | 'width' | 'blade', number>;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const count = calm ? 2 : Math.round(p.count);
  const phase = fx.rand.angle();
  const travel = p.pull * k * (calm ? 0.42 : 1);
  const sweep = (s: number) => travel * s * (1.5 - 0.5 * s);
  const span = p.strokeTime;

  // Each crest stays at the place where the blade shed it.
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    const at = t * span;
    const x = sweep(t);
    const reach = Math.max(p.radius * k * (1 - 0.68 * t), p.radius * k * (1 - 0.2 * t) - 0.92 * x)
      * (calm ? 0.7 : 1);
    const dur = 1.58 - 0.43 * t;
    const width = p.width * k * (1 - 0.16 * t) * (flat ? 1.66 : 1.45);
    const swell = keys([0, 0.34], [0.19, 1], [0.55, 0.94], [0.79, 0.52], [0.97, 0]);
    function wave(a: number, u: number, offset: number): Vec2 {
      const r = 0.16 * k + reach * (calm ? 0.48 + 0.39 * u : u * (1.79 - 0.79 * u));
      const d = r * (1 + 0.021 * Math.sin(3 * a + phase + t + 2 * u) + 0.012 * Math.sin(7 * a - phase - u));
      return [x + d * Math.cos(a), (d * p.depth + width * swell(u) * offset) * Math.sin(a)];
    }
    const base = { at, dur, space: 'ground' as const, segments: 32, taper: () => 1,
      alpha: flat ? 1 : (u: number) => 0.95 - 0.74 * u * u };
    fx.ribbon({
      ...base, name: 'trough', path: (s, u) => wave(TAU * s, u, -0.34),
      width: u => width * swell(u), color: 'secondary', glow: 0,
    });
    fx.ribbon({
      ...base, name: 'crest', path: (s, u) => wave(TAU * s, u, 0.23),
      width: u => width * swell(u) * 0.72, color: ['primary', 'accent', 'primary', 'accent', 'primary'], glow: 0.24,
    });
    for (const [angle, arc] of [[0.22, 0.97], [2.32, 0.54], [4.15, 1.18]] as const) {
      const start = angle + 0.14 * Math.sin(phase + i);
      fx.ribbon({
        ...base, name: 'reflections', segments: 6,
        path: (s, u) => wave(start + s * arc + (calm ? 0 : u * 0.37), u, 0.55),
        taper: s => Math.sin(Math.PI * s) ** 0.6, width: u => width * swell(u) * 0.82,
        color: ['accent', 'core', 'core', 'primary'], glow: 0.56,
      });
    }
  }

  const dur = span * 1.58;
  const weight = keys([0, 0.75], [0.12, 1], [0.65, 1], [0.9, 0.4], [1, 0]);
  function paddle(s: number, u: number, side: number): Vec2 {
    const pull = clamp01(1.58 * u);
    const lift = ease.out(clamp01((u - 0.63) / 0.37));
    const a = calm ? 0.65 : 0.31 + 0.52 * pull - 0.34 * lift;
    const len = k * weight(u);
    return [sweep(pull) + len * (s * Math.cos(a) - side * Math.sin(a)),
      lift * k * (calm ? 0.12 : 0.53) + len * (s * Math.sin(a) + side * Math.cos(a))];
  }
  fx.ribbon({
    name: 'paddle', dur, segments: 2, path: (s, u) => paddle(0.57 + 1.04 * s, u, 0),
    width: u => 0.154 * k * weight(u), taper: () => 1, color: ['secondary', 'primary'], glow: 0,
  });
  fx.ribbon({
    name: 'paddle', dur, segments: 12, path: (s, u) => paddle(0.77 * s, u, 0),
    width: u => k * p.blade * weight(u), taper: keys([0, 0.46], [0.08, 0.9], [0.24, 1], [0.69, 0.86], [0.94, 0.28], [1, 0.2]),
    color: ['secondary', 'accent', 'accent', 'primary'], glow: 0,
  });
  fx.ribbon({
    name: 'paddle', dur, segments: 6, path: (s, u) => paddle(0.08 + 0.55 * s, u, p.blade * 0.21 * (1 - s)),
    width: u => k * p.blade * 0.16 * weight(u), taper: s => Math.sin(Math.PI * s),
    color: ['primary', 'core', 'primary'], glow: 0.1,
  });
  fx.sprites({
    name: 'drops', at: span * 0.94, from: { shape: 'point', at: [travel, 0] }, sprite: 'mote',
    count: Math.round(10 * fx.intensity), life: [0.24, 0.42], dir: 1.95, spread: 1.25,
    speed: [1.6 * k, 3.7 * k], gravity: 14 * k, size: [0.045 * k, 0.09 * k],
    sizeOver: keys([0, 0.32], [0.25, 1], [1, 0]), color: ['core', 'primary', 'accent'], glow: 0.23,
  });
  fx.sound('pop', { volume: 0.35, pitch: 0.62 });
  fx.sound('pop', { at: span, volume: 0.23, pitch: 1.18 });
}

export default defineEffect({
  id: 'water.paddle-ripples',
  title: 'Paddle ripples',
  category: 'water',
  use: 'Place at the start of a paddle stroke to leave a trail of glassy rings as the blade lifts free.',
  find: {
    en: ['glassy water rings behind paddle', 'oar blade wake', 'kayak stroke ripples', 'canoe water reflections'],
    zh: ['划桨水波', '船桨涟漪', '桨后水纹', '水面反光'],
  },
  events: ['water.splash'],
  timing: 'once',
  duration: 1.94,
  extent: 2.56,
  extentMax: 3.48,
  kind: 'rings',
  objects: ['paddle'],
  elemental: true,
  params: {
    count: { default: 3, min: 2, max: 5, about: 'Number of rings shed along the stroke.' },
    radius: { default: 2.18, min: 1.5, max: 2.95, about: 'Distance travelled by the first wave.' },
    depth: { default: 0.48, min: 0.32, max: 0.88, about: 'Depth of the ripples relative to their width.' },
    pull: { default: 1.03, min: 0.35, max: 1.35, about: 'Distance the paddle moves across the surface.' },
    strokeTime: { default: 0.5, min: 0.34, max: 0.7, about: 'Seconds the blade spends drawing through the water.' },
    width: { default: 0.115, min: 0.074, max: 0.16, about: 'Thickness of each glassy wave crest.' },
    blade: { default: 0.36, min: 0.24, max: 0.52, about: 'Breadth of the paddle blade.' },
  },
  variants: {
    expanding: {
      about: 'A short dip of the paddle sends broad, nearly circular rings across open water.',
      params: { radius: 2.93, depth: 0.84, pull: 0.39, strokeTime: 0.63, count: 4 },
    },
    skimming: {
      about: 'A quick shallow stroke leaves two slender streaks of silver blue.',
      colors: ['#66cefc', '#295a89', '#c3efff'], speed: 1.24, params: { count: 2, depth: 0.34, pull: 1.32, width: 0.082 },
    },
    moonlight: {
      about: 'Small violet rings linger behind a quiet night crossing.',
      colors: ['#aeb5ff', '#5446ab', '#79eada'], speed: 0.78, parts: { drops: { off: true } },
      params: { radius: 1.63, width: 0.14, strokeTime: 0.68, blade: 0.46 },
    },
    silverBeads: {
      about: 'Bright silver droplets leap from the lifting blade over thin glassy rings.',
      colors: ['#e3eefc', '#6d84a2', '#ffffff'],
      intensity: 1.5,
      parts: {
        drops: { size: 3.2, glow: 3, colors: ['#f6faff', '#a9c1dc', '#ffffff'] },
        crest: { opacity: 0.8 },
        trough: { opacity: 0.58 },
      },
      params: { radius: 1.9, depth: 0.4, pull: 1.25, strokeTime: 0.42, width: 0.082, blade: 0.5, count: 3 },
    },
  },
  build(fx) { stroke(fx, false); },
  reduced(fx) { stroke(fx, true); },
});
