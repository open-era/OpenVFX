import { defineShape } from '../core/index.ts';

// One pose in upright coordinates, projected about the soles for the cast silhouette.
export const queueWalker = defineShape({
  name: 'queue-walker',
  about: 'A walking figure in a coat, its foreshortened cast or the pool at its feet.',
  params: { mode: 0, reach: 1, lean: 0.4, gait: 0, lift: 0, coat: 1, pack: 0 },
  glsl: `
float queueBone(vec2 pt, vec2 a, vec2 b, float r) {
  vec2 v = b - a;
  return length(pt - a - v * clamp(dot(pt - a, v) / dot(v, v), 0.0, 1.0)) - r;
}
vec4 shape(vec2 uv) {
  if (p_mode > 1.5) {
    float base = length((uv + vec2(0.0, 0.075)) * vec2(1.23, 6.0)) - 0.92;
    return vec4(c0 * 0.54, fillw(base, 0.4));
  }
  bool castOnly = p_mode > 0.5;
  vec2 q = uv * 0.58;
  if (castOnly) {
    q *= max(1.0, p_reach);
    q.x -= q.y * p_lean;
    q.y = -q.y / p_reach;
  }
  q.y += 0.5;
  float bob = 0.022 * abs(p_lift);
  vec2 hip = vec2(0.0, 0.42 + bob);
  vec2 shoulder = vec2(0.024, 0.727 + bob);
  vec2 skull = shoulder + vec2(0.032, 0.148);
  float face = length(q - skull) - 0.107;
  float hair = min(length(q - skull - vec2(-0.016, 0.036)) - 0.102,
                   queueBone(q, skull + vec2(-0.08, 0.032), skull + vec2(0.132, 0.032), 0.021));
  float body = queueBone(q, hip, shoulder, p_coat * (0.114 + 0.06 * (0.62 - q.y)));
  float collar = queueBone(q, shoulder - vec2(0.058, -0.016), shoulder + vec2(0.085, 0.009), 0.042);
  float bag = queueBone(q, shoulder - vec2(0.134, 0.055), hip + vec2(-0.123, 0.088), 0.058 * p_pack);
  if (p_pack < 0.1) bag = 1.0;
  float legs = 1.0;
  float arm = 1.0;
  float farArm = 1.0;
  for (int j = 0; j < 2; j++) {
    float side = j == 0 ? -1.0 : 1.0;
    float swing = side * p_gait;
    float rise = max(0.0, side * p_lift);
    vec2 heel = vec2(0.176 * swing + 0.032 * side, 0.039 + 0.095 * rise);
    vec2 knee = mix(heel, hip, 0.49) + vec2(0.021 + 0.073 * rise, 0.0);
    float leg = min(queueBone(q, hip, knee, 0.061), queueBone(q, knee, heel, 0.043));
    legs = min(legs, min(leg, queueBone(q, heel, heel + vec2(0.069, -0.004), 0.035)));
    vec2 elbow = shoulder + vec2(-0.064 - 0.082 * swing, -0.172);
    vec2 hand = shoulder + vec2(0.064 - 0.156 * swing, -0.303 + 0.05 * abs(swing));
    float sleeve = min(queueBone(q, shoulder, elbow, 0.049), queueBone(q, elbow, hand, 0.041));
    if (j == 1) arm = sleeve;
    else farArm = sleeve;
  }
  float d = min(min(legs, min(arm, farArm)), min(min(body, bag), min(collar, min(hair, face))));
  if (castOnly) {
    float edge = d * min(1.0, p_reach) / max(1.0, p_reach);
    vec3 shade = mix(c0, c1, 0.28 * clamp(q.y, 0.0, 1.0));
    return vec4(inked(shade * 0.54, edge * 2.5), fillw(edge, 0.16));
  }
  vec3 paint = c1;
  paint = mix(paint, c2, fillw(bag, 0.1));
  paint = mix(paint, c0, fillw(body, 0.1));
  paint = mix(paint, c2, fillw(face, 0.1));
  paint = mix(paint, c1, fillw(hair, 0.1));
  paint = mix(paint, mix(c0, c1, 0.55), fillw(arm, 0.08));
  paint = mix(paint, c2, fillw(collar, 0.07));
  return vec4(inked(paint, d * 2.4), fillw(d, 0.12));
}`,
});
