import { defineEffect, ease, fall, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/types.ts';
import { disc, ring } from '../../shapes/basic.ts';
import { dartFish } from '../../shapes/fish-scatter-trails.ts';

type P = 'count' | 'size' | 'reach' | 'fan' | 'curl' | 'trail' | 'width' | 'drops' | 'rush';

const FLIGHT = 1.45;

function scatter(fx: Fx<P>, calm: boolean) {
  const { count, size, reach, fan, curl, trail, width, drops, rush } = fx.p as Record<P, number>;
  const k = Math.sqrt(fx.intensity);
  const n = Math.max(2, Math.min(24, Math.round(count)));
  const calmScale = calm ? 0.55 : 1;
  const R = reach * k * calmScale;
  const C = curl * calmScale;
  const full = fan >= 6.2;
  const start = fx.rand.angle();
  // Golden-angle scatter spreads the school irregularly instead of as a neat wheel.
  const golden = 0.61803398875;
  const fish = Array.from({ length: n }, (_, i) => {
    const spreadOut = (i * golden + 0.5) % 1;
    const jitter = fx.rand.range(-0.28, 0.28);
    const angle0 = full
      ? start + TAU * (spreadOut + jitter * 0.22)
      : -fan * 0.5 + fan * (spreadOut + jitter * 0.14);
    const r0 = k * fx.rand.range(0.16, 0.42);
    const run = R * fx.rand.range(0.5, 1.03);
    const bend = C * fx.rand.range(0.15, 1.25) * fx.rand.sign();
    const len = size * k * fx.rand.range(0.72, 1.18);
    const phase = fx.rand.angle();
    const freq = fx.rand.range(14, 22);
    const delay = fx.rand.range(0, 0.16);
    const life = FLIGHT - delay;
    const span = Math.max(0.07, Math.min(0.95, trail * fx.rand.range(0.7, 1.25)));
    const rate = rush * fx.rand.range(0.85, 1.15);
    const at = (u: number): Vec2 => {
      const p = 1 - Math.pow(1 - Math.max(0, Math.min(1, u)), rate);
      const r = r0 + run * p;
      const a = angle0 + bend * p;
      return [r * Math.cos(a), r * Math.sin(a)];
    };
    const heading = (u: number): number => {
      const t = Math.min(0.96, Math.max(0.01, u));
      const [x0, y0] = at(t - 0.012);
      const [x1, y1] = at(t + 0.012);
      const dx = x1 - x0;
      const dy = y1 - y0;
      if (dx * dx + dy * dy < 1e-12) return angle0 + bend * t;
      return Math.atan2(dy, dx);
    };
    return { at, heading, len, phase, freq, delay, life, span };
  });

  // The pop where the school breaks apart: an expanding ripple ring and a bright core.
  fx.shape(ring, {
    name: 'ripple', at: 0.01, dur: 0.52, size: 1.8 * k,
    color: 'secondary', color2: 'primary', alpha: keys([0, 1], [0.55, 1], [1, 0]), glow: 0.6,
    p: { radius: (u) => 0.12 + 0.46 * ease.outCubic(u), width: (u) => 0.13 * (1 - u) + 0.015 },
  });
  fx.shape(disc, {
    name: 'ripple', dur: 0.3, size: (u) => k * (0.34 + 0.32 * ease.outCubic(u)),
    color: 'core', color2: 'primary', alpha: fall(0.18, ease.out), glow: 0.85,
    p: { radius: 0.78, hole: -0.15, bloom: 1.2 },
  });

  // Each fish drags a streak: a wide soft light in soft styles, a halo and a hot inner line.
  const trailWeight = keys([0, 0], [0.05, 1], [0.82, 1], [0.99, 0]);
  const soft = fx.look.edge > 0.2;
  for (const f of fish) {
    const path = (s: number, u: number): Vec2 =>
      f.at(Math.max(0, u - (1 - s) * f.span));
    if (soft) {
      fx.ribbon({
        name: 'trails', at: f.delay, dur: f.life, segments: 13, path,
        width: (u) => width * 2.6 * k * trailWeight(u), taper: (s) => Math.pow(s, 0.5),
        color: ['secondary', 'primary'], alpha: 0.18, glow: 0.5,
      });
    }
    fx.ribbon({
      name: 'trails', at: f.delay, dur: f.life, segments: 13, path,
      width: (u) => width * 1.15 * k * trailWeight(u), taper: (s) => Math.pow(s, 0.65),
      color: ['secondary', 'primary'], glow: 0.32,
    });
    fx.ribbon({
      name: 'trails', at: f.delay, dur: f.life, segments: 13, path,
      width: (u) => width * 0.42 * k * trailWeight(u), taper: (s) => Math.pow(s, 0.85),
      color: ['accent', 'core'], glow: 0.85,
    });
  }

  // Bodies sit at the heads of the trails so the streaks tuck under them.
  const grow = keys([0, 0], [0.07, 1], [0.84, 1], [0.98, 0]);
  for (const f of fish) {
    fx.shape(dartFish, {
      name: 'fish', at: f.delay, dur: f.life, pos: f.at, rot: f.heading,
      size: (u) => 1.7 * f.len * grow(u),
      color: 'accent', color2: 'primary', color3: 'core', glow: 0.22,
      p: { bend: (u) => Math.sin(f.phase + u * f.freq) * (calm ? 0.04 : 0.1) },
    });
  }

  // Droplets flung outward in the burst.
  fx.sprites({
    name: 'spray', sprite: 'spark', count: Math.round(drops * k), at: 0.01, emit: 0.12,
    from: { shape: 'disc', r: 0.24 * k }, life: [0.32, 0.78],
    speed: [2.4 * k * calmScale, 5.6 * k * calmScale], drag: 2.4, gravity: 4.2 * k,
    size: [0.05 * k, 0.1 * k], aspect: [1.35, 2.6], sizeOver: fall(0.22),
    color: ['core', 'primary', 'accent'], glow: 0.55,
  });

  // Buoyant motes drift up and linger after the school has gone.
  fx.sprites({
    name: 'motes', sprite: 'mote', count: Math.round(drops * 0.55 * k), at: 0.06, emit: 0.3,
    from: { shape: 'ring', r: 0.28 * k }, life: [0.55, 1.05],
    speed: [0.5 * k, 1.9 * k * calmScale], drag: 1.4, gravity: -1.15 * k,
    size: [0.042 * k, 0.085 * k], sizeOver: fall(0.2),
    color: ['secondary', 'accent', 'primary', 'core'], glow: 0.75,
  });

  fx.feel({ shake: 0.08 });
  fx.sound('whoosh', { volume: 0.32, pitch: 1.12 });
  fx.sound('shimmer', { at: 0.1, volume: 0.22, pitch: 1.18 });
}

export default defineEffect({
  id: 'water.fish-scatter-trails',
  title: 'Scattering fish trails',
  category: 'water',
  use: 'Play at a spot where a school of fish bursts apart in every direction, each swimmer dragging a glowing streak, for a startled shoal or a magical scatter.',
  find: {
    en: ['scattering fish with green trails', 'fish school scattering with trailing streaks', 'startled shoal streaking away', 'fish burst with glowing trails', 'burst of fish leaving light streaks'],
    zh: ['四散鱼群拖着绿色光尾', '鱼群散开留下光迹', '惊散的鱼群尾迹', '鱼群拖尾散开'],
  },
  events: ['water.splash', 'enemy.alert'],
  timing: 'once',
  duration: 1.6,
  extent: 4,
  extentMax: 5.9,
  kind: 'trail',
  objects: ['fish'],
  params: {
    count: { default: 9, min: 4, max: 12, about: 'Number of fish bursting out of the cluster.' },
    size: { default: 0.4, min: 0.28, max: 0.62, about: 'Half-length of a fish from snout to tail tip.' },
    reach: { default: 2.7, min: 1.8, max: 4.2, about: 'How far the furthest fish swims from the centre.' },
    fan: { default: 6.28, min: 1.2, max: 6.28, about: 'Angle covered by the scatter in radians; 6.28 is a full ring.' },
    curl: { default: 0.62, min: 0, max: 1.2, about: 'How far each swimmer curves to one side; 0 for straight spokes.' },
    trail: { default: 0.5, min: 0.18, max: 0.78, about: 'Fraction of a fish path kept lit as a trailing streak.' },
    width: { default: 0.2, min: 0.11, max: 0.3, about: 'Width of the bright streak behind each fish.' },
    drops: { default: 26, min: 6, max: 48, about: 'Droplets and motes thrown out with the school.' },
    rush: { default: 2.6, min: 1.4, max: 4.2, about: 'How sharply the school dashes out; higher bursts faster and coasts longer.' },
  },
  variants: {
    emerald: {
      about: 'A bright burst of emerald fish trailing long green streaks over dark water.',
      colors: ['#2ee66b', '#0c8f45', '#f2ff7a', '#f4fff7'],
      params: { trail: 0.66, width: 0.19, curl: 0.85, reach: 3 },
      speed: 1.1,
    },
    minnows: {
      about: 'A quick swarm of tiny cool silver minnows flashing short sharp streaks.',
      colors: ['#9ff3ff', '#3a6bc4', '#e8ff9a', '#ffffff'],
      params: { count: 12, size: 0.3, trail: 0.22, width: 0.13, reach: 3.3, curl: 0.25, rush: 3.2 },
      speed: 1.25,
    },
    giants: {
      about: 'A few large slow fish sweeping wide glowing wakes across the scene.',
      colors: ['#ffbe6b', '#9c3b2e', '#fff1b8', '#fffaf0'],
      params: { count: 4, size: 0.62, reach: 4, trail: 0.74, width: 0.28, curl: 0.42, rush: 1.7, drops: 12 },
      speed: 0.85,
    },
    salvo: {
      about: 'A tight forward fan of fish rocketing out of one point in a quick volley.',
      colors: ['#ff5aa8', '#7a1f8f', '#ffe66b', '#fff3f7'],
      params: { count: 8, fan: 1.5, reach: 4.1, curl: 0.16, trail: 0.5, width: 0.17, rush: 3 },
      speed: 1.15,
    },
  },
  build(fx) {
    scatter(fx, false);
  },
  reduced(fx) {
    scatter(fx, true);
  },
});
