import { defineEffect } from '../../core/index.ts';
import type { Vec3 } from '../../core/index.ts';
import { portraitLeaf, portraitPrint } from '../../shapes/fading-paper-portrait.ts';

/** Depth of each ink pass in front of the paper face, as a share of the sheet half-height. */
const SILHOUETTE_Z = 0.03;
const FEATURES_Z = 0.06;

export default defineEffect({
  id: 'ambient.fading-paper-portrait',
  title: 'Portrait fading into blank paper',
  category: 'ambient',
  use: 'Place over a diary or keepsake when a remembered face fades out of a paper portrait.',
  find: {
    en: ['portrait fading into blank paper', 'erased portrait', 'face disappearing from a sketch', 'vanishing picture on paper'],
    zh: ['肖像渐渐褪成白纸', '消失的画像', '纸上的人脸褪色', '抹去回忆'],
  },
  events: ['checkpoint'],
  timing: 'once', duration: 3.2, extent: 2.25, extentMax: 2.95,
  kind: 'figure', objects: ['paper'],
  params: {
    size: { default: 2.12, min: 1.45, max: 2.7, about: 'Half-height of the drawing surface including its margin.' },
    span: { default: 0.67, min: 0.59, max: 0.83, about: 'Width of the paper relative to its height.' },
    zoom: { default: 1, min: 0.77, max: 1.08, about: 'Size of the sitter inside the margins.' },
    tilt: { default: 0.075, min: -0.19, max: 0.19, about: 'Angle of the print in radians.' },
    linger: { default: 0.16, min: 0.06, max: 0.34, about: 'Fraction of the play before the first pigment lifts.' },
    grain: { default: 13, min: 5, max: 28, about: 'Number of patches of fading pigment across a half sheet.' },
    fold: { default: 0.19, min: 0.09, max: 0.32, about: 'Depth of the turned paper corner.' },
  },
  variants: {
    sepia: { about: 'An old brown photograph loses its image slowly.', colors: { core: '#ffedcc', primary: '#b4845f', secondary: '#4a251b', accent: '#cf8858' }, speed: 0.76, params: { tilt: -0.14, grain: 8 } },
    miniature: { about: 'A small upright keepsake with a wide margin clears quickly.', params: { size: 1.5, tilt: 0, zoom: 0.8, span: 0.75, linger: 0.08 }, speed: 1.4 },
    closeup: { about: 'A tight, large portrait holds its gaze before the colours drain.', params: { size: 2.56, zoom: 1.08, span: 0.61, fold: 0.1, linger: 0.3, grain: 23 } },
  },
  build(fx) {
    const { size, span, zoom, tilt, linger, grain, fold } = fx.p as Record<'size' | 'span' | 'zoom' | 'tilt' | 'linger' | 'grain' | 'fold', number>;
    const radius = size * Math.sqrt(fx.intensity);
    const rot = tilt + fx.rand.range(-0.033, 0.033);
    const salt = fx.rand.range(1, 29);
    const sheet = (u: number) => {
      const t = Math.min(1, Math.max(0, (u - 0.81) / 0.17));
      return radius * (1 - t * t * (3 - 2 * t));
    };
    // The portrait is an upright plate standing in the scene instead of a camera-facing card: the paper sheet
    // stands on the vertical plane through the origin, and the broad silhouette and the fine engraved features
    // float just in front of its face as two separate depth slices. Flat hosts ignore z and facing, so the 2D
    // picture stays exactly where it was.
    const depth = (share: number): Vec3 => [0, 0, share * radius];
    fx.shape(portraitLeaf, {
      name: 'paper', dur: 3.2, size: sheet, rot, color: 'primary', color2: 'core', color3: 'secondary', glow: 0,
      pos: depth(0), facing: 'upright',
      p: { span, fold, salt },
    });
    // The broad wash lifts first. The fine strokes around the eyes last a little longer.
    for (const detail of [0, 1]) {
      const start = linger + 0.08 * detail;
      const end = 0.66 + 0.08 * detail;
      fx.shape(portraitPrint, {
        name: detail ? 'features' : 'silhouette', dur: 3.2 * end, size: radius, rot,
        pos: depth(detail ? FEATURES_Z : SILHOUETTE_Z), facing: 'upright',
        color: 'secondary', color2: detail ? 'primary' : 'accent', color3: 'core', glow: 0,
        p: { zoom, detail, salt, grain, fade: u => Math.max(0, (u * end - start) / (end - start)) },
      });
    }
    fx.sound('sweep', { at: 3.2 * linger, volume: 0.19, pitch: 0.83 });
  },
});
