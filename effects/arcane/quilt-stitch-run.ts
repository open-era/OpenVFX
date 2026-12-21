import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { quiltNeedles, quiltPatchwork, quiltStitchRun } from '../../shapes/quilt-stitch-run.ts';

type Params =
  | 'quiltSize'
  | 'patches'
  | 'border'
  | 'stitches'
  | 'stitchLength'
  | 'stitchWidth'
  | 'fronts'
  | 'trail'
  | 'puff'
  | 'needle';

const DURATION = 3;
const RELEASE = 2 / 3;
/** The quilt's half-width occupies 0.72 of the shape quad; the rest leaves room for the soft glow. */
const QUAD = 1 / 0.72;
/** The whole quilt folds shut before the release ends, so no flat theme is left with a ghost. */
const CLOSE = { size: keys([0, 1], [0.40, 0.90], [0.66, 0]) };

/** Shared builder for the full and reduced-motion plays. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { quiltSize, patches, border, stitches, stitchLength, stitchWidth, fronts, trail, puff, needle } = fx.p;
  const k = Math.sqrt(Math.max(0.05, fx.intensity));
  const quadHalf = quiltSize * QUAD * k;
  const uvUnits = quiltSize * QUAD;
  const margin = border / uvUnits;
  const inset = Math.max(margin * 0.55, stitchWidth / uvUnits * 0.5 + 0.012);

  // The quilt itself: the object under the moving stitches.
  fx.shape(quiltPatchwork, {
    name: 'quilt',
    dur: DURATION,
    size: quadHalf,
    close: CLOSE,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: 0,
    p: { patches: Math.round(patches), margin, puff },
  });

  // Running stitches around the binding, lit in a wave travelling counterclockwise around the perimeter.
  fx.shape(quiltStitchRun, {
    name: 'stitches',
    dur: DURATION,
    size: quadHalf,
    close: CLOSE,
    color: 'primary',
    color2: 'accent',
    color3: 'core',
    glow: 0.55,
    p: {
      stitches: Math.round(stitches),
      length: stitchLength,
      width: stitchWidth / uvUnits,
      fronts: Math.round(fronts),
      trail,
      inset,
      calm: calm ? 1 : 0,
    },
  });

  // Bright needle glints riding at each wave front.
  fx.shape(quiltNeedles, {
    name: 'needles',
    dur: DURATION,
    size: quadHalf,
    close: CLOSE,
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    glow: 0.78,
    p: { fronts: Math.round(fronts), calm: calm ? 1 : 0, needle: needle / uvUnits, inset },
  });

  fx.sound('shimmer', { loop: true, volume: 0.24, pitch: calm ? 1.06 : 1.16 });
}

export default defineEffect({
  id: 'arcane.quilt-stitch-run',
  title: 'Glowing Quilt Stitches',
  category: 'arcane',
  use: 'Play over a patchwork quilt when enchanted running stitches and needle glints travel around its stitched border in a gentle endless loop.',
  find: {
    en: [
      'glowing stitches travel around quilt',
      'enchanted quilt stitching loop',
      'magic running stitches circle a patchwork blanket',
      'luminous quilt border stitches',
      'animated quilt seam glow',
    ],
    zh: ['发光针脚绕着被子游走', '拼布被缝线发光巡游', '魔法针脚绕被子一圈', '被子边缘光缝线'],
  },
  events: ['ambient.fireflies', 'objective'],
  timing: 'loop',
  duration: DURATION,
  release: RELEASE,
  extent: 1.45,
  extentMax: 1.86,
  kind: 'pathpulse',
  objects: ['quilt'],
  elemental: true,
  params: {
    quiltSize: { default: 1.15, min: 0.85, max: 1.45, about: 'Half the width of the patchwork quilt in units.' },
    patches: { default: 4, min: 3, max: 5, about: 'Patchwork squares across the quilt, rounded to a whole number.' },
    border: { default: 0.14, min: 0.10, max: 0.20, about: 'Width of the stitched binding border in units.' },
    stitches: { default: 6, min: 4, max: 10, about: 'Running stitches along each side of the quilt, rounded to a whole number.' },
    stitchLength: { default: 0.55, min: 0.30, max: 0.80, about: 'Share of each stitch cell its glowing dash fills.' },
    stitchWidth: { default: 0.085, min: 0.055, max: 0.12, about: 'Thickness of each glowing stitch in units.' },
    fronts: { default: 1, min: 1, max: 3, about: 'Glowing stitch fronts chasing around the border at once, rounded to a whole number.' },
    trail: { default: 0.34, min: 0.10, max: 0.52, about: 'Share of the border each front keeps lit behind it.' },
    puff: { default: 0.6, min: 0, max: 1, about: 'Cushion shading on the quilt patches; 0 for flat patches.' },
    needle: { default: 0.19, min: 0.12, max: 0.26, about: 'Size of the bright needle glint leading each front, in units.' },
  },
  variants: {
    heirloom: {
      about: 'A warm rose-and-ivory heirloom quilt with many tiny hand stitches and a long golden trail.',
      colors: ['#e8a87c', '#7a3b57', '#ffe6b8', '#fff8e7'],
      speed: 0.85,
      params: {
        quiltSize: 1.2, patches: 5, border: 0.16, stitches: 10, stitchLength: 0.4,
        stitchWidth: 0.06, trail: 0.4, puff: 0.85, needle: 0.13,
      },
    },
    quicksilver: {
      about: 'A swift icy-blue set of four bold long stitches with two fast fronts around a smaller quilt.',
      colors: ['#2fa8ff', '#123a7a', '#bdf3ff', '#f2fdff'],
      speed: 1.3,
      params: {
        quiltSize: 1.0, patches: 3, border: 0.12, stitches: 4, stitchLength: 0.8,
        stitchWidth: 0.1, fronts: 2, trail: 0.35, puff: 0.3, needle: 0.18,
      },
    },
    bareStitches: {
      about: 'Only the glowing stitches and needle glints circle the border, for laying over a quilt the game draws itself.',
      colors: ['#ffd166', '#ff5d8f', '#fff6d6', '#ffffff'],
      speed: 1.1,
      params: {
        quiltSize: 1.2, stitches: 8, stitchLength: 0.5, stitchWidth: 0.09,
        fronts: 2, trail: 0.3, needle: 0.17,
      },
      parts: { quilt: { off: true } },
    },
    festivalChase: {
      about: 'Three bright magenta and cyan fronts race around a small chunky-patch quilt with short trails.',
      colors: ['#ff3ea5', '#2bd9ff', '#fff06b', '#ffffff'],
      speed: 1.35,
      params: {
        quiltSize: 1.05, patches: 3, border: 0.17, stitches: 8, stitchLength: 0.45,
        stitchWidth: 0.08, fronts: 3, trail: 0.14, puff: 0.9, needle: 0.19,
      },
    },
    cardBorder: {
      about: 'A single glowing gold-and-mint thread sews a tall portrait card border with one needle ahead and no quilt behind it.',
      colors: ['#ffe08a', '#2a9d7a', '#3fe0a8', '#f2fffa'],
      speed: 1.0,
      params: {
        quiltSize: 1.22, border: 0.13, stitches: 7, stitchLength: 0.62, stitchWidth: 0.075,
        fronts: 1, trail: 0.32, needle: 0.16,
      },
      parts: {
        quilt: { off: true },
        stitches: { stretch: [0.72, 1] },
        needles: { stretch: [0.72, 1] },
      },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
