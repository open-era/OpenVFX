import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';

type Controls = 'length' | 'gauge' | 'knots' | 'knotSize' | 'ripple' | 'waves' | 'depth' | 'twists' | 'fray' | 'motes';
type V3 = [number, number, number];

/** One full ripple cycle on the two-second loop (a whole number of drawings in the stepped themes). */
const PERIOD = 2;
const UP: V3 = [0, 1, 0];

function cross(a: V3, b: V3): V3 {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

function unit(v: V3): V3 {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}

/**
 * A single thick rope tied at the origin, streaming downwind along +x. Its knots are lumpy bulges with a loop
 * and a collar wrapped around the body, its free end is bound with a whipping and frays into whipping fibres, and
 * travelling waves roll through the rope in height and in depth.
 */
function build(fx: Fx<Controls>) {
  const { length, gauge, knots, knotSize, ripple, waves, depth, twists, fray, motes } = fx.p as Record<Controls, number>;
  const L = length;
  const k = Math.pow(fx.intensity, 0.28);
  const g = gauge * k;
  const calm = fx.reduced ? 0.22 : 1;
  const push = Math.tanh(fx.look.wind / 26);
  const gust = 1 + 0.32 * push;
  const ampY = ripple * calm * gust;
  const ampZ = depth * calm * gust;
  const count = Math.max(1, Math.round(knots));
  const bulk = knotSize * Math.pow(fx.intensity, 0.2);
  const p1 = fx.rand.range(0, TAU);
  const p2 = fx.rand.range(0, TAU);
  const p3 = fx.rand.range(0, TAU);
  const p4 = fx.rand.range(0, TAU);
  const twistPhase = fx.rand.range(0, TAU);
  const droop = 0.09 * L;
  const sweep = 0.2;
  const sigma = Math.max(0.012, Math.min(0.045, 0.4 * g / L));

  const knotAt: number[] = [];
  for (let i = 0; i < count; i += 1) {
    const frac = count === 1 ? 0.45 : i / (count - 1);
    knotAt.push(clamp01(0.15 + 0.66 * frac + fx.rand.range(-0.02, 0.02)));
  }
  const bump = (s: number): number => {
    let sum = 0;
    for (const ks of knotAt) {
      const d = (s - ks) / sigma;
      sum += Math.exp(-d * d);
    }
    return sum;
  };
  const bodyHalf = (s: number): number => (g / 2) * (1 + 0.35 * bulk * bump(s));
  const bodyTaper = (s: number): number => {
    const ends = 0.84 + 0.16 * Math.sin(Math.PI * clamp01(s)) ** 0.45;
    return ends * (1 + 0.35 * bulk * bump(s));
  };

  // Centreline in space: right, up, depth. Amplitude grows from the tie toward the free end; the slow roll and
  // the quick flutter have whole cycles in the period so the loop closes without a seam.
  const point = (s: number, u: number): V3 => {
    const t = TAU * u;
    const envY = ampY * Math.pow(s, 1.22);
    const envZ = ampZ * Math.pow(s, 1.12);
    const slowY = Math.sin(TAU * waves * s - t + p1);
    const fastY = Math.sin(TAU * waves * 2.15 * s - 5 * t + p2);
    const slowZ = Math.sin(TAU * waves * 0.85 * s - t + p3);
    const fastZ = Math.sin(TAU * waves * 1.9 * s - 5 * t + p4);
    const y = -droop * Math.pow(s, 1.55) + 0.1 * L * Math.pow(s, 1.4) * push
      + envY * (0.74 * slowY + 0.26 * fastY * calm);
    const z = sweep * L * Math.pow(s, 1.35) + envZ * (0.68 * slowZ + 0.32 * fastZ * calm);
    return [L * s, y, z];
  };

  type Frame = { p: V3; t: V3; n: V3; b: V3 };
  const frameAt = (s: number, u: number): Frame => {
    const ds = 0.004;
    const a = point(Math.max(0, s - ds), u);
    const c = point(Math.min(1, s + ds), u);
    const t = unit([c[0] - a[0], c[1] - a[1], c[2] - a[2]]);
    const n = unit(cross(t, UP));
    const b = unit(cross(n, t));
    return { p: point(s, u), t, n, b };
  };

  const shut = (u: number): number => 1 - ease.smooth(clamp01(u / 0.84));
  const close = { size: shut, alpha: shut };

  // Wind-blown dust drifting past the rope, spread through space around it.
  fx.field({
    name: 'gust', sprite: 'mote', rate: motes * fx.intensity * (fx.reduced ? 0.5 : 1),
    life: [0.5, 1],
    from: { shape: 'box', at: [L * 0.5, -0.15], w: L * 0.55, h: 1.35 },
    from3d: { shape: 'box', at: [L * 0.5, -0.15, 0], w: L * 0.55, h: 1.35, d: 1.5 },
    dir: 0, spread: 0.3, speed: [0.55, 1.25], gravity: 0.18, drag: 0.9,
    size: [0.026 * k, 0.058 * k], aspect: [1.4, 2.4], rot: [0, TAU], spin: [-1.6, 1.6],
    sizeOver: keys([0, 0.6], [0.18, 1], [0.75, 0.82], [1, 0]),
    alphaOver: fade(0.16, 0.45), color: ['core', 'primary', 'accent'], glow: 0.35, close,
  });

  // Rope body with swollen knots along its length.
  fx.ribbon({
    name: 'rope', segments: 56, width: g, taper: bodyTaper, path: point, close, alpha: 1,
    color: ['secondary', 'primary', 'secondary'], glow: 0.1,
  });

  // Bright binder strand turning around the body, thinning as it passes behind.
  fx.ribbon({
    name: 'rope', segments: 64, width: g * 0.32, taper: s => 0.2 + 0.8 * (0.5 + 0.5 * Math.cos(TAU * twists * s + twistPhase)) ** 1.5,
    close, alpha: 1, color: ['accent', 'core', 'accent'], glow: 0.22,
    path: (s, u) => {
      const fr = frameAt(s, u);
      const ang = TAU * twists * s + twistPhase;
      const r = bodyHalf(s) * 0.58;
      return [
        fr.p[0] + (Math.cos(ang) * fr.b[0] + Math.sin(ang) * fr.n[0]) * r,
        fr.p[1] + (Math.cos(ang) * fr.b[1] + Math.sin(ang) * fr.n[1]) * r,
        fr.p[2] + (Math.cos(ang) * fr.b[2] + Math.sin(ang) * fr.n[2]) * r,
      ];
    },
  });

  // Lashing around the tie at the origin.
  const lashSpan = Math.min(0.06, 1.2 * g / L);
  fx.ribbon({
    name: 'rope', segments: 14, width: g * 0.56, close, alpha: 1, glow: 0.2,
    color: ['primary', 'secondary', 'accent'], taper: v => 0.66 + 0.34 * Math.sin(Math.PI * v) ** 0.5,
    path: (v, u) => {
      const s = clamp01(0.012 + lashSpan * v);
      const fr = frameAt(s, u);
      const ang = TAU * 2 * v;
      const r = bodyHalf(s) * 1.03 + g * 0.015;
      return [
        fr.p[0] + (Math.cos(ang) * fr.b[0] + Math.sin(ang) * fr.n[0]) * r,
        fr.p[1] + (Math.cos(ang) * fr.b[1] + Math.sin(ang) * fr.n[1]) * r,
        fr.p[2] + (Math.cos(ang) * fr.b[2] + Math.sin(ang) * fr.n[2]) * r,
      ];
    },
  });

  // Each knot: a tight bight loop hugging the bulge, then a collar wound around the swollen body.
  const knotSpan = Math.min(0.09, 1.1 * g / L);
  for (const sk of knotAt) {
    const sL = clamp01(sk - knotSpan * 0.5);
    fx.ribbon({
      name: 'knots', segments: 30, width: g * 0.42, close, alpha: 1, glow: 0.14,
      color: 'accent',
      taper: v => 0.7 + 0.3 * Math.sin(Math.PI * clamp01(v)) ** 0.35,
      path: (v, u) => {
        if (v <= 0.42) {
          const a = TAU * (v / 0.42);
          const fr = frameAt(sL, u);
          const surf = bodyHalf(sL) * 0.95;
          const rl = bodyHalf(sL) * 0.85;
          const along = rl * 0.9 * Math.sin(a);
          const lat = surf + rl * 0.75 * (1 - Math.cos(a));
          const dep = rl * 0.4 * Math.sin(a);
          return [
            fr.p[0] + fr.t[0] * along + fr.b[0] * lat + fr.n[0] * dep,
            fr.p[1] + fr.t[1] * along + fr.b[1] * lat + fr.n[1] * dep,
            fr.p[2] + fr.t[2] * along + fr.b[2] * lat + fr.n[2] * dep,
          ];
        }
        const w = (v - 0.42) / 0.58;
        const s = clamp01(sL + knotSpan * w);
        const fr = frameAt(s, u);
        const ang = TAU * 2 * w;
        const r = bodyHalf(s) * 1.02 + g * 0.01;
        return [
          fr.p[0] + (Math.cos(ang) * fr.b[0] + Math.sin(ang) * fr.n[0]) * r,
          fr.p[1] + (Math.cos(ang) * fr.b[1] + Math.sin(ang) * fr.n[1]) * r,
          fr.p[2] + (Math.cos(ang) * fr.b[2] + Math.sin(ang) * fr.n[2]) * r,
        ];
      },
    });
  }

  // Whipping bound around the rope just before its cut end.
  const whipSpan = Math.min(0.08, 1.2 * g / L);
  fx.ribbon({
    name: 'rope', segments: 12, width: g * 0.46, close, alpha: 1, glow: 0.2,
    color: ['accent', 'primary', 'accent'], taper: () => 1,
    path: (v, u) => {
      const s = clamp01(0.94 + whipSpan * v);
      const fr = frameAt(s, u);
      const ang = TAU * 2.1 * v;
      const r = bodyHalf(s) * 1.02 + g * 0.012;
      return [
        fr.p[0] + (Math.cos(ang) * fr.b[0] + Math.sin(ang) * fr.n[0]) * r,
        fr.p[1] + (Math.cos(ang) * fr.b[1] + Math.sin(ang) * fr.n[1]) * r,
        fr.p[2] + (Math.cos(ang) * fr.b[2] + Math.sin(ang) * fr.n[2]) * r,
      ];
    },
  });

  // Frayed fibres whipping past the cut end, fanned in height and depth.
  for (let j = 0; j < 3; j += 1) {
    const side = j - 1;
    const s0 = 0.93 + 0.02 * j;
    const fanUp = side * 0.34;
    const fanDepth = side === 0 ? 0.22 : -0.3 * side;
    const len = fray * (0.86 + 0.1 * (j + 1));
    const ph = twistPhase + j * 1.7;
    fx.ribbon({
      name: 'fray', segments: 7, width: g * 0.42, close, alpha: 1, glow: 0.22,
      color: j === 1 ? ['primary', 'accent', 'primary'] : ['secondary', 'accent', 'primary'],
      taper: v => (1 - 0.84 * v) * (0.68 + 0.32 * Math.sin(Math.PI * clamp01(v * 0.9 + 0.1))),
      path: (v, u) => {
        const start = point(s0, u);
        const fr = frameAt(1, u);
        const t = TAU * u;
        const along = len * v;
        const whip = 0.26 * len * v * v * Math.sin(TAU * 1.45 * v - 5 * t + ph) * (fx.reduced ? 0.35 : 1);
        const lat = fanUp * along + whip;
        const dep = fanDepth * along + 0.45 * whip;
        return [
          start[0] + fr.t[0] * along + fr.b[0] * lat + fr.n[0] * dep,
          start[1] + fr.t[1] * along + fr.b[1] * lat + fr.n[1] * dep,
          start[2] + fr.t[2] * along + fr.b[2] * lat + fr.n[2] * dep,
        ];
      },
    });
  }

  fx.sound('wind', { loop: true, volume: 0.2 });
}

export default defineEffect({
  id: 'wind.knotted-rope-ripple',
  title: 'Knotted rope rippling in wind',
  category: 'wind',
  use: 'Anchor the tie at the origin on a post, mast or rail so the knotted rope streams downwind along +x with its knots and frayed end rippling in the gust.',
  find: {
    en: ['knotted rope rippling in wind', 'rope with knots blown by the wind', 'windblown knotted cord rippling', 'tied knots shivering in a gust', 'frayed rope whipping in the breeze', 'rippling knotted rope'],
    zh: ['风中起伏的打结绳索', '随风抖动的绳结', '风中飘动的打结绳子', '绳索打结在风中起伏', '风吹打着结的麻绳'],
  },
  events: ['weather.storm'],
  timing: 'loop',
  duration: PERIOD,
  release: 0.48,
  kind: 'cord',
  objects: [],
  center: [1.95, -0.4],
  extent: 2.3,
  extentMax: 4.4,
  params: {
    length: { default: 3.8, min: 2.4, max: 5.4, about: 'Reach of the rope from its tie to the free end in units.' },
    gauge: { default: 0.27, min: 0.16, max: 0.38, about: 'Diameter of the rope body in units.' },
    knots: { default: 3, min: 2, max: 5, about: 'Number of knots tied along the rope.' },
    knotSize: { default: 1, min: 0.65, max: 1.45, about: 'Bulk of each knot bulge and its loop.' },
    ripple: { default: 0.62, min: 0.28, max: 1.05, about: 'Height of the ripples rolling along the rope in units.' },
    waves: { default: 1.5, min: 0.8, max: 2.3, about: 'Ripple crests along the rope and so how fast they run.' },
    depth: { default: 0.75, min: 0.3, max: 1.25, about: 'How far the rope swings sideways in depth in units.' },
    twists: { default: 9, min: 5, max: 14, about: 'Turns of the bright binder strand around the rope.' },
    fray: { default: 0.34, min: 0.16, max: 0.58, about: 'Length of the loose fibres beyond the whipping in units.' },
    motes: { default: 12, min: 3, max: 24, about: 'Wind-blown motes drifting past the rope per second.' },
  },
  variants: {
    gale: { about: 'A hard gust pulls the rope out straight and races tight waves through every knot while dust flies past.', colors: ['#ffd166', '#e96d3a', '#7a3b2e'], params: { ripple: 0.95, waves: 2, depth: 1.1, twists: 12, fray: 0.5, motes: 22 } },
    hawser: { about: 'A thick heavy hawser with chunky knots rolls in a slow deep swell with very little dust.', params: { gauge: 0.36, ripple: 0.48, waves: 1.05, depth: 0.5, knots: 3, knotSize: 1.3, fray: 0.24, twists: 6, motes: 6 } },
    manyKnots: { about: 'Five tight knots bunch along a thin quick rope that snaps sharply in a stiff breeze.', params: { knots: 5, knotSize: 0.8, gauge: 0.18, length: 4.8, ripple: 0.85, waves: 2.05, depth: 0.95, twists: 13, fray: 0.46, motes: 18 } },
    quiet: { about: 'A short rope hangs in a gentle slow ripple with its knots still and almost no dust in the air.', speed: 0.72, params: { length: 2.8, ripple: 0.32, waves: 0.85, depth: 0.36, knots: 2, knotSize: 0.85, motes: 3, fray: 0.2, twists: 7 } },
  },
  build,
  reduced: build,
});
