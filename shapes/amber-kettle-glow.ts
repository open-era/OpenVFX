import { defineShape } from '../core/define.ts';

/** A hand-shaped cast shadow thrown long across the floor: wrist, spread fingers and thumb, with a warm penumbra. */
export const handShadow = defineShape({
  name: 'hand-shadow',
  about: 'A long hand-shaped cast shadow with a palm, spread fingers and thumb, edged by a warm amber penumbra.',
  params: { spread: 0.6, soft: 0.55, warm: 0.75 },
  glsl: `float capD(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 ab = b - a;
  float t = clamp(dot(p - a, ab) / max(dot(ab, ab), 0.00001), 0.0, 1.0);
  return length(p - a - ab * t) - mix(ra, rb, t);
}
float digD(vec2 q, vec2 base, float ang, float len, float r0, float r1) {
  vec2 dir = vec2(sin(ang), cos(ang));
  vec2 mid = base + dir * (len * 0.55);
  vec2 tip = base + dir * len;
  float rm = mix(r0, r1, 0.55);
  return min(capD(q, base, mid, r0, rm), capD(q, mid, tip, rm, r1));
}
vec4 shape(vec2 uv) {
  vec2 q = uv * 1.12 + vec2(0.0, -0.10);
  float sp = clamp(p_spread, 0.0, 1.0);
  float fan = 0.18 + 0.55 * sp;
  // wrist and forearm running off the bottom of the quad
  float d = capD(q, vec2(0.0, -0.98), vec2(0.0, -0.44), 0.145, 0.19);
  // palm
  d = min(d, (length((q - vec2(0.0, -0.16)) / vec2(0.33, 0.33)) - 1.0) * 0.33);
  // four fingers fanning out from the top of the palm
  d = min(d, digD(q, vec2(-0.225, -0.02), -fan * 0.95, 0.53 + 0.05 * sp, 0.095, 0.068));
  d = min(d, digD(q, vec2(-0.075, 0.02), -fan * 0.36, 0.63 + 0.03 * sp, 0.10, 0.071));
  d = min(d, digD(q, vec2(0.075, 0.02), fan * 0.22, 0.67 + 0.03 * sp, 0.10, 0.071));
  d = min(d, digD(q, vec2(0.22, -0.01), fan * 0.86, 0.59 + 0.04 * sp, 0.093, 0.066));
  // thumb sweeping out to the side
  d = min(d, digD(q, vec2(0.29, -0.27), 0.94 + 0.42 * sp, 0.45, 0.115, 0.078));
  float warm = clamp(p_warm, 0.0, 1.4);
  if (EDGE > 0.2) {
    float soft = mix(0.015, 0.14, clamp(p_soft, 0.0, 1.0));
    float aBody = 1.0 - smoothstep(-soft, soft, d);
    float reach = 0.18 + 0.10 * warm;
    float pen = smoothstep(-soft, soft, d) * (1.0 - smoothstep(soft * 0.5, reach, d));
    float aPen = pen * clamp(0.55 + 0.55 * warm, 0.0, 1.0);
    float edgeFade = 1.0 - smoothstep(0.84, 0.99, max(abs(uv.x), abs(uv.y)));
    float a = max(aBody, aPen) * edgeFade;
    vec3 body = mix(c0 * 0.72, c0 * 1.08, smoothstep(-0.85, 0.65, uv.y));
    vec3 warmCol = mix(c2, c1, smoothstep(0.0, reach, d));
    vec3 col = mix(warmCol, body, (1.0 - smoothstep(-0.06, 0.02, d)));
    return vec4(col, clamp(a, 0.0, 1.0));
  }
  float inside = fillw(d, 0.35);
  float rim = inside * smoothstep(-0.17, -0.015, d);
  vec3 body = mix(c0 * 0.82, c0 * 1.12, smoothstep(-0.85, 0.65, uv.y));
  vec3 col = mix(body, c1, clamp(rim * 0.72 * warm, 0.0, 1.0));
  return vec4(inked(col, d), inside);
}`,
});

/** A gentle pool of warm hearth light on the floor, soft and radial in soft styles and stepped in flat ones. */
export const warmBloom = defineShape({
  name: 'warm-bloom',
  about: 'A soft warm pool of floor light, hot at the centre and spilling outward; stepped concentric bands in flat styles.',
  params: { power: 1, core: 0.45, uneven: 0.35 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x + 0.00001);
  float wob = sin(ang * 3.0 + PLAY * 6.2831) * 0.55 + sin(ang * 5.0 - PLAY * 4.1) * 0.45;
  float rr = r * (1.0 + 0.075 * clamp(p_uneven, 0.0, 1.0) * wob);
  float pw = clamp(p_power, 0.0, 1.6);
  float cr = clamp(p_core, 0.05, 0.95);
  if (EDGE > 0.2) {
    float x = clamp(1.0 - rr, 0.0, 1.0);
    float fall = x * (0.45 + 0.55 * x);
    vec3 col = mix(c0, c1, smoothstep(0.12, 0.70, rr));
    col = mix(c2, col, smoothstep(0.02, cr, rr));
    return vec4(col, clamp(fall * (0.50 + 0.50 * pw), 0.0, 1.0));
  }
  float r0 = clamp(0.42 + 0.44 * pw, 0.22, 0.94);
  float r1 = r0 * mix(0.55, 0.82, cr);
  float r2 = r1 * 0.62;
  float inOuter = fillw(rr - r0, 0.35);
  float inMid = fillw(rr - r1, 0.35);
  float inHot = fillw(rr - r2, 0.35);
  vec3 col = mix(c1, c0, inMid);
  col = mix(col, c2, inHot);
  return vec4(inked(col, rr - r0), inOuter);
}`,
});
