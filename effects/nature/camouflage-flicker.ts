import { defineEffect, keys } from '../../core/index.ts';
import { buildFlankSolid, camouflageSkin } from '../../shapes/camouflage-skin.ts';

export default defineEffect({
  id: 'nature.camouflage-flicker',
  category: 'nature',
  title: 'Pale spots on camouflaged skin',
  use: 'Play across a hidden creature’s flank while its camouflage falters, hiding the skin part to use the creature’s own hide.',
  find: {
    en: ['camouflaged skin flickering pale spots', 'camouflage flicker', 'blinking white spots', 'mottled hide', 'chromatophores', 'reptile skin', 'dappled scales', 'failing camouflage'],
    zh: ['伪装皮肤闪烁浅色斑点', '变色龙皮肤', '白斑闪烁', '保护色', '色素细胞', '斑驳鳞片'],
  },
  kind: 'glints',
  objects: ['skin'],
  events: ['buff.defense'],
  timing: 'loop',
  duration: 3,
  release: 0.55,
  extent: 1.65,
  extentMax: 2.2,
  params: {
    radius: { default: 1.65, min: 1.05, max: 2.2, about: 'Half width of the skin patch in units, including the rim.' },
    girth: { default: 0.8, min: 0.54, max: 1, about: 'Height of the curved flank relative to its width.' },
    cells: { default: 4.6, min: 3.2, max: 6.6, about: 'Number of pigment cells across half the patch.' },
    opening: { default: 0.32, min: 0.21, max: 0.37, about: 'Radius of each pale spot as a share of its cell.' },
    blotches: { default: 3.4, min: 1.8, max: 6.2, about: 'Frequency of the camouflage islands under the spots.' },
    pulses: { default: 5, min: 2, max: 7, about: 'Average blinks per three-second cycle, rounded to a whole beat.' },
    depth: { default: 0.97, min: 0.3, max: 1, about: 'How far the pigment closes over each pale centre between blinks.' },
  },
  variants: {
    lichen: {
      about: 'Broad ivory spots blink slowly under mossy layers of forest camouflage.',
      colors: ['#759358', '#344838', '#b7bf79', '#fff9d8'],
      params: { cells: 3.3, opening: 0.36, pulses: 2, blotches: 2.4, girth: 0.94 },
    },
    reef: {
      about: 'Fine pearl pinpricks flicker quickly along a narrow turquoise flank.',
      colors: ['#22968e', '#18355e', '#66dbb7', '#ecffff'],
      params: { cells: 6.4, girth: 0.6, pulses: 7, opening: 0.26, blotches: 5.8 },
    },
    sand: {
      about: 'A warm sand pattern leaves most of its cream spots showing between beats.',
      colors: ['#ca985a', '#734433', '#edbc7c', '#ffefd2'],
      params: { depth: 0.38, pulses: 3, opening: 0.35, cells: 5.2, girth: 0.73 },
    },
  },
  build(fx) {
    const { radius, girth, cells, opening, blotches, pulses, depth } = fx.p as Record<
      'radius' | 'girth' | 'cells' | 'opening' | 'blotches' | 'pulses' | 'depth', number>;
    const size = [radius, radius * girth] as const;
    const close = { size: keys([0, 1], [0.23, 0.88], [0.64, 0.15], [0.8, 0]) };
    const p = {
      seed: fx.rand.next(), cells, opening: opening * Math.min(1.08, Math.sqrt(fx.intensity)),
      blotches, pulses: Math.round(pulses), depth: fx.reduced ? depth * 0.22 : depth, calm: fx.reduced ? 1 : 0,
    };
    fx.mesh({
      name: 'skin', size: radius, rot: 0, variation: 0, close,
      geometry: buildFlankSolid(girth),
      color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.28, emissive: 0.05, fallback: 'none',
    });
    fx.shape(camouflageSkin, {
      name: 'skin', size, close, facing: 'upright', pos: [0, 0, 0],
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0, p: { ...p, layer: 0 },
    });
    fx.shape(camouflageSkin, {
      name: 'pigment', size, close, facing: 'upright', pos: [0, 0, 0.03],
      color: 'secondary', color2: 'accent', glow: 0, p: { ...p, layer: 1 },
    });
    fx.shape(camouflageSkin, {
      name: 'spots', size, close, facing: 'upright', pos: [0, 0, 0.06],
      color: fx.recoloured('spots', true) ? 'primary' : 'core', color2: 'accent', glow: 0.15,
      p: { ...p, layer: 2, pearl: fx.recoloured('spots') ? 0 : 1 },
    });
    fx.sound('sweep', { volume: 0.16, pitch: 0.74 });
  },
});
