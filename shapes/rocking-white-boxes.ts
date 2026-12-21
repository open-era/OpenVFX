import { defineShape } from '../core/define.ts';

/** A plain upright white cube: bright front, pale tinted lid, shaded flank and a sliding glint. */
export const whiteBox = defineShape({
  name: 'white-box',
  about: 'An upright white cube with a bright front face, a tinted lid, a shaded flank and one gliding highlight.',
  params: { shine: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  // Six outer half-planes of the cube silhouette.
  float dB = -(q.y + 0.68);
  float dR = q.x - 0.53;
  float dT = q.y - 0.68;
  float dL = -0.53 - q.x;
  float dBR = (0.30 * (q.x - 0.31) - 0.22 * (q.y + 0.68)) / 0.372;
  float dTL = (-0.30 * (q.x + 0.31) + 0.22 * (q.y - 0.68)) / 0.372;
  float sil = max(max(dB, dR), max(dT, max(dL, max(dBR, dTL))));
  // The three faces as skewed rectangles.
  float front = max(abs(q.x + 0.11) - 0.42, abs(q.y + 0.15) - 0.53);
  float rv = q.y - 1.3636 * (q.x - 0.31);
  float flankD = max(abs(q.x - 0.42) - 0.11, abs(rv + 0.15) - 0.53);
  float tu = q.x - 0.7333 * (q.y - 0.38);
  float lidD = max(abs(tu + 0.11) - 0.42, abs(q.y - 0.53) - 0.15);

  // Paper-white front, gently shaded toward the foot, with one highlight gliding across it.
  vec3 paint = mix(c0, c1, 0.08 + 0.16 * (1.0 - smoothstep(-0.55, 0.38, q.y)));
  float band = q.x + 0.50 * (q.y + 0.10) - (-0.14 + 0.42 * p_shine);
  float sheen = 1.0 - smoothstep(0.015, 0.125, abs(band));
  paint = mix(paint, mix(c0, c2, 0.56), 0.74 * sheen * fillw(front, 0.4));
  // Lid and flank.
  vec3 lid = mix(c0, c2, 0.36 + 0.14 * smoothstep(-0.50, 0.50, q.x));
  vec3 flank = mix(c1, c2, 0.20) * (0.78 + 0.16 * smoothstep(-0.68, 0.68, q.y));
  paint = mix(paint, lid, fillw(lidD, 0.35));
  paint = mix(paint, flank, fillw(flankD, 0.35));

  // Dark seams where the faces meet.
  float seamA = max(abs(q.y - 0.38), max(-0.53 - q.x, q.x - 0.31));
  float seamB = max(abs(q.x - 0.31), max(-0.68 - q.y, q.y - 0.38));
  vec2 dc = q - vec2(0.31, 0.38);
  float along = clamp(dot(dc, vec2(0.22, 0.30)) / 0.1384, 0.0, 1.0);
  float seamC = length(dc - vec2(0.22, 0.30) * along);
  float seam = min(min(seamA, seamB), seamC);
  vec3 seamCol = min(c0, min(c1, c2)) * 0.22;
  paint = mix(paint, seamCol, stroke(seam, 0.016));

  return vec4(inked(paint, sil * 0.85), fillw(sil, 1.0));
}`,
});

/** A soft cast shadow of a box: a sheared dark slab whose penumbra can be widened. */
export const boxShadow = defineShape({
  name: 'box-shadow',
  about: 'A cast shadow under a box: a sheared dark slab with a soft penumbra in soft styles and a hard edge in flat ones.',
  params: { skew: 0.5, soft: 0.08 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  q.x -= p_skew * q.y * 0.5;
  vec2 a = abs(q);
  float x2 = a.x * a.x;
  float y2 = a.y * a.y;
  float e = sqrt(sqrt(x2 * x2 + y2 * y2));
  float d = (e - 0.56) * 1.5;
  float cov = EDGE > 0.2 ? 0.66 * halo(max(d, 0.0), p_soft) : fillw(d - 0.015, 0.5);
  vec3 deep = min(c0, min(c1, c2));
  vec3 base = mix(c0, c1, 0.24);
  vec3 shade = mix(base * 0.72, deep * 0.28, 0.22);
  shade = mix(shade, base * 0.88, 0.30 * smoothstep(0.36, 0.90, e));
  return vec4(shade, cov);
}`,
});

/** Two short curved motion strokes marking the side a box is leaning toward. */
export const rockMarks = defineShape({
  name: 'rock-marks',
  about: 'Two short curved motion strokes beside a box that show how far it is leaning, drawn on the outgoing side only.',
  params: { lean: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = vec2(abs(uv.x), uv.y) - vec2(0.26, 0.28);
  float r = length(p);
  float ang = atan(p.y, p.x + 0.0001);
  float side = clamp(sign(uv.x) * p_lean, -1.0, 1.0);
  float gate = EDGE > 0.2 ? smoothstep(0.05, 0.45, side) : step(0.25, side);
  float reach = 0.40 + 0.10 * abs(p_lean);
  float trim1 = max(abs(ang - 0.72) - reach, 0.0) * r;
  float trim2 = max(abs(ang - 0.72) - reach * 0.78, 0.0) * r;
  float d1 = max(abs(r - 0.50) - 0.030, trim1 - 0.012);
  float d2 = max(abs(r - 0.64) - 0.024, trim2 - 0.012);
  float cov = fillw(min(d1, d2), 0.12) * gate;
  vec3 glow = mix(c0, c1, smoothstep(0.42, 0.72, r));
  return vec4(glow, cov);
}`,
});
