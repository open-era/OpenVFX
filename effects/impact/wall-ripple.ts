import { defineEffect, keys } from '../../core/index.ts';
import type { MeshSpec, Vec2, Vec3 } from '../../core/index.ts';
import { wallRelief } from '../../shapes/wall-relief.ts';

const duration = 1.8;

// The relief's quad spans -1..1 and its wall fills a box this half-size (shapes/wall-relief.ts).
const WALL_HALF_W = 0.92;
const WALL_HALF_H = 0.68;
// The solid slab stands just inside the painted relief's silhouette, so flat hosts draw the very same picture:
// its outline sits a safe pixel margin under the soft edge of the face at every size the wall shrinks through.
const SLAB_INSET_W = 0.88;
const SLAB_INSET_H = 0.955;
const SLAB_DEPTH = 0.26;
// The slab gives way before the shrinking wall face gets too small to hide its outline in flat hosts.
const SLAB_FADE = keys([0, 1], [0.78, 1], [0.85, 0]);
// Each painted relief pass stands a hair further off the slab face, as inlaid courses at distinct depths.
const FACE_Z = 0.14;
const PASS_Z = 0.005;
// A solid wall stands above the floor: the effect's centre sits at this height in effect units (the default
// wall's half-height, so its foot rests on the floor in 3D hosts, which place a grounded play at the floor).
// Flat hosts shift the play origin by the same centre, so the 2D picture keeps its exact place and size.
const WALL_LIFT = WALL_HALF_H * 2.2;
// Flat hosts tilt the floor 30 degrees, projecting a mesh's height by cos 30, while a lifting shape keeps its full
// height. The slab's away coordinate carries the exact difference so both line up in flat and spatial views; the
// solid bakes the cancelling depth offset in, since that offset is a function of the parameter-driven reach.
const FLAT_DROP = 2 - Math.sqrt(3);
const SLAB_AWAY = FLAT_DROP * WALL_LIFT;

/** A rounded-rectangle outline in the wall's own right/up plane, matching the relief's rounded box. */
function slabOutline(roundness: number): Vec2[] {
  const w = WALL_HALF_W * SLAB_INSET_W;
  const h = WALL_HALF_H * SLAB_INSET_H;
  const r = Math.min(Math.max(roundness, 0.01) * 0.94, Math.min(w, h) * 0.985);
  const segs = r > 0.12 ? 7 : 4;
  const pts: Vec2[] = [];
  const add = (x: number, y: number): void => {
    const last = pts[pts.length - 1];
    if (!last || Math.hypot(last[0] - x, last[1] - y) > 1e-4) pts.push([x, y]);
  };
  const corners: readonly (readonly [number, number, number])[] = [
    [w - r, h - r, 0],
    [-(w - r), h - r, Math.PI / 2],
    [-(w - r), -(h - r), Math.PI],
    [w - r, -(h - r), (3 * Math.PI) / 2],
  ];
  for (const [cx, cy, start] of corners) {
    for (let i = 0; i <= segs; i += 1) {
      const a = start + (i / segs) * (Math.PI / 2);
      add(cx + r * Math.cos(a), cy + r * Math.sin(a));
    }
  }
  const first = pts[0]!;
  const last = pts[pts.length - 1]!;
  if (pts.length > 1 && Math.hypot(first[0] - last[0], first[1] - last[1]) < 1e-4) pts.pop();
  return pts.map(([x, y]) => [Number(x.toFixed(5)), Number(y.toFixed(5))] as Vec2);
}

type SlabSolid = Extract<MeshSpec['geometry'], { kind: 'custom' }>;

/**
 * The wall slab as one closed solid: a rounded masonry outline (right/up) swept through a real thickness (away),
 * with smooth normals around the rounded corners. `reach` lets the local depth shift keep the slab flush behind
 * the painted face in 3D while its lifted flat projection stays aligned with it.
 */
function slabSolid(roundness: number, reach: number): SlabSolid {
  const outline = slabOutline(roundness);
  const n = outline.length;
  const h = SLAB_DEPTH / 2;
  const depthShift = -SLAB_AWAY / reach;
  const edgeNormals: Vec2[] = outline.map((_, i) => {
    const a = outline[(i + n - 1) % n]!;
    const b = outline[(i + 1) % n]!;
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const len = Math.hypot(dx, dz) || 1;
    return [dz / len, -dx / len];
  });
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  const add = (x: number, y: number, z: number, nx: number, ny: number, nz: number): number => {
    positions.push(x, y, z);
    normals.push(nx, ny, nz);
    return positions.length / 3 - 1;
  };
  const capFront: number[] = [];
  const capBack: number[] = [];
  const sideFront: number[] = [];
  const sideBack: number[] = [];
  for (let i = 0; i < n; i += 1) {
    const [x, z] = outline[i]!;
    const [nx, nz] = edgeNormals[i]!;
    capFront.push(add(x, depthShift - h, z, 0, -1, 0));
    capBack.push(add(x, depthShift + h, z, 0, 1, 0));
    sideFront.push(add(x, depthShift - h, z, nx, 0, nz));
    sideBack.push(add(x, depthShift + h, z, nx, 0, nz));
  }
  for (let i = 1; i < n - 1; i += 1) {
    indices.push(capFront[0]!, capFront[i + 1]!, capFront[i]!);
    indices.push(capBack[0]!, capBack[i]!, capBack[i + 1]!);
  }
  for (let i = 0; i < n; i += 1) {
    const j = (i + 1) % n;
    indices.push(sideFront[i]!, sideFront[j]!, sideBack[j]!);
    indices.push(sideFront[i]!, sideBack[j]!, sideBack[i]!);
  }
  return { kind: 'custom', positions, normals, indices };
}

function ripple(fx: Parameters<Parameters<typeof defineEffect>[0]['build']>[0], calm: boolean) {
  const { radius, roundness, courses, depth, waves, settle, joints } = fx.p as Record<'radius' | 'roundness' | 'courses' | 'depth' | 'waves' | 'settle' | 'joints', number>;
  const reach = radius * Math.sqrt(fx.intensity);
  const scale = keys([0, 0.74], [0.09, 1], [0.75, 1], [0.93, 0]);
  const pressure = keys([0, 0], [0.14, 1], [0.48, 0.86], [1, 0]);
  const size = (u: number) => reach * scale(u);
  const p = {
    roundness, courses: Math.round(courses), waves, joints,
    front: (u: number) => {
      const t = Math.min(1, u / settle);
      return calm ? 0.26 + 0.16 * t : 0.04 + 1.02 * (1.4 * t - 0.4 * t * t);
    },
    lift: (u: number) => depth * (calm ? 0.42 : 1) * pressure(Math.min(1, u / settle)),
  };
  // The affected wall stands upright in space: a solid masonry slab with real thickness, its face carrying
  // the three painted relief passes at slightly different depths. In 2D the slab's silhouette stays under the
  // opaque relief face and the face layers project flat, so the flat picture is unchanged.
  const slabSize = (u: number): number => size(u) * SLAB_FADE(u);
  const relief = (pass: number) => (u: number): Vec3 => [0, WALL_LIFT, (FACE_Z + pass * PASS_Z) * slabSize(u)];
  const slab = slabSolid(roundness, reach);
  fx.mesh({
    name: 'slab', dur: duration, size: slabSize, geometry: slab, variation: 0,
    pos: [0, SLAB_AWAY, WALL_LIFT], color: 'primary', color2: 'secondary', color3: 'accent',
    rim: 0.45, emissive: 0.06, fallback: 'none',
  });
  fx.shape(wallRelief, {
    name: 'wall', dur: duration, size, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    pos: relief(0), facing: 'upright', p: { ...p, pass: 0 },
  });
  fx.shape(wallRelief, {
    name: 'troughs', dur: duration, size, color: 'secondary', color2: 'accent', glow: 0,
    pos: relief(1), facing: 'upright', p: { ...p, pass: 1 },
  });
  fx.shape(wallRelief, {
    name: 'crests', dur: duration, size, color: 'accent', color2: 'core', glow: 0,
    pos: relief(2), facing: 'upright', p: { ...p, pass: 2 },
  });
  fx.sound('hit', { pitch: 0.64 });
}

export default defineEffect({
  id: 'impact.wall-ripple',
  title: 'Wall ripple',
  category: 'impact',
  use: 'Place at the point of contact to make a solid wall buckle in outward waves and settle flat again.',
  find: {
    en: ['wall surface rippling and smoothing', 'brick wall undulation', 'masonry flexes', 'solid surface ripple', 'wall settles flat'],
    zh: ['墙面波动后恢复平整', '砖墙涟漪', '墙体起伏', '表面抚平'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration, extent: 2.2, extentMax: 3.2,
  center: [0, WALL_LIFT],
  kind: 'deform', objects: ['wall'],
  params: {
    radius: { default: 2.2, min: 1.5, max: 3.2, about: 'Half size of the patch of wall in units.' },
    courses: { default: 5, min: 3, max: 8, about: 'Number of staggered rows of blocks.' },
    depth: { default: 1, min: 0.55, max: 1.35, about: 'How far the surface bulges out of alignment.' },
    waves: { default: 2.7, min: 1.45, max: 4, about: 'Number of folds per patch radius.' },
    settle: { default: 0.69, min: 0.42, max: 0.81, about: 'Fraction of the play before the last fold flattens.' },
    roundness: { default: 0.05, min: 0.02, max: 0.68, about: 'Corner radius from square wall to rounded loaf.' },
    joints: { default: 1, min: 0, max: 1, about: 'Strength of the mortar grooves, 0 for an unbroken surface.' },
  },
  variants: {
    dough: {
      about: 'Broad soft folds relax into a smooth mound of bread dough after kneading.',
      colors: { primary: '#ffda91', secondary: '#ad5729', accent: '#ffe8ba', core: '#fff8e1' },
      params: { roundness: 0.68, joints: 0, waves: 1.55, depth: 0.82, settle: 0.59 }, speed: 0.8,
    },
    fortress: {
      about: 'A heavy impact heaves three courses of massive slate blocks out of line.',
      colors: ['#97b5c9', '#475377', '#66cfcc'], params: { courses: 3, depth: 1.3, waves: 2, radius: 2.8 },
    },
    steelPanel: {
      about: 'A smooth steel wall bows at the point of impact and sends bright ripples outward.',
      colors: { primary: '#8496a8', secondary: '#293a4c', accent: '#c7e3f5', core: '#ffffff' },
      params: { joints: 0, roundness: 0.02, depth: 1.18, waves: 2.85, settle: 0.76, radius: 2.2 },
    },
    tremor: {
      about: 'A quick shiver travels through a close weave of small red bricks.',
      colors: ['#ff8755', '#963342', '#ffb845'], params: { courses: 8, waves: 3.8, settle: 0.56 }, speed: 1.3,
    },
  },
  build(fx) { ripple(fx, false); },
  reduced(fx) { ripple(fx, true); },
});
