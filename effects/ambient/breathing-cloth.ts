import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { breathingCloth } from '../../shapes/ambient-breathing-cloth.ts';

type Params = 'width' | 'height' | 'folds' | 'lift' | 'lag' | 'inhale' | 'trim' | 'shine';
const period = 6;

function drape(calm: boolean) {
  return function build(fx: Fx<Params>) {
    const { width, height, folds, lift, lag, inhale, trim, shine } = fx.p;
    const size: Vec2 = [width * 0.5, height * 0.5];
    const strength = Math.min(1.18, Math.sqrt(fx.intensity));
    const cloth = {
      folds, lag, inhale, trim, shine, phase: fx.rand.next() * TAU,
      lift: lift * strength * (calm ? 0.15 : 1),
    };
    const close = { size: keys([0, 1], [0.16, 0.96], [0.58, 0.32], [0.86, 0]) };
    const base = { dur: period, size, close, glow: 0 };
    fx.shape(breathingCloth, {
      ...base, name: 'cloth', color: 'primary', color2: 'secondary', color3: 'accent',
      p: { ...cloth, layer: 0 },
    });
    fx.shape(breathingCloth, {
      ...base, name: 'sheen', color: 'accent', color2: 'core',
      p: { ...cloth, layer: 1 },
    });
    fx.shape(breathingCloth, {
      ...base, name: 'hem', color: 'secondary', color2: 'core',
      p: { ...cloth, layer: 2 },
    });
    fx.sound('whoosh', { loop: true, volume: 0.09, pitch: 0.56 });
  };
}

export default defineEffect({
  id: 'ambient.breathing-cloth',
  title: 'Slow breathing cloth',
  category: 'ambient',
  use: 'Center on a suspended sheet or sleeping figure for fabric that rises in the middle and ripples out to its stitched edges with each slow breath.',
  find: {
    en: ['fabric rippling like slow breathing', 'breathing cloth', 'blanket lifting with each breath', 'soft billowing sheet', 'silk folds rising and falling'],
    zh: ['像缓慢呼吸一样起伏的布料', '呼吸般波动的丝绸', '随呼吸起伏的被单', '布面褶皱'],
  },
  events: ['ambient.dust'],
  timing: 'loop', duration: period, release: 0.82,
  extent: 2.1, extentMax: 2.7,
  kind: 'deform', objects: ['cloth', 'hem'],
  params: {
    width: { default: 4.2, min: 2.8, max: 5.4, about: 'Width of the suspended panel including its free edges, in units.' },
    height: { default: 3.4, min: 2.2, max: 4.6, about: 'Vertical room for the drape and its breathing arc, in units.' },
    folds: { default: 4.2, min: 2.2, max: 6.5, about: 'Number of soft pleats across the fabric.' },
    lift: { default: 0.21, min: 0.08, max: 0.27, about: 'How far the center moves with a breath, relative to half the panel height.' },
    lag: { default: 1.3, min: 0.25, max: 2.1, about: 'Phase lag in radians as the ripple travels outward and down.' },
    inhale: { default: 0.26, min: -0.4, max: 0.48, about: 'Bias the timing toward a quick inhale and a longer settling breath, or reverse it.' },
    trim: { default: 0.09, min: 0.06, max: 0.16, about: 'Distance between the sewn border and the cut edges.' },
    shine: { default: 0.56, min: 0.18, max: 0.95, about: 'Breadth and brightness of the satin highlights on raised pleats.' },
  },
  variants: {
    quilt: { about: 'A broad warm coverlet lifts in a few deep, sleepy folds.', colors: ['#cc684d', '#57263c', '#f7b374'], speed: 0.78, params: { width: 5.1, folds: 2.6, lift: 0.25, trim: 0.15, shine: 0.22 } },
    silk: { about: 'A cool narrow silk hanging catches light on many fine ripples.', colors: ['#508bc4', '#292454', '#91e6de'], params: { width: 3.1, height: 4.5, folds: 5.8, lag: 1.9, shine: 0.9 } },
    muslin: { about: 'An untrimmed linen sheet barely stirs in the still air.', colors: ['#e9c693', '#967059', '#fff1d0'], parts: { hem: { off: true } }, params: { height: 2.6, lift: 0.1, lag: 0.45, shine: 0.2, folds: 3.3 } },
    goldenSparks: { about: 'A warm golden drape breathes with bright amber glints that flash across its folds like sparks.', colors: ['#ffd700', '#6b3d08', '#fff7c4'], glow: 2, speed: 1.15, params: { folds: 5.6, lift: 0.26, lag: 1.85, shine: 0.95, trim: 0.1 } },
  },
  build: drape(false),
  reduced: drape(true),
});
