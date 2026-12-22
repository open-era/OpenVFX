import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { MeshSpec } from '../../core/index.ts';
import { chipSheen } from '../../shapes/chip-sheen.ts';

const duration = 1.6;
// 3D-first: the counters are solid extruded tokens standing upright in space on the floor plane.
// The original shader drawing stays as their painted front faces, set just in front of each solid.
// A flat 2D host looks down 30 degrees on a ground mesh, so a mesh's screen height is
// 0.5 * away + cos(30) * height; the body's away offset cancels the foreshortened lift so the
// solid silhouettes stay centred behind the painted faces in 2D while standing on the floor in 3D.
// Soft themes fade the outer 22% of a painted chip into a see-through rim, so the solid body is
// inset to the drawn chip's fully opaque core: the rim then reads as the same glow halo around the
// solid token, and in 2D the solid never shows through the translucent rim.
const LIFT = 0.78;
const FLAT_COS = Math.sqrt(0.75);
const FLAT_SHIFT = 1 - FLAT_COS;
const DEPTH_K = 2 * FLAT_SHIFT;
const CHIP_INSET = 0.75;
const CHIP_DEPTH = 0.14;
const SEGMENTS = 24;
const RING_SEGMENTS = 22;
const RING_GAP = 0.12;

type Pt = [number, number];

function ellipse(cx: number, cy: number, rx: number, ry: number, segments: number): Pt[] {
  const pts: Pt[] = [];
  for (let i = 0; i < segments; i += 1) {
    const a = (i / segments) * TAU;
    pts.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]);
  }
  return pts;
}

function ring(cx: number, cy: number, rxO: number, ryO: number, rxI: number, ryI: number, segments: number): Pt[] {
  const start = RING_GAP * 0.5;
  const sweep = TAU - RING_GAP;
  const pts: Pt[] = [];
  for (let i = 0; i <= segments; i += 1) {
    const a = start + (sweep * i) / segments;
    pts.push([cx + rxO * Math.cos(a), cy + ryO * Math.sin(a)]);
  }
  for (let i = segments; i >= 0; i -= 1) {
    const a = start + (sweep * i) / segments;
    pts.push([cx + rxI * Math.cos(a), cy + ryI * Math.sin(a)]);
  }
  return pts;
}

// One solid counter in the shader's normalised row units: a round chip (or an open metal ring when the
// painted face has a hole). Radii keep the foreshortened 2D silhouette inside the painted face.
function chipGeometry(slot: number, count: number, arch: number, hole: number): MeshSpec['geometry'] {
  const pitch = 1.92 / count;
  const x = (slot + 0.5 - 0.5 * count) * pitch;
  const outside = Math.abs(x) / (0.96 - 0.5 * pitch);
  const rUv = pitch * (0.485 - 0.055 * outside);
  const cy = arch * (outside - 0.5);
  const rx = rUv;
  const ry = 0.91 * rUv;
  if (hole > 0) {
    // Open metal ring: a narrow band inside the opaque middle of the drawn ring, so its silhouette
    // stays in the drawn band in 2D and its hole clears the drawn opening under the 30 degree squash.
    const y0 = (FLAT_SHIFT * Math.abs(cy)) / ry;
    const inner = Math.max(0.5, Math.min(0.81, (hole + y0 + 0.01) / FLAT_COS));
    const outer = 0.84;
    const band = (outer - inner) * Math.min(rx, ry);
    const bevel = Math.max(0.0004, Math.min(0.003, band * 0.2));
    return {
      kind: 'extrude',
      outline: ring(x, cy, outer * rx, outer * ry, inner * rx, inner * ry, RING_SEGMENTS),
      depth: CHIP_DEPTH, bevel,
    };
  }
  const rxS = CHIP_INSET * rx;
  const ryS = CHIP_INSET * ry;
  const bevel = Math.min(0.02, Math.min(rxS, ryS) * 0.25);
  return { kind: 'extrude', outline: ellipse(x, cy, rxS, ryS, SEGMENTS), depth: CHIP_DEPTH, bevel };
}

function sweep(fx: Parameters<Parameters<typeof defineEffect>[0]['build']>[0], calm: boolean) {
  const { count, arch, hole, span, slant, cut, reach, glide } = fx.p as Record<'count' | 'arch' | 'hole' | 'span' | 'slant' | 'cut' | 'reach' | 'glide', number>;
  const radius = reach * Math.sqrt(fx.intensity);
  const size = keys([0, 0], [0.12, radius], [0.78, radius], [0.96, 0]);
  const travel = (u: number) => {
    const t = Math.min(1, Math.max(0, (u - 0.45) / glide + 0.5));
    return (2 * t - 1) * (calm ? 0.14 : 1.18 + span * 0.72);
  };
  const slots = Math.round(count);
  const holeR = hole - 0.02;
  const p = { count: slots, arch, hole: holeR, span, slant, cut: Math.round(cut), travel };
  // Solid upright counters standing on the floor, each drawn as one extruded chip. Their away offset
  // keeps the flat 2D silhouettes centred behind the painted faces (see the constants above).
  const away = DEPTH_K * LIFT;
  for (let i = 0; i < slots; i += 1) {
    fx.mesh({
      name: 'counters', dur: duration, geometry: chipGeometry(i, slots, arch, holeR), size,
      pos: [0, away, LIFT], variation: 0, color: 'primary', color2: 'secondary', color3: 'accent',
      // The solid joins once the drawn chip is wider than a few pixels; before that the painted dot is all of it.
      alpha: keys([0, 0], [0.018, 0], [0.024, 1], [1, 1]),
      rim: 0.55, emissive: 0.12, fallback: 'none',
    });
  }
  // The painted faces ride just in front of the solid fronts, on upright cards fixed in the scene.
  const faceZ = (u: number): number => -away + 0.5 * CHIP_DEPTH * size(u) + 0.004;
  fx.shape(chipSheen, {
    name: 'counters', dur: duration, size, color: 'primary', color2: 'secondary', color3: 'accent',
    glow: 0, facing: 'upright', pos: (u: number): [number, number, number] => [0, LIFT, faceZ(u)],
    p: { ...p, pass: 0 },
  });
  fx.shape(chipSheen, {
    name: 'sheen', dur: duration, size, color: fx.recoloured('sheen', true) ? 'primary' : 'core',
    color2: 'accent', glow: 0.12, facing: 'upright',
    pos: (u: number): [number, number, number] => [0, LIFT, faceZ(u) + 0.003],
    p: { ...p, pass: 1 },
  });
  fx.shape(chipSheen, {
    name: 'rimLight', dur: duration, size, color: fx.recoloured('rimLight', true) ? 'primary' : 'core',
    color2: 'primary', glow: 0.65, facing: 'upright',
    pos: (u: number): [number, number, number] => [0, LIFT, faceZ(u) + 0.006],
    p: { ...p, pass: 2, span: span * 1.36 },
  });
  fx.sound('coin', { at: duration * 0.45 });
}

export default defineEffect({
  id: 'ui.chip-sheen',
  title: 'Soft sheen sliding over chips',
  category: 'ui',
  use: 'Center this on a wager or reward row to slide a soft reflection across the chips.',
  find: {
    en: ['soft sheen sliding over chips', 'poker chip shine', 'token gloss sweep', 'casino counter shimmer'],
    zh: ['筹码柔光扫过', '筹码反光', '代币光泽', '筹码高光滑过'],
  },
  events: ['pickup.coin'],
  timing: 'once', duration, extent: 2, extentMax: 2.6,
  center: [0, LIFT],
  kind: 'sweep', objects: ['counters'],
  params: {
    count: { default: 3, min: 2, max: 5, about: 'Number of counters sharing the reflection.' },
    arch: { default: 0.21, min: -0.36, max: 0.42, about: 'How far the outside chips lift above the middle.' },
    hole: { default: 0, min: 0, max: 0.72, about: 'Inside radius of the metal rings, 0 for solid chips.' },
    span: { default: 0.32, min: 0.17, max: 0.55, about: 'Half-width of the reflected light.' },
    slant: { default: 0.38, min: -0.8, max: 0.9, about: 'Sideways lean of the passing highlight.' },
    cut: { default: 8, min: 4, max: 12, about: 'Number of contrasting inlays around a chip.' },
    reach: { default: 2, min: 1.35, max: 2.6, about: 'Half-width of the row in world units.' },
    glide: { default: 0.72, min: 0.4, max: 0.86, about: 'Fraction of the play spent crossing the row.' },
  },
  variants: {
    silverRings: {
      about: 'A silver sheen travels across open metal rings for a jewellery reward.',
      colors: ['#aebed1', '#3f506a', '#e1edf7', '#ffffff'], params: { hole: 0.64, span: 0.43, arch: -0.22 },
    },
    doubleStake: {
      about: 'Two large ruby chips catch a narrow stripe when the wager doubles.',
      colors: ['#e13458', '#680a34', '#ffbd8b', '#fffade'], params: { count: 2, cut: 6, span: 0.2, slant: -0.58 },
    },
    jackpot: {
      about: 'A broad golden reflection sweeps over five chips for a big payout.',
      colors: ['#ffb627', '#a44415', '#fff099', '#fffbe3'], params: { count: 5, arch: 0.38, span: 0.51, glide: 0.82 },
    },
  },
  build(fx) { sweep(fx, false); },
  reduced(fx) { sweep(fx, true); },
});
