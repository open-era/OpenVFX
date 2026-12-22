import { defineEffect, TAU } from '../../core/index.ts';
import type { Fx, MeshSpec } from '../../core/index.ts';
import { rotatingGrid } from '../../shapes/rotating-grid.ts';

type Param = 'radius' | 'cells' | 'bar' | 'turns' | 'surge' | 'height' | 'softness' | 'depth' | 'pool';

/** Grid half-span inside the quad, so the turning square never leaves its corners. */
const SPAN = 0.68;
/** Outer frame thickness as a multiple of the inner bar width. */
const RIM = 1.35;
/** Narrowest bar in grid units, so thin lattices still read at small sizes. */
const MIN_BAR = 0.07;
/** Slab thickness of the grille bars relative to their half-span. */
const SLAB = 0.11;

/** One closed box in the lattice's local frame: right x, away y, up z. */
function box(positions: number[], indices: number[], x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): void {
  const b = positions.length / 3;
  const corners: readonly (readonly [number, number, number])[] = [
    [x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0],
    [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1],
  ];
  for (const q of corners) positions.push(q[0], q[1], q[2]);
  const quad = (a: number, c: number, d: number, e: number): void => {
    indices.push(b + a, b + c, b + d, b + a, b + d, b + e);
  };
  quad(0, 3, 2, 1);
  quad(4, 5, 6, 7);
  quad(1, 2, 6, 5);
  quad(0, 4, 7, 3);
  quad(3, 7, 6, 2);
  quad(0, 1, 5, 4);
}

/** An n-sided prism standing on the up axis. */
function prism(positions: number[], indices: number[], r: number, z0: number, z1: number, sides: number): void {
  const b = positions.length / 3;
  for (let i = 0; i < sides; i += 1) {
    const a = (i / sides) * TAU;
    positions.push(Math.cos(a) * r, Math.sin(a) * r, z0);
    positions.push(Math.cos(a) * r, Math.sin(a) * r, z1);
  }
  for (let i = 0; i < sides; i += 1) {
    const j = (i + 1) % sides;
    const lo = b + i * 2;
    const nlo = b + j * 2;
    indices.push(lo, nlo, nlo + 1, lo, nlo + 1, lo + 1);
  }
  const top = positions.length / 3;
  positions.push(0, 0, z1);
  const bot = positions.length / 3;
  positions.push(0, 0, z0);
  for (let i = 0; i < sides; i += 1) {
    const j = (i + 1) % sides;
    indices.push(top, b + i * 2 + 1, b + j * 2 + 1);
    indices.push(bot, b + j * 2, b + i * 2);
  }
}

/** The turning lattice as one solid: inner bars on every cell boundary, a heavier outer frame, a hub boss and spindle. */
function latticeSolid(cells: number, bar: number): MeshSpec['geometry'] {
  const pitch = 2 / cells;
  const bw = Math.max(bar * pitch, MIN_BAR);
  const fw = bw * RIM;
  const hubR = Math.max(0.16, bw * 0.9);
  const z0 = -SLAB * 0.5;
  const z1 = SLAB * 0.5;
  const positions: number[] = [];
  const indices: number[] = [];
  for (let k = 1; k < cells; k += 1) {
    const at = -1 + k * pitch;
    box(positions, indices, -1, 1, at - bw / 2, at + bw / 2, z0, z1);
    box(positions, indices, at - bw / 2, at + bw / 2, -1, 1, z0, z1);
  }
  box(positions, indices, -1, 1, 1 - fw, 1, z0, z1);
  box(positions, indices, -1, 1, -1, -1 + fw, z0, z1);
  box(positions, indices, 1 - fw, 1, -1, 1, z0, z1);
  box(positions, indices, -1, -1 + fw, -1, 1, z0, z1);
  prism(positions, indices, hubR, z0, SLAB * 1.9, 8);
  prism(positions, indices, hubR * 0.55, SLAB * 1.9, SLAB * 3.2, 8);
  return { kind: 'custom', positions, indices };
}

function turn(fx: Fx<Param>, calm: boolean): void {
  const { radius, cells, bar, turns, surge, height, softness, depth, pool } = fx.p as Record<Param, number>;
  const k = Math.sqrt(fx.intensity);
  const R = radius * k;
  const n = Math.max(2, Math.round(cells));
  const spins = Math.max(1, Math.round(turns));
  const start = fx.rand.range(0, TAU);
  const dir = fx.rand.sign() || 1;
  const swing = Math.max(0, surge);
  const angle = (u: number): number => calm
    ? start + dir * 0.42 * Math.sin(TAU * u)
    : start + dir * (TAU * spins * u + swing * Math.sin(TAU * u));
  // Soft themes fade the standing layers out over the release; flat themes shrink them away, so nothing lingers as a ghost.
  const fadeOut = (u: number): number => Math.max(0, 1 - u * u) ** 2;
  const close = fx.look.solid > 0 ? { size: fadeOut } : { alpha: fadeOut };
  const shared = {
    cells: n, gcells: Math.max(1, n - 1), span: SPAN, bar, frame: RIM, angle,
    softness: softness / Math.max(R, 0.2), depth, pool,
  };

  // The lit ground pool the turning shadow falls on.
  fx.shape(rotatingGrid, {
    name: 'patch', dur: fx.duration, space: 'ground', size: R, glow: 0, close,
    color: 'primary', color2: 'secondary', color3: 'core',
    p: { ...shared, pass: 0 },
  });
  // The soft penumbra around the cast bars.
  fx.shape(rotatingGrid, {
    name: 'penumbra', dur: fx.duration, space: 'ground', size: R, glow: 0, close,
    color: 'accent', color2: 'secondary', color3: 'primary',
    p: { ...shared, pass: 1 },
  });
  // The solid rotating grid shadow itself.
  fx.shape(rotatingGrid, {
    name: 'shadow', dur: fx.duration, space: 'ground', size: R, glow: 0, close,
    color: 'accent', color2: 'secondary', color3: 'primary',
    p: { ...shared, pass: 2 },
  });
  // The turning grille overhead; flat views draw its top-down grille card instead.
  fx.mesh({
    name: 'lattice',
    geometry: latticeSolid(n, bar),
    dur: fx.duration,
    size: R * SPAN,
    pos: [0, 0, height],
    rot: angle,
    variation: 0,
    color: 'primary', color2: 'secondary', color3: 'core',
    rim: 0.72, emissive: 0.1,
    close,
    fallback: {
      shape: rotatingGrid,
      spec: {
        space: 'ground', dur: fx.duration, size: R * ((n - 1) / n), pos: [0, 0.16 * height],
        color: 'core', color2: 'primary', color3: 'accent',
        glow: 0, close,
        p: { ...shared, pass: 3 },
      },
    },
  });
  fx.sound('hum', { loop: true, volume: 0.14 });
}

export default defineEffect({
  id: 'shadow.rotating-grid',
  title: 'Rotating grid shadow',
  category: 'shadow',
  kind: 'shadow',
  objects: ['lattice'],
  use: 'Centre on a lit patch of floor under a turning lattice or grille to cast a solid grid shadow that rotates around the ground.',
  find: {
    en: [
      'rotating grid shadows on ground',
      'turning lattice shadow on the floor',
      'spinning grille cast shadow',
      'rotating grate shadow',
      'turning trellis shadow',
      'rotating window grid shadow',
    ],
    zh: ['地面上旋转的格子阴影', '转动的栅格投影', '旋转格栅的地面阴影', '旋转的格子光影', '旋转的窗格影子'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: 4,
  release: 0.8,
  extent: 2.1,
  extentMax: 2.9,
  params: {
    radius: { default: 2.1, min: 1.5, max: 2.9, about: 'Half span of the lit ground patch and the turning grid shadow.' },
    cells: { default: 4, min: 2, max: 7, about: 'Number of square openings across the turning lattice.' },
    bar: { default: 0.2, min: 0.08, max: 0.34, about: 'Thickness of each lattice bar as a share of a cell.' },
    turns: { default: 1, min: 1, max: 3, about: 'Full turns the lattice and its shadow make each loop.' },
    surge: { default: 0.18, min: 0, max: 0.5, about: 'How unevenly the turn speeds up and eases, in radians of sway; 0 for a steady spin.' },
    height: { default: 1.35, min: 0.8, max: 1.9, about: 'Height of the turning grille above the ground.' },
    softness: { default: 0.09, min: 0.025, max: 0.2, about: 'Spread of the penumbra around the cast shadow bars, in effect units.' },
    depth: { default: 0.86, min: 0.45, max: 1, about: 'Darkness of the cast grid shadow.' },
    pool: { default: 0.92, min: 0.55, max: 0.98, about: 'Share of the ground patch that the lit pool fills.' },
  },
  variants: {
    sunset: {
      about: 'A warm, low three-by-three lattice turns slowly and throws a broad soft shadow over an amber floor.',
      colors: ['#ff9a3c', '#6b2d4f', '#ffd07a', '#fff2c8'],
      speed: 0.75,
      params: { cells: 3, bar: 0.24, turns: 1, surge: 0.32, softness: 0.16, depth: 0.78, pool: 0.88 },
    },
    fineGrate: {
      about: 'A tight iron grate of many thin bars spins quickly over a cool blue floor with crisp shadow edges.',
      colors: ['#9fd8ff', '#2d3f66', '#c7f0ff', '#ffffff'],
      speed: 1.15,
      params: { cells: 7, bar: 0.14, turns: 2, surge: 0, softness: 0.03, depth: 0.72 },
    },
    hardSun: {
      about: 'A bold two-by-two trellis hangs high in bright sun, throwing a dark, crisp shadow across a bright floor.',
      colors: ['#ffe066', '#7a3b1e', '#ff9f43', '#fffbe0'],
      params: { cells: 2, bar: 0.3, turns: 1, surge: 0.45, softness: 0.028, depth: 1, height: 1.85, pool: 0.98 },
    },
    bareShadow: {
      about: 'Only the turning grid shadow sweeps across the lit floor, with no grille above it.',
      params: { cells: 5, depth: 0.92, surge: 0.28, softness: 0.1 },
      parts: { lattice: { off: true } },
    },
  },
  build(fx) { turn(fx, false); },
  reduced(fx) { turn(fx, true); },
});
