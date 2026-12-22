import { defineShape } from '../core/define.ts';

// A car silhouette (side profile, wheels, roof post and lifting ring) cast on the floor. Height above the floor
// shears the silhouette toward +x, so as the car rises its shadow stretches long across the ground and softens.
export const carCast = defineShape({
  name: 'hook-car-cast',
  about: 'A car silhouette cast on the floor that shears and stretches across it as the car is hoisted, softening to a ragged penumbra.',
  params: { side: 2.3, depth: 0.7, cx: 0.86, cy: 0, away: 0.56, hmax: 1.22, lift: 0, stretch: 2.0, root: 0.24, softness: 0.15, tone: 0.42, phase: 0 },
  glsl: `float sdBox(vec2 p, vec2 c, vec2 b) {
  vec2 d = abs(p - c) - b;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}
float sdCar(vec2 p) {
  float body = sdBox(p, vec2(0.0, 0.375), vec2(0.88, 0.19)) - 0.025;
  float dTop = p.y - 0.85;
  float dBot = 0.56 - p.y;
  float dL = -(0.850 * (p.x + 0.54) - 0.527 * (p.y - 0.56));
  float dR = -(-0.720 * (p.x - 0.38) - 0.695 * (p.y - 0.56));
  float cabin = max(max(dTop, dBot), max(dL, dR));
  float wheelF = length(p - vec2(0.58, 0.24)) - 0.24;
  float wheelR = length(p - vec2(-0.56, 0.24)) - 0.24;
  float post = sdBox(p, vec2(-0.13, 0.865), vec2(0.075, 0.045));
  float ring = abs(length(p - vec2(-0.13, 1.059)) - 0.125) - 0.034;
  return min(min(min(body, cabin), min(wheelF, wheelR)), min(post, ring));
}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * p_side + p_cx, uv.y * p_depth + p_cy);
  float h = (q.y + p_away) * (p_hmax / (2.0 * p_away));
  float shear = p_lift * (p_root + h * p_stretch / p_hmax);
  vec2 sp = vec2(q.x - shear, h);
  float d = sdCar(sp);
  float wob = 0.012 * (sin(sp.x * 9.0 + sp.y * 7.0 + p_phase * 6.2831853) + 0.55 * sin(sp.x * 19.0 - sp.y * 12.0 + p_phase * 11.0));
  float dd = d + wob * (0.4 + 0.6 * p_lift);
  float soft = p_softness * (0.22 + 0.4 * p_lift + 0.35 * max(h, 0.0) * p_lift);
  float cov;
  float edgeLit;
  if (EDGE < 0.2) {
    cov = fillw(dd, 0.16);
    edgeLit = 1.0;
  } else {
    float inner = 1.0 - smoothstep(-soft * 0.55, soft * 0.35, dd);
    float mid = 1.0 - smoothstep(-soft * 0.45, soft * 0.75, dd);
    float outer = 1.0 - smoothstep(-soft * 0.2, soft * 1.3, dd);
    cov = max(inner, max(0.42 * mid, 0.16 * outer));
    edgeLit = inner;
  }
  vec3 umbra = mix(c0, c1, 0.14) * p_tone;
  vec3 fringe = mix(c1, c2, 0.34) * p_tone * 2.0 + c2 * 0.045;
  vec3 col = mix(fringe, umbra, edgeLit);
  float rim = smoothstep(0.55, 1.0, p_lift) * smoothstep(-0.14, 0.0, d) * (1.0 - smoothstep(0.0, 0.09, d));
  col = mix(col, mix(c2, c1, 0.3) * min(1.0, p_tone * 2.4), 0.45 * rim);
  return vec4(col, cov);
}`,
});
