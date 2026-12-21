import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { feltRipple, woolSteam, woolSweater, woodTable } from '../../shapes/wool-sweater-shrink.ts';

type Param = 'size' | 'width' | 'shrink' | 'felt' | 'stitch' | 'wrinkleFreq' | 'fuzz' | 'rise' | 'steam' | 'waveReach' | 'shrinkTime';

// Seconds: the contraction finishes by about 1.8 s, holds the shrunken sweater, then the scene pulls away at the end.
const DURATION = 3.2;
const EXIT_START = 2.74;
const EXIT_SPAN = 0.34;
const TABLE_ASPECT = 0.70;
const FUZZ_LIFE_MAX = 0.78;

/**
 * Shared builder for the full and reduced-motion builds. `calm` keeps the contraction gentle and steady,
 * cuts the lifted wool fibres, holds one broad ripple and settles the steam so the row reads without frantic motion.
 */
function make(fx: Fx<Param>, calm: boolean): void {
  const { size, width, shrink, felt, stitch, wrinkleFreq, fuzz, rise, steam, waveReach, shrinkTime } = fx.p as Record<Param, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const S = size * k;
  const W = width * k;
  const tableH = W * TABLE_ASPECT;
  const angle = fx.rand.range(-0.10, 0.10);
  const seed = fx.rand.next();
  const tableSeed = fx.rand.next();
  const grain = fx.rand.range(0.8, 1.25);

  // Everything solid shrinks to nothing in the last moments, so the play ends cleanly in every theme.
  const exitEnv = (u: number): number => 1 - ease.in(clamp01((u * DURATION - EXIT_START) / EXIT_SPAN));
  // How far the wool has contracted, easing in and settling as the felt tightens. Calm holds a steady gentle squeeze.
  const contract = (u: number): number => {
    const t = clamp01((u * DURATION - 0.05) / Math.max(0.2, shrinkTime));
    return ease.smooth(t);
  };
  const feltAt = (u: number): number => {
    const t = clamp01((u * DURATION - 0.10) / Math.max(0.2, shrinkTime * 0.95));
    return clamp01(felt * ease.smooth(t));
  };

  // ---- 1. Wooden tabletop lying on the ground plane: the surface the sweater rests on ----------------
  fx.shape(woodTable, {
    name: 'table',
    space: 'ground',
    size: [u => W * exitEnv(u), u => tableH * exitEnv(u)],
    color: 'secondary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.06 : 0,
    p: { grain, seed: tableSeed },
  });

  // ---- 2. Felt ripples spreading under the sweater across the table as the wool tightens (ground plane) ----
  const ringPaint = {
    space: 'ground' as const,
    size: [W, tableH] as [number, number],
    color: 'accent' as const,
    color2: 'primary' as const,
    glow: soft ? 0.26 : 0.04,
  };
  const rings = calm
    ? [{ at: 0.06, dur: shrinkTime }]
    : [
        { at: 0.05, dur: shrinkTime },
        { at: 0.05 + Math.min(shrinkTime * 0.3, 0.55), dur: Math.max(0.5, Math.min(shrinkTime * 0.82, EXIT_START - 0.10 - (0.05 + Math.min(shrinkTime * 0.3, 0.55)))) },
      ];
  for (let i = 0; i < rings.length; i += 1) {
    const r = rings[i] as { at: number; dur: number };
    fx.shape(feltRipple, {
      name: 'wave',
      ...ringPaint,
      at: r.at,
      dur: r.dur,
      p: {
        radius: u => 0.14 + (waveReach - 0.14) * ease.outCubic(u),
        width: u => (0.068 - 0.012 * i) * Math.pow(Math.max(0, Math.sin(Math.PI * clamp01(u))), 0.72),
        wobble: calm ? 0.35 : 0.8,
        bloom: 1,
        seed: (seed + 0.37 * i) % 1,
      },
    });
  }

  // ---- 3. Warm vapour lifting off the hot wool as an upright 3D volume, with its puff fallback, behind the knit --
  const steamAt = 0.10;
  const steamDur = Math.max(0.6, Math.min(shrinkTime + 0.75, EXIT_START - 0.06 - steamAt));
  const steamRise = 0.36 + 0.32 * rise;
  fx.volume({
    name: 'steam',
    material: 'steam',
    color: 'secondary',
    color2: 'primary',
    color3: 'core',
    fallback: woolSteam,
    at: steamAt,
    dur: steamDur,
    pos: u => [0.05 * Math.sin(TAU * u + seed * 6.0) * S, 0.66 * S + steamRise * (calm ? 0.55 : 1) * ease.out(u)],
    size: [
      u => S * (0.34 + 0.26 * steam) * (0.70 + 0.45 * ease.out(clamp01(u / 0.35))),
      u => S * (0.30 + 0.22 * steam) * (0.70 + 0.45 * ease.out(clamp01(u / 0.35))),
    ],
    thickness: 0.85,
    density: () => (steam > 0 ? 1 : 0),
    turbulence: calm ? 0.35 : 0.55 + 0.25 * wrinkleFreq,
    flow: 0.45 + 0.25 * rise,
    alpha: u => clamp01(steam * keys([0, 0], [0.14, 1], [0.68, 0.78], [1, 0])(u)),
    glow: soft ? 0.08 : 0.02,
    p: {
      rise: u => clamp01(u),
      puff: u => 0.75 + 0.45 * steam + 0.15 * ease.out(u),
      curl: 0.35 + 0.35 * rise,
      seed,
    },
  });

  // ---- 4. The wool sweater itself, lying on the table, shrinking and felting as heat sets it --------------
  fx.shape(woolSweater, {
    name: 'sweater',
    space: 'ground',
    size: u => 1.30 * S * exitEnv(u),
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.16 : 0.03,
    p: {
      tighten: contract,
      amount: shrink,
      felt: feltAt,
      stitch,
      wrinkle: wrinkleFreq,
      angle,
      seed,
    },
  });

  // ---- 5. Wool fibres lifting off the knit in 3D, drifting and curling above the table --------------------
  const emitAt = 0.14;
  const emitDur = Math.max(0.45, Math.min(shrinkTime * 0.8, EXIT_START - 0.10 - emitAt - FUZZ_LIFE_MAX));
  const fuzzScale = soft ? 1.0 : 0.9;
  fx.field({
    name: 'fuzz',
    sprite: 'mote',
    count: Math.max(1, Math.round(fuzz * 1.15 * fx.intensity * (calm ? 0.55 : 1))),
    emit: emitDur,
    at: emitAt,
    life: [0.42, FUZZ_LIFE_MAX],
    from: { shape: 'box', w: 1.45 * S, h: 1.0 * S, at: [0, 0.04] },
    from3d: { shape: 'box', w: 1.45 * S, h: 1.0 * S, d: 0.12, at: [0, 0, 0.09] },
    speed: [0.12 * k, 0.52 * k],
    drag: 1.0,
    gravity: -rise * 1.5 * k,
    gravityZ: -rise * 1.9 * k,
    flow: { strength: (calm ? 0.06 : 0.12) * k, scale: 0.62 * k, scroll: 0.8 },
    size: [0.05 * fuzzScale, 0.105 * fuzzScale],
    sizeOver: keys([0, 0.3], [0.2, 1], [0.68, 0.86], [1, 0]),
    alphaOver: keys([0, 0], [0.14, 1], [0.66, 0.82], [1, 0]),
    color: ['accent', 'core', 'primary'],
    glow: soft ? 0.5 : 0.35,
  });

  // ---- Sound: the wet hiss of hot vapour and the soft pull of contracting wool ---------------------------
  fx.sound('sweep', { at: 0.0, volume: calm ? 0.07 : 0.12, pitch: 0.82 });
  fx.sound('hiss', { at: 0.06, volume: calm ? 0.10 : 0.16, pitch: 1.15 });
}

export default defineEffect({
  id: 'ambient.wool-sweater-shrink',
  title: 'Wool sweater shrinking',
  category: 'ambient',
  use: 'Place on a tabletop when a washed wool sweater sits under heat and contracts into felted cloth, shedding warm fibres.',
  find: {
    en: ['wool sweater shrinking on table', 'sweater felting in hot wash', 'knitted pullover contracting', 'wool shrinks and tightens', 'felted sweater on a tabletop'],
    zh: ['羊毛衫在桌上缩水', '针织毛衣缩水', '羊毛毡化收缩', '热水洗后毛衣变小', '桌上的缩水毛衣'],
  },
  events: ['item.drop'],
  timing: 'once',
  duration: DURATION,
  center: [0, 0.16],
  extent: 1.8,
  extentMax: 2.35,
  kind: 'deform',
  objects: ['table', 'sweater'],
  params: {
    size: { default: 1, min: 0.8, max: 1.2, about: 'Scale of the knitted sweater on the table.' },
    width: { default: 1.78, min: 1.5, max: 2.05, about: 'Half-width of the wooden tabletop.' },
    shrink: { default: 0.42, min: 0.18, max: 0.62, about: 'How much of its size the wool sweater loses as it felts.' },
    felt: { default: 0.8, min: 0.25, max: 1, about: 'Strength of the tightening creases, fuzzy edge and matted surface.' },
    stitch: { default: 1, min: 0.6, max: 1.4, about: 'Knit gauge: how many stockinette stitches cross the sweater.' },
    wrinkleFreq: { default: 1, min: 0.5, max: 1.6, about: 'Density of the felted creases and bunched sleeve folds.' },
    fuzz: { default: 52, min: 14, max: 90, about: 'Wool fibres that lift off the knit as it shrinks.' },
    rise: { default: 0.55, min: 0.15, max: 1.1, about: 'Buoyancy of the drifting fibres and the lift of the vapour.' },
    steam: { default: 0.65, min: 0, max: 1, about: 'Thickness of the warm vapour rising off the wool; 0 for none.' },
    waveReach: { default: 0.84, min: 0.55, max: 0.9, about: 'How far the felt ripple spreads across the tabletop.' },
    shrinkTime: { default: 1.7, min: 1.0, max: 2.2, about: 'Seconds the sweater takes to contract fully.' },
  },
  variants: {
    hotWash: {
      about: 'A quick, deep hot wash that shrinks the wool hard under thick rising steam.',
      colors: ['#ff7a45', '#8f2d56', '#ffe08a', '#fff6e6'],
      speed: 1.05,
      params: { shrink: 0.62, shrinkTime: 1.0, felt: 1, steam: 1, fuzz: 38, rise: 0.85, waveReach: 0.9 },
    },
    deskMini: {
      about: 'A small sweater on a narrow side table that barely tightens, for cluttered desk scenes.',
      colors: ['#7dffc4', '#1d6b58', '#f2ffb0', '#ffffff'],
      params: { size: 0.8, width: 1.5, shrink: 0.2, shrinkTime: 2.2, felt: 0.45, fuzz: 20, steam: 0.2, waveReach: 0.6, rise: 0.35, stitch: 1.25 },
    },
    mothFuzzy: {
      about: 'A coarse dusty knit that sheds a thick cloud of fibres with barely any steam.',
      colors: ['#f0e6d2', '#7c6a58', '#e0a84a', '#fffaf0'],
      speed: 0.9,
      params: { fuzz: 90, rise: 1.05, felt: 1, stitch: 0.62, wrinkleFreq: 1.45, shrink: 0.36, steam: 0.08, waveReach: 0.7 },
    },
    wetClump: {
      about: 'Heavy damp wool whose matted fibres clump tight and lie pressed flat on the table with almost no fluff or vapour lifting off.',
      colors: ['#657786', '#27323c', '#a6bac6', '#eef5f8'],
      speed: 0.85,
      params: { shrink: 0.52, shrinkTime: 2.0, felt: 1, stitch: 0.72, wrinkleFreq: 1.6, fuzz: 14, rise: 0.15, steam: 0.05, waveReach: 0.6 },
    },
  },
  build: fx => make(fx, false),
  reduced: fx => make(fx, true),
});
