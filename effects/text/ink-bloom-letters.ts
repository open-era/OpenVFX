import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { inkBloomLetters, inkBloomSoak } from '../../shapes/ink-bloom-letters.ts';

type Controls =
  | 'height' | 'spacing' | 'spread' | 'weight' | 'ragged' | 'wick'
  | 'stagger' | 'settle' | 'hold' | 'drops' | 'throw';

const BLOOM_RISE = 0.36;
const DRY_TIME = 0.38;

// One builder for the plain and the calm (reduced-motion) versions, so the two cannot drift apart.
function bloomWord(calm: boolean) {
  return (fx: Fx<Controls>) => {
    const { height, spacing, spread, weight, ragged, wick, stagger, settle, hold, drops, throw: fling } =
      fx.p as Record<Controls, number>;
    const k = Math.sqrt(fx.intensity);
    const h = height;
    const st = stagger;
    const len = 1 + 4 * st;
    const expandT = BLOOM_RISE * len;
    const formT = settle * len;
    const settleT = expandT + formT;
    const endT = Math.min(fx.duration, settleT + hold + DRY_TIME);
    // Letter unit scale: a finished letter's outer height stays 0.94 x height whatever the stroke weight.
    const scale = h * 0.47 / (0.78 + weight);
    const advance = h * spacing;
    const bloom = h * (0.42 + spread * k);
    const letterHalf = bloom * 1.62;
    const soakHalf = bloom * (1.58 + wick) + 0.12 * scale;
    const seed = fx.rand.range(0.02, 0.98);
    const motion = calm ? 0.22 : 1;

    const expand = (u: number) => ease.outCubic(clamp01((u * endT) / expandT));
    const form = (u: number) => clamp01((u * endT - expandT) / formT);
    const dry = (u: number) => clamp01((u * endT - settleT - hold) / DRY_TIME);
    const soakExpand = (u: number) => ease.outCubic(clamp01((u * settleT) / expandT));
    const soakForm = (u: number) => clamp01((u * settleT - expandT) / formT);

    // The watery halo wicks ahead of each stain and is drawn back into the ink as the letter forms.
    fx.shape(inkBloomSoak, {
      name: 'soak', dur: settleT,
      size: [2 * advance + soakHalf, soakHalf],
      color: 'accent', color2: 'secondary', color3: 'core',
      p: { scale, advance, bloom, expand: soakExpand, form: soakForm, stagger: st, seed, ragged, wick },
    });
    // The stains themselves: ragged spreading pools that pull in to bold letter strokes, then dry into specks.
    fx.shape(inkBloomLetters, {
      name: 'letters', dur: endT,
      size: [2 * advance + letterHalf, letterHalf],
      color: 'primary', color2: 'secondary', color3: 'accent',
      p: { scale, advance, bloom, stroke: weight, expand, form, stagger: st, seed, ragged, dry },
    });

    const span = 2 * (2 * advance + 0.30 * h);
    const beads = Math.max(1, Math.round(drops * fx.intensity * (calm ? 0.5 : 1)));
    const flecks = Math.max(1, Math.round(drops * 0.55 * fx.intensity * (calm ? 0.5 : 1)));
    const speed = fling * k * motion;
    fx.sprites({
      name: 'beads', sprite: 'mote', at: 0.05, emit: 0.32 * (calm ? 0.6 : 1),
      count: beads, life: [0.6, 1.05],
      from: { shape: 'box', w: span, h: h * 0.7 },
      speed: [0.35 * speed, speed], drag: 2.6,
      size: [0.075 * h * k, 0.15 * h * k], aspect: [1, 1.5], rot: [-0.6, 0.6], spin: [-1.5, 1.5],
      sizeOver: keys([0, 0.2], [0.07, 1], [0.55, 0.85], [1, 0]),
      color: ['primary', 'secondary', 'accent'], glow: 0.15,
    });
    fx.sprites({
      name: 'flecks', sprite: 'shard', at: 0.12, emit: 0.25 * (calm ? 0.6 : 1),
      count: flecks, life: [0.45, 0.85],
      from: { shape: 'box', w: span, h: h * 0.85 },
      speed: [0.5 * speed, 1.35 * speed], drag: 3.0,
      size: [0.045 * h * k, 0.09 * h * k], aspect: [1.2, 2.0], rot: [-3, 3], spin: [-5, 5],
      sizeOver: keys([0, 0.2], [0.08, 1], [0.6, 0.8], [1, 0]),
      color: ['secondary', 'primary', 'accent'], glow: 0.1,
    });

    fx.sound('splash', { at: 0.08, volume: 0.32, pitch: 1.3 });
    fx.sound('drip', { at: expandT * 0.8, volume: 0.2, pitch: 1.45 });
    fx.sound('pop', { at: expandT + formT * 0.8, volume: 0.16, pitch: 1.55 });
  };
}

export default defineEffect({
  id: 'text.ink-bloom-letters',
  title: 'Ink bloom forming letters',
  category: 'text',
  use: 'Play at the centre of a title card, note or puzzle reveal to let a wet ink stain bloom and draw itself into bold letters.',
  find: {
    en: ['ink bloom forming letters', 'ink blot resolving into text', 'spreading ink turns into a word',
      'wet ink stain draws letters', 'stain settles into bold lettering'],
    zh: ['墨迹晕开成字', '水墨绽开成字母', '墨渍化字', '晕染成字'],
  },
  events: ['ui.confirm'],
  timing: 'once', duration: 3, extent: 3.1, extentMax: 5.5,
  kind: 'glyph', objects: [],
  params: {
    height: { default: 1.05, min: 0.82, max: 1.35, about: 'Height of each finished letter in units.' },
    spacing: { default: 0.82, min: 0.68, max: 1, about: 'Distance between letter centres in letter heights.' },
    spread: { default: 0.2, min: 0.12, max: 0.5, about: 'Reach of the spreading ink stain beyond the letters, in letter heights.' },
    weight: { default: 0.16, min: 0.09, max: 0.25, about: 'Thickness of the finished ink strokes in letter heights.' },
    ragged: { default: 0.72, min: 0.15, max: 1, about: 'Roughness of the stain edge and its capillary tendrils.' },
    wick: { default: 0.32, min: 0.1, max: 0.55, about: 'Width of the watery halo that wicks around each stain.' },
    stagger: { default: 0.09, min: 0, max: 0.11, about: 'How much each letter lags the one before it; 0 blooms all five together.' },
    settle: { default: 0.85, min: 0.5, max: 0.9, about: 'Seconds for each stain to draw in and form its letter.' },
    hold: { default: 0.78, min: 0.35, max: 0.8, about: 'Seconds the finished word holds before the ink dries away.' },
    drops: { default: 22, min: 6, max: 44, about: 'Ink droplets flung off the bloom.' },
    throw: { default: 2.4, min: 1, max: 3.6, about: 'Speed of the flung droplets in units per second.' },
  },
  variants: {
    vermilion: {
      about: 'A heavy red seal impression with a tight stain and thick carved strokes.',
      colors: ['#e8483a', '#8e1a1e', '#ffbb5c', '#fff0d8'],
      params: { height: 1.12, spread: 0.16, weight: 0.21, ragged: 0.55, wick: 0.22, settle: 0.68, hold: 0.72 },
      speed: 1.08,
    },
    watery: {
      about: 'A pale diluted wash that wicks wide and slowly settles into thin delicate letters.',
      colors: ['#8fe0ff', '#3a5fb8', '#c69bff', '#f2fdff'],
      params: { spread: 0.5, wick: 0.52, weight: 0.105, ragged: 0.95, settle: 0.9, hold: 0.55, stagger: 0.11, throw: 1.5 },
      speed: 0.92,
    },
    brisk: {
      about: 'A quick compact stamp with a small bloom, few droplets and short heavy letters.',
      params: { height: 0.85, spacing: 0.72, spread: 0.14, weight: 0.23, ragged: 0.35, settle: 0.52, hold: 0.42, drops: 8, stagger: 0.04 },
      speed: 1.32,
    },
    gilded: {
      about: 'A wide pool of ink slowly recedes back into bold bright gold lettering that holds before drying.',
      colors: ['#ffc93c', '#9a5a12', '#fff0a8', '#fffbe6'],
      params: { height: 1.12, spacing: 0.82, spread: 0.46, weight: 0.22, ragged: 0.42, wick: 0.45, stagger: 0.09, settle: 0.9, hold: 0.8, drops: 12, throw: 1.8 },
      speed: 0.92,
    },
  },
  build: bloomWord(false),
  reduced: bloomWord(true),
});
