import { clamp01, defineEffect, ease, fade, keys } from '../../core/index.ts';
import { dryingPlaster, dustOutline, plasterPrint } from '../../shapes/plaster-footprint.ts';

export default defineEffect({
  id: 'earth.plaster-footprint-outline',
  title: 'Footprint drying in plaster',
  category: 'earth',
  use: 'Place on a patch of fresh wet plaster where a bare footprint has just been pressed: the plaster dries from its edge inward and pale powder gathers in a rough outline around the print.',
  find: {
    en: ['drying plaster footprint', 'footprint dust outline', 'powder outlines footprint in plaster', 'wet plaster print drying', 'plaster print dust rim'],
    zh: ['干石膏上的脚印', '石膏脚印粉末轮廓', '湿灰泥脚印变干', '石膏粉尘描出脚印'],
  },
  events: ['footstep'],
  timing: 'once',
  duration: 4,
  extent: 1.5,
  extentMax: 2.2,
  kind: 'creep',
  objects: [],
  params: {
    size: { default: 1, min: 0.85, max: 1.15, about: 'Scale of the footprint and its plaster patch.' },
    turn: { default: 0, min: -0.5, max: 0.5, about: 'Turn of the print on the floor in radians.' },
    drySpeed: { default: 1, min: 0.75, max: 1.4, about: 'How fast the wet plaster dries.' },
    powder: { default: 1, min: 0.5, max: 1.6, about: 'How much pale powder gathers along the outline.' },
    grain: { default: 1, min: 0.4, max: 1.8, about: 'Coarseness of the powder grains and the print edge.' },
    damp: { default: 1, min: 0.75, max: 1.25, about: 'Radius of the damp plaster patch around the print.' },
    motes: { default: 150, min: 60, max: 320, about: 'Number of fine dust motes lifting off the drying print.' },
    lift: { default: 1, min: 0.5, max: 1.6, about: 'How strongly the fine dust lifts and hangs above the print.' },
    settle: { default: 44, min: 0, max: 100, about: 'Number of coarse plaster grains sifting down onto the rim; 0 for none.' },
  },
  variants: {
    chalk: {
      about: 'Pale blue-white finishing plaster that dries slowly under a wide bright ring of chalk dust.',
      colors: ['#c9d6dd', '#4f6878', '#f2f7f7'],
      params: { drySpeed: 0.8, powder: 1.35, grain: 0.7, damp: 1.22, lift: 0.8 },
    },
    mud: {
      about: 'Warm ochre earthen plaster that dries fast with a coarse, heavy band of powder and more dust in the air.',
      colors: ['#b07a4e', '#4f3222', '#f4d09a'],
      params: { drySpeed: 1.35, powder: 1.2, grain: 1.6, damp: 0.85, motes: 200, settle: 70 },
    },
    bare: {
      about: 'Only the footprint and its pale powder outline, with the wet patch and the lifting dust left out.',
      parts: { damp: { off: true }, motes: { off: true } },
      params: { drySpeed: 1.15, powder: 1.35, grain: 1.2 },
    },
  },
  build(fx) {
    const { size, turn, drySpeed, powder, grain, damp, motes, lift, settle } = fx.p as Record<
      'size' | 'turn' | 'drySpeed' | 'powder' | 'grain' | 'damp' | 'motes' | 'lift' | 'settle', number>;
    const D = fx.duration;
    const S = size;
    const t = (u: number) => u * D;
    const fadeOut = (u: number) => ease.smooth(clamp01((t(u) - 3.0) / 0.95));
    const out = (u: number) => 1 - ease.smooth(clamp01((t(u) - 3.84) / 0.15));
    const dry = (u: number) => ease.smooth(clamp01((t(u) - 0.32) / (2.05 / drySpeed)));
    const dust = (u: number) => ease.smooth(clamp01((t(u) - 0.45) / 2.15)) * (1 - fadeOut(u));
    const rot = turn + fx.rand.range(-0.06, 0.06);
    const side = fx.rand.sign();

    // Wet plaster patch: its ragged wet edge recedes inward as the surface dries.
    fx.shape(dryingPlaster, {
      name: 'damp', space: 'ground', pos: [0, 0], rot, dur: D,
      size: 1.38 * S * damp, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0, alpha: out,
      p: { dry, grain },
    });
    // The pressed footprint and its squeezed rim, wet then chalky dry.
    fx.shape(plasterPrint, {
      name: 'print', space: 'ground', pos: [0, 0], rot, dur: D,
      size: 1.28 * S, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0, alpha: out,
      p: { dry, fade: fadeOut, grain, side },
    });
    // Powder creeps on in rough clumps along the rim of the print, then scatters at the end.
    fx.shape(dustOutline, {
      name: 'powder', space: 'ground', pos: [0, 0], rot, dur: D,
      size: 1.28 * S, color: 'accent', color2: 'core', color3: 'primary', glow: 0, alpha: out,
      p: { dust, powder, grain, side },
    });

    // Fine plaster dust lifts and hangs above the drying print in a shallow volume.
    fx.field({
      name: 'motes', sprite: 'mote', count: Math.round(motes * fx.intensity), at: 0.25, emit: 2,
      life: [0.85, 1.6],
      from3d: { shape: 'box', at: [0, 0.07, 0], w: 1.05 * S, h: 0.09 + 0.05 * lift, d: 1.9 * S },
      speed: [0.04, 0.18], gravity: -0.3 * lift, drag: 0.85,
      flow: { strength: 0.07, scale: 0.55, scroll: 0.5, z: 0.12 * lift },
      size: [0.026, 0.058], sizeOver: keys([0, 0.35], [0.25, 1], [0.75, 0.8], [1, 0]),
      alphaOver: fade(0.12, 0.45), color: ['core', 'accent', 'primary'], glow: 0.35,
    });
    // Coarser grains sift down from just above the patch and settle onto the rim.
    fx.field({
      name: 'grains', sprite: 'mote', count: Math.round(settle * fx.intensity), at: 0.35, emit: 1.85,
      life: [0.65, 1.3],
      from3d: { shape: 'box', at: [0, 0.62, 0], w: 1.0 * S, h: 0.14, d: 1.8 * S },
      speed: [0.03, 0.12], gravity: 0.78, drag: 0.35,
      size: [0.032, 0.06], sizeOver: keys([0, 0.6], [0.2, 1], [0.78, 0.85], [1, 0]),
      alphaOver: fade(0.1, 0.62), color: ['accent', 'core', 'primary'], glow: 0.15,
    });
    fx.sound('sweep', { at: 0.08, volume: 0.24, pitch: 0.62 });
    fx.sound('hiss', { at: 0.5, volume: 0.12, pitch: 0.7 });
  },
});
