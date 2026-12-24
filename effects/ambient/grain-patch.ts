import { defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { grainPatch } from '../../shapes/grain-patch.ts';

type Params = 'radius' | 'feather' | 'lumps' | 'grainSize' | 'coverage' | 'mound' | 'shimmer' | 'grains' | 'dust';

/** One loop: 3 s is a whole number of drawings at 12 fps (pixel) and 15 fps (toon), so stepped themes loop exactly. */
const PERIOD = 3;
/** Seconds the patch takes to close after stop(). */
const RELEASE = 0.7;
/** Seconds the patch takes to bloom in when the play starts. */
const ATTACK = 0.45;

/** The whole patch, shared by the full and the calm (reduced-motion) version. */
function patch(fx: Fx<Params>, calm: boolean): void {
  const { radius, feather, lumps, grainSize, coverage, mound, shimmer, grains, dust } = fx.p;
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const pixel = fx.look.theme.pixel > 0;
  const R = radius;
  // The quad leaves room for the lumpiest outline and its widest feathered halo (about 1.13 R + 0.54 R).
  const quad = R * 1.78;
  // Flat styles have no small marks enlarged inside a shape, so kernels are drawn coarser there to still read.
  const coarse = pixel ? 2.3 : flat ? 1.3 : 1;
  const phase = fx.rand.next();
  // The patch closes by shrinking both its quad and its radius by the same curve, solid in every theme.
  const shrink = keys([0, 1], [0.2, 0.94], [0.82, 0], [1, 0]);
  const close = { size: shrink, p: { radius: shrink } };
  const particleClose = { size: keys([0, 1], [0.35, 0], [1, 0]) };

  fx.shape(grainPatch, {
    name: 'patch', space: 'ground', size: quad, color: 'primary', color2: 'accent', color3: 'secondary',
    glow: 0.18, close,
    p: { radius: R, feather, lumps, grain: grainSize * coarse, coverage, mound, phase },
  });

  // Points of pale light where single grains catch the light and twinkle over the patch.
  fx.sprites({
    name: 'glints', sprite: 'mote', space: 'ground', rate: shimmer * 5.5 * fx.intensity * (calm ? 0.35 : 1),
    life: [0.75, 1.5], from: { shape: 'disc', r: R * 0.78 }, speed: 0,
    size: [0.05, 0.11], sizeOver: keys([0, 0.45], [0.35, 1], [1, 0]),
    alphaOver: fade(0.22, 0.45), color: ['core', 'accent', 'primary'], glow: 1, close: particleClose,
  });

  // Loose grains lifted off the ground and sifting back down onto the patch.
  fx.sprites({
    name: 'grains', sprite: 'mote', rate: grains * fx.intensity * (calm ? 0.45 : 1),
    life: [0.75, 1.5], from: { shape: 'disc', r: R * 0.82, at: [0, 0.35] },
    dir: Math.PI / 2, spread: 1.5, speed: [0.05, 0.4], gravity: 0.9, drag: 0.5,
    size: [0.05, 0.11], sizeOver: keys([0, 0.5], [0.2, 1], [0.85, 1.05], [1, 0]),
    alphaOver: fade(0.12, 0.35), color: ['accent', 'core', 'primary'], glow: soft ? 0.3 : 0,
    wobble: { amp: 0.05, freq: 1.6 }, close: particleClose,
  });

  // Pale motes of grain dust lifting slowly off the patch and hanging in the air above it.
  fx.sprites({
    name: 'dust', sprite: 'mote', rate: dust * fx.intensity * (calm ? 0.4 : 1),
    life: [1, 1.5], from: { shape: 'disc', r: R * 0.72 },
    dir: Math.PI / 2, spread: 0.9, speed: [0.08, 0.3], gravity: -0.16, drag: 0.8,
    size: [0.05, 0.1], sizeOver: keys([0, 0.5], [0.25, 1], [0.8, 0.85], [1, 0]),
    alphaOver: fade(0.25, 0.45), color: ['core', 'primary', 'accent'], glow: soft ? 0.8 : 0,
    wobble: { amp: 0.1, freq: 1.1 }, close: particleClose,
  });

  fx.sound('shimmer', { volume: 0.2, pitch: 1.15 });
}

export default defineEffect({
  id: 'ambient.grain-patch',
  title: 'Pale grain patch',
  category: 'ambient',
  use: 'Play on the ground where a pale patch of loose grain has settled: the soft-edged patch blooms in, twinkles and sifts a few grains, and closes when stopped.',
  find: {
    en: ['pale grain patch', 'soft edged grain patch', 'pale soft edged grain patch', 'grain patch', 'spilled grain patch', 'pale grain spill', 'scattered grain patch', 'soft grain patch'],
    zh: ['苍白颗粒斑块', '柔边谷粒斑块', '淡色谷粒堆', '散落的谷物斑块', '浅色颗粒滩'],
  },
  events: ['ambient.dust'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: ATTACK,
  extent: 2.5,
  extentMax: 4.5,
  kind: 'grains',
  objects: [],
  params: {
    radius: { default: 1.7, min: 1, max: 2.5, about: 'Half-size of the grain patch in units.' },
    feather: { default: 0.5, min: 0.12, max: 1, about: 'How softly the edge feathers into the ground, as a share of the radius: low for a crisp rim, high for a misty one.' },
    lumps: { default: 0.5, min: 0.08, max: 0.85, about: 'How uneven the outline is: low for a near round patch, high for a ragged spill with lobes.' },
    grainSize: { default: 0.18, min: 0.08, max: 0.28, about: 'Size of one grain cell in units: low for fine dust, high for coarse kernels.' },
    coverage: { default: 0.72, min: 0.25, max: 1, about: 'How thickly the patch is dotted with kernels: low leaves bare gaps, high packs it full.' },
    mound: { default: 0.5, min: 0, max: 1, about: 'How much paler the patch heaps toward its middle; 0 for a flat even spread.' },
    shimmer: { default: 1, min: 0, max: 2, about: 'How brightly single grains twinkle as points of light; 0 for none.' },
    grains: { default: 22, min: 4, max: 48, about: 'Grains sifting down onto the patch each second.' },
    dust: { default: 7, min: 0, max: 20, about: 'Pale motes drifting up off the patch each second; 0 for none.' },
  },
  variants: {
    flourDust: {
      about: 'A fine pale flour dusting: tiny soft grains with plenty of powder drifting up off it.',
      colors: ['#f4e9d2', '#b9a17b', '#fff7e4'],
      params: { grainSize: 0.08, coverage: 0.5, feather: 0.9, mound: 0.35, shimmer: 0.5, grains: 8, dust: 16 },
    },
    coarseOats: {
      about: 'A thick spilled heap of coarse golden oat grains, heaped high with almost no dust.',
      colors: ['#d9a84e', '#7d5a26', '#ffe6a0'],
      params: { grainSize: 0.27, coverage: 1, lumps: 0.75, feather: 0.35, mound: 0.8, shimmer: 0.6, grains: 36, dust: 0 },
    },
    moonlit: {
      about: 'A cool silver-blue patch glinting under moonlight, bright with twinkles and lifting pale mist.',
      colors: ['#7fb2e6', '#2f4f8c', '#e8f4ff'],
      glow: 1.1,
      params: { feather: 0.8, coverage: 0.62, shimmer: 2, dust: 12, grains: 14 },
    },
    sparse: {
      about: 'A small ragged scatter of a few pale grains, thin enough to leave bare ground between them.',
      colors: ['#d8cdb0', '#8f7f5c', '#f6eed9'],
      params: { radius: 1.15, feather: 0.7, lumps: 0.85, coverage: 0.28, grainSize: 0.11, shimmer: 0.7, grains: 5, dust: 3 },
    },
    settledDust: {
      about: 'A quiet matte layer of fine grey dust settled flat on the floor, barely glinting or drifting.',
      colors: ['#b9b0a0', '#7c7466', '#e3dccd'],
      glow: 0,
      params: { feather: 0.85, lumps: 0.28, grainSize: 0.09, coverage: 0.9, mound: 0.15, shimmer: 0.2, grains: 4, dust: 2 },
    },
  },
  build(fx) {
    patch(fx, false);
  },
  // Reduced motion: the same pale patch, calmer, with fewer twinkles and far fewer drifting grains.
  reduced(fx) {
    patch(fx, true);
  },
});
