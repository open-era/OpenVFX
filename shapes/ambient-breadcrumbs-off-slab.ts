import { defineShape } from '../core/define.ts';

/**
 * A thick stone slab in three-quarter view: a lit top face, a deep chipped front face and the shaded right end.
 * The quad is the slab's screen bounding box; q is the slab's own plane (one unit is the quad's half-height), so
 * `hx, hy, sx, sy` are the half-length, half-height-before-the-pitch, the yaw shear and the pitch depth, all in q units.
 */
export const stoneSlab = defineShape({
  name: 'breadcrumb-stone-slab',
  about: 'A thick stone slab in three-quarter view: lit top, deep strata front face and shaded right end.',
  params: { hx: 0.78, hy: 0.42, sx: 0.18, sy: 0.22, grain: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * ASPECT, uv.y);
  float hx = p_hx, hy = p_hy, sx = p_sx, sy = p_sy;
  float sl = sqrt(sx * sx + sy * sy) + 1e-4;
  // Silhouette of the extruded slab: six edges, signed distance negative inside.
  float d1 = -q.y - hy - sy;
  float d2 = ((q.x - (hx - sx)) * sy - (q.y + hy + sy) * sx) / sl;
  float d3 = q.x - (hx + sx);
  float d4 = q.y - (hy + sy);
  float d5 = ((-q.x - hx + sx) * sy + (q.y - hy - sy) * sx) / sl;
  float d6 = -q.x - hx - sx;
  float d = max(max(max(d1, d2), max(d3, d4)), max(d5, d6));
  // Which visible face: top parallelogram, front rectangle, right end parallelogram.
  float tv = (q.y - (hy - sy)) / max(2.0 * sy, 1e-4);
  float tu = (q.x + hx + sx - 2.0 * sx * tv) / max(2.0 * hx, 1e-4);
  float inTop = step(0.0, tu) * step(tu, 1.0) * step(0.0, tv) * step(tv, 1.0);
  float fu = (q.x + sx + hx) / max(2.0 * hx, 1e-4);
  float fv = (q.y + hy + sy) / max(2.0 * hy, 1e-4);
  float inFront = step(0.0, fu) * step(fu, 1.0) * step(0.0, fv) * step(fv, 1.0);
  float ru = (q.x - (hx - sx)) / max(2.0 * sx, 1e-4);
  float rv = ((hy - sy) + ru * 2.0 * sy - q.y) / max(2.0 * hy, 1e-4);
  float inRight = step(0.0, ru) * step(ru, 1.0) * step(0.0, rv) * step(rv, 1.0);
  float mRight = inRight;
  float mFront = inFront * (1.0 - mRight);
  float mTop = clamp(1.0 - mRight - mFront, 0.0, 1.0);
  // Stone grain: fine speckle, coarse mottling and a veined front face.
  float n1 = vnoise(q * 6.5 + vec2(p_grain + 3.1, 0.7));
  float n2 = vnoise(q * vec2(19.0, 13.0) + vec2(1.3, p_grain * 1.7));
  float n3 = vnoise(q * vec2(5.0, 3.0) + vec2(p_grain * 0.7, 9.2));
  // Top: lit face, barely speckled, with a paler rim along its near edge.
  float rim = (1.0 - smoothstep(0.0, 0.42, tv));
  vec3 top = mix(c0, c2, 0.06 + 0.14 * n2 + 0.16 * rim);
  top *= 0.88 + 0.2 * n1;
  // Front: deep face with strata seams and a pale lip under the top edge.
  float strata = 0.5 + 0.5 * sin(fv * 12.0 + n1 * 5.0 + fu * 3.2);
  vec3 front = mix(c1, c0, 0.1 + 0.15 * n2 + 0.12 * strata);
  front *= 0.74 + 0.28 * n1;
  float seam = fillw(0.018 - abs(fv - 0.3 - 0.06 * n3), 0.06);
  front *= 1.0 - 0.2 * seam;
  float lip = fillw(0.05 - abs(fv - 0.955), 0.08);
  front = mix(front, c2, lip * 0.42);
  // Right end: in shade, catching a little of the accent.
  vec3 right = mix(c1, c2, 0.16 + 0.22 * n2) * (0.64 + 0.2 * n1);
  // A chipped front-bottom corner makes the stone read as worn.
  float chip = step(0.86, vnoise(q * vec2(9.0, 15.0) + vec2(4.0, 1.0)));
  front = mix(front, c2 * 0.86, fillw(0.05 - abs(fu - 0.08), 0.07) * chip * 0.34);
  vec3 col = top * mTop + front * mFront + right * mRight;
  return vec4(inked(col, d), fillw(d, 0.42));
}`,
});

/** A soft, ragged patch of dust lying flat on the ground under the slab and where the crumbs land. */
export const groundDust = defineShape({
  name: 'breadcrumb-ground-dust',
  about: 'A ragged soft oval patch of dust on the floor, without an ink outline.',
  params: { ragged: 0.3 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float th = atan(uv.y, uv.x);
  float rim = vnoise(vec2(cos(th), sin(th)) * 2.4 + vec2(5.3, 1.7));
  float edge = 0.78 + p_ragged * 0.5 * (rim - 0.5) + p_ragged * 0.3 * (vnoise(uv * 4.5 + vec2(2.1, 7.4)) - 0.5);
  float d = r - edge;
  float g = vnoise(uv * 5.5 + vec2(1.7, 4.2));
  vec3 col = mix(c1, c0, 0.32 + 0.42 * g);
  return vec4(col, fillw(d, 0.55));
}`,
});
