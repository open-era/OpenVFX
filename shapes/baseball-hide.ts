import { defineShape } from '../core/index.ts';

type BaseballSolid = { kind: 'custom'; positions: readonly number[]; indices: readonly number[]; normals: readonly number[] };

const BALL_R = 0.69;

/** Build one smooth closed deformed baseball spheroid matching squash `s`. */
export function buildBallBodyMesh(squash: number): { kind: 'lathe'; profile: Array<[number, number]>; segments: number } {
  const rx = BALL_R * (1 + 0.81 * squash);
  const rz = BALL_R * (1 - squash);
  const press = Math.max(0, squash);
  const steps = 10;
  const profile: Array<[number, number]> = [];
  for (let i = 0; i <= steps; i++) {
    const a = -Math.PI * 0.5 + (Math.PI * i) / steps;
    const ny = Math.sin(a);
    const flare = 1 / (1 - 0.16 * press * ny);
    const nr = Math.cos(a) * flare;
    const r = i === 0 || i === steps ? 0 : Math.max(0.01, rx * nr);
    const z = rz * ny;
    profile.push([r, z]);
  }
  return { kind: 'lathe', profile, segments: 18 };
}

function seamSmax(waist: number): number {
  let lo = 0.1, hi = 0.99;
  for (let i = 0; i < 18; i++) {
    const mid = (lo + hi) * 0.5;
    const x = waist + 0.58 * mid * mid;
    if (x * x + mid * mid < 1) lo = mid; else hi = mid;
  }
  return lo;
}

function ballPoint(x: number, y: number, s: number, squash: number, lift = 1): [number, number, number] {
  const rx = BALL_R * (1 + 0.81 * squash) * lift;
  const rz = BALL_R * (1 - squash) * lift;
  const press = Math.max(0, squash);
  const flare = 1 / (1 - 0.16 * press * s);
  return [rx * x * flare, rx * y * flare, rz * s];
}

function ballNormal(x: number, y: number, s: number, squash: number): [number, number, number] {
  const rx = 1 + 0.81 * squash;
  const rz = 1 - squash;
  const nx = x / rx, ny = y / rx, nz = s / rz;
  const nl = Math.hypot(nx, ny, nz) || 1;
  return [nx / nl, ny / nl, nz / nl];
}

/** Build the continuous raised 3D baseball seam welt glued to the deformed spheroid surface. */
export function buildBallSeamMesh(waist: number, thread: number, squash: number, angle = 0): BaseballSolid {
  const sMax = seamSmax(waist) * 0.985;
  const segs = 12;
  const sides = 3;
  const tubeR = Math.max(0.024, thread * 1.45) * BALL_R;
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  const ca0 = Math.cos(angle), sa0 = Math.sin(angle);

  for (const xSign of [-1, 1] as const) {
    for (const ySign of [-1, 1] as const) {
      const base = positions.length / 3;
      for (let i = 0; i <= segs; i++) {
        const s0 = -sMax + (2 * sMax * i) / segs;
        const x0 = xSign * (waist + 0.58 * s0 * s0);
        const y0 = ySign * Math.sqrt(Math.max(0.004, 1 - x0 * x0 - s0 * s0));
        // Rotate on the unit sphere before squashing so the seam never leaves the deformed hide.
        const x = x0 * ca0 + s0 * sa0;
        const s = -x0 * sa0 + s0 * ca0;
        const y = y0;
        const [px, py, pz] = ballPoint(x, y, s, squash, 1.018);
        const [nx, ny, nz] = ballNormal(x, y, s, squash);
        const tx0 = xSign * 1.16 * s0, tz0 = 1;
        const ty0 = ySign * (-(x0 * tx0 + s0 * tz0) / Math.max(0.06, Math.abs(y0)));
        const tx = tx0 * ca0 + tz0 * sa0;
        const tz = -tx0 * sa0 + tz0 * ca0;
        const ty = ty0;
        const tLen = Math.hypot(tx, ty, tz) || 1;
        const ux = tx / tLen, uy = ty / tLen, uz = tz / tLen;
        const bx = ny * uz - nz * uy, by = nz * ux - nx * uz, bz = nx * uy - ny * ux;
        for (let k = 0; k < sides; k++) {
          const a = (k / sides) * Math.PI * 2;
          const ca = Math.cos(a), sa = Math.sin(a);
          const dx = nx * ca + bx * sa, dy = ny * ca + by * sa, dz = nz * ca + bz * sa;
          positions.push(px + tubeR * dx, py + tubeR * dy, pz + tubeR * dz);
          normals.push(dx, dy, dz);
        }
      }
      for (let i = 0; i < segs; i++) {
        const o0 = base + i * sides, o1 = base + (i + 1) * sides;
        for (let k = 0; k < sides; k++) {
          const n = (k + 1) % sides;
          indices.push(o0 + k, o1 + n, o0 + n, o0 + k, o1 + k, o1 + n);
        }
      }
    }
  }
  return { kind: 'custom', positions, indices, normals };
}

/** Build bold raised 3D chevron stitch pairs glued to the deformed spheroid seam. */
export function buildBallStitchMesh(waist: number, count: number, thread: number, squash: number, angle = 0): BaseballSolid {
  const sMax = seamSmax(waist) * 0.94;
  const perSide = Math.max(5, Math.round(count * 0.6));
  const len = Math.max(0.08, thread * 2.8) * BALL_R;
  const w = Math.max(0.024, thread * 1.1) * BALL_R;
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  const ca0 = Math.cos(angle), sa0 = Math.sin(angle);

  for (const xSign of [-1, 1] as const) {
    for (const ySign of [-1, 1] as const) {
      for (let i = 0; i < perSide; i++) {
        const s0 = -sMax + (2 * sMax * (i + 0.5)) / perSide;
        const x0 = xSign * (waist + 0.58 * s0 * s0);
        const y0 = ySign * Math.sqrt(Math.max(0.015, 1 - x0 * x0 - s0 * s0));
        const x = x0 * ca0 + s0 * sa0;
        const s = -x0 * sa0 + s0 * ca0;
        const y = y0;
        const [px, py, pz] = ballPoint(x, y, s, squash, 1.032);
        const [unx, uny, unz] = ballNormal(x, y, s, squash);
        for (const side of [-1, 1] as const) {
          const base = positions.length / 3;
          const ox = side * len * 0.92;
          const oz = -0.35 * len * (1 - squash * 0.5);
          positions.push(
            px + unx * w * 0.65, py + uny * w * 0.65, pz + unz * w * 0.65,
            px + ox - w * 0.42, py + uny * w * 0.2, pz + oz - w * 0.42,
            px + ox + w * 0.42, py + uny * w * 0.2, pz + oz + w * 0.42,
          );
          for (let k = 0; k < 3; k++) normals.push(unx, uny, unz);
          if (ySign < 0) indices.push(base, base + 2, base + 1);
          else indices.push(base, base + 1, base + 2);
        }
      }
    }
  }
  return { kind: 'custom', positions, indices, normals };
}

// All three passes sample the same stretched hide, including the flattened contact patch.
export const baseballHide = defineShape({
  name: 'baseball-hide',
  about: 'A yielding leather ball with two bowed channels and pairs of raised stitches.',
  params: { layer: 0, squash: 0, angle: 0, waist: 0.37, count: 12, thread: 0.028 },
  glsl: `vec4 shape(vec2 uv) {
  float press = max(0.0, p_squash);
  vec2 axes = 0.69 * vec2(1.0 + 0.81 * p_squash, 1.0 - p_squash);
  vec2 q = (uv + vec2(0.0, 0.69 * p_squash)) / axes;
  // At contact the lower hemisphere spreads farther than the crown.
  q.x /= 1.0 - 0.23 * press * q.y;
  float power = 2.0 + press * (1.4 - 1.2 * clamp(q.y, -1.0, 1.0));
  float r = pow(pow(abs(q.x), power) + pow(abs(q.y), power), 1.0 / power);
  float edge = (r - 1.0) * min(axes.x, axes.y);
  float z = sqrt(max(0.0, 1.0 - r * r));
  vec2 st = rot2(p_angle) * q;
  if (p_layer < 0.5) {
    float key = dot(vec3(q, z), vec3(-0.40, 0.53, 0.74));
    float tone = smoothstep(-0.42, 0.85, key);
    if (EDGE < 0.2) tone = floor(tone * 4.0 + 0.5) / 4.0;
    vec3 leather = mix(c2, c1, smoothstep(0.0, 0.62, tone));
    leather = mix(leather, c0, 0.92 * smoothstep(0.22, 0.92, tone));
    float pore = hash21(floor(st * 67.0));
    leather *= 0.96 + 0.04 * pore;
    leather += c0 * 0.18 * smoothstep(0.91, 1.0, r);
    return vec4(inked(leather, edge), fillw(edge, 0.22));
  }
  // The two halves run in opposite directions around the same continuous seam.
  float slope = 1.16 * st.y;
  float normal = inversesqrt(1.0 + slope * slope);
  float across = (abs(st.x) - p_waist - 0.58 * st.y * st.y) * normal;
  float clipBall = fillw(edge + 0.016, 0.06);
  float w = max(p_thread * (0.57 + 0.43 * smoothstep(0.05, 0.63, z)), PIXEL * 0.72);
  if (p_layer < 1.5) {
    float lip = abs(across) - 1.38 * w;
    vec3 welt = mix(c0 * 0.45, c1, smoothstep(-w, w, across));
    welt = mix(welt, c2, 0.64 * smoothstep(0.55 * w, 1.4 * w, across));
    return vec4(welt, fillw(lip * axes.x, 0.045) * clipBall);
  }
  float stepSize = 1.83 / p_count;
  float along = (st.y + slope * normal * across) * sign(st.x);
  float run = along * (1.0 + 0.24 * along * along);
  float local = (fract(run / stepSize + 0.5) - 0.5) * stepSize;
  vec2 stitch = vec2(abs(across), local);
  vec2 tip = vec2(0.093 + 0.7 * w, -0.48 * stepSize);
  stitch.y -= 0.24 * stepSize;
  float f = clamp(dot(stitch, tip) / dot(tip, tip), 0.0, 1.0);
  vec2 fibre = stitch - tip * f;
  float d = length(fibre);
  float hole = length(stitch - tip) - min(1.42 * w, 0.39 * stepSize);
  float line = min(d - w, hole);
  vec3 yarn = mix(c1 * 0.20, c0, 1.0 - smoothstep(0.62 * w, 1.04 * w, d));
  yarn = mix(yarn, c2, 0.23 * (1.0 - smoothstep(0.0, 0.45 * w, abs(fibre.y - w * 0.28))));
  return vec4(yarn, fillw(line * axes.y, 0.038) * clipBall);
}`,
});
