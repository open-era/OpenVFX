import { defineShape } from '../core/define.ts';

// A wind-packed patch of snow lying on the ground: soft drifts, sunlit crests, cool hollows and sparse
// twinkling ice crystals. Its ragged edge is shared with the fox shadow so the cast shadow stops at the snow.
export const foxSnow = defineShape({
  name: 'fox-snow',
  about: 'A drift-edged patch of snow with rippled crests, cool hollows and tiny glinting ice crystals.',
  params: { seed: 1, grain: 0.6 },
  glsl: `float snowEdge(vec2 uv) {
  vec2 p = uv + vec2(p_seed, 3.1);
  float amp = 0.45 + 0.55 * p_grain;
  float dune = vnoise(p * vec2(2.1, 5.2)) * 0.60 + vnoise(p * vec2(4.6, 11.0) + vec2(2.3, 1.4)) * 0.40;
  float drift = vnoise(p * vec2(7.0, 17.0) + vec2(dune * 1.6, 0.0));
  return length(uv * vec2(1.0, 0.98)) - 0.84 - (dune - 0.5) * 0.14 * amp - (drift - 0.5) * 0.03 * amp;
}
vec4 shape(vec2 uv) {
  vec2 p = uv + vec2(p_seed, 3.1);
  float dune = vnoise(p * vec2(2.1, 5.2)) * 0.60 + vnoise(p * vec2(4.6, 11.0) + vec2(2.3, 1.4)) * 0.40;
  float drift = vnoise(p * vec2(7.0, 17.0) + vec2(dune * 1.6, 0.0));
  float edge = snowEdge(uv);
  float ridge = dune * 0.60 + drift * 0.40;
  float grit = vnoise(p * 41.0);
  vec3 col = mix(c1, c0, smoothstep(0.14, 0.58, ridge));
  float crest = smoothstep(0.60, 0.86, ridge + 0.05 * (grit - 0.5));
  col = mix(col, c2, crest * 0.74);
  float hollow = 1.0 - smoothstep(0.06, 0.30, ridge);
  col = mix(col, c1, hollow * 0.34);
  vec2 cellp = p * 10.0;
  vec2 cell = floor(cellp);
  float h = hash21(cell);
  vec2 q = fract(cellp) - 0.5 + 0.32 * (vec2(hash21(cell + vec2(2.1, 0.7)), hash21(cell + vec2(5.7, 3.3))) - 0.5);
  float tw = 0.55 + 0.45 * sin(T * 3.1 + h * 6.2831);
  float crystal = fillw((length(q) - 0.17) / 10.0, 0.022) * step(0.87, h) * tw;
  col = mix(col, c2, crystal * 0.9);
  return vec4(inked(col, edge), fillw(edge, 0.16));
}`,
});

// The cast shadow of the standing fox, lying on the snow. Its feet touch the fox's feet and its profile
// stretches away from them along the lean of the low sun; as the sun climbs the reach shortens and the
// silhouette compresses back toward the fox. Snow softens the penumbra toward the tip and bounces light
// into the shade, and the bushy tail sways about its root.
export const foxCast = defineShape({
  name: 'fox-cast',
  about: 'A long fox silhouette shadow stretched and leaning across snow, shortening as the sun rises.',
  params: {
    seed: 1, grain: 0.6, footX: 0, footY: 0.6, reach: 2.2, lean: -0.3,
    fox: 0.95, shade: 0.78, soft: 0.55, tail: 0,
  },
  glsl: `float snowEdge(vec2 uv) {
  vec2 p = uv + vec2(p_seed, 3.1);
  float amp = 0.45 + 0.55 * p_grain;
  float dune = vnoise(p * vec2(2.1, 5.2)) * 0.60 + vnoise(p * vec2(4.6, 11.0) + vec2(2.3, 1.4)) * 0.40;
  float drift = vnoise(p * vec2(7.0, 17.0) + vec2(dune * 1.6, 0.0));
  return length(uv * vec2(1.0, 0.98)) - 0.84 - (dune - 0.5) * 0.14 * amp - (drift - 0.5) * 0.03 * amp;
}
float segDist(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
  return length(pa - ba * h);
}
float triDist(vec2 p, vec2 a, vec2 b, vec2 c) {
  float d = min(segDist(p, a, b), min(segDist(p, b, c), segDist(p, c, a)));
  float s1 = (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
  float s2 = (c.x - b.x) * (p.y - b.y) - (c.y - b.y) * (p.x - b.x);
  float s3 = (a.x - c.x) * (p.y - c.y) - (a.y - c.y) * (p.x - c.x);
  bool inside = (s1 >= 0.0 && s2 >= 0.0 && s3 >= 0.0) || (s1 <= 0.0 && s2 <= 0.0 && s3 <= 0.0);
  return inside ? -d : d;
}
float capsuleD(vec2 p, vec2 a, vec2 b, float r) { return segDist(p, a, b) - r; }
float circleD(vec2 p, vec2 c, float r) { return length(p - c) - r; }
float ellipseD(vec2 p, vec2 c, vec2 r) { return (length((p - c) / r) - 1.0) * min(r.x, r.y); }
float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
float foxBody(vec2 q, float tail) {
  float d = ellipseD(q, vec2(-0.08, 0.64), vec2(0.40, 0.16));
  d = smin(d, circleD(q, vec2(-0.36, 0.62), 0.18), 0.08);
  d = smin(d, circleD(q, vec2(0.24, 0.63), 0.15), 0.08);
  d = smin(d, capsuleD(q, vec2(0.22, 0.72), vec2(0.40, 0.82), 0.072), 0.06);
  d = smin(d, ellipseD(q, vec2(0.47, 0.82), vec2(0.13, 0.10)), 0.05);
  d = smin(d, capsuleD(q, vec2(0.54, 0.79), vec2(0.68, 0.755), 0.055), 0.04);
  d = smin(d, capsuleD(q, vec2(0.68, 0.755), vec2(0.80, 0.73), 0.026), 0.02);
  float ears = min(triDist(q, vec2(0.52, 0.90), vec2(0.55, 1.14), vec2(0.44, 0.90)),
                   triDist(q, vec2(0.42, 0.90), vec2(0.40, 1.13), vec2(0.32, 0.88)));
  d = min(d, ears);
  float legs = min(capsuleD(q, vec2(-0.40, 0.50), vec2(-0.42, 0.06), 0.055),
                   capsuleD(q, vec2(0.26, 0.50), vec2(0.25, 0.06), 0.050));
  legs = smin(legs, circleD(q, vec2(-0.40, 0.42), 0.085), 0.04);
  legs = min(legs, capsuleD(q, vec2(-0.44, 0.045), vec2(-0.32, 0.045), 0.042));
  legs = min(legs, capsuleD(q, vec2(0.19, 0.045), vec2(0.34, 0.045), 0.042));
  d = smin(d, legs, 0.03);
  vec2 piv = vec2(-0.42, 0.0);
  vec2 tq = piv + rot2(tail) * (q - piv);
  float td = capsuleD(tq, vec2(-0.44, 0.68), vec2(-0.72, 0.82), 0.12);
  td = smin(td, capsuleD(tq, vec2(-0.72, 0.82), vec2(-0.96, 0.91), 0.10), 0.04);
  td = smin(td, capsuleD(tq, vec2(-0.96, 0.91), vec2(-1.14, 0.88), 0.045), 0.03);
  td = smin(td, circleD(tq, vec2(-0.80, 0.86), 0.13), 0.04);
  td = smin(td, circleD(tq, vec2(-0.58, 0.74), 0.13), 0.04);
  return min(d, td);
}
vec4 shape(vec2 uv) {
  vec2 w = uv * SIZE;
  float edge = snowEdge(uv);
  float onSnow = fillw(edge, 0.16);
  float below = p_footY - w.y;
  float lat = w.x - p_footX - p_lean * below;
  float reach = max(p_reach, 0.02);
  vec2 q = vec2(lat / max(p_fox, 0.05), below / reach * 1.14);
  float dLoc = foxBody(q, p_tail);
  float dUv = dLoc * p_fox / max(SIZE.x, 0.05);
  float depthK = clamp(below / reach, 0.0, 1.0);
  float softUv = 0.006 + p_soft * 0.11 * (0.30 + 0.70 * depthK);
  float cov;
  if (EDGE < 0.2) cov = step(dUv, 0.0);
  else cov = 1.0 - smoothstep(-softUv, softUv, dUv);
  float footClip = EDGE < 0.2 ? step(0.0, below) : smoothstep(-0.01, 0.05, below);
  float a = cov * onSnow * footClip;
  vec3 umbra = mix(c0, c1, 0.20 + 0.34 * depthK) * (1.05 - p_shade + 0.08 * depthK);
  if (EDGE < 0.2) return vec4(umbra, a);
  return vec4(umbra, a * (0.96 - 0.20 * depthK * depthK));
}`,
});
