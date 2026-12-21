import { defineEffect, fall, keys } from '../../core/index.ts';
import { mazePassage } from '../../shapes/maze-passage.ts';

// ---- The 3D corridor -------------------------------------------------------
// The painted raycast view is the 2D projection of a real brick passage standing on the floor in front of
// it. Solids are described in their local frame [right, away (into the scene), up] in units of `size`, the
// display half-width, and scaled with it. Local up 0 is the ground and away 0 is the open near mouth. The far
// end is closed by the painted view, standing upright inside the shell like a distant continuation.
type Solid = { kind: 'custom'; positions: number[]; indices: number[] };
interface Geo { positions: number[]; indices: number[] }

const H_IN = 0.92;     // interior ceiling height above the floor
const H_OUT = 1.20;    // outer roof top
const W_IN = 0.66;     // interior half-width
const W_NEAR = 0.70;   // outer half-width at the near mouth
const W_FAR = 0.90;    // outer half-width at the far end, covering the painted screen
const SLAB = 0.02;     // floor base slab thickness
const TILE = 0.03;     // floor tile thickness above the base
const FLOOR = SLAB + TILE;
const LEN = 1.42;      // corridor length
const DEPTH = 1.0;     // near-mouth position in effect units in front of the centre
const DOOR_TOP = 0.62; // doorway height
const CENTRE_Y = 1.0;  // height of the painted view's centre and the effect centre in the grounded scene

function geo(): Geo { return { positions: [], indices: [] }; }
function tri(g: Geo, a: number[], b: number[], c: number[]): void {
  const i = g.positions.length / 3;
  g.positions.push(a[0]!, a[1]!, a[2]!, b[0]!, b[1]!, b[2]!, c[0]!, c[1]!, c[2]!);
  g.indices.push(i, i + 1, i + 2);
}
// Add a planar quad, turned so its winding faces the outward normal n.
function face(g: Geo, a: number[], b: number[], c: number[], d: number[], n: number[]): void {
  const ux = b[0]! - a[0]!, uy = b[1]! - a[1]!, uz = b[2]! - a[2]!;
  const vx = c[0]! - a[0]!, vy = c[1]! - a[1]!, vz = c[2]! - a[2]!;
  const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  if (nx * n[0]! + ny * n[1]! + nz * n[2]! >= 0) { tri(g, a, b, c); tri(g, a, c, d); }
  else { tri(g, a, d, c); tri(g, a, c, b); }
}
function box(g: Geo, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): void {
  face(g, [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1], [1, 0, 0]);
  face(g, [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0]);
  face(g, [x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [0, 1, 0]);
  face(g, [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0]);
  face(g, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1]);
  face(g, [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [x1, y0, z0], [0, 0, -1]);
}
const outerX = (side: number, y: number): number => side * (W_NEAR + (W_FAR - W_NEAR) * y / LEN);
// A wall piece from ya to yb, za to zb, inner face at W_IN and the outer face flaring toward the far end.
function wallPiece(g: Geo, side: number, ya: number, yb: number, za: number, zb: number): void {
  const xi = side * W_IN, xa = outerX(side, ya), xb = outerX(side, yb);
  face(g, [xi, ya, za], [xi, ya, zb], [xi, yb, zb], [xi, yb, za], [-side, 0, 0]);
  face(g, [xa, ya, za], [xb, yb, za], [xb, yb, zb], [xa, ya, zb], [side, 0, 0]);
  face(g, [xi, ya, za], [xa, ya, za], [xa, ya, zb], [xi, ya, zb], [0, -1, 0]);
  face(g, [xi, yb, za], [xi, yb, zb], [xb, yb, zb], [xb, yb, za], [0, 1, 0]);
  face(g, [xi, ya, zb], [xa, ya, zb], [xb, yb, zb], [xi, yb, zb], [0, 0, 1]);
  face(g, [xi, ya, za], [xa, ya, za], [xb, yb, za], [xi, yb, za], [0, 0, -1]);
}
const solid = (g: Geo): Solid => ({ kind: 'custom', positions: g.positions, indices: g.indices });

// Doorways staggered along the two side walls; the width follows the gap parameter.
function doorways(side: number, gap: number): [number, number][] {
  const w = Math.max(0.20, Math.min(0.46, gap * 0.30));
  const at = side < 0 ? [0.20 * LEN, 0.62 * LEN] : [0.42 * LEN, 0.80 * LEN];
  return at.map(c => [c - w / 2, c + w / 2] as [number, number]);
}

function corridor(gap: number, rows: number, lamp: number) {
  const left = doorways(-1, gap), right = doorways(1, gap);
  // walls: brick shell with the doorway holes; the ceiling closes the roof.
  const walls = geo();
  for (const [side, doors] of [[-1, left], [1, right]] as const) {
    let cur = 0;
    for (const [a, b] of doors) {
      if (a > cur) wallPiece(walls, side, cur, a, 0, H_IN);
      wallPiece(walls, side, a, b, DOOR_TOP, H_IN);
      cur = b;
    }
    if (cur < LEN) wallPiece(walls, side, cur, LEN, 0, H_IN);
  }
  // the roof slab, flared with the walls, closing the top of the passage.
  face(walls, [-W_NEAR, 0, H_OUT], [W_NEAR, 0, H_OUT], [W_FAR, LEN, H_OUT], [-W_FAR, LEN, H_OUT], [0, 0, 1]);
  face(walls, [-W_NEAR, 0, H_IN], [-W_FAR, LEN, H_IN], [W_FAR, LEN, H_IN], [W_NEAR, 0, H_IN], [0, 0, -1]);
  face(walls, [-W_NEAR, 0, H_IN], [W_NEAR, 0, H_IN], [W_NEAR, 0, H_OUT], [-W_NEAR, 0, H_OUT], [0, -1, 0]);
  face(walls, [-W_FAR, LEN, H_IN], [-W_FAR, LEN, H_OUT], [W_FAR, LEN, H_OUT], [W_FAR, LEN, H_IN], [0, 1, 0]);
  face(walls, [W_NEAR, 0, H_IN], [W_FAR, LEN, H_IN], [W_FAR, LEN, H_OUT], [W_NEAR, 0, H_OUT], [1, 0, 0]);
  face(walls, [-W_NEAR, 0, H_IN], [-W_NEAR, 0, H_OUT], [-W_FAR, LEN, H_OUT], [-W_FAR, LEN, H_IN], [-1, 0, 0]);

  // accent door frames round every opening, proud of the inner wall face.
  const frames = geo();
  for (const [side, doors] of [[-1, left], [1, right]] as const) {
    const x0 = side > 0 ? W_IN - 0.035 : -W_IN;
    const x1 = side > 0 ? W_IN : -W_IN + 0.035;
    for (const [a, b] of doors) {
      box(frames, x0, x1, a - 0.04, a, 0, DOOR_TOP);
      box(frames, x0, x1, b, b + 0.04, 0, DOOR_TOP);
      box(frames, x0, x1, a - 0.04, b + 0.04, DOOR_TOP, DOOR_TOP + 0.04);
    }
  }

  // floor: dark slab with a checker of raised tiles, rows along the corridor.
  const base = geo();
  box(base, -W_IN, W_IN, 0, LEN, 0, SLAB);
  const tilesA = geo(), tilesB = geo();
  const cols = 5, rowCount = Math.max(3, Math.min(9, Math.round(rows)));
  const tw = 2 * W_IN / cols, tl = LEN / rowCount, inset = 0.014;
  for (let j = 0; j < rowCount; j += 1) {
    for (let i = 0; i < cols; i += 1) {
      const x0 = -W_IN + i * tw + inset, x1 = x0 + tw - 2 * inset;
      const y0 = j * tl + inset, y1 = y0 + tl - 2 * inset;
      box((i + j) % 2 === 0 ? tilesA : tilesB, x0, x1, y0, y1, SLAB, FLOOR);
    }
  }

  // guide lights: dashed neon rails along both walls, low and high, skipping the low ones over doorways.
  const lights = geo();
  const th = Math.max(0.02, Math.min(0.09, lamp * 0.8));
  const rails = [FLOOR + 0.105 * (H_IN - FLOOR), FLOOR + 0.895 * (H_IN - FLOOR)];
  for (const [side, doors] of [[-1, left], [1, right]] as const) {
    const x0 = side > 0 ? W_IN - 0.028 : -W_IN;
    const x1 = side > 0 ? W_IN : -W_IN + 0.028;
    for (const [k, zc] of rails.entries()) {
      for (let y0 = 0.04; y0 + 0.13 <= LEN - 0.02; y0 += 0.23) {
        const y1 = y0 + 0.13;
        const acrossDoor = k === 0 && doors.some(([a, b]) => y1 > a - 0.06 && y0 < b + 0.06);
        if (!acrossDoor) box(lights, x0, x1, y0, y1, zc - th / 2, zc + th / 2);
      }
    }
  }
  return {
    base: solid(base), tilesA: solid(tilesA), tilesB: solid(tilesB),
    walls: solid(walls), frames: solid(frames), lights: solid(lights),
  };
}

function corridorFx(still: boolean): Parameters<typeof defineEffect>[0]['build'] {
  return fx => {
    const { radius, lens, height, rows, gap, lamp, sway, pace } = fx.p as Record<
      'radius' | 'lens' | 'height' | 'rows' | 'gap' | 'lamp' | 'sway' | 'pace', number>;
    const start = fx.rand.range(0, 4);
    const phase = fx.rand.range(0, Math.PI * 2);
    const intensity = Math.sqrt(fx.intensity);
    const size = radius * intensity;
    const close = { size: fall(0.02) };
    const p = {
      lens, height, rows: Math.round(rows), gap, lamp,
      travel: (u: number) => start + (still ? 0 : 4 * u + pace * Math.sin(2 * Math.PI * u)),
      eye: (u: number) => sway * Math.sin(phase + (still ? 0 : 2 * Math.PI * u)),
    };
    // The passage is built in units of `size`, and stands on the floor at the near mouth DEPTH in front of
    // the origin; the painted view stands upright at its far end as the continuation of the passage.
    const parts = corridor(gap, rows, lamp);
    const pos: [number, number, number] = [0, -DEPTH, 0];
    const farZ = DEPTH - LEN * size + 0.04;
    const viewPos: [number, number, number] = [0, CENTRE_Y, farZ];
    // Stopping shrinks the painted view; the shell shrinks from the near mouth and is gone before the
    // shrinking painting could uncover it in a flat host.
    const shellClose = { size: fall(0.02), alpha: keys([0, 1], [0.25, 0]) };
    // Flat themes draw the painted view alone, as they always did; the shell is soft paint in the others.
    const shellAlpha = fx.look.solid > 0 ? 0 : 1;
    fx.mesh({
      name: 'tiles', geometry: parts.base, pos, size,
      color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.3, emissive: 0.06, fallback: 'none',
      alpha: shellAlpha, close: shellClose,
    });
    fx.mesh({
      name: 'tiles', geometry: parts.tilesA, pos, size,
      color: 'accent', color2: 'secondary', color3: 'primary', rim: 0.3, emissive: 0.16, fallback: 'none',
      alpha: shellAlpha, close: shellClose,
    });
    fx.mesh({
      name: 'tiles', geometry: parts.tilesB, pos, size,
      color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.3, emissive: 0.08, fallback: 'none',
      alpha: shellAlpha, close: shellClose,
    });
    fx.mesh({
      name: 'walls', geometry: parts.walls, pos, size,
      color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.4, emissive: 0.06, fallback: 'none',
      alpha: shellAlpha, close: shellClose,
    });
    fx.mesh({
      name: 'walls', geometry: parts.frames, pos, size,
      color: 'accent', color2: 'secondary', color3: 'primary', rim: 0.5, emissive: 0.2, fallback: 'none',
      alpha: shellAlpha, close: shellClose,
    });
    fx.mesh({
      name: 'guideLights', geometry: parts.lights, pos, size,
      color: 'accent', color2: 'primary', color3: 'core', rim: 0.8, emissive: 0.85, fallback: 'none',
      alpha: shellAlpha, close: shellClose,
    });
    fx.shape(mazePassage, {
      name: 'tiles', size, close, pos: viewPos, facing: 'upright',
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { ...p, layer: 0 },
    });
    fx.shape(mazePassage, {
      name: 'walls', size, close, pos: viewPos, facing: 'upright',
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { ...p, layer: 1 },
    });
    fx.shape(mazePassage, {
      name: 'guideLights', size, close, pos: viewPos, facing: 'upright',
      color: 'accent', color2: 'primary', color3: 'core', glow: 0.34,
      p: { ...p, layer: 2 },
    });
    fx.sound('hit', { when: 'stop', volume: 0.16, pitch: 0.68 });
  };
}

export default defineEffect({
  id: 'ambient.retro-3d-maze-walls',
  title: 'Retro 3D maze walls',
  category: 'ambient',
  use: 'Centre this moving first-person view in an arcade display or portal to show a run through a brick maze.',
  find: {
    en: ['retro 3d maze walls', 'first person labyrinth', 'raycast brick corridor', 'arcade dungeon passage', 'maze screensaver'],
    zh: ['复古三维迷宫墙壁', '第一人称迷宫', '砖墙走廊', '街机地下城', '迷宫屏保'],
  },
  events: ['portal.open'],
  timing: 'loop', duration: 4, release: 0.58,
  extent: 3.2, extentMax: 4.4, center: [0, CENTRE_Y],
  kind: 'lamprow', objects: ['walls', 'tiles'],
  params: {
    radius: { default: 3.2, min: 2.2, max: 4.4, about: 'Half-width of the maze display in world units.' },
    lens: { default: 0.78, min: 0.55, max: 1.15, about: 'Focal length from a wide angle to a long view down the passage.' },
    height: { default: 0.68, min: 0.43, max: 0.91, about: 'Distance from eye level to the floor and ceiling.' },
    rows: { default: 6, min: 3, max: 9, about: 'Number of courses of staggered brickwork on a wall.' },
    gap: { default: 1.4, min: 0.75, max: 2.15, about: 'Width of each opening into a side passage.' },
    lamp: { default: 0.065, min: 0.025, max: 0.14, about: 'Thickness of the inset strips of guide lights.' },
    sway: { default: 0.14, min: 0.025, max: 0.29, about: 'How far the camera leans toward the side passages.' },
    pace: { default: 0.22, min: -0.48, max: 0.48, about: 'Shift the fastest part of the stride from mid-loop toward the ends.' },
  },
  variants: {
    crypt: { about: 'Slow amber lamps over coarse stone for a low dungeon.', colors: ['#b88561', '#493450', '#ffbe42'], speed: 0.62, params: { rows: 4, height: 0.48, lamp: 0.04 } },
    mainframe: { about: 'Fine cyan courses and broad pink lights for a fast digital maze.', colors: ['#26d8ff', '#27338b', '#ff5098'], speed: 1.4, params: { rows: 8, lamp: 0.12, lens: 0.58 } },
    vault: { about: 'Tall jade walls with narrow openings for a fortified passage.', colors: ['#79ecb4', '#195e72', '#ffee83'], params: { height: 0.89, gap: 0.84, lens: 1.1, sway: 0.04 } },
  },
  build: corridorFx(false),
  reduced: corridorFx(true),
});
