import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';

function reeds(fx: Fx, calm: boolean) {
  const { count, height, spread, bend, width, plume, trail, memory } = fx.p as Record<'count' | 'height' | 'spread' | 'bend' | 'width' | 'plume' | 'trail' | 'memory', number>;
  const n = Math.round(count);
  const weight = Math.sqrt(fx.intensity);
  const dur = fx.duration;
  const envelope = (u: number) => ease.out(clamp01(u / 0.14)) * ease.inOut(clamp01((0.91 - u) / 0.18));
  const close = (u: number) => calm ? 1 : ease.inOut(clamp01((0.91 - u) / 0.15));
  for (let i = 0; i < n; i++) {
    const row = i / (n - 1);
    const x = (2 * row - 1) * spread;
    const length = height * (1 - 0.29 * Math.abs(2 * row - 1) + 0.06 * fx.rand.next() - 0.08 * (i % 2));
    const start = 0.08 + row * 0.13 + fx.rand.next() * 0.03;
    const lean = x * 0.24 - 0.16;
    const wave = (u: number) => {
      const t = Math.max(0, u - start);
      if (calm) return 0.22 + 0.15 * Math.sin(t * 6);
      return ease.inOut(clamp01(t / 0.24)) - 1.32 * ease.inOut(clamp01((t - 0.24) / 0.31))
        + 0.42 * ease.inOut(clamp01((t - 0.55) / 0.21));
    };
    // The stalk is a circular arc of constant length. Its tangent turns most at the head.
    function stalk(s: number, u: number): Vec2 {
      const a = bend * wave(u) * s * 0.5;
      const r = close(u) * length * s * (Math.abs(a) < 0.001 ? 1 : Math.sin(a) / a);
      return [x + r * Math.sin(lean + a), r * Math.cos(lean + a)];
    }
    const stem = (u: number) => width * envelope(u) * weight;
    fx.ribbon({
      name: 'trails', dur, segments: 14, alpha: u => envelope(u) * clamp01((0.81 - u) / 0.08),
      path: (s, u) => stalk(0.96, u - memory * (1 - s)),
      width: u => trail * envelope(u) * weight * clamp01((0.81 - u) / 0.08)
        * Math.min(1, Math.abs(wave(u) - wave(u - memory)) * 2.4),
      color: ['secondary', 'primary', 'core', 'core'], taper: s => s ** 0.66, glow: 0.58,
    });
    fx.ribbon({
      name: 'stalks', dur, path: stalk, segments: 14, width: stem, alpha: envelope,
      taper: s => 1 - 0.43 * s, color: ['secondary', 'primary', 'primary'], glow: 0.05,
    });
    for (const side of [-1, 1]) {
      const root = 0.1 + fx.rand.next() * 0.21;
      const blade = length * (0.29 + 0.16 * fx.rand.next());
      fx.ribbon({
        name: 'leaves', dur, segments: 9, width: u => 1.72 * stem(u), alpha: envelope,
        path(s, u) {
          const [bx, by] = stalk(root, u);
          const a = 0.48 * bend * wave(u) + side * (0.3 + 0.7 * s);
          const reach = s * blade * close(u);
          return [bx + reach * Math.sin(a), by + reach * Math.cos(a)];
        },
        taper: s => (1 - s) * (0.48 + 2.9 * s),
        color: side < 0 ? ['secondary', 'primary'] : ['primary', 'accent'], glow: 0.04,
      });
    }
    fx.ribbon({
      name: 'seedHeads', dur, segments: 12, path: (s, u) => stalk(0.79 + 0.21 * s, u), alpha: envelope,
      width: u => plume * envelope(u) * weight, taper: s => Math.sin(Math.PI * s) ** 0.34,
      color: ['secondary', 'accent', 'accent', 'core'], glow: 0.14,
    });
  }
  fx.sound('whoosh', { at: 0.12 * dur, pitch: 1.38, volume: 0.32 });
  fx.sound('sweep', { at: 0.46 * dur, pitch: 1.65, volume: 0.16 });
}

export default defineEffect({
  id: 'nature.reed-trails',
  title: 'Bending reeds leaving pale trails',
  category: 'nature',
  use: 'Place at the base of a reed bed when a passing creature sends a gust through the stalks.',
  find: {
    en: ['bending reeds leaving pale trails', 'wind through cattails', 'swaying marsh grass', 'glowing rushes'],
    zh: ['芦苇弯曲留下淡淡的光迹', '风吹香蒲', '摇曳的芦苇丛'],
  },
  events: ['footstep'],
  timing: 'once', duration: 1.9, extent: 2.43, extentMax: 3.48, center: [0.21, 1.36],
  kind: 'strips', objects: [],
  params: {
    count: { default: 5, min: 3, max: 7, about: 'Number of reeds across the bed.' },
    height: { default: 3, min: 2.2, max: 3.6, about: 'Length of the central reed.' },
    spread: { default: 0.95, min: 0.52, max: 1.24, about: 'Half the distance between the outer roots.' },
    bend: { default: 1.45, min: 0.78, max: 1.85, about: 'Turn of each stalk in radians at full bend.' },
    width: { default: 0.116, min: 0.075, max: 0.15, about: 'Width of the stalks at ground level.' },
    plume: { default: 0.19, min: 0.11, max: 0.27, about: 'Thickness of the seed heads.' },
    trail: { default: 0.155, min: 0.085, max: 0.23, about: 'Width of each pale trail near the tip.' },
    memory: { default: 0.145, min: 0.075, max: 0.21, about: 'Fraction of the play traced by a trail.' },
  },
  variants: {
    marsh: {
      about: 'A thick stand of green cattails with amber heads for a sunny wetland.',
      colors: ['#77b937', '#106b57', '#eb9941'], params: { count: 7, bend: 1.05, spread: 1.22 },
    },
    moonlit: {
      about: 'Three tall blue reeds draw long silver arcs in a night breeze.',
      colors: ['#51adea', '#4840ac', '#adfaff'], params: { count: 3, height: 3.5, memory: 0.21 }, speed: 0.72,
    },
    nightWind: {
      about: 'A night gust bends glowing mint leaves in a wave from left to right.',
      colors: ['#35efce', '#237bb3', '#bcffdb'], glow: 2.4, speed: 0.84,
      params: { count: 4, spread: 1.24, height: 3.05, bend: 1.82, width: 0.14 },
      parts: {
        leaves: { size: 1.65 }, stalks: { size: 0.68, colors: ['#172043', '#296da0'] },
        seedHeads: { off: true }, trails: { off: true },
      },
    },
    squall: {
      about: 'A sharp gust whips short reeds low and leaves broad streaks.',
      params: { height: 2.3, bend: 1.83, trail: 0.19, width: 0.12 }, speed: 1.38,
    },
    paleArc: {
      about: 'A broad pale glowing arc sweeps through slim dark reeds like a blade cutting the stalks.',
      colors: ['#dcefff', '#6b98c2', '#a9dcff', '#f6fbff'],
      glow: 2.0, speed: 1.12,
      params: { count: 5, height: 3.2, spread: 1.0, bend: 1.8, width: 0.085, plume: 0.11, trail: 0.23, memory: 0.21 },
      parts: {
        stalks: { size: 0.8, colors: ['#2a4c5e', '#427487'], brightness: 1.05 },
        leaves: { size: 0.55, brightness: 0.55 },
        seedHeads: { size: 0.55, brightness: 0.8 },
        trails: { size: 1.9, brightness: 1.1, glow: 1.4 },
      },
    },
    saplings: {
      about: 'Three close-grown saplings bend in a gust, their leafy tips sweeping past each other.',
      colors: ['#6f9a3c', '#7a5a35', '#e6f58a'],
      glow: 0.9, speed: 0.92,
      params: { count: 3, height: 3.6, spread: 0.52, bend: 1.85, width: 0.15, plume: 0.27, trail: 0.17, memory: 0.18 },
      parts: {
        stalks: { size: 1.25, colors: ['#7a5a35', '#6f9a3c'] },
        leaves: { size: 1.65, colors: ['#4fa832', '#9ad94f', '#e6f58a'] },
        seedHeads: { size: 1.65, colors: ['#2f8f2f', '#6fd44a', '#d7f57a', '#fbffd9'] },
        trails: { size: 0.9, glow: 1.2, colors: ['#bfe88a', '#7fd06a', '#f6ffd0', '#ffffff'] },
      },
    },
    balloonBlade: {
      about: 'Broad puffed pink blades in a tight clump sway slowly back and forth like an inflated balloon sword.',
      colors: ['#ff8fb3', '#c53d72', '#ffe3ee', '#fff7fb'],
      glow: 1.4, speed: 0.45,
      params: { count: 3, height: 2.8, spread: 0.52, bend: 1.85, width: 0.15, plume: 0.27, trail: 0.19, memory: 0.21 },
      parts: {
        stalks: { size: 12.0, brightness: 1.15 },
        leaves: { off: true },
        seedHeads: { off: true },
        trails: { size: 1.6, colors: ['#fff0f7', '#ffd7ea', '#ffffff', '#fff7fb'], glow: 1.6 },
      },
    },
    willow: {
      about: 'Tall arching willow shoots with trailing green-yellow tips bow under a slow gust and spring back.',
      colors: ['#b7d96a', '#5e7a2e', '#f2ef9a', '#fbffd8'],
      glow: 1.15, speed: 0.58,
      params: { count: 5, height: 3.6, spread: 1.16, bend: 1.85, width: 0.09, plume: 0.14, trail: 0.21, memory: 0.21 },
      parts: {
        stalks: { size: 0.95, colors: ['#8a7a44', '#a89552'] },
        leaves: { size: 2.5, colors: ['#a9cc5e', '#cfe58c', '#f0f6c0'] },
        seedHeads: { off: true },
        trails: { size: 1.15, glow: 1.1, colors: ['#c8e87a', '#9ed652', '#eefbc0', '#ffffff'] },
      },
    },
  },
  build(fx) { reeds(fx, false); },
  reduced(fx) { reeds(fx, true); },
});
