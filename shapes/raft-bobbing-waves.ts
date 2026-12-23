// Shapes and solid geometry for water.raft-bobbing-waves: the rolling sea surface painted on the water plane, and
// the solids of the log raft (deck of five logs, two cross lashings, a turned mast and a swallowtail pennant) and
// the travelling swell ridges that rise from the water under it.
import { defineShape } from '../core/define.ts';
import type { Vec2 } from '../core/types.ts';

const SWELL = `
// Crest lines bow in y with one fixed and one slowly drifting bend; both vanish at y = 0 so the analytic raft
// motion and the rise of the three-dimensional crest ridges line up with the painted swell at the centre.
float raftBend(float y, float u) {
  float w1 = sin(y * 1.05 + p_ph1) - sin(p_ph1);
  float w2 = sin(y * 2.2 - 6.2831853 * u + p_ph2) - sin(-6.2831853 * u + p_ph2);
  return p_warp * (w1 + 0.42 * w2);
}
float raftSwell(float ph) {
  float c = clamp(0.5 + 0.5 * cos(ph), 0.0, 1.0);
  return pow(c, 1.55);
}
float raftPrimary(vec2 uv) {
  float x = uv.x * p_spanX;
  float y = uv.y * p_spanY;
  float ph = p_kx * x - p_crests * 6.2831853 * (U - p_u0) + raftBend(y, U);
  return raftSwell(ph);
}`;

export const rollingSea = defineShape({
  name: 'raft-rolling-sea',
  about:
    'A rolling sea patch on the water plane: c0 the lit swell face, c1 the deep trough, c2 the foam cap along each ' +
    'crest. kx is the swell frequency, crests how many pass per cycle, u0 when a crest crosses the centre, warp ' +
    'the bend of the crest lines, foam the cap width, and ph1 and ph2 seed the wandering crest lines.',
  params: {
    kx: 2.67, spanX: 2.75, spanY: 2.45, crests: 1, u0: 0.125, warp: 1.3, skx: 4.54, soff: 0, ph1: 0, ph2: 0, foam: 0.6,
  },
  glsl: `${SWELL}
vec4 shape(vec2 uv) {
  vec2 q = abs(uv) - vec2(0.68, 0.70);
  float e = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.14;
  e += 0.022 * sin(uv.x * 3.1 + PLAY * 6.2831853 + U * 6.2831853) * cos(uv.y * 2.6 - PLAY * 4.1 + U * 6.2831853);
  float body = fillw(e, 0.22);
  if (body < 0.002) return vec4(c0, 0.0);
  float x = uv.x * p_spanX;
  float y = uv.y * p_spanY;
  float p1 = raftPrimary(uv);
  float p1x = raftPrimary(uv + vec2(0.02, 0.0));
  float ph2 = p_skx * x - 6.2831853 * (U - p_u0) + p_soff + 0.35 * sin(y * 1.7 + p_ph1);
  float p2 = raftSwell(ph2);
  float h = clamp(0.80 * p1 + 0.20 * p2, 0.0, 1.0);
  float face = clamp((p1x - p1) * 7.0, -1.0, 1.0);
  float lit = smoothstep(0.10, 0.72, h + 0.22 * face);
  vec3 rgb = mix(c1 * 0.82, c0, lit);
  // Sunlit front face of each swell catches the body colour with a touch of crest foam.
  float front = smoothstep(0.12, 0.8, face) * smoothstep(0.18, 0.62, p1);
  rgb = mix(rgb, mix(c0, c2, 0.22), 0.6 * front);
  // Foam cap along the crest ridge, its width set by foam.
  float fw = mix(0.30, 0.09, clamp(p_foam, 0.0, 1.0));
  float cap = smoothstep(1.0 - fw, 1.0 - fw * 0.35, p1 + 0.10 * face);
  rgb = mix(rgb, c2, cap * (0.62 + 0.38 * clamp(p_foam, 0.0, 1.0)));
  // A thin pale lip of foam on the very top of each crest.
  float lip = smoothstep(0.94, 1.0, p1);
  rgb = mix(rgb, mix(c2, c0, 0.35), lip * 0.55);
  // Deep tone near the shore edge closes the patch.
  rgb = mix(rgb, c1 * 0.7, 0.5 * (1.0 - smoothstep(-0.18, 0.0, e)));
  return vec4(inked(rgb, e), body);
}`,
});

// ---------------------------------------------------------------- solids

/** Orient a triangle away from an interior point so every face winds counterclockwise from outside. */
function addTri(
  positions: number[], indices: number[], ia: number, ib: number, ic: number,
  inside: readonly [number, number, number],
): void {
  const ax = positions[ia * 3]!, ay = positions[ia * 3 + 1]!, az = positions[ia * 3 + 2]!;
  const bx = positions[ib * 3]!, by = positions[ib * 3 + 1]!, bz = positions[ib * 3 + 2]!;
  const cx = positions[ic * 3]!, cy = positions[ic * 3 + 1]!, cz = positions[ic * 3 + 2]!;
  const ux = bx - ax, uy = by - ay, uz = bz - az;
  const vx = cx - ax, vy = cy - ay, vz = cz - az;
  const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  const mx = (ax + bx + cx) / 3 - inside[0];
  const my = (ay + by + cy) / 3 - inside[1];
  const mz = (az + bz + cz) / 3 - inside[2];
  if (nx * mx + ny * my + nz * mz >= 0) indices.push(ia, ib, ic);
  else indices.push(ia, ic, ib);
}

/** One round log lying along x, its octagonal cross-section centred at (y, zc). */
function addLog(
  positions: number[], indices: number[], y: number, zc: number, r: number, half: number,
): void {
  const sides = 8;
  const base = positions.length / 3;
  const ring: [number, number][] = [];
  for (let i = 0; i < sides; i += 1) {
    const a = (i / sides) * Math.PI * 2 + Math.PI / sides;
    ring.push([y + Math.cos(a) * r, zc + Math.sin(a) * r]);
  }
  for (const x of [-half, half]) {
    for (const [py, pz] of ring) positions.push(x, py, pz);
  }
  const inside: [number, number, number] = [0, y, zc];
  const left = base;
  const right = base + sides;
  for (let i = 0; i < sides; i += 1) {
    const j = (i + 1) % sides;
    addTri(positions, indices, left + i, left + j, right + j, inside);
    addTri(positions, indices, left + i, right + j, right + i, inside);
    if (i > 0 && i + 1 < sides) {
      addTri(positions, indices, left, left + i, left + j, inside);
      addTri(positions, indices, right, right + i, right + j, inside);
    }
  }
}

function buildHull(): { kind: 'custom'; positions: number[]; indices: number[] } {
  const positions: number[] = [];
  const indices: number[] = [];
  const rows: readonly [number, number][] = [
    [-0.43, 0.95], [-0.215, 0.99], [0, 0.93], [0.215, 0.97], [0.43, 0.94],
  ];
  for (const [y, half] of rows) addLog(positions, indices, y, 0.102, 0.103, half);
  return { kind: 'custom', positions, indices };
}

export const RAFT_HULL = buildHull();

/** A cross lashing: a small squared bar laid across the logs, its own origin at its centre. */
export const BAR_SOLID = {
  kind: 'extrude' as const,
  outline: [[-0.055, -0.045], [0.055, -0.045], [0.055, 0.045], [-0.055, 0.045]] as readonly Vec2[],
  depth: 1.18,
  bevel: 0.014,
};

/** The turned mast, tapering up to a small collar and a rounded tip, its origin at its foot. */
export const RAFT_MAST = {
  kind: 'lathe' as const,
  profile: [
    [0.06, 0], [0.057, 0.14], [0.041, 0.83], [0.032, 1.29], [0.055, 1.33], [0.032, 1.45], [0, 1.5],
  ] as readonly Vec2[],
  segments: 8,
};

/** The swallowtail pennant, its origin at the mast where it is tied. */
export const RAFT_FLAG = {
  kind: 'extrude' as const,
  outline: [[-0.035, 0.1], [0.53, 0.086], [0.4, 0], [0.53, -0.086], [-0.035, -0.1]] as readonly Vec2[],
  depth: 0.045,
  bevel: 0.009,
};

/** The smooth hump of a rolling swell crest: 2.1 units wide, 0.36 high, 2.4 deep along the away axis. */
function crestOutline(): Vec2[] {
  const pts: Vec2[] = [];
  const halfW = 1.05;
  const high = 0.36;
  const n = 17;
  for (let i = 0; i < n; i += 1) {
    const t = -1 + (2 * i) / (n - 1);
    const c = Math.max(0, Math.cos((Math.PI * t) / 2));
    pts.push([t * halfW, high * Math.pow(c, 1.35)]);
  }
  return pts;
}

export const CREST_SOLID = {
  kind: 'extrude' as const,
  outline: crestOutline(),
  depth: 2.4,
  bevel: 0,
};
