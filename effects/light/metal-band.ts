import { defineEffect, keys } from '../../core/index.ts';
import type { MeshSpec } from '../../core/index.ts';
import { metalBand } from '../../shapes/metal-band.ts';

type Painter = Parameters<Parameters<typeof defineEffect>[0]['build']>[0];

/** Thickness of the solid blade in local units, before the layer size scales it. */
const BLADE_DEPTH = 0.18;
/** Clearance between the solid's front face and the surface passes, in local units. */
const SURFACE_GAP = 0.006;

/**
 * Outline of the blade in the normalised plane of the original drawing:
 * quarter-units across its half-length and `depth`-scaled units across its
 * half-height, with the chiselled point and the slightly clipped heel.
 */
function bladeOutline(depth: number, tip: number): [number, number][] {
  const up = (v: number): number => depth * v;
  const heel = -0.92 + 0.24 * (1 - 0.68);
  return [
    [heel, up(-1)],
    [0.92 - tip, up(-1)],
    [0.92, up(0)],
    [0.92 - tip, up(1)],
    [heel, up(1)],
    [-0.92, up(0.68)],
    [-0.92, up(-0.68)],
  ];
}

function sweep(fx: Painter, calm: boolean) {
  const { length, depth, tip, lean, width, lip, crossing, polish } = fx.p as Record<'length' | 'depth' | 'tip' | 'lean' | 'width' | 'lip' | 'crossing' | 'polish', number>;
  const k = length * Math.sqrt(fx.intensity);
  const open = keys([0, 0], [0.12, 1], [0.73, 1], [0.83, 0.6], [0.95, 0]);
  const center = (u: number) => {
    const t = Math.max(0, Math.min(1, (u - 0.44) / crossing + 0.5));
    const progress = 2 * t - 1 + 0.06 * Math.sin(2 * Math.PI * t);
    if (calm) return progress * 0.13;
    const shift = 0.55 * depth * lean;
    return progress * (0.94 + width + Math.abs(shift) + lip) - shift;
  };
  const sizeAt = (u: number): number => k * open(u);
  const blade: MeshSpec['geometry'] = {
    kind: 'extrude', outline: bladeOutline(depth, tip), depth: BLADE_DEPTH, bevel: 0.018,
  };
  const faceZ = (u: number, lift: number): [number, number, number] =>
    [0, 0, (BLADE_DEPTH / 2 + SURFACE_GAP + lift) * sizeAt(u)];
  const surface = {
    dur: 1, size: sizeAt, rot: 0.22, glow: 0, facing: [0, 0, 1] as [number, number, number],
  };
  const facet = { depth, tip, lean, halfBand: width, center, lip };
  // The blade itself is a solid extrusion with real thickness; the tilt matches the 2D roll.
  fx.mesh({
    name: 'blade', geometry: blade, size: sizeAt, tilt: -0.22, dur: 1,
    color: 'primary', color2: 'secondary', color3: 'accent',
    rim: 0.5, emissive: 0.1, fallback: 'none',
  });
  fx.shape(metalBand, {
    ...surface, name: 'blade', color: 'primary', color2: 'secondary', color3: 'accent',
    pos: (u: number) => faceZ(u, 0), p: { ...facet, pass: 0 },
  });
  fx.shape(metalBand, {
    ...surface, name: 'band', color: 'secondary', color2: 'primary',
    pos: (u: number) => faceZ(u, 0.006), p: { ...facet, pass: 1, tone: fx.recoloured('band') ? 1 : polish },
  });
  fx.shape(metalBand, {
    ...surface, name: 'rim', color: 'accent', color2: 'core',
    pos: (u: number) => faceZ(u, 0.012), p: { ...facet, pass: 2 },
  });
  fx.sound('whoosh', { volume: 0.32, pitch: 1.35 });
}

export default defineEffect({
  id: 'light.metal-band',
  title: 'Dark band on metal',
  category: 'light',
  use: 'Centre on a drawn weapon to send a dark reflection along its bevel, or hide the blade to sweep over your own metalwork.',
  find: {
    en: ['dark band streaking on metal', 'moving shadow on steel', 'metal blade reflection', 'polished bevel sweep'],
    zh: ['金属表面暗带划过', '刀刃反光', '钢铁暗纹扫光'],
  },
  events: ['attack.slash'],
  timing: 'once', duration: 1, extent: 2, extentMax: 2.7,
  kind: 'sweep', objects: ['blade'],
  params: {
    length: { default: 2, min: 1.25, max: 2.7, about: 'Half-length of the polished surface in units.' },
    depth: { default: 0.24, min: 0.14, max: 0.38, about: 'Blade thickness relative to its length.' },
    tip: { default: 0.36, min: 0.06, max: 0.64, about: 'Length of the taper to the blade point.' },
    lean: { default: 0.76, min: -0.95, max: 1.15, about: 'Slope of the reflection across each facet.' },
    width: { default: 0.16, min: 0.065, max: 0.3, about: 'Half-width of the travelling band relative to blade length.' },
    lip: { default: 0.027, min: 0.012, max: 0.058, about: 'Width of the glints bordering the band.' },
    crossing: { default: 0.78, min: 0.48, max: 0.88, about: 'Seconds for the reflection to travel from heel to tip.' },
    polish: { default: 0.17, min: 0.06, max: 0.72, about: 'Light returned by the dark reflection before recolouring.' },
  },
  variants: {
    whiteGleam: {
      about: 'A fine white streak races over a slender steel blade as it clears the scabbard.',
      params: { width: 0.08, depth: 0.17, tip: 0.54, crossing: 0.6, lip: 0.016 },
      parts: { blade: { colors: ['#7697b1', '#1a2b49', '#c6e3ef'] }, band: { colors: ['#ffffff', '#f4fbff'] }, rim: { colors: '#ffffff' } },
    },
    bronze: {
      about: 'A broad bronze edge catches a slow, backward-slanting reflection.',
      params: { lean: -0.87, depth: 0.35, tip: 0.13, width: 0.24 }, speed: 0.74,
      parts: { blade: { colors: ['#cc7130', '#702515', '#ffe3a1'] }, rim: { colors: '#ffda88' } },
    },
    blackGlass: {
      about: 'A violet mirror stripe cuts across a short obsidian point.',
      params: { tip: 0.63, length: 1.47, depth: 0.37, lean: 0.12, lip: 0.05 },
      parts: { blade: { colors: ['#372563', '#141333', '#9773d1'] }, band: { colors: ['#a65cff', '#6333ae'] }, rim: { colors: '#ffa8fc' } },
    },
  },
  build(fx) { sweep(fx, false); },
  reduced(fx) { sweep(fx, true); },
});
