import { clamp01, defineEffect, ease, keys, type Fx } from '../../core/index.ts';
import { soapBasin, soapFroth, soapRipples, soapRoller, soapWater } from '../../shapes/soap-roller-ripples.ts';

type Control = 'pool' | 'depth' | 'drum' | 'gap' | 'bands' | 'crest' | 'froth' | 'bubbles' | 'pace';

const duration = 2.6;
const ENTER = 0.14;
const EXIT_ROLL = 0.42;
const SETTLE = 0.84;
const WAVES = [0.12, 0.44, 0.74];

function suds(fx: Fx<Control>, calm: boolean) {
  const { pool, depth, drum, gap, bands, crest, froth, bubbles, pace } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const R = pool * k;
  const D = R * depth;
  const drumR = drum * k;
  const gapW = gap * k;
  const L = 0.64 * D;
  const flat = fx.look.solid > 0;
  const phase = fx.rand.range(0, 1) * 6.283;
  const rollPace = calm ? Math.max(pace, 0.78) : pace;
  const t0 = ENTER * 0.85;
  const span = rollPace * duration;
  const t1 = t0 + span;
  const sweep = 0.66 * R - gapW * 0.5;
  const move = (t: number) => {
    const m = clamp01((t - t0) / span);
    return 0.3 * m + 0.7 * ease.inOut(m);
  };
  const pairAt = (t: number) => -sweep + 2 * sweep * move(t);
  const frontAt = (t: number) => pairAt(t) + gapW * 0.5;
  const enter = (t: number) => ease.outCubic(clamp01(t / ENTER));
  const fadeAt = (t: number) => 1 - ease.inOut(clamp01((t - duration * SETTLE) / (duration * (1 - SETTLE))));
  const env = (u: number) => enter(u * duration) * fadeAt(u * duration);
  const rollerShow = (t: number) => Math.max(1e-4, enter(t) * (1 - ease.inOut(clamp01((t - t1) / EXIT_ROLL))));
  const expandAt = (t: number) => R * 0.22 * ease.outCubic(clamp01((t - t0) / Math.max(0.25, duration - t0)));
  const grow = flat ? env : () => 1;
  const opacity = flat ? 1 : env;
  const poolSize: [(u: number) => number, (u: number) => number] = [u => R * grow(u), u => D * grow(u)];
  const bandCount = calm ? 2 : bands;

  // Basin and the soapy water sitting in it.
  fx.shape(soapBasin, {
    name: 'basin', dur: duration, size: poolSize, alpha: opacity, glow: 0,
    color: 'secondary', color2: 'primary', color3: 'core', p: { phase },
  });
  fx.shape(soapWater, {
    name: 'water', dur: duration, size: poolSize, alpha: opacity, glow: 0.04,
    color: 'primary', color2: 'secondary', color3: 'accent', p: { phase },
  });

  // Wake ripples peeling off the rollers, then expanding as they fade.
  fx.shape(soapRipples, {
    name: 'ripples', dur: duration, size: poolSize, alpha: opacity, glow: 0.16,
    color: 'primary', color2: 'accent', color3: 'core',
    p: {
      front: (u: number) => frontAt(u * duration), gap: gapW, drum: drumR, len: L, bands: bandCount,
      crest: crest * k, step: 0.3 * D, ratio: 1.02, expand: (u: number) => expandAt(u * duration), phase,
    },
  });

  // Suds pushed ahead of the rollers, squeezed in the gap and left behind as rafts.
  fx.shape(soapFroth, {
    name: 'foam', dur: duration, size: poolSize, alpha: opacity, glow: 0.05,
    color: 'primary', color2: 'core', color3: 'accent',
    p: { front: (u: number) => frontAt(u * duration), gap: gapW, drum: drumR, len: L, froth, phase },
  });

  // The two rollers themselves, each with a margin inside its quad for the ink outline.
  const rollerSize: [(u: number) => number, (u: number) => number] = [
    (u: number) => (drumR / 0.84) * rollerShow(u * duration), (u: number) => (L / 0.88) * rollerShow(u * duration),
  ];
  const rollerAlpha = flat ? 1 : (u: number) => rollerShow(u * duration);
  const rollerPaint = {
    name: 'rollers', dur: duration, size: rollerSize, alpha: rollerAlpha, glow: 0.12,
    color: 'secondary' as const, color2: 'accent' as const, color3: 'core' as const,
    p: {
      turn: (u: number) => (pairAt(u * duration) - pairAt(0)) / Math.max(drumR, 0.01) + phase,
      ribs: 5, wet: clamp01(froth),
    },
  };
  fx.shape(soapRoller, { ...rollerPaint, pos: (u: number) => [frontAt(u * duration), 0] });
  fx.shape(soapRoller, { ...rollerPaint, pos: (u: number) => [frontAt(u * duration) - gapW, 0] });

  // Bubbles squeezed out around the rollers and droplets flung up from the suds.
  for (let wi = 0; wi < WAVES.length; wi++) {
    const at = t0 + WAVES[wi]! * span;
    const xW = Math.max(-R * 0.5, Math.min(R * 0.5, frontAt(at) - gapW * 0.55));
    const bubbleCount = Math.max(1, Math.round((bubbles * fx.intensity) / WAVES.length));
    const dropCount = Math.max(2, Math.round((bubbles * 0.55 * fx.intensity) / WAVES.length));
    fx.sprites({
      name: 'bubbles', at, emit: 0.3, sprite: 'mote', count: bubbleCount,
      from: { shape: 'box', w: gapW * 0.8 + drumR * 1.8, h: L * 1.6, at: [xW, 0] },
      dir: Math.PI / 2, spread: 1.7, speed: [0.12 * k, 0.65 * k], gravity: -1.1 * k, drag: 1.3,
      life: [0.36, 0.72], size: [0.065 * k, 0.135 * k],
      sizeOver: keys([0, 0], [0.15, 1], [0.72, 0.88], [1, 0]),
      color: ['core', 'accent', 'primary'], glow: 0.32,
    });
    fx.sprites({
      name: 'droplets', at: at + 0.02, emit: 0.22, sprite: 'spark', count: dropCount,
      from: { shape: 'box', w: gapW * 0.6 + drumR * 1.4, h: L * 1.55, at: [xW, 0] },
      dir: Math.PI / 2, spread: 2.0, speed: [1.0 * k, 2.0 * k], gravity: 5.4 * k, drag: 0.9,
      life: [0.26, 0.44], size: [0.05 * k, 0.095 * k], aspect: [1.3, 2.3],
      sizeOver: keys([0, 0], [0.16, 1], [0.68, 0.8], [1, 0]),
      color: ['core', 'primary', 'accent'], glow: 0.2,
    });
  }

  fx.sound('sweep', { at: t0, volume: 0.4, pitch: 0.76 });
  fx.sound('water', { at: t0 + 0.3 * span, volume: 0.32, pitch: 0.9 });
  fx.sound('bubble', { at: t0 + 0.16 * span, volume: 0.3, pitch: 1.1 });
  fx.sound('bubble', { at: t0 + 0.56 * span, volume: 0.27, pitch: 0.94 });
  fx.sound('pop', { at: t0 + 0.8 * span, volume: 0.26, pitch: 1.2 });
}

export default defineEffect({
  id: 'water.soap-roller-ripples',
  title: 'Rollers rippling soapy water',
  category: 'water',
  use: 'Place over a sudsy wash basin as a pair of rollers rolls across, rippling the soapy water and pushing froth and bubbles aside.',
  find: {
    en: ['rollers rippling soapy water', 'wringer rollers in sudsy basin', 'rolling pin across soapy water', 'frothy water ripples under rollers', 'soap suds squeezed by rollers'],
    zh: ['滚筒搅动肥皂水波纹', '皂水涟漪与泡沫', '滚轮压过泡沫水', '肥皂水起波'],
  },
  events: ['water.splash'],
  timing: 'once',
  duration,
  extent: 3.15,
  extentMax: 3.9,
  kind: 'rings',
  objects: ['basin', 'rollers'],
  elemental: true,
  params: {
    pool: { default: 2.9, min: 2.3, max: 3.5, about: 'Half-width of the basin and its soapy water.' },
    depth: { default: 0.58, min: 0.44, max: 0.74, about: 'Depth of the basin ellipse relative to its width.' },
    drum: { default: 0.36, min: 0.26, max: 0.4, about: 'Radius of each roller drum.' },
    gap: { default: 1.12, min: 0.84, max: 1.4, about: 'Distance between the centres of the two rollers.' },
    bands: { default: 4, min: 3, max: 7, about: 'Number of wake ripples shed by each roller.' },
    crest: { default: 0.18, min: 0.12, max: 0.26, about: 'Thickness of each ripple crest in effect units.' },
    froth: { default: 0.8, min: 0.35, max: 1.15, about: 'Amount of suds heaped ahead of and squeezed by the rollers.' },
    bubbles: { default: 20, min: 8, max: 36, about: 'Number of soap bubbles squeezed out, with a matching spray of droplets.' },
    pace: { default: 0.62, min: 0.45, max: 0.7, about: 'Fraction of the play the rollers take to cross the basin.' },
  },
  variants: {
    gentleSoak: {
      about: 'Slow rollers barely stir a thin layer of suds over pale blue water.',
      speed: 0.74, colors: ['#63bfe6', '#1c5f86', '#bfefff'], params: { froth: 0.45, bands: 3, bubbles: 10, pace: 0.69, crest: 0.21, gap: 1.0 },
    },
    latherStorm: {
      about: 'Fast rollers whip up a thick heap of froth and a storm of popping bubbles.',
      speed: 1.24, colors: ['#ffb24d', '#8a3d55', '#ffe0a1'], params: { froth: 1.14, bands: 7, bubbles: 34, pace: 0.46, crest: 0.12, gap: 1.28 },
    },
    openSuds: {
      about: 'Rollers pass straight through open soapy water with no basin around them.',
      colors: ['#6fe0c2', '#1c6b78', '#c8fff0'], parts: { basin: { off: true } },
      params: { pool: 3.2, depth: 0.62, froth: 0.95, bands: 6 },
    },
    heavyMangle: {
      about: 'Big wide-spaced steel rollers press heavy froth and wide slow ripples.',
      speed: 0.86, colors: ['#9fb4cf', '#444f68', '#d7e4f5'],
      params: { drum: 0.4, gap: 1.38, pool: 3.0, froth: 1.0, bands: 5, crest: 0.24, bubbles: 26 },
    },
  },
  build(fx) { suds(fx, false); },
  reduced(fx) { suds(fx, true); },
});
