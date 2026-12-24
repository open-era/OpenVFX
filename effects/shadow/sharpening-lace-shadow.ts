import { defineEffect, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { lacyShadow } from '../../shapes/sharpening-lace.ts';

type Param = 'columns' | 'openness' | 'sway' | 'cycles' | 'diffuse' | 'length' | 'motes' | 'sun';

/** Four-second loop: a whole number of drawings at 15 fps (toon) and 12 fps (pixel). */
const PERIOD = 4;
const RELEASE = 0.6;
/** Canonical panel width over height, shared by the lace and the floor shadow. */
const PANEL_ASPECT = (0.66 / 0.585) * (1.42 / 1.06);

function make(fx: Fx<Param>, calm: boolean): void {
  const { columns, openness, sway, cycles, diffuse, length, motes, sun } = fx.p as Record<Param, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const spin = Math.max(1, Math.round(cycles));
  const phase = fx.rand.next();
  const swingPhase = fx.rand.next();
  const amp = sway * (calm ? 0.28 : 1);
  const swing = (u: number): number => amp * Math.sin(TAU * (spin * u + swingPhase));
  const veil = (u: number): number => 0.5 + 0.5 * Math.cos(TAU * (u + phase));
  const softOf = (u: number): number => diffuse * Math.pow(veil(u), 1.55) * (calm ? 0.85 : 1);
  const lightOf = (u: number): number => sun * (0.55 + 0.45 * (1 - Math.pow(veil(u), 1.55)));
  const close = { size: keys([0, 1], [0.22, 0.86], [0.69, 0], [1, 0]) };
  const closeMotes = { size: keys([0, 1], [0.35, 0], [1, 0]) };

  const shared = {
    columns: Math.round(columns), open: openness, soft: softOf, swing, phase, rate: spin,
    light: lightOf, aspect: PANEL_ASPECT,
  };

  // 1. Sunlit patch on the floor: widens and brightens as the sun breaks through.
  fx.shape(lacyShadow, {
    name: 'sun', space: 'ground', dur: PERIOD, pos: [0, 0.05 * k, 0.004 * k],
    size: [1.95 * k, 1.15 * k], color: 'secondary', color2: 'primary', color3: 'core',
    glow: soft ? 0.45 : 0, p: { ...shared, pass: 2 }, close,
  });

  // 2. Cast lace shadow on the floor: swings with the lace and sharpens from diffuse to crisp.
  fx.shape(lacyShadow, {
    name: 'shadow', space: 'ground', dur: PERIOD, pos: [0, 0.12 * k, 0.008 * k],
    size: [1.60 * k, 1.02 * k * length], color: 'accent', color2: 'secondary', color3: 'primary',
    glow: 0, p: { ...shared, pass: 0 }, close,
  });

  // 3. The hanging lace panel itself, upright in space and a little behind the shadow.
  fx.shape(lacyShadow, {
    name: 'lace', dur: PERIOD, pos: [0, 1.48 * k, -0.55 * k], facing: 'upright',
    size: [1.42 * k, 1.06 * k], color: 'accent', color2: 'primary', color3: 'core',
    glow: 0, p: { ...shared, pass: 1 }, close,
  });

  // 4. Dust motes drifting in the sunbeam in front of the lace and above the sunlit patch.
  fx.field({
    name: 'motes', sprite: 'mote', rate: motes * fx.intensity, life: [1, 2],
    from3d: { shape: 'box', w: 2.2 * k, h: 1.7 * k, d: 1.0 * k, at: [0, 1.25 * k, 0.25 * k] },
    speed: calm ? [0.02, 0.07] : [0.04, 0.14], spread: 2.2, drag: 1.3, gravity: 0.015,
    flow: calm ? { strength: 0.03, scale: 0.9, scroll: 0.2, z: 0.02 } : { strength: 0.09, scale: 0.9, scroll: 0.35, z: 0.04 },
    size: [0.028 * k, 0.062 * k],
    sizeOver: keys([0, 0.25], [0.1, 1], [0.75, 0.85], [1, 0]),
    color: ['core', 'accent', 'primary'],
    alphaOver: fade(0.15, 0.4), glow: soft ? 0.85 : 0, close: closeMotes,
  });

  fx.sound('wind', { loop: true, volume: 0.08, pitch: 0.8 });
}

export default defineEffect({
  id: 'shadow.sharpening-lace-shadow',
  title: 'Lace shadow sharpening in sunlight',
  category: 'shadow',
  use: 'Place on a sunlit floor beneath a hanging lace valance so the lace and its cast shadow swing together while the shadow sharpens from a diffuse blur to a crisp pattern as the sun breaks through.',
  find: {
    en: [
      'lacy shadows sharpening in sunlight', 'lace shadow sharpening', 'swinging lace shadow in the sun',
      'diffuse shadow turning crisp', 'sunlit lace valance shadow', 'sharpening lace shadow on floor',
    ],
    zh: ['阳光下逐渐变清晰的蕾丝影子', '蕾丝投影由模糊变清晰', '摇摆的蕾丝投影', '日照下的花边影子', '蕾丝窗饰的影子'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  extent: 2.05,
  center: [0, 0.72],
  kind: 'shadow',
  objects: ['lace'],
  params: {
    columns: { default: 5, min: 3, max: 7, about: 'Openwork columns across the lace and its shadow.' },
    openness: { default: 1, min: 0.55, max: 1.35, about: 'Size of the openwork rosettes and eyelets.' },
    sway: { default: 0.2, min: 0.05, max: 0.34, about: 'Swing of the lace and its shadow to either side in radians.' },
    cycles: { default: 1, min: 1, max: 3, about: 'Whole swings of the lace in each four-second loop.' },
    diffuse: { default: 0.85, min: 0.15, max: 1, about: 'How blurred the shadow becomes before it sharpens in the sun.' },
    length: { default: 1, min: 0.75, max: 1.3, about: 'How far the shadow stretches across the sunlit floor.' },
    motes: { default: 14, min: 0, max: 30, about: 'Dust motes drifting in the sunbeam each second; 0 for none.' },
    sun: { default: 1, min: 0.55, max: 1.25, about: 'Brightness of the sunlit patch on the floor.' },
  },
  variants: {
    noon: {
      about: 'A hard midday sun keeps the lace shadow crisp and dark with only a narrow swing.',
      speed: 1.1, params: { diffuse: 0.2, sun: 1.2, sway: 0.14, columns: 4, openness: 1.15 },
    },
    cloudy: {
      about: 'An overcast sky softens the whole shadow to a pale diffuse smear under cool light.',
      colors: ['#a9b8d6', '#4d5b7a', '#f2f5ff'],
      params: { diffuse: 1, sun: 0.62, sway: 0.18, openness: 0.85, length: 0.85 },
    },
    evening: {
      about: 'A long low amber sunset stretches the sharpening lace shadow far across the floor.',
      colors: ['#ffc46b', '#8f4423', '#fff0c2'], speed: 0.75,
      params: { length: 1.28, columns: 7, sway: 0.24, diffuse: 0.7, sun: 1.1 },
    },
    onlyShadow: {
      about: 'Only the swinging lace shadow and its sunlit patch remain, with the hanging lace hidden.',
      objects: false, params: { diffuse: 0.9, sway: 0.26, columns: 6 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
