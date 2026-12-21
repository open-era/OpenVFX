import { defineEffect, type Vec2 } from '../../core/index.ts';
import { forgeBellows, pressureSplit } from '../../shapes/forge-bellows.ts';

function smooth(n: number) {
  const t = Math.min(1, Math.max(0, n));
  return t * t * (3 - 2 * t);
}

// Turned conical brass nozzle along +z (tilted +pi/2 onto +x), matching forge-bellows.ts.
const NOZZLE_PROFILE: readonly Vec2[] = [
  [0.09, 0.29], [0.09, 0.304], [0.12, 0.304], [0.12, 0.414],
  [0.086, 0.414], [0.044, 0.627], [0.065, 0.627], [0.065, 0.66], [0, 0.66],
];

// Hinged board outline pivoted at the nozzle hinge (0, 0), tucked within the painted board silhouette.
const BOARD_SLAB: readonly Vec2[] = [[0.02, -0.04], [-0.89, -0.04], [-0.89, 0.04], [0.02, 0.04]];
// Folding accordion leather pleat slab pivoted at the nozzle hinge (0, 0).
const PLEAT_SLAB: readonly Vec2[] = [[0, -0.036], [-0.87, -0.052], [-0.87, 0.052], [0, 0.036]];

export default defineEffect({
  id: 'light.deflating-bellows',
  title: 'Deflating bellows with light cracks',
  category: 'light',
  use: 'Play at a failing forge or air pump as the handles close and light leaks through the pleats.',
  find: {
    en: ['deflating bellows with light cracks', 'collapsing forge bellows', 'glowing split in accordion folds', 'leaking air pump', 'last puff of forge air'],
    zh: ['漏光的风箱', '风箱泄气', '折叠风箱收缩', '发光裂缝', '锻炉吹气'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 1.5, center: [0, 1.48], extent: 2.15, extentMax: 2.6,
  kind: 'glow', objects: ['bellows'], elemental: true,
  params: {
    opening: { default: 0.54, min: 0.31, max: 0.62, about: 'Initial separation of the two boards at the back of the sack.' },
    folds: { default: 4, min: 3, max: 7, about: 'Number of pleats in the bellows.' },
    depth: { default: 0.067, min: 0.025, max: 0.13, about: 'Depth of the notches between pleats.' },
    grip: { default: 0.22, min: 0.1, max: 0.31, about: 'Length of the handles behind the boards.' },
    squeeze: { default: 0.55, min: 0.33, max: 0.69, about: 'Share of the play taken by the closing stroke.' },
    seam: { default: 0.027, min: 0.013, max: 0.054, about: 'Width of the luminous split across the folds.' },
    reach: { default: 0.69, min: 0.34, max: 1.08, about: 'Distance the escaping air curls past the nozzle.' },
    streams: { default: 3, min: 2, max: 5, about: 'Number of separate wisps in the final breath.' },
  },
  variants: {
    furnace: { about: 'A quick blast of hot air through a broad molten tear.', colors: ['#fb782f', '#722135', '#ffd878'], speed: 1.25, params: { squeeze: 0.36, seam: 0.048, reach: 1.05, streams: 5 } },
    frostLeak: { about: 'An icy slow leak from a densely folded chamber.', colors: ['#63cfff', '#343984', '#adefdf'], speed: 0.8, params: { folds: 6, grip: 0.29, squeeze: 0.67, seam: 0.017 } },
    pocket: { about: 'A small hand pump gives one short double puff.', scale: 0.68, params: { opening: 0.37, folds: 3, streams: 2, reach: 0.4, grip: 0.12 } },
  },
  build(fx) {
    const { opening, folds, depth, grip, squeeze, seam, reach, streams } = fx.p as Record<
      'opening' | 'folds' | 'depth' | 'grip' | 'squeeze' | 'seam' | 'reach' | 'streams', number>;
    const k = Math.sqrt(fx.intensity);
    const bellowsY = 1.48 * k;
    // Align the 3D mesh pivots with the upright bellows faces in the flat 30-degree projection.
    const away = (2 - Math.sqrt(3)) * bellowsY;
    const planeZ = -away;
    const phase = fx.rand.range(0, Math.PI * 2);
    const size = (u: number) => 2 * k * (1 - smooth((u - 0.74) / 0.23));
    const close = (u: number) => smooth((u - 0.06) / squeeze);
    const open = (u: number) => opening * (1 - 0.89 * close(u));
    const heat = (u: number) => (0.3 + 0.7 * smooth(u / 0.19)) * (1 - smooth((close(u) - 0.32) / 0.68));
    const boardDepth = 0.44;
    const pleatDepth = 0.4;
    const foldCount = Math.round(folds);
    const hingeAng = (u: number) => Math.atan(open(u) / 0.91);

    // Solid turned brass nozzle, folding leather pleat slabs and hinged wooden boards squeezing shut in 3D.
    fx.mesh({
      name: 'bellows', dur: 1.5, pos: [0, away, bellowsY], tilt: Math.PI / 2, variation: 0,
      size, geometry: { kind: 'lathe', profile: NOZZLE_PROFILE, segments: 16 },
      color: 'secondary', color2: 'accent', color3: 'primary',
      rim: 0.65, emissive: 0.16, fallback: 'none',
    });
    for (const share of [-0.62, 0, 0.62] as const) {
      fx.mesh({
        name: 'bellows', dur: 1.5, pos: [0, away, bellowsY],
        radius: (u: number) => 0.34 * size(u),
        tilt: (u: number) => share * hingeAng(u),
        variation: 0, size,
        geometry: { kind: 'extrude', outline: PLEAT_SLAB, depth: pleatDepth, bevel: 0.008 },
        color: 'primary', color2: 'secondary', color3: 'accent',
        rim: 0.5, emissive: 0.08, fallback: 'none',
      });
    }
    for (const side of [-1, 1] as const) {
      fx.mesh({
        name: 'bellows', dur: 1.5, pos: [0, away, bellowsY + side * 0.062 * 2 * k],
        radius: (u: number) => 0.34 * size(u),
        tilt: (u: number) => -side * hingeAng(u),
        variation: 0, size,
        geometry: { kind: 'extrude', outline: BOARD_SLAB, depth: boardDepth, bevel: 0.01 },
        color: 'accent', color2: 'secondary', color3: 'primary',
        rim: 0.48, emissive: 0.08, fallback: 'none',
      });
    }
    // Single crisp front bellows face keeping every painted pleat, rivet, handle endcap and ink outline.
    fx.shape(forgeBellows, {
      name: 'bellows', facing: 'upright', dur: 1.5,
      pos: (u: number) => [0, bellowsY, planeZ + 0.22 * size(u)],
      size, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { open, folds: foldCount, depth, grip },
    });
    fx.shape(pressureSplit, {
      name: 'cracks', facing: 'upright', dur: 1.5,
      pos: (u: number) => [0, bellowsY, planeZ + 0.23 * size(u)],
      size, color: 'core', color2: 'accent', color3: 'secondary', glow: 0.12,
      p: { open, seam, heat },
    });
    const n = Math.round(streams);
    for (let i = 0; i < n; i++) {
      const wing = 2 * i / (n - 1) - 1;
      const zSpread = Math.sin(i * 2.1 + phase * 0.25);
      const length = reach * (1 - 0.18 * Math.abs(wing));
      fx.ribbon({
        name: 'breath', at: 0.12 + 0.035 * i, dur: 1.5 * squeeze, color: ['core', 'primary', 'accent'], glow: 0.34,
        path: (s, u): [number, number, number] => [
          k * (1.32 + length * s),
          bellowsY + k * s * (0.36 * wing + 0.095 * Math.sin(6 * s - 5 * u + i + phase)),
          planeZ + k * s * (0.28 * zSpread + 0.08 * Math.cos(6 * s - 5 * u + i + phase)),
        ],
        head: u => 1 - (1 - u) ** 3, tail: u => smooth((u - 0.36) / 0.64),
        width: u => k * 0.115 * Math.sin(Math.PI * u), taper: s => 0.28 + 0.72 * Math.sin(Math.PI * s),
        alpha: u => (Math.sin(Math.PI * u) > 0.02 ? 1 : 0),
      });
    }
    fx.sound('whoosh');
  },
});
