import { defineEffect, ease, fall, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { swellingFilm } from '../../shapes/bubble-cluster-inflation.ts';

type Params = 'count' | 'size' | 'spread' | 'sequence' | 'inflate' | 'bob' | 'rim' | 'shine' | 'sparkles' | 'drops';

// The bubble shape's circle is 0.76 of its quad half-size.
const BODY = 0.76;
// Shares of the play at which the bubbles start and finish popping.
const POP_START = 0.78;
const POP_SPREAD = 0.06;
const POP_LEN = 0.10;
const ROLES = ['primary', 'secondary', 'accent'] as const;

const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);

/** Springy swell: zero at g = 0, a small overshoot, settled to one at g = 1. */
const swell = (g: number): number => (g <= 0 ? 0 : g >= 1 ? 1 : 1 - Math.exp(-5 * g) * Math.cos(6 * g));

/** Puff and collapse: one until p starts, a brief swell, then gone at p = 1. */
const burst = (p: number): number => {
  if (p <= 0) return 1;
  if (p >= 1) return 0;
  if (p < 0.22) return 1 + 0.16 * (p / 0.22);
  const k = (p - 0.22) / 0.78;
  return 1.16 * (1 - k) * (1 - k);
};

interface Bubble {
  x: number;
  y: number;
  r: number;
  start: number;
  popAt: number;
  phase: number;
  drift: number;
}

function make(fx: Fx<Params>, calm: boolean): void {
  const { count, size, spread, sequence, inflate, bob, rim, shine, sparkles, drops } = fx.p as Record<Params, number>;
  const D = fx.duration;
  const k = Math.sqrt(fx.intensity);
  const n = Math.max(3, Math.min(10, Math.round(count * k)));
  const turn = fx.rand.range(0, TAU);
  const motion = calm ? 0.22 : 1;
  const step = n > 1 ? sequence / (n - 1) : 0;

  // Golden-angle spiral around the effect centre, biggest bubbles first so smaller ones sit in front.
  const bubbles: Bubble[] = [];
  for (let i = 0; i < n; i += 1) {
    const angle = turn + i * 2.399963229728653 + fx.rand.range(-0.12, 0.12);
    const reach = spread * Math.sqrt((i + 0.4) / n);
    bubbles.push({
      x: reach * Math.cos(angle) * 1.06 + fx.rand.range(-0.04, 0.04) * spread,
      y: reach * Math.sin(angle) * 0.88 + fx.rand.range(-0.04, 0.04) * spread,
      r: size * k * (0.6 + 0.4 * (1 - i / n)) * fx.rand.range(0.84, 1.08),
      start: i * step,
      popAt: D * (POP_START + POP_SPREAD * (i / Math.max(1, n - 1))),
      phase: fx.rand.range(0, TAU),
      drift: fx.rand.range(-0.25, 0.25) * bob * k * motion,
    });
  }

  const wiggle = calm ? 0 : 0.055;
  for (let i = 0; i < n; i += 1) {
    const b = bubbles[i]!;
    const grow = (u: number): number => swell(clamp01((u * D - b.start) / inflate));
    const pulse = (u: number): number => {
      const age = u * D - b.start;
      return age > 0 ? Math.exp(-2.4 * age) * Math.sin(8.6 * age) : 0;
    };
    const radius = (u: number): number => {
      const time = u * D;
      const p = clamp01((time - b.popAt) / (POP_LEN * D));
      return (b.r / BODY) * swell(clamp01((time - b.start) / inflate)) * burst(p);
    };
    const pos = (u: number): [number, number] => {
      const time = u * D;
      const after = grow(u);
      return [
        b.x + b.drift * after + Math.sin(time * 2.1 + b.phase * 1.7) * bob * k * motion * 0.5 * after,
        b.y + Math.sin(time * 2.9 + b.phase) * bob * k * motion * after,
      ];
    };
    fx.shape(swellingFilm, {
      name: 'bubbles',
      dur: D,
      pos,
      size: [u => radius(u) * (1 + wiggle * pulse(u)), u => radius(u) * (1 - wiggle * pulse(u))],
      color: ROLES[i % 3]!,
      color2: ROLES[(i + 1) % 3]!,
      color3: ROLES[(i + 2) % 3]!,
      glow: 0.32,
      p: {
        rim: u => rim * (1.24 - 0.24 * grow(u)),
        shine: u => shine * (1 + 0.4 * grow(u) * (1 - grow(u))),
      },
    });
    fx.sound('bubble', { at: b.start, pitch: 0.82 + 0.45 * (i / Math.max(1, n - 1)), volume: 0.2 });
  }

  if (sparkles > 0) {
    fx.sprites({
      name: 'sparkles',
      at: 0,
      sprite: 'flare',
      count: sparkles,
      emit: Math.min(sequence + inflate, D * 0.66),
      life: [0.42, 0.78],
      from: { shape: 'disc', r: (spread * 0.92 + size * 0.35) * k },
      dir: Math.PI / 2,
      spread: 1.15,
      speed: [0.12 * k, 0.5 * k],
      gravity: -0.8 * k,
      drag: 0.45,
      wobble: { amp: 0.055 * k, freq: 2.6 },
      size: [0.068 * k, 0.125 * k],
      sizeOver: fall(0.18, ease.out),
      alphaOver: fall(0.42, ease.out),
      color: ['core', 'accent', 'primary'],
      glow: 0.85,
    });
  }

  if (drops > 0) {
    fx.sprites({
      name: 'drops',
      at: D * (POP_START + 0.02),
      sprite: 'drop',
      count: drops,
      emit: D * POP_SPREAD * 1.2,
      life: [0.14, 0.22],
      from: { shape: 'disc', r: (spread * 0.85 + size * 0.3) * k },
      speed: [0.3 * k, 1.1 * k],
      gravity: 3.4 * k,
      drag: 0.9,
      size: [0.05 * k, 0.09 * k],
      sizeOver: fall(0.1, ease.out),
      alphaOver: fall(0.25, ease.out),
      color: ['core', 'secondary', 'accent'],
      glow: 0.45,
    });
  }

  fx.sound('pop', { at: D * POP_START, pitch: 1.12, volume: 0.3 });
}

export default defineEffect({
  id: 'water.inflating-bubble-cluster',
  title: 'Inflating bubble cluster',
  category: 'water',
  use: 'Play at the centre of a puddle, potion or spell mark as a cluster of bubbles swells up one bubble at a time and then pops.',
  find: {
    en: ['cluster of bubbles inflating sequentially', 'bubbles swelling one at a time', 'bubble cluster growing', 'soap bubbles inflating in turn', 'sequential bubble inflation'],
    zh: ['气泡依次膨胀', '成群气泡依次鼓起', '气泡逐个膨胀', '泡泡连续变大'],
  },
  events: ['water.splash', 'spawn'],
  timing: 'once',
  duration: 2.4,
  extent: 1.85,
  extentMax: 2.8,
  kind: 'bubbles',
  objects: [],
  elemental: true,
  params: {
    count: { default: 6, min: 3, max: 10, about: 'Number of bubbles in the cluster.' },
    size: { default: 0.62, min: 0.4, max: 0.86, about: 'Radius of the largest bubble in units.' },
    spread: { default: 1.05, min: 0.62, max: 1.5, about: 'How far the bubbles are spaced around the cluster centre.' },
    sequence: { default: 1, min: 0.45, max: 1.25, about: 'Seconds from the first bubble starting to swell to the last one starting.' },
    inflate: { default: 0.42, min: 0.22, max: 0.55, about: 'Seconds one bubble takes to swell to full size.' },
    bob: { default: 0.055, min: 0, max: 0.13, about: 'How far each bubble drifts up and down after it swells; 0 holds it still.' },
    rim: { default: 0.065, min: 0.04, max: 0.1, about: 'Thickness of the bright rim as a share of a bubble radius.' },
    shine: { default: 1, min: 0.55, max: 1.5, about: 'Size of the curved window highlight and catchlight.' },
    sparkles: { default: 16, min: 0, max: 30, about: 'Number of glints released as the bubbles swell; 0 for none.' },
    drops: { default: 12, min: 0, max: 24, about: 'Number of droplets thrown off when the bubbles pop; 0 for none.' },
  },
  variants: {
    foam: {
      about: 'A dense mound of small bubbles that swells in a quick ripple and pops together.',
      params: { count: 10, size: 0.46, spread: 1.15, sequence: 0.7, inflate: 0.32, rim: 0.075, bob: 0.03, sparkles: 18, drops: 14 },
    },
    crown: {
      about: 'A slow ring of big glossy bubbles that swell in turn and bob like a crown.',
      params: { count: 4, size: 0.82, spread: 1.25, sequence: 1.15, inflate: 0.52, bob: 0.11, shine: 1.35, rim: 0.055, sparkles: 10, drops: 8 },
    },
    tiny: {
      about: 'A small quick cluster of bubbles swelling one after another for a subtle prop or interface cue.',
      params: { count: 5, size: 0.46, spread: 0.7, sequence: 0.8, inflate: 0.28, bob: 0.03, rim: 0.09, sparkles: 10, drops: 8 },
      scale: 0.95,
    },
    iridescent: {
      about: 'Vivid rainbow-toned soap bubbles with large bright window reflections and lively bobbing.',
      colors: ['#ff5fa2', '#7c5cff', '#5ff2ff'],
      params: { shine: 1.45, rim: 0.085, bob: 0.08, sparkles: 22 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
