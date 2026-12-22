import { defineEffect, ease, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { cordFlame, lacedRing, mistVeil } from '../../shapes/cord-lacing.ts';

type P = 'rings' | 'radius' | 'braid' | 'thickness' | 'twists' | 'flame' | 'mist' | 'halo' | 'laceTime';
type Pt = [number, number];

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

function catmull(p0: Pt, p1: Pt, p2: Pt, p3: Pt, t: number): Pt {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2
      + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2
      + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

function lacing(fx: Fx<P>, calm: boolean) {
  const { rings, radius, braid, thickness, twists, flame, mist, halo, laceTime } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const D = fx.duration;
  const n = Math.max(2, Math.round(rings));
  const R = radius * k;
  const th = thickness * k;
  const T = R * 0.48;
  const Ro = R + T * 0.5;
  const quad = R * 1.6;
  const spacing = R * 3.05;
  const halfSpan = (n - 1) * 0.5 * spacing;
  const centers: Pt[] = [];
  for (let i = 0; i < n; i += 1) {
    const t = n > 1 ? (i - (n - 1) / 2) / ((n - 1) / 2) : 0;
    centers.push([(i - (n - 1) / 2) * spacing, R * (0.6 * (1 - t * t) - 0.2)]);
  }

  // The cord enters below the first ring, passes through every ring centre and loops over and under the gaps
  // between them in turn, then leaves below the last ring.
  const pts: Pt[] = [];
  const first = centers[0]!;
  const last = centers[n - 1]!;
  pts.push([first[0] - R * 1.55, first[1] - R * 0.55]);
  for (let i = 0; i < n - 1; i += 1) {
    const a = centers[i]!;
    const b = centers[i + 1]!;
    pts.push(a);
    const up = i % 2 === 0 ? 1 : -1;
    pts.push([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + up * R * 1.14]);
  }
  pts.push(last);
  pts.push([last[0] + R * 1.55, last[1] - R * 0.55]);

  const M = 180;
  const samples: Pt[] = [];
  const cum: number[] = [0];
  let total = 0;
  let prev: Pt = [0, 0];
  for (let i = 0; i <= M; i += 1) {
    const segs = pts.length - 1;
    const f = (i / M) * segs;
    const si = Math.min(segs - 1, Math.floor(f));
    const lt = f - si;
    const p0 = pts[Math.max(0, si - 1)]!;
    const p1 = pts[si]!;
    const p2 = pts[si + 1]!;
    const p3 = pts[Math.min(segs, si + 2)]!;
    const q = catmull(p0, p1, p2, p3, lt);
    samples.push(q);
    if (i > 0) {
      total += Math.hypot(q[0] - prev[0], q[1] - prev[1]);
      cum.push(total);
    }
    prev = q;
  }
  const cordAt = (s: number): Pt => {
    const target = clamp01(s) * total;
    let lo = 0;
    let hi = M;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (cum[mid]! <= target) lo = mid;
      else hi = mid;
    }
    const a = samples[lo]!;
    const b = samples[hi]!;
    const seg = cum[hi]! - cum[lo]!;
    const f = seg > 1e-9 ? (target - cum[lo]!) / seg : 0;
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
  };
  const normalAt = (s: number): Pt => {
    const e = 0.006;
    const a = cordAt(Math.max(0, s - e));
    const b = cordAt(Math.min(1, s + e));
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1;
    return [-dy / len, dx / len];
  };

  const phaseA = fx.rand.next() * TAU;
  const phaseB = fx.rand.next() * TAU;
  const vanishStart = D - 0.62;
  const vanish = (u: number) => 1 - ease.inOut(clamp01((u * D - vanishStart) / 0.48));
  const lag = calm ? 0.02 : 0.1;
  const popDur = calm ? 0.48 : 0.32;
  const ringScale = (i: number) => (u: number) => {
    const pop = ease.outCubic(clamp01((u * D - (0.06 + i * lag)) / popDur));
    return pop * vanish(u);
  };

  // Mist halo behind everything: a soft cloud bank that breathes in two slow pulses.
  const haloGrow = 0.6 + 0.4 * halo;
  const haloW = (halfSpan + Ro * 1.15) * haloGrow * k;
  const haloH = (R * 1.55 + 0.22 * k) * haloGrow;
  const haloIn = (u: number) => ease.outCubic(clamp01((u * D) / 0.45));
  const pulseAmp = calm ? 0.035 : 0.09;
  const pulseN = calm ? 1 : 2;
  const haloPulse = (u: number) => 1 + pulseAmp * Math.sin(u * TAU * pulseN);
  fx.shape(mistVeil, {
    name: 'halo', dur: D, glow: 0.3,
    pos: [0, R * 0.25],
    size: [u => haloW * haloIn(u) * vanish(u) * haloPulse(u), u => haloH * haloIn(u) * vanish(u) * haloPulse(u)],
    color: 'accent', color2: 'accent', color3: 'core', alpha: 1,
    p: { phase: phaseA, drift: u => phaseA * 0.4 + u * 1.7, puff: 1 },
  });

  // Low mist bank drifting up and across the rings, some puffs small and some broad.
  fx.sprites({
    name: 'mist', at: 0.04, emit: 1.3, count: Math.round(12 * mist * fx.intensity * (calm ? 0.6 : 1)),
    sprite: 'puff',
    from: { shape: 'box', w: halfSpan * 1.9 + Ro * 1.3, h: R * 1.1, at: [0, R * 0.15] },
    dir: Math.PI / 2, spread: 1.5, speed: calm ? [0.04, 0.14] : [0.07, 0.28],
    gravity: -0.3, drag: 1.0, wobble: { amp: 0.06, freq: 1.3 },
    life: [0.9, 1.3], size: [0.12 * mist, 0.3 * mist], sizeOver: u => 0.72 + 0.42 * u,
    aspect: [1.1, 1.6], rot: [0, TAU], spin: [-0.35, 0.35],
    color: ['accent', 'secondary'], alphaOver: u => Math.sin(Math.PI * clamp01(u)) ** 0.8, glow: 0.2,
  });

  // Cord: a twisted base strand with two braided plies, threaded from the first ring to the last.
  const laceAt = calm ? 0.2 : 0.26;
  const laceDur = Math.max(0.5, laceTime * (calm ? 1.05 : 1));
  const cordHead = (u: number) => ease.inOut(clamp01((u * D - laceAt) / laceDur));
  const grow = (u: number) => smooth(0, 0.14, u * D - laceAt);
  const twistN = Math.max(1, Math.round(twists * 0.62));
  const cordWidth = (u: number) => th * grow(u) * vanish(u);
  const taperCord = (q: number) => 0.82 + 0.18 * Math.sin(Math.PI * q);
  fx.ribbon({
    name: 'cord', dur: D, segments: 140, glow: 0.15,
    path: s => cordAt(s), head: cordHead, tail: () => 0,
    width: u => cordWidth(u) * 0.95, taper: taperCord, color: ['secondary', 'primary', 'accent'], alpha: vanish,
  });
  for (const [side, color] of [[1, 'primary'], [-1, 'core']] as const) {
    fx.ribbon({
      name: 'cord', dur: D, segments: 140, glow: 0.32,
      path: s => {
        const p = cordAt(s);
        const nrm = normalAt(s);
        const amp = th * 0.35 * Math.sin(s * twistN * TAU + phaseB + (side > 0 ? 0 : Math.PI));
        return [p[0] + nrm[0] * amp, p[1] + nrm[1] * amp];
      },
      head: cordHead, tail: () => 0,
      width: u => cordWidth(u) * 0.45, taper: (q: number) => 0.8 + 0.2 * Math.sin(Math.PI * q),
      color, alpha: vanish,
    });
  }

  // One braided ring after another; the cord sits behind them and shows through each hole.
  const ringTwists = Math.max(3, Math.round(twists * 0.9));
  for (let i = 0; i < n; i += 1) {
    const c = centers[i]!;
    const sc = ringScale(i);
    fx.shape(lacedRing, {
      name: 'rings', dur: D, glow: 0.14,
      pos: c, size: u => quad * sc(u),
      color: 'primary', color2: 'secondary', color3: 'core', alpha: 1,
      p: { radius: 0.625, width: 0.3, braid: clamp01(braid), twists: ringTwists, bloom: 1 },
    });
  }

  // Bright bead riding the head of the cord as it threads each ring.
  fx.shape(disc, {
    name: 'cord', dur: D, glow: 0.62,
    pos: u => cordAt(cordHead(u)),
    size: u => th * 1.3 * grow(u) * vanish(u),
    color: 'accent', color2: 'core', alpha: 1,
    p: { radius: 0.68, hole: -0.1, bloom: 1 },
  });

  // A curling flame wisp rises from the crown of every ring, leaning with the arc of the row.
  const flickSpeed = calm ? 2.0 : 7.6;
  for (let i = 0; i < n; i += 1) {
    const c = centers[i]!;
    const sc = ringScale(i);
    const lean = (halfSpan > 1e-4 ? c[0] / halfSpan : 0) * 0.28 + (fx.rand.next() - 0.5) * 0.3;
    const ph = fx.rand.next() * TAU;
    const hBase = R * 1.55 * flame * (0.78 + 0.44 * fx.rand.next());
    const wBase = R * (0.5 + 0.24 * flame) * (0.9 + 0.22 * fx.rand.next());
    const curl = 0.32 + 0.3 * fx.rand.next();
    const dirX = Math.sin(lean);
    const dirY = Math.cos(lean);
    const flick = (u: number) => calm
      ? 0.94 + 0.06 * Math.sin(ph + u * D * 1.6)
      : 0.84 + 0.18 * Math.sin(ph + u * D * 9.0) * (0.65 + 0.35 * Math.sin(u * D * 13 + ph * 2));
    fx.shape(cordFlame, {
      name: 'flames', dur: D, glow: 0.32,
      pos: u => {
        const rs = sc(u);
        const hh = hBase * rs * flick(u);
        return [c[0] + dirX * (Ro * 0.9 * rs + hh * 0.78), c[1] + dirY * (Ro * 0.9 * rs + hh * 0.78)];
      },
      size: [u => wBase * sc(u), u => hBase * sc(u) * flick(u)],
      rot: -lean,
      color: 'accent', color2: 'core', color3: 'secondary', alpha: 1,
      p: { curl, width: 0.66, phase: u => ph + u * D * flickSpeed },
    });
  }

  // Small motes of dew lit in the mist.
  fx.sprites({
    name: 'motes', at: 0.1, emit: 1.28, count: Math.round((calm ? 9 : 20) * fx.intensity),
    sprite: 'mote',
    from: { shape: 'box', w: halfSpan * 1.8 + Ro * 1.2, h: R * 1.1, at: [0, R * 0.35] },
    dir: Math.PI / 2, spread: 1.8, speed: calm ? [0.08, 0.2] : [0.12, 0.42],
    gravity: -0.5, drag: 0.55, wobble: { amp: 0.09, freq: 2.2 },
    life: [0.7, 1.12], size: [0.028, 0.062],
    sizeOver: u => Math.pow(Math.sin(Math.PI * clamp01(u)), 0.6),
    color: ['core', 'accent', 'primary'], alphaOver: u => Math.sin(Math.PI * clamp01(u)) ** 0.8, glow: 0.8,
  });

  fx.sound('wind', { at: 0.04, volume: 0.2, pitch: 0.9 });
  fx.sound('sweep', { at: laceAt, volume: 0.4, pitch: calm ? 0.95 : 1.18 });
  fx.sound('chime', { at: laceAt + laceDur * 0.86, volume: 0.16, pitch: 1.35 });
}

export default defineEffect({
  id: 'ambient.misty-cord-lacing-rings',
  title: 'Misty cord lacing rings',
  category: 'ambient',
  use: 'Place across a row of eyelets or a wreath when a cord threads through several rings one by one in drifting mist.',
  find: {
    en: ['misty cord lacing rings', 'cord threading through rings', 'lace a cord through a row of rings', 'misty braided rings and cord', 'rope lacing rings in fog'],
    zh: ['雾气中绳索穿环', '绳索穿过多个环', '薄雾编绳环', '绳结穿环', '雾中成排绳环'],
  },
  events: ['ui.confirm'],
  timing: 'once',
  duration: 2.8,
  extent: 2.85,
  extentMax: 5.6,
  kind: 'cord',
  objects: ['rings'],
  params: {
    rings: { default: 4, min: 3, max: 5, about: 'Number of rings the cord is laced through.' },
    radius: { default: 0.42, min: 0.3, max: 0.54, about: 'Radius of each ring in world units.' },
    braid: { default: 0.65, min: 0, max: 1, about: 'Depth of the plaited braid on the rings; 0 leaves a smooth ring.' },
    thickness: { default: 0.16, min: 0.09, max: 0.22, about: 'Diameter of the lacing cord.' },
    twists: { default: 16, min: 6, max: 26, about: 'Twists of the cord plies and crossings of the ring braid.' },
    flame: { default: 0.32, min: 0.12, max: 1, about: 'Height of the curling flame wisps on the rings; low is faint vapour.' },
    mist: { default: 1, min: 0.45, max: 1.5, about: 'Amount and size of the drifting mist puffs.' },
    halo: { default: 1, min: 0.6, max: 1.35, about: 'Reach of the pulsing mist halo behind the rings.' },
    laceTime: { default: 1.15, min: 0.65, max: 1.75, about: 'Seconds for the cord to thread through every ring.' },
  },
  variants: {
    strawFire: {
      about: 'Braided straw rings catch fire as the golden cord ignites, throwing tall orange flames and embers.',
      colors: ['#f3c64d', '#8f4f1f', '#ff7a1c', '#fff4c0'],
      params: { braid: 1, twists: 22, flame: 1, mist: 0.72, halo: 1.05, radius: 0.44 },
      parts: {
        mist: { colors: ['#8d7a5c', '#5d4a36', '#cbb994'] },
        halo: { colors: ['#ff8a2e', '#fff3b0'], opacity: 0.85 },
      },
      speed: 1.08,
    },
    heavyRope: {
      about: 'A heavy crimson rope with a coarse braid laces broad rings in thin low mist.',
      colors: ['#d0563a', '#5b2230', '#f0a45a', '#ffe9c9'],
      params: { radius: 0.52, thickness: 0.17, braid: 0.92, twists: 8, flame: 0.2, mist: 0.58, halo: 0.9, laceTime: 1.45 },
      speed: 0.9,
    },
    thinSilk: {
      about: 'A fine pale cord threads a line of small rings wrapped in thick drifting mist.',
      colors: ['#a9f0ff', '#5f6bd6', '#ffb6e6', '#ffffff'],
      params: { radius: 0.32, thickness: 0.09, braid: 0.28, twists: 24, rings: 5, flame: 0.2, mist: 1.38, halo: 1.12, laceTime: 0.82 },
      speed: 1.25,
    },
    glowLace: {
      about: 'A bright glowing shoelace weaves through five small eyelet rings with no flames and barely any mist.',
      colors: ['#3cf0ff', '#0b5cff', '#b6ff5c', '#ffffff'],
      params: { rings: 5, radius: 0.37, braid: 0.3, thickness: 0.135, twists: 24, flame: 0.12, mist: 0.45, halo: 0.7, laceTime: 0.78 },
      parts: {
        flames: { off: true },
        mist: { colors: ['#7fe6ff', '#1f6fb4', '#d8f8ff'], opacity: 0.65, density: 0.5 },
        halo: { colors: ['#2fe8ff', '#ffffff'], opacity: 0.7 },
      },
      speed: 1.12,
      glow: 2.2,
    },
  },
  build(fx) { lacing(fx, false); },
  reduced(fx) { lacing(fx, true); },
});
