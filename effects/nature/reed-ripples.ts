import { defineEffect, keys } from '../../core/index.ts';

type Brush = Parameters<Parameters<typeof defineEffect>[0]['build']>[0];
const turn = 2 * Math.PI;

function marsh(fx: Brush, calm: boolean) {
  const { count, radius, depth, width, height, spread, sway, beats, line } = fx.p as Record<'count' | 'radius' | 'depth' | 'width' | 'height' | 'spread' | 'sway' | 'beats' | 'line', number>;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const close = {
    size: keys([0, 1], [0.32, 0.68], [0.73, 0], [1, 0]),
    alpha: keys([0, 1], [0.38, 1], [0.73, 0], [1, 0]),
  };
  const wave = (u: number, delay: number) => 0.5 - 0.5 * Math.cos(turn * ((calm ? 1 : Math.round(beats)) * u - delay));
  const pulse = (u: number, delay: number) => calm ? 0.55 + 0.15 * wave(u, delay) : wave(u, delay);
  const weight = width * k * (flat ? 1.18 : 1);

  // The crests brighten in sequence, leaving a thin returning wave between beats.
  const n = Math.round(count);
  for (let i = n - 1; i >= 0; i--) {
    const f = (i + 1) / n;
    const delay = f * 0.59;
    const crest = (u: number) => pulse(u, delay);
    const reach = (u: number) => radius * k * (0.19 + 0.73 * f + 0.1 * pulse(u, delay + 0.12));
    const water = (s: number, u: number): [number, number] => {
      const a = turn * s;
      const r = reach(u) * (1 + 0.013 * Math.sin(a * 5 + turn * u + i));
      return [r * Math.cos(a), depth * r * Math.sin(a)];
    };
    fx.ribbon({
      name: 'rings', space: 'ground', dur: 4, path: water, segments: 40, taper: () => 1,
      width: u => weight * (0.72 + 0.76 * crest(u)), color: ['core', 'primary', 'core', 'primary', 'core'],
      alpha: u => flat ? 1 : 0.52 + 0.46 * crest(u), glow: 0.38, close,
    });
    // Two short, opposed reflections ride just outside each crest.
    for (const side of [0, 0.5]) {
      fx.ribbon({
        name: 'glints', space: 'ground', dur: 4, segments: 8,
        path: (s, u) => {
          const a = side + 0.08 + 0.16 * s + (calm ? 0 : 0.035 * Math.sin(turn * u + i));
          const [x, y] = water(a, u);
          return [x * 1.04, y + (side ? -1 : 1) * weight * 1.4];
        },
        width: u => weight * (0.5 + 0.85 * crest(u)), taper: s => Math.sin(Math.PI * s),
        color: ['accent', 'core', 'accent'], glow: 0.55, close,
      });
    }
  }

  // Bent stems carry a velvet seed spike and a fine bare tip above it.
  for (const [base, lean, length, offset] of [[-0.16, -0.31, 0.79, 0.2], [0.1, 0.27, 0.88, 1.8], [-0.02, -0.04, 1, 1]] as const) {
    const leanShift = fx.rand.range(-0.07, 0.07);
    const bend = (u: number) => (lean + leanShift) * spread + sway * (calm ? 0.12 : 1) * Math.sin(turn * u + offset);
    const stalk = (s: number, u: number): [number, number] => [
      k * (base * spread + bend(u) * s * s), k * height * length * s,
    ];
    fx.ribbon({
      name: 'reeds', dur: 4, segments: 8, path: stalk, width: 0.056 * k, taper: s => 1.3 - 0.79 * s,
      color: ['secondary', 'primary', 'accent'], glow: 0, close,
    });
    fx.ribbon({
      name: 'reeds', dur: 4, segments: 8, path: (s, u) => stalk(0.68 + 0.255 * s, u),
      width: 0.155 * k, taper: s => Math.sqrt(Math.max(0, 1 - (2 * s - 1) ** 8)),
      color: ['secondary', 'accent', 'accent', 'primary'], glow: 0, close,
    });
    fx.ribbon({
      name: 'reeds', dur: 4, segments: 8, path: (s, u) => {
        const [x, y] = stalk(0.734 + 0.16 * s, u);
        return [x - 0.035 * k, y];
      }, width: 0.026 * k, taper: s => Math.sin(Math.PI * s), color: 'core', glow: 0.15, close,
    });
  }
  for (const [tip, rise, arch] of [[-0.94, 0.29, 0.24], [0.73, 0.52, 0.16], [-0.57, 0.59, 0.08], [0.98, 0.19, 0.31], [0.23, 0.65, 0.04], [-0.25, 0.38, 0.12]] as const) {
    fx.ribbon({
      name: 'reeds', dur: 4, segments: 11,
      path: (s, u) => [
        k * (tip * spread * (0.24 + 0.76 * s * s) + sway * s * s * (calm ? 0.08 : 0.6) * Math.sin(turn * u + tip)),
        k * height * (s * rise + arch * Math.sin(Math.PI * s)),
      ],
      width: k * 0.109, taper: s => (0.4 + Math.sin(Math.PI * s)) * (1 - s * s),
      color: ['secondary', 'primary', 'accent'], glow: 0, close,
    });
  }
  fx.ribbon({
    name: 'waterline', space: 'ground', dur: 4, segments: 24,
    path: (s, u) => [(2 * s - 1) * k * line * (0.76 + 0.24 * pulse(u, 0)), 0],
    width: u => weight * (0.8 + 1.65 * pulse(u, 0)), taper: s => Math.sin(Math.PI * s) ** 0.5,
    color: ['primary', 'core', 'core', 'primary'], alpha: u => flat ? 1 : 0.48 + 0.52 * pulse(u, 0), glow: 0.45, close,
  });
  fx.sound('water' as Parameters<typeof fx.sound>[0], { loop: true, volume: 0.14 });
}

export default defineEffect({
  id: 'nature.reed-ripples',
  title: 'Pale rings pulsing around reeds',
  category: 'nature',
  use: 'Place at the waterline of a marsh to mark a hidden spring with breathing ripples around swaying cattails.',
  find: {
    en: ['pale rings pulsing around reeds', 'cattail ripples', 'marsh grass in water', 'pond rings', 'glowing bulrushes'],
    zh: ['芦苇周围的浅色脉动光环', '香蒲水波', '池塘涟漪', '芦苇荡'],
  },
  events: ['water.splash'],
  timing: 'loop', duration: 4, release: 0.5, elemental: true,
  extent: 2.25, extentMax: 2.9, center: [0, 0.62],
  kind: 'rings', objects: ['reeds'],
  params: {
    count: { default: 3, min: 2, max: 5, about: 'Number of concentric wave crests.' },
    radius: { default: 2, min: 1.35, max: 2.55, about: 'Outer reach of the ripples.' },
    depth: { default: 0.34, min: 0.22, max: 0.55, about: 'Depth of the water ellipses relative to their radius.' },
    width: { default: 0.054, min: 0.035, max: 0.085, about: 'Thickness of the lit wave edges.' },
    height: { default: 2.24, min: 1.55, max: 2.85, about: 'Height of the tallest reed above the water.' },
    spread: { default: 1, min: 0.68, max: 1.34, about: 'Width of the fan of leaves and stalks.' },
    sway: { default: 0.13, min: 0.035, max: 0.34, about: 'Sideways travel of the reed tips in a breeze.' },
    beats: { default: 2, min: 1, max: 4, about: 'Whole pulses in one four-second cycle.' },
    line: { default: 0.58, min: 0.35, max: 2.1, about: 'Half length of the pulsing waterline reflection.' },
  },
  variants: {
    paleLine: {
      about: 'Keep only a pale pulsing line for a quiet signal in the dark.',
      parts: { reeds: { off: true }, rings: { off: true }, glints: { off: true } },
      colors: ['#acd3ee', '#def6ff', '#f2ffff', '#fffdf1'], params: { line: 2, width: 0.077, beats: 3 },
    },
    autumn: {
      about: 'Tall bronze rushes sway above two slow rings in a sheltered pond.',
      colors: ['#e69b46', '#874135', '#ffda7a', '#fff6cc'], params: { height: 2.75, count: 2, beats: 1, spread: 1.3 },
    },
    moonPool: {
      about: 'A wide pool of lavender ripples surrounds a low tuft of silver reeds.',
      colors: ['#aaadff', '#534399', '#75e6e2', '#f7faff'], params: { count: 4, depth: 0.49, height: 1.6, radius: 2.45 },
    },
    heronSplash: {
      about: 'Gentle pale rings repeat outward around the cattails while the surrounding stems stir only softly.',
      colors: ['#8fe6bd', '#236b58', '#e8fff4', '#fff9e8'],
      params: { count: 4, radius: 2.3, depth: 0.31, width: 0.052, height: 2.3, spread: 1.14, sway: 0.085, beats: 3, line: 0.46 },
    },
    darkReedRing: {
      about: 'A dark circle of reeds and ripples edged with a warm lit rim, for a shadowed night marsh.',
      colors: ['#141c2e', '#1f2a44', '#ffab3d', '#ffd27a'],
      glow: 1.3,
      params: { count: 4, radius: 2.35, depth: 0.42, width: 0.07, height: 2.02, spread: 1.32, sway: 0.085, beats: 2, line: 0.72 },
    },
  },
  build(fx) { marsh(fx, false); },
  reduced(fx) { marsh(fx, true); },
});
