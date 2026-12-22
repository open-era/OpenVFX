import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { inkBead, stampSeal, wetStain, wickHalo, wovenCloth } from '../../shapes/cloth-stamp-wick.ts';

type Params =
  | 'clothSize'
  | 'spread'
  | 'wickSpeed'
  | 'fingers'
  | 'ragged'
  | 'weave'
  | 'tide'
  | 'stampSize'
  | 'beadSize'
  | 'spatter';

const DURATION = 2.6;
const TOUCH = 0.14;
const FALL = 0.14;
const FADE_START = 2.08;
const FADE_END = 2.5;
const STAIN_DUR = 2.5;

function wick(fx: Fx<Params>, calm: boolean): void {
  const { clothSize, spread, wickSpeed, fingers, ragged, weave, tide, stampSize, beadSize, spatter } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);

  const clothHalf = clothSize * k;
  const clothQuad = clothHalf / 0.8;
  const clothTilt = fx.rand.range(-0.04, 0.04);
  const grainCloth = fx.rand.range(0.5, 8.5);
  const stainSeed = fx.rand.range(1.0, 7.0) + 0.11;
  const stampSeed = fx.rand.range(0.5, 9.0);
  const dropSeed = fx.rand.range(0.3, 6.0);
  const grainStain = fx.rand.range(0.5, 9.0);
  const grainFringe = fx.rand.range(0.5, 9.0);

  const stainRadius = clothHalf * spread;
  const stainQuad = stainRadius * 1.39;
  const fringeQuad = stainQuad * 1.12;
  const stampQuad = clothHalf * stampSize / 0.78;
  const beadQuad = beadSize * k / 0.6;

  // Shared weave alignment so the stain's thread pattern lines up with the cloth beneath it.
  const cellUnits = 0.3;
  const clothFreq = clothQuad / cellUnits;
  const clothOff = clothFreq;
  const stainFreq = clothFreq * stainQuad / clothQuad;
  const fringeFreq = clothFreq * fringeQuad / clothQuad;
  const stampFreq = clothFreq * stampQuad / clothQuad;

  // Capillary wicking time: a brisk initial wetting, then a slow creep along the threads.
  const soak = Math.min(2.0, Math.max(0.85, 1.55 / wickSpeed));
  const growAt = (t: number): number => {
    if (t <= 0) return 0;
    const u = clamp01(t / soak);
    if (calm) return 0.5 * ease.out(u) + 0.5 * ease.out(clamp01((u - 0.1) / 0.9));
    return 0.52 * ease.outCubic(clamp01(u / 0.42)) + 0.48 * ease.out(clamp01((u - 0.14) / 0.86));
  };
  const envAt = (t: number): number => {
    const open = ease.outCubic(clamp01(t / 0.035));
    const left = 1 - clamp01((t - FADE_START) / (FADE_END - FADE_START));
    return open * left * left * left;
  };

  // 1. The woven cloth swatch being stamped and stained.
  fx.shape(wovenCloth, {
    name: 'cloth', at: 0, dur: DURATION, size: clothQuad, rot: clothTilt,
    color: 'secondary', color2: 'accent', color3: 'primary',
    alpha: (u) => envAt(u * DURATION), glow: 0,
    p: { weave, weaveFreq: clothFreq, weaveOff: clothOff, grain: grainCloth },
  });

  // 2. Feathered capillary halo leading ahead of the stain along the weave.
  fx.shape(wickHalo, {
    name: 'fringe', at: TOUCH, dur: STAIN_DUR, size: fringeQuad, rot: clothTilt,
    color: 'accent', color2: 'primary', color3: 'secondary',
    alpha: (u) => envAt(TOUCH + u * STAIN_DUR), glow: 0,
    p: {
      grow: (u) => growAt(u * STAIN_DUR + 0.07),
      ragged, fingers, weave, seed: stainSeed, feather: 0.055, scale: 1.12,
      weaveFreq: fringeFreq, weaveOff: clothOff, grain: grainFringe,
    },
  });

  // 3. The spreading ink blot itself.
  fx.shape(wetStain, {
    name: 'stain', at: TOUCH, dur: STAIN_DUR, size: stainQuad, rot: clothTilt,
    color: 'primary', color2: 'secondary', color3: 'accent',
    alpha: (u) => envAt(TOUCH + u * STAIN_DUR), glow: 0,
    p: {
      grow: (u) => growAt(u * STAIN_DUR),
      ragged, fingers, weave, tide, seed: stainSeed,
      weaveFreq: stainFreq, weaveOff: clothOff, grain: grainStain,
    },
  });

  // 4. The printed seal over the cloth, kept legible while the ink wicks around it.
  fx.shape(stampSeal, {
    name: 'stamp', at: 0, dur: DURATION, size: stampQuad, rot: clothTilt,
    color: 'accent', color2: 'primary', color3: 'secondary',
    alpha: (u) => envAt(u * DURATION), glow: 0,
    p: { weight: 1, tooth: 0.028, grain: stampSeed, weave, weaveFreq: stampFreq, weaveOff: clothOff },
  });

  // 5. Small ink droplets flicked out when the drop lands.
  fx.sprites({
    name: 'spatter', sprite: 'mote', at: TOUCH + 0.01, emit: 0.02,
    count: Math.max(1, Math.round(spatter * fx.intensity)),
    from: { shape: 'ring', r: beadSize * k * 0.5 },
    speed: [1.0 * clothHalf, 2.2 * clothHalf], drag: 4.2, life: [0.28, 0.52],
    size: [0.045 * clothHalf, 0.085 * clothHalf],
    sizeOver: (u) => 1 - ease.inCubic(u), alphaOver: keys([0, 1], [0.6, 1], [1, 0]),
    color: ['accent', 'accent', 'primary'], glow: 0.1,
  });

  // 6. The falling ink drop, its impact squash and the wet bead that soaks in.
  const uImp = FALL / DURATION;
  const fallH = calm ? 0 : clothHalf * 0.48;
  const squashX: (u: number) => number = calm ? () => 1 : keys([0, 0.84], [uImp, 0.84], [uImp + 0.018, 1.36], [uImp + 0.075, 1.0], [1, 1.0]);
  const squashY: (u: number) => number = calm ? () => 1 : keys([0, 1.02], [uImp, 1.02], [uImp + 0.018, 0.62], [uImp + 0.075, 0.96], [1, 1.0]);
  const shrink = keys([0, 1], [0.4, 1], [0.662, 0], [1, 0]);
  const dropAlpha = keys([0, 1], [0.62, 1], [0.665, 0], [1, 0]);
  fx.shape(inkBead, {
    name: 'drop', at: 0, dur: DURATION,
    pos: (u) => [0, fallH * (1 - clamp01((u * DURATION) / FALL) ** 2)],
    size: [(u) => beadQuad * shrink(u) * squashX(u), (u) => beadQuad * shrink(u) * squashY(u)],
    color: 'core', color2: 'primary', color3: 'secondary',
    alpha: calm ? (u) => shrink(u) : dropAlpha, glow: 0.16,
    p: { tail: calm ? 0 : keys([0, 1], [uImp, 1], [uImp + 0.022, 0], [1, 0]), gloss: 0.65, grain: dropSeed },
  });

  fx.sound('drip', { at: TOUCH, pitch: 0.92, volume: 0.72 });
}

export default defineEffect({
  id: 'liquid.cloth-stamp-wick',
  title: 'Ink spreading around a cloth stamp',
  category: 'liquid',
  use: 'Play on a stamped fabric swatch when a drop of ink lands and wicks outward through the cloth around the print, for stained cloth, dye spills or ink-drop moments.',
  find: {
    en: [
      'ink spreading around fabric stamp',
      'amber stain wicking through cloth',
      'ink drop soaking into cloth',
      'fabric stamp ink bleed',
      'dye wicking around a seal',
      'cloth stain from a drop',
    ],
    zh: ['墨迹沿布料印章晕开', '墨水在布料上扩散', '布面印章墨渍', '琥珀色墨渍渗入织物', '布面晕染', '印迹周围渗墨'],
  },
  events: ['item.drop', 'water.splash'],
  timing: 'once',
  duration: DURATION,
  extent: 2.5,
  extentMax: 3.3,
  kind: 'creep',
  objects: ['cloth', 'stamp'],
  params: {
    clothSize: { default: 1.9, min: 1.4, max: 2.4, about: 'Half-width of the cloth swatch in units.' },
    spread: { default: 0.68, min: 0.42, max: 0.84, about: 'Final radius of the ink stain as a fraction of the cloth half-width.' },
    wickSpeed: { default: 1, min: 0.7, max: 1.6, about: 'How fast the stain creeps outward, as a multiplier on the wicking time.' },
    fingers: { default: 6, min: 2, max: 8, about: 'How many capillary fingers reach out ahead of the stain rim.' },
    ragged: { default: 0.6, min: 0.2, max: 1, about: 'How lumpy and uneven the spreading stain edge is.' },
    weave: { default: 0.7, min: 0.2, max: 1, about: 'Strength of the woven thread pattern and the wicking along the warp and weft.' },
    tide: { default: 0.75, min: 0.2, max: 1.2, about: 'Darkness of the dried tide line at the rim of the stain.' },
    stampSize: { default: 0.58, min: 0.36, max: 0.78, about: 'Size of the printed stamp seal relative to the cloth half-width.' },
    beadSize: { default: 0.19, min: 0.1, max: 0.28, about: 'Radius of the ink drop at the impact point, in units.' },
    spatter: { default: 10, min: 3, max: 20, about: 'How many small ink droplets fly out when the drop lands.' },
  },
  variants: {
    amber: {
      about: 'Amber ink soaks a pale linen swatch, leaving a deep honey tide line around a gold seal.',
      colors: { primary: '#e09024', secondary: '#8a4a17', accent: '#ffd267', core: '#fff4cf' },
      parts: { cloth: { colors: { primary: '#b39c74', secondary: '#d6c39e', accent: '#f3e6c8' } } },
      params: { spread: 0.72, fingers: 7, tide: 0.95, weave: 0.85, stampSize: 0.6 },
    },
    crimson: {
      about: 'A crimson ink blot spreads over dark slate linen around a bold red seal.',
      colors: { primary: '#b3172f', secondary: '#5e121f', accent: '#f4c26b', core: '#ffe9d6' },
      parts: {
        cloth: { colors: { primary: '#242832', secondary: '#2f3440', accent: '#566074' } },
        stamp: { colors: { primary: '#7a1220', secondary: '#3a0d14', accent: '#d92a3a', core: '#ffd0c4' } },
      },
      params: { wickSpeed: 1.25, ragged: 0.85, fingers: 8, tide: 1, spread: 0.75, spatter: 14, stampSize: 0.66 },
    },
    watery: {
      about: 'A pale diluted blue wash wicks far across thin cloth with a wide feathery halo and few fingers.',
      colors: { primary: '#2f86a8', secondary: '#1b4c63', accent: '#c9ecf5', core: '#f2fdff' },
      parts: {
        cloth: { colors: { primary: '#7fa3b0', secondary: '#a8c3cd', accent: '#cfe3e9' } },
        stamp: { colors: { primary: '#0f3247', secondary: '#08202f', accent: '#1b4c63', core: '#d9f2fa' } },
        fringe: { colors: { primary: '#6fb6cc', secondary: '#3d7d96', accent: '#c9ecf5', core: '#f2fdff' } },
      },
      params: { spread: 0.8, fingers: 3, ragged: 0.35, weave: 0.85, tide: 0.3, beadSize: 0.12, spatter: 5, wickSpeed: 0.8, stampSize: 0.7 },
    },
    bare: {
      about: 'Just the ink drop and wicking stain with the cloth and seal switched off, for your own fabric art.',
      parts: { cloth: { off: true }, stamp: { off: true } },
      params: { spread: 0.78, fingers: 8, ragged: 0.75, weave: 0.9, tide: 0.9, spatter: 14 },
    },
    postmark: {
      about: 'A round cancellation postmark in dark blue-black ink bleeds in a tight even ring onto cream paper.',
      colors: { primary: '#27364f', secondary: '#4a5c78', accent: '#162030', core: '#a9b8cc' },
      parts: {
        cloth: { colors: { primary: '#b8a680', secondary: '#efe4c8', accent: '#faf3df' } },
        stamp: { colors: { primary: '#0f1a2b', secondary: '#070d16', accent: '#0b1422', core: '#2e3d55' } },
        fringe: { colors: { primary: '#8fa1b9', secondary: '#5b6d88', accent: '#c3d0e0', core: '#eef3fa' } },
      },
      params: { spread: 0.78, fingers: 3, ragged: 0.28, weave: 0.25, tide: 1.2, stampSize: 0.66, beadSize: 0.15, spatter: 6, wickSpeed: 1.15 },
    },
  },
  build(fx) {
    wick(fx, false);
  },
  reduced(fx) {
    wick(fx, true);
  },
});
