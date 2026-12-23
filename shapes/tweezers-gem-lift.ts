import { defineShape } from '../core/define.ts';

type V2 = readonly [number, number];
type V3 = readonly [number, number, number];
type Tri = readonly [V3, V3, V3];

/** A sharp four-point crystal star glint: two long axes, short diagonal facets, a hot ridge and a diamond core. */
export const tweezerStar = defineShape({
  name: 'tweezer-star',
  about: 'A sharp four-point crystal star glint with a hot ridge, diamond core and short diagonal facets.',
  params: { rayH: 0.82, rayV: 0.88, diag: 0.3, waist: 0.11, core: 0.19, tilt: 0 },
  thin: 'waist',
  glsl: `float starRay(vec2 p, float len, float w) {
  float live = step(0.02, len);
  float l = max(len, 0.02);
  float hw = min(max(w, 0.006), l * 0.34);
  vec2 n = normalize(vec2(hw, l));
  float d = max(max(dot(vec2(p.x - l, abs(p.y)), n), -p.x - hw * 0.5), max(p.x - l, abs(p.y) - hw));
  return mix(9.0, d, live);
}
vec4 shape(vec2 uv) {
  vec2 p = rot2(-p_tilt) * uv;
  float soft = smoothstep(0.15, 0.45, EDGE);
  float w = max(p_waist, PIXEL * 0.7);
  float dH = min(starRay(p, p_rayH, w), starRay(vec2(-p.x, p.y), p_rayH, w));
  float dV = min(starRay(vec2(p.y, -p.x), p_rayV, w), starRay(vec2(-p.y, p.x), p_rayV, w));
  vec2 q = rot2(0.7853982) * p;
  float dw = max(w * 0.55, PIXEL * 0.6);
  float dD = min(min(starRay(q, p_diag, dw), starRay(vec2(-q.x, q.y), p_diag, dw)),
                 min(starRay(vec2(q.y, -q.x), p_diag, dw), starRay(vec2(-q.y, q.x), p_diag, dw)));
  float dCore = (abs(p.x) + abs(p.y)) * 0.7071 - p_core;
  float dMain = min(min(dH, dV), min(dD, dCore));
  float live = step(0.03, max(max(p_rayH, p_rayV), max(p_diag, p_core))) * step(0.012, p_waist);
  float body = fillw(dMain, 0.2) * live;
  float rw = max(w * 0.36, PIXEL * 0.4);
  float dR = min(min(starRay(p, p_rayH * 0.86, rw), starRay(vec2(-p.x, p.y), p_rayH * 0.86, rw)),
                 min(starRay(vec2(p.y, -p.x), p_rayV * 0.86, rw), starRay(vec2(-p.y, p.x), p_rayV * 0.86, rw)));
  float dT = (abs(p.x) + abs(p.y)) * 0.7071 - p_core * 0.58;
  float hot = fillw(min(dR, dT), 0.14) * live;
  float facet = step(0.0, p.x * p.y);
  vec3 col = mix(c1, c2, facet * 0.52);
  col = mix(col, c0, hot);
  float inkD = dMain * max(1.0, 0.1 / max(w, 1e-4));
  col = inked(col, inkD);
  float frame = (1.0 - smoothstep(0.86, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.86, 0.98, abs(uv.y)));
  float haloA = soft * 0.55 * halo(max(dMain, 0.0), 0.2) * frame * live;
  vec3 haloRgb = mix(c1, c0, 0.6);
  float outA = body + haloA * (1.0 - body);
  vec3 rgb = (col * body + haloRgb * haloA * (1.0 - body)) / max(outA, 1e-4);
  return vec4(rgb, outA);
}`,
});

/** A soft elliptical contact shadow: feathered in soft styles, a crisp two-tone pool in flat ones. */
export const gemShadow = defineShape({
  name: 'gem-shadow',
  about: 'A cast contact shadow that feathered in soft styles and crisp and opaque in flat ones.',
  params: { dense: 0.6, feather: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float rim = 0.88;
  float core = rim - mix(0.24, 0.6, p_feather);
  float softTheme = smoothstep(0.2, 0.21, EDGE);
  float pen = 1.0 - smoothstep(core, rim, r);
  float umb = 1.0 - smoothstep(core * 0.25, core, r);
  float aSoft = clamp(pen * mix(0.14, 0.46, p_dense) + umb * mix(0.06, 0.22, p_dense), 0.0, 0.92);
  vec3 softCol = mix(c0, c1, 0.3) * 0.28;
  float dOut = r - rim;
  vec3 colFlat = mix(c0, c1, 0.35) * 0.34;
  float aFlat = fillw(dOut, 0.45);
  vec3 col = mix(colFlat, softCol, softTheme);
  float a = mix(aFlat, aSoft, softTheme);
  return vec4(col, a);
}`,
});

function solidOf(tris: readonly Tri[], inside: V3): { kind: 'custom'; positions: number[]; indices: number[] } {
  const positions: number[] = [];
  const indices: number[] = [];
  for (const [a, b, c] of tris) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const cx = (a[0] + b[0] + c[0]) / 3 - inside[0];
    const cy = (a[1] + b[1] + c[1]) / 3 - inside[1];
    const cz = (a[2] + b[2] + c[2]) / 3 - inside[2];
    const order = nx * cx + ny * cy + nz * cz < 0 ? [a, c, b] : [a, b, c];
    const base = positions.length / 3;
    for (const point of order) positions.push(point[0], point[1], point[2]);
    indices.push(base, base + 1, base + 2);
  }
  return { kind: 'custom', positions, indices };
}

/** A six-sided faceted brilliant cut in [right, away, up] local units: radius 1, height 1.30 from tip to table. */
function buildGem() {
  const n = 6;
  const zLo = 0.62, zHi = 0.78, zTable = 1.30, tableR = 0.56, zMid = 0.36, midR = 0.55, zTip = 0.03;
  const ring = (r: number, z: number, phase = 0): V3[] =>
    Array.from({ length: n }, (_, k) => {
      const a = (k / n) * Math.PI * 2 + phase;
      return [Math.cos(a) * r, Math.sin(a) * r, z] as V3;
    });
  const gHi = ring(1, zHi), gLo = ring(1, zLo), tbl = ring(tableR, zTable, Math.PI / n), mid = ring(midR, zMid, Math.PI / n);
  const top: V3 = [0, 0, zTable], tip: V3 = [0, 0, zTip];
  const crownTris: Tri[] = [];
  const pavTris: Tri[] = [];
  for (let k = 0; k < n; k++) {
    const j = (k + 1) % n;
    const g0 = gHi[k]!, g1 = gHi[j]!, l0 = gLo[k]!, l1 = gLo[j]!, t0 = tbl[k]!, t1 = tbl[j]!, m0 = mid[k]!, m1 = mid[j]!;
    crownTris.push([g0, g1, t0], [g1, t1, t0], [top, t0, t1], [g0, g1, l1], [g0, l1, l0]);
    pavTris.push([l0, l1, m0], [l1, m1, m0], [m0, m1, tip]);
  }
  const leftTris: Tri[] = [], rightTris: Tri[] = [];
  for (const t of pavTris) {
    const cx = (t[0][0] + t[1][0] + t[2][0]) / 3;
    (cx < 0 ? leftTris : rightTris).push(t);
  }
  return {
    crown: solidOf(crownTris, [0, 0, 0.85]),
    pavLeft: solidOf(leftTris, [0, 0, 0.55]),
    pavRight: solidOf(rightTris, [0, 0, 0.55]),
  };
}

/** Immutable faceted gem geometry, shared by every play (origin at the culet, standing on the floor). */
export const GEM = buildGem();

/**
 * One extruded tweezers leaf in mesh-local units: outline in [w across, s along the tool axis] with the heel at
 * (0, 0) and the fine tip at (side * closeGap, -arm), thickness along the local depth axis.
 */
export function bladeSolid(side: 1 | -1, closeGap: number, arm: number) {
  const bow = 0.012 * arm;
  const center = (t: number): number => closeGap * Math.pow(t, 0.95) + bow * Math.sin(Math.PI * t);
  const half = (t: number): number => arm * (0.082 - 0.048 * Math.pow(t, 0.75));
  const ts = [0.04, 0.1, 0.18, 0.28, 0.4, 0.52, 0.64, 0.76, 0.86, 0.94, 1];
  const heel = half(0);
  const pts: V2[] = [];
  for (let i = 0; i <= 4; i++) {
    const a = (i / 4) * Math.PI;
    pts.push([heel * Math.cos(a), heel * 0.82 * Math.sin(a)]);
  }
  for (const t of ts) pts.push([center(t) - half(t), -t * arm]);
  for (let i = ts.length - 1; i >= 0; i--) {
    const t = ts[i]!;
    pts.push([center(t) + half(t), -t * arm]);
  }
  const outline: V2[] = pts.map(([w, s]) => [w * side, s] as const);
  const depth = 0.05 * arm;
  return { kind: 'extrude' as const, outline, depth, bevel: 0 };
}
