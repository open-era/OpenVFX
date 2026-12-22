import { defineEffect } from '../../core/index.ts';
import type { Fx, MeshSpec } from '../../core/index.ts';
import { mirrorBlock, swatchPad } from '../../shapes/sliding-mirror-block.ts';

function smooth(t: number) {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
}

// The swatch stands upright in space as a solid printed tile, turned off the camera axis. An extruded slab is the
// tile body; the plate, folded print and sliding crease sit on parallel planes just off its front face. A 45 degree
// camera sees the turned tile and the thickness of its side, and the print and crease shift against the face. The 2D
// projection keeps the authored x and y.
const YAW = -0.3;
const SIN_YAW = Math.sin(YAW);
const COS_YAW = Math.cos(YAW);
const FACING: [number, number, number] = [SIN_YAW, 0, COS_YAW];
const SLAB_DEPTH = 0.42;
const SLAB_BEVEL = 0.07;
// The slab body is inset a little inside the printed rectangle so no solid shows past the plate edge in 2D.
const SLAB_INSET_X = 0.94;
const SLAB_INSET_Y = 0.9;
// Forward offsets off the slab's front face, along the turned normal.
const BLOCK_LIFT = 0.004;
const FOLD_LIFT = 0.016;
const CREASE_LIFT = 0.05;

function build(fx: Fx) {
  const { width, height, bands, slope, coverage, travel, seam, sweepTime } = fx.p as
    Record<'width' | 'height' | 'bands' | 'slope' | 'coverage' | 'travel' | 'seam' | 'sweepTime', number>;
  const phase = fx.rand.range(0, 2 / bands);
  const reach = travel * (fx.reduced ? 0.1 : 1);
  const root = Math.sqrt(fx.intensity);
  const k = swatchPad * root;
  const axis = (u: number) => reach * (2 * smooth((u - 0.1) / sweepTime) - 1);
  const open = (u: number) => smooth(u / 0.13) * smooth((0.96 - u) / 0.18);
  const size = [(u: number) => width * k * open(u), (u: number) => height * k * open(u)] as const;
  // The slab outline is the printed rectangle less the inset lip; its uniform size matches the shapes' scale.
  const slab: MeshSpec['geometry'] = {
    kind: 'extrude',
    outline: [
      [-width * 0.96 * SLAB_INSET_X, -height * 0.93 * SLAB_INSET_Y],
      [width * 0.96 * SLAB_INSET_X, -height * 0.93 * SLAB_INSET_Y],
      [width * 0.96 * SLAB_INSET_X, height * 0.93 * SLAB_INSET_Y],
      [-width * 0.96 * SLAB_INSET_X, height * 0.93 * SLAB_INSET_Y],
    ],
    depth: SLAB_DEPTH,
    bevel: SLAB_BEVEL,
  };
  // The front face of the slab lies this far toward the viewer in the shape's z axis.
  const front = (u: number) => (SLAB_DEPTH / 2) * root * open(u) / COS_YAW;
  const planeAt = (offset: number) => (u: number): [number, number, number] => [0, 0, front(u) + offset / COS_YAW];
  // While the swatch scales open or shut, the slab body stays inside the plate's opaque interior and fades with
  // it, so no solid edge shows through the plate in 2D.
  const body = (u: number) => {
    const o = open(u);
    return root * o * Math.min(1, Math.sqrt(o / 0.4));
  };
  const bodyAlpha = (u: number) => Math.min(1, open(u) / 0.12) ** 3;
  fx.mesh({
    name: 'block', geometry: slab, size: body, alpha: bodyAlpha, rot: YAW,
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.55, emissive: 0.12, fallback: 'none',
  });
  fx.shape(mirrorBlock, {
    name: 'block', size, color: 'secondary', glow: 0, facing: FACING, pos: planeAt(BLOCK_LIFT), p: { layer: 0 },
  });
  fx.shape(mirrorBlock, {
    name: 'folds', size, color: 'primary', color2: 'accent', glow: 0, facing: FACING, pos: planeAt(FOLD_LIFT),
    p: { layer: 1, axis, phase, spacing: 2 / bands, bend: slope, weight: coverage },
  });
  fx.shape(mirrorBlock, {
    name: 'crease', size, color: 'core', color2: 'accent', glow: 0, facing: FACING, pos: planeAt(CREASE_LIFT),
    p: { layer: 2, axis, seam: u => seam * (1 + 0.36 * Math.cos(Math.PI * axis(u))) },
  });
  fx.sound('hit', { at: 0.1 * fx.duration, volume: 0.16, pitch: 1.5 });
}

export default defineEffect({
  id: 'ui.sliding-mirror-block', title: 'Sliding mirror block', category: 'ui',
  use: 'Center on a selected tile to slide a mirror line across its color block and fold the printed bands back on themselves.',
  find: {
    en: ['sliding symmetry across color block', 'moving mirror axis', 'mirrored chevron swatch', 'folding color tile'],
    zh: ['色块滑动对称', '移动镜面对称轴', '镜像折纹', '色块翻折'],
  },
  events: ['ui.select', 'ui.confirm'], kind: 'sweep', objects: ['block'],
  timing: 'once', duration: 1.6, extent: 2.25, extentMax: 2.85,
  params: {
    width: { default: 2.1, min: 1.35, max: 2.7, about: 'Half-width of the swatch in effect units.' },
    height: { default: 1.2, min: 0.72, max: 1.8, about: 'Half-height of the swatch in effect units.' },
    bands: { default: 3.4, min: 2, max: 5, about: 'Number of broad and fine stripe pairs across the print.' },
    slope: { default: 0.36, min: 0.06, max: 0.75, about: 'Horizontal lean of the folds from center to edge.' },
    coverage: { default: 0.53, min: 0.3, max: 0.72, about: 'Share of the color block covered by the print.' },
    travel: { default: 0.77, min: 0.3, max: 0.87, about: 'Distance from the middle to each end of the mirror slide.' },
    seam: { default: 0.024, min: 0.014, max: 0.05, about: 'Half-width of the moving crease relative to the block.' },
    sweepTime: { default: 0.66, min: 0.4, max: 0.74, about: 'Fraction of the play spent sliding the mirror axis.' },
  },
  variants: {
    pinstripe: { about: 'Fine upright pinstripes reflect across a wide selection bar.', params: { bands: 5, slope: 0.08, height: 0.78, coverage: 0.34 } },
    lozenge: { about: 'A near-square tile unfolds into bold diamonds.', params: { width: 1.75, height: 1.7, slope: 0.74, bands: 2.1, coverage: 0.68 } },
    quickFold: { about: 'A thick crease snaps across a short button and holds at the edge.', speed: 1.35, params: { sweepTime: 0.42, travel: 0.84, seam: 0.048, width: 1.5, height: 0.82 } },
  },
  build,
  reduced: build,
});
