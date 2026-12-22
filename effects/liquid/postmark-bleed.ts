import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { postmarkBleed, postmarkRing, postmarkSpecks, postmarkWaves } from '../../shapes/postmark-bleed.ts';

type Params =
  | 'radius'
  | 'weight'
  | 'bleed'
  | 'wick'
  | 'ragged'
  | 'bars'
  | 'wave'
  | 'wear'
  | 'text'
  | 'specks'
  | 'spatter';

const DURATION = 2.7;

/** Local lathe profile of the hand stamp: rubber die, wooden block, stem and knob, in effect units at size 1. */
const STAMP_PROFILE: [number, number][] = [
  [0.90, 0.00], [0.96, 0.02], [0.96, 0.085], [0.84, 0.11],
  [0.80, 0.14], [0.80, 0.24], [0.56, 0.31], [0.28, 0.37],
  [0.13, 0.43], [0.13, 0.62], [0.21, 0.72], [0.25, 0.84],
  [0.20, 0.95], [0.08, 1.02], [0.00, 1.04],
];
const STAMP_SOLID = { kind: 'lathe' as const, profile: STAMP_PROFILE, segments: 16 };

function stamp(fx: Fx<Params>, calm: boolean): void {
  const { radius, weight, bleed, wick, ragged, bars, wave, wear, text, specks, spatter } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const R = radius * k;

  // The ring centre sits at 0.69 of the postmark quad and the stamp's die matches the printed ring's outer edge.
  const Rpm = R * 1.45;
  const Rb = R * 1.62;
  const Rs = R * 1.78;
  const stampR = R * 1.06;

  const ringSeed = fx.rand.range(0.6, 8.4);
  const waveSeed = fx.rand.range(0.6, 8.4);
  const bleedSeed = fx.rand.range(0.6, 8.4);
  const speckSeed = fx.rand.range(0.6, 8.4);
  const spin = fx.rand.range(-0.30, 0.30);

  // Press time, hold and lift for the solid stamp.
  const tp = calm ? 0.50 : 0.42;
  const hold = calm ? 0.16 : 0.12;
  const liftDur = calm ? 0.40 : 0.50;
  const Ts = tp + hold + liftDur;
  const h0 = calm ? 0.32 : 1.0;
  const h1 = calm ? 0.85 : 1.15;
  const stampHeight = (t: number): number => {
    if (t <= tp) return h0 * (1 - (t / tp) ** 2);
    if (t <= tp + hold) return 0;
    const v = clamp01((t - tp - hold) / liftDur);
    return h1 * v * v;
  };
  const pressU = tp / Ts;
  const squash = calm ? () => 1 : keys(
    [0, 1],
    [pressU, 1],
    [pressU + 0.022, 1.06],
    [pressU + 0.055, 0.96],
    [pressU + 0.10, 1],
    [1, 1],
  );
  const exitShrink = (t: number): number => 1 - ease.in(clamp01((t - (Ts - 0.18)) / 0.17));

  fx.mesh({
    name: 'stamp', geometry: STAMP_SOLID, at: 0, dur: Ts,
    size: (u) => stampR * squash(u) * exitShrink(u * Ts),
    pos: (u) => [0, 0, stampHeight(u * Ts)],
    variation: 0, color: 'secondary', color2: 'primary', color3: 'accent',
    rim: 0.55, emissive: 0.16, fallback: 'none',
  });

  // Every printed mark and stain starts as the die touches the paper.
  const D = DURATION - tp;
  const leave = (tG: number): number => 1 - ease.inOut(clamp01((tG - (D - 0.42)) / 0.36));
  const wickDur = 1.55 / Math.max(0.15, wick);
  const wickGrow = (tG: number): number => {
    const v = clamp01(tG / wickDur);
    if (calm) return ease.out(v);
    return 0.55 * ease.outCubic(clamp01(v / 0.45)) + 0.45 * ease.out(clamp01((v - 0.12) / 0.88));
  };
  const lineBleed = (tG: number): number => bleed * (0.72 + 0.28 * ease.out(clamp01(tG / Math.min(1.5, wickDur))));

  fx.shape(postmarkBleed, {
    name: 'bleed', at: tp, dur: D, space: 'ground',
    size: (u) => Rb * leave(u * D),
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: { grow: (u) => wickGrow(u * D), ragged, tide: 0.85, seed: bleedSeed },
  });

  const wvDelay = 0.05;
  const wvDur = D - wvDelay;
  fx.shape(postmarkWaves, {
    name: 'waves', at: tp + wvDelay, dur: wvDur, space: 'ground',
    pos: [R * 1.42, 0],
    size: [(u) => R * 0.58 * leave(wvDelay + u * wvDur), (u) => R * 1.15 * leave(wvDelay + u * wvDur)],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: {
      grow: (u) => ease.outCubic(clamp01((wvDelay + u * wvDur - 0.04) / (calm ? 0.50 : 0.34))),
      bars, wave, weight, wear, seed: waveSeed,
      bleed: (u) => lineBleed(wvDelay + u * wvDur),
    },
  });

  fx.shape(postmarkRing, {
    name: 'postmark', at: tp, dur: D, space: 'ground',
    size: (u) => Rpm * leave(u * D),
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: { weight, wear, text, seed: ringSeed, spin, bleed: (u) => lineBleed(u * D) },
  });

  fx.shape(postmarkSpecks, {
    name: 'specks', at: tp, dur: D, space: 'ground',
    size: (u) => Rs * leave(u * D),
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: {
      grow: (u) => clamp01((u * D - 0.03) / (calm ? 0.70 : 0.55)),
      count: specks, size: 1, bleed, seed: speckSeed,
    },
  });

  const dropCount = Math.max(0, Math.round(spatter * fx.intensity));
  fx.field({
    name: 'spatter', sprite: 'mote', at: tp + 0.06, emit: 0.05, space: 'ground',
    count: dropCount, life: [0.30, 0.55],
    from: { shape: 'disc', r: R * 0.42 },
    from3d: { shape: 'sphere', at: [0, 0, 0.05], r: R * 0.46 },
    tilt: 0.62, speed: [R * 2.2, R * 5.2], drag: 2.4, dragZ: 1.1, gravityZ: -6.5,
    size: [0.034 * k, 0.064 * k],
    sizeOver: keys([0, 0.55], [0.25, 1.15], [0.70, 0.85], [1, 0]),
    alphaOver: keys([0, 0.15], [0.20, 1], [0.75, 0.90], [1, 0]),
    color: ['accent', 'primary', 'secondary'], glow: 0.12,
  });

  fx.sound('click', { at: tp, pitch: 0.86, volume: 0.7 });
  fx.sound('hiss', { at: tp + 0.14, pitch: 1.45, volume: 0.1 });
}

export default defineEffect({
  id: 'liquid.postmark-bleed',
  title: 'Round postal stamp bleeding ink',
  category: 'liquid',
  use: 'Play on a letter, parcel or tabletop when a round postal cancellation stamp is pressed down and its printed rings and wavy bars bleed into the paper.',
  find: {
    en: [
      'round postal stamp bleeding ink',
      'postmark ink bleed',
      'cancellation postmark stamp',
      'round postal cancellation',
      'stamp ink wicking into paper',
      'wet postmark spreading',
    ],
    zh: ['圆形邮戳渗墨', '邮戳墨迹晕开', '圆形邮政印章渗墨', '邮戳墨水扩散', '圆邮戳盖章', '邮戳印迹晕染'],
  },
  events: ['item.drop'],
  timing: 'once',
  duration: DURATION,
  extent: 1.75,
  extentMax: 2.2,
  kind: 'creep',
  objects: ['stamp'],
  params: {
    radius: { default: 0.82, min: 0.58, max: 1.0, about: 'Radius of the printed cancellation ring in units.' },
    weight: { default: 1, min: 0.55, max: 1.5, about: 'Line weight of the printed rings and wavy bars.' },
    bleed: { default: 0.85, min: 0.2, max: 1.4, about: 'How far the printed ink feathers and wicks past its edges.' },
    wick: { default: 1, min: 0.55, max: 1.7, about: 'How fast the wet stain spreads outward from the stamp.' },
    ragged: { default: 0.55, min: 0.15, max: 1, about: 'How lumpy and finger-lobed the spreading stain edge is.' },
    bars: { default: 4, min: 2, max: 6, about: 'Number of wavy cancellation bars beside the ring.' },
    wave: { default: 0.9, min: 0.3, max: 1.5, about: 'How deep the wavy bars ripple.' },
    wear: { default: 0.26, min: 0.05, max: 0.7, about: 'How patchy and worn the rubber print is; high values leave broken ink.' },
    text: { default: 1, min: 0, max: 1, about: 'Amount of circular lettering ticks between the rings; 0 leaves plain rings.' },
    specks: { default: 6, min: 2, max: 8, about: 'Number of ink flecks flung around the mark onto the paper.' },
    spatter: { default: 12, min: 0, max: 28, about: 'Number of wet droplets flicked into the air; 0 for none.' },
  },
  variants: {
    bluePost: {
      about: 'Deep blue-black post office ink bleeds widely around a bold circular cancellation.',
      colors: ['#233a66', '#12203c', '#5d7fb4'],
      params: { bleed: 1.15, weight: 1.12, ragged: 0.6, wick: 1.15 },
    },
    overflow: {
      about: 'A heavily over-inked stamp splashes large droplets and lets the stain run far past the rings.',
      params: { bleed: 1.38, ragged: 0.92, wick: 1.45, spatter: 28, specks: 8, bars: 5, weight: 1.18 },
    },
    dryInk: {
      about: 'A dry, worn rubber stamp leaves broken rings and almost no bleed.',
      params: { wear: 0.66, bleed: 0.24, weight: 0.82, text: 0.55, spatter: 4, specks: 3, wick: 0.7 },
    },
    plainStamp: {
      about: 'Just the printed rings and wavy bars bleeding on the paper, with the solid stamp prop hidden.',
      parts: { stamp: { off: true } },
      params: { bleed: 0.95, text: 0.8 },
    },
  },
  build(fx) {
    stamp(fx, false);
  },
  reduced(fx) {
    stamp(fx, true);
  },
});
