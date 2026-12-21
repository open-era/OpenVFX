import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { petalSheen, satinPetals } from '../../shapes/petal-satin-sheen.ts';

type Controls = 'petals' | 'reach' | 'width' | 'fold' | 'curl' | 'bands' | 'pace' | 'sheen' | 'slant' | 'glints';

function bloom(calm: boolean) {
  return function build(fx: Fx<Controls>) {
    const { petals, reach, width, fold, curl, bands, pace, sheen, slant, glints } = fx.p as Record<Controls, number>;
    const k = Math.sqrt(fx.intensity);
    const seed = fx.rand.next();
    const spin = fx.rand.next() * TAU;
    const size = reach * k;
    const sway = calm ? 0.16 : 0.45;
    const bandCount = Math.max(1, Math.round(bands));
    const passes = Math.max(1, Math.round(pace));
    // Shrink shut well before the release ends so flat themes leave no ghost.
    const close = { size: keys([0, 1], [0.18, 0.95], [0.6, 0.28], [0.84, 0], [1, 0]) };
    fx.shape(satinPetals, {
      name: 'petals', size, close, color: 'primary', color2: 'secondary', color3: 'accent',
      p: { petals, width, fold, curl, spin, sway, seed }, glow: 0.04,
    });
    fx.shape(petalSheen, {
      name: 'sheen', size, close, color: 'accent', color2: 'primary', color3: 'secondary',
      p: {
        petals, width, curl, bands: bandCount, slant, sheen, spin, sway, seed,
        travel: (u: number) => calm ? 0.3 + 0.025 * Math.sin(TAU * u) : u * passes,
      },
      glow: 0.14,
    });
    fx.shape(disc, {
      name: 'heart', size: (u) => size * (0.15 + 0.012 * Math.sin(TAU * u)), close,
      color: 'accent', color2: 'secondary', glow: 0.16, p: { radius: 0.66, hole: -0.1, bloom: 0.7 },
    });
    fx.shape(disc, {
      name: 'heart', size: (u) => size * (0.06 + 0.008 * Math.sin(TAU * u + 1)), close,
      color: 'core', color2: 'accent', glow: 0.3, p: { radius: 0.62, hole: -0.12, bloom: 0.7 },
    });
    const count = Math.max(1, Math.round(glints));
    fx.sprites({
      name: 'glints', sprite: 'mote', rate: count * 1.6 * fx.intensity * (calm ? 0.55 : 1), life: [0.5, 1],
      from: { shape: 'disc', r: size * 0.6 }, speed: [0.14, 0.42], gravity: -0.32, drag: 0.5,
      wobble: { amp: 0.06, freq: 1.8 }, size: [0.06, 0.1], sizeOver: keys([0, 0.7], [0.35, 1], [1, 0.85]),
      alphaOver: keys([0, 0], [0.15, 1], [0.62, 0.9], [1, 0]), color: ['core', 'accent', 'primary'], glow: 0.9,
      close: { size: keys([0, 1], [0.32, 0], [1, 0]) },
    });
    fx.sound('shimmer', { loop: true, volume: 0.06, pitch: 1.08 });
  };
}

export default defineEffect({
  id: 'ambient.petal-satin-sheen',
  title: 'Satin sheen on petals',
  category: 'ambient',
  use: 'Place on an open flower when its free petals should catch soft satin highlights that shift and glide out to the tips.',
  find: {
    en: ['shifting satin highlights on petals', 'satin flower sheen', 'silky highlights over petals', 'soft sheen drifting on blossoms', 'iridescent satin petals'],
    zh: ['花瓣上流动的缎面光泽', '绸缎花瓣高光', '花朵丝滑光泽', '花瓣柔光流转', '缎面花朵'],
  },
  events: ['buff.luck'],
  timing: 'loop', duration: 4, release: 0.86, attack: 0.16,
  extent: 1.72, extentMax: 2.25,
  kind: 'sweep', objects: ['petals', 'heart'],
  params: {
    petals: { default: 6, min: 5, max: 9, about: 'Number of free petals around the heart, rounded to a whole count.' },
    reach: { default: 1.7, min: 1.1, max: 2.2, about: 'Half-size of the open flower in effect units.' },
    width: { default: 0.44, min: 0.3, max: 0.6, about: 'Breadth of each petal as a share of its length.' },
    fold: { default: 0.34, min: 0.12, max: 0.6, about: 'How deeply the satin creases cup each petal.' },
    curl: { default: 0.16, min: 0.03, max: 0.32, about: 'How much each free petal bows sideways toward its tip.' },
    bands: { default: 2, min: 1, max: 3, about: 'Sheen bands along each petal at once, rounded to a whole count.' },
    pace: { default: 2, min: 1, max: 4, about: 'Sheen passes travelling from the heart to the tips each cycle, rounded to whole passes.' },
    sheen: { default: 0.55, min: 0.22, max: 0.9, about: 'Breadth and brightness of the soft highlight on each petal.' },
    slant: { default: 0.16, min: -0.6, max: 0.6, about: 'Lean of the sheen bands across each petal.' },
    glints: { default: 8, min: 2, max: 20, about: 'Number of tiny sparkles drifting up over the petals.' },
  },
  variants: {
    rose: { about: 'A full blush rose with narrow petals and quick fine bands of pink sheen.', colors: ['#ff6f91', '#a83363', '#ffe0cf'], params: { petals: 8, width: 0.38, bands: 3, pace: 3, sheen: 0.48, fold: 0.28 } },
    moonPeony: { about: 'A large pale peony with broad cupped petals catching one slow diagonal ribbon of moonlight.', colors: ['#9ec7ff', '#40558f', '#eaf6ff'], speed: 0.72, params: { petals: 5, width: 0.56, fold: 0.52, bands: 1, slant: -0.4, sheen: 0.84, curl: 0.24 } },
    goldSilk: { about: 'A warm golden bloom with broad sweeping highlights and no drifting sparkles.', colors: ['#f2b23c', '#7a4216', '#fff0b0'], parts: { glints: { off: true } }, params: { petals: 7, width: 0.5, pace: 1, sheen: 0.72, glints: 4, curl: 0.1 } },
  },
  build: bloom(false),
  reduced: bloom(true),
});
