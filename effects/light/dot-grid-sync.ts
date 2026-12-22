import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { dotGridSweep, dotGridWave, lampRingPools } from '../../shapes/dot-grid-sync.ts';

type Param = 'radius' | 'count' | 'dotSize' | 'lamps' | 'ringGap' | 'lampHeight' | 'sweeps' | 'blinks' | 'crest' | 'pool';

const LAMP_PROFILE: readonly (readonly [number, number])[] = [
  [0.16, 0], [0.2, 0.08], [0.26, 0.42], [0.22, 0.72], [0.12, 0.92], [0, 1],
];
const LAMP_SEGMENTS = 10;

function dots(fx: Fx<Param>, calm: boolean): void {
  const { radius, count, dotSize, lamps, ringGap, lampHeight, sweeps, blinks, crest, pool } =
    fx.p as Record<Param, number>;
  const gridN = Math.max(3, Math.round(count));
  const lampCount = Math.max(3, Math.round(lamps));
  const passes = Math.max(1, Math.round(sweeps));
  const beats = Math.max(1, Math.round(blinks));
  const ringR = radius * ringGap;
  // Per-play phase offset in diagonal shares; small enough that the wave rests off the grid at the loop seam.
  const salt = fx.rand.range(-1, 1) * 0.06;
  // Rest margin before and after each sweep, wider than the crest and glow so the seam is dark.
  const margin = crest + 0.2;
  const period = fx.duration;
  // Each sweep covers this share of its slot; the rest is a calm pause with only the dim dots.
  const duty = 0.7;
  // Share of a sweep slot at which the crest crosses the grid centre (the blink peaks there).
  const centreAt = (duty * (0.5 + margin)) / (1 + 2 * margin);

  // Diagonal wave position in diagonal shares (0 at one corner, 1 at the opposite corner).
  const wave = (u: number): number => {
    if (calm) return 0.5;
    const sp = (u * passes) % 1;
    if (sp >= duty) return 1.1 + margin;
    return -margin + (sp / duty) * (1 + 2 * margin) + salt;
  };
  // One shared blink waveform for the whole lamp ring: 0 off, 1 at the peak of each beat.
  const blinkAt = (u: number): number => {
    if (calm) return 0.55;
    const ph = (u * beats) % 1;
    const b = Math.max(0, 1 - Math.abs(ph - centreAt) / centreAt);
    return b * b * (3 - 2 * b);
  };

  // 1. Stationary floor dot grid: dots light one diagonal at a time as the wave crosses.
  fx.shape(dotGridWave, {
    name: 'grid',
    space: 'ground',
    size: radius,
    color: 'primary', color2: 'secondary', color3: 'core',
    glow: 0.25,
    p: { count: gridN, span: 0.88, dot: dotSize, wave, crest, salt },
    close: { size: keys([0, 1], [1, 0]) },
  });

  // 2. Diagonal light bar on the floor travelling with the same wave, kept inside the grid square.
  const sweepQuad = radius * 1.12;
  fx.shape(dotGridSweep, {
    name: 'sweep',
    space: 'ground',
    size: sweepQuad,
    color: 'accent', color2: 'core',
    glow: 0.35,
    p: {
      count: gridN,
      scale: sweepQuad / (radius * 0.88),
      wave,
      width: 0.6 * crest + 0.08,
      band: 0.026 + 0.05 * crest,
      edge: 0.76,
    },
    close: { size: keys([0, 1], [1, 0]) },
  });

  // 3. Floor pools under the ring lamps, flaring together in sync.
  const poolQuad = ringR * 1.4;
  fx.shape(lampRingPools, {
    name: 'pools',
    space: 'ground',
    size: poolQuad,
    color: 'accent', color2: 'secondary', color3: 'core',
    glow: 0.3,
    p: { lamps: lampCount, ring: ringR / poolQuad, blink: blinkAt, pool, line: 0.026, core: 0.32 },
    close: { size: keys([0, 1], [1, 0]) },
  });

  // 4. Solid lamp bulbs standing in a ring on the floor, swelling and settling together in sync.
  fx.mesh({
    name: 'lamps',
    geometry: { kind: 'lathe', profile: LAMP_PROFILE.map(([r, h]) => [r, h]), segments: LAMP_SEGMENTS },
    size: (u) => lampHeight * (0.52 + 0.48 * blinkAt(u)),
    count: lampCount,
    radius: ringR,
    variation: 0,
    rot: 0, spin: 0,
    color: 'primary', color2: 'secondary', color3: 'core',
    rim: 0.65, emissive: 0.5,
    fallback: 'none',
    close: { size: keys([0, 1], [1, 0]) },
  });

  // 5. A soft shared hum and one soft tick at each synchronized blink.
  fx.sound('hum', { loop: true, volume: 0.12 });
  for (let k = 0; k < beats; k++) {
    fx.sound('tick', { at: ((k + centreAt) / beats) * period, volume: 0.24, pitch: 1.12 });
  }
}

export default defineEffect({
  id: 'light.dot-grid-sync',
  title: 'Synchronized dot grid',
  category: 'light',
  use: 'Place this on a floor display when a stationary grid of dots pulses in a diagonal wave and its ring of lamps blink together.',
  find: {
    en: ['dot grid blinking in sync', 'synchronized dot grid', 'pulsing dot matrix floor', 'diagonal wave of blinking dots', 'ring of synced indicator lamps'],
    zh: ['同步闪烁点阵', '点阵网格同步闪烁', '对角波点阵脉冲', '同步灯环', '发光点阵地板'],
  },
  events: ['objective', 'ui.target'],
  timing: 'loop',
  duration: 2,
  release: 0.5,
  extent: 2.4,
  extentMax: 3.6,
  kind: 'wave',
  objects: [],
  elemental: true,
  params: {
    radius: { default: 1.5, min: 1, max: 1.9, about: 'Half-width of the dot grid floor in units.' },
    count: { default: 7, min: 3, max: 11, about: 'Dots along each side of the grid.' },
    dotSize: { default: 0.34, min: 0.2, max: 0.42, about: 'Radius of each dot relative to its cell.' },
    lamps: { default: 10, min: 5, max: 14, about: 'Lamps standing in the synchronized ring.' },
    ringGap: { default: 1.26, min: 1.08, max: 1.45, about: 'Radius of the lamp ring relative to the grid half-width.' },
    lampHeight: { default: 0.6, min: 0.3, max: 1, about: 'Height of each standing lamp bulb in units.' },
    sweeps: { default: 1, min: 1, max: 3, about: 'Diagonal wave sweeps across the grid per cycle.' },
    blinks: { default: 1, min: 1, max: 4, about: 'Synchronized blinks of the lamp ring per cycle.' },
    crest: { default: 0.24, min: 0.12, max: 0.36, about: 'Width of the lit diagonal band in grid diagonals.' },
    pool: { default: 0.8, min: 0.3, max: 1, about: 'Size of the floor light pool under each lamp.' },
  },
  variants: {
    amberAlert: {
      about: 'A warm amber console whose lamp ring double-blinks while a tight diagonal wave crosses the floor.',
      colors: ['#ffb347', '#a63a1e', '#fff2b0'],
      speed: 1.15,
      params: { lamps: 12, blinks: 2, crest: 0.13, dotSize: 0.34 },
    },
    frostSweep: {
      about: 'An icy blue wide grid with a broad slow diagonal sweep and small low lamps.',
      colors: ['#6fe6ff', '#2d4f9e', '#e6fbff'],
      speed: 0.8,
      params: { count: 9, radius: 1.7, crest: 0.26, pool: 1, lampHeight: 0.42, dotSize: 0.32 },
    },
    strobeMarch: {
      about: 'A fast hot magenta display marching three wave sweeps and three ring blinks per cycle.',
      colors: ['#ff4fd8', '#7a2fd0', '#fff0fb'],
      speed: 1.25,
      params: { sweeps: 3, blinks: 3, lamps: 14, lampHeight: 0.85, dotSize: 0.3 },
    },
    soloGrid: {
      about: 'Just the green blinking floor grid in a diagonal wave, with the lamp ring and its pools switched off.',
      colors: ['#7cff6b', '#1f7a4d', '#f0ffe6'],
      parts: { lamps: { off: true }, pools: { off: true } },
      params: { count: 9, radius: 1.75, dotSize: 0.3, crest: 0.2 },
    },
  },
  build: (fx) => dots(fx, false),
  reduced: (fx) => dots(fx, true),
});
