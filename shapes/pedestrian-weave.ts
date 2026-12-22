import { defineShape } from '../core/define.ts';

export const commuter = defineShape({
  name: 'weaving-commuter',
  about: 'Walking profile with a bent knee, swinging arms, a shoulder bag and a turned-up collar.',
  params: { face: 1, phase: 0, swing: 0.33, coat: 0.1, pack: 0.12, brim: 0.05 },
  glsl: `float limb(vec2 v, vec2 a, vec2 b, float r) {
  vec2 axis = b - a;
  return length(v - a - axis * clamp(dot(v - a, axis) / max(0.0001, dot(axis, axis)), 0.0, 1.0)) - r;
}
float shoeLeg(vec2 v, float stepX, float lift, float rise) {
  vec2 foot = vec2(stepX, -0.77 + lift);
  vec2 knee = vec2(stepX * 0.48 + 0.67 * lift + 0.034, -0.46 + lift * 0.52);
  return min(min(limb(v, vec2(-0.05, -0.1 + rise), knee, 0.091), limb(v, knee, foot, 0.073)),
             limb(v, foot, foot + vec2(0.127, -0.017), 0.071));
}
vec4 shape(vec2 uv) {
  // Anchor the soles at uv.y = 0 so upright ground walkers stand directly on the crossing in 2D and 3D.
  vec2 v = vec2(uv.x * p_face, uv.y * 2.0 - 0.842);
  float st = sin(p_phase);
  float pass = cos(p_phase);
  float rise = 0.054 * pass * pass;
  float a = st * p_swing;
  float back = shoeLeg(v, -a, max(pass, 0.0) * 0.15, rise);
  float front = shoeLeg(v, a, max(-pass, 0.0) * 0.15, rise);
  vec2 q = v - vec2(0.0, rise);
  vec2 elbow = vec2(0.56 * a, 0.082);
  float sleeve = min(limb(q, vec2(0.0, 0.311), elbow, 0.077),
                     limb(q, elbow, vec2(a + 0.116, 0.01 + 0.11 * st), 0.07));
  float body = limb(q, vec2(0.012, 0.251), vec2(-0.064, -0.033 - p_coat), 0.177);
  float bag = limb(q, vec2(-0.19, 0.192), vec2(-0.246, 0.011), p_pack);
  vec2 h = q - vec2(0.104, 0.595);
  float head = min(length(h) - 0.181, length(h - vec2(0.156, -0.035)) - 0.065);
  float hair = min(max(length(h - vec2(-0.03, 0.036)) - 0.187, h.x * 0.44 - h.y - 0.04),
                   limb(h, vec2(-0.118, 0.084), vec2(0.142 + p_brim, 0.094), 0.046));
  float collar = limb(q, vec2(-0.089, 0.399), vec2(0.15, 0.368), 0.063);
  float d = min(min(front, back), min(min(body, sleeve), min(bag, min(collar, min(head, hair)))));
  vec3 rgb = mix(c1 * 0.62, c1, fillw(front, 0.11));
  rgb = mix(rgb, c0 * 0.74, fillw(sleeve, 0.12));
  rgb = mix(rgb, c0, fillw(body, 0.29));
  rgb = mix(rgb, c1, fillw(bag, 0.17));
  rgb = mix(rgb, c2, fillw(head, 0.22));
  rgb = mix(rgb, c1, fillw(hair, 0.14));
  rgb = mix(rgb, c2, fillw(collar, 0.085));
  vec2 bend = vec2(-0.6 * a - 0.03, 0.062);
  vec2 wrist = vec2(-a + 0.072, -0.08 - 0.11 * st);
  float arm = min(limb(q, vec2(-0.048, 0.27), bend, 0.087), limb(q, bend, wrist, 0.076));
  float hand = length(q - wrist) - 0.075;
  rgb = mix(rgb, mix(c0, c1, 0.28), fillw(arm, 0.15));
  rgb = mix(rgb, c2, fillw(hand, 0.083));
  d = min(d, min(arm, hand));
  return vec4(inked(rgb, d * 1.45), fillw(d, 0.21));
}`,
});
