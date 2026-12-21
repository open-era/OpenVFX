import { defineShape } from '../core/define.ts';

export const ladybug = defineShape({
  name: 'ladybug',
  about: 'A walking beetle seen from above, with jointed feet, feelers and seven wing spots.',
  params: { stride: 0, spot: 1 },
  glsl: `float legLine(vec2 q, vec2 a, vec2 b) {
  vec2 along = b - a;
  return length(q - a - along * clamp(dot(q - a, along) / dot(along, along), 0.0, 1.0));
}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x, abs(uv.y));
  float stepX = p_stride * sign(uv.y);
  float limbs = 2.0;
  for (int i = 0; i < 3; i++) {
    float row = float(i) - 1.0;
    float swing = stepX * (i == 1 ? -1.0 : 1.0);
    vec2 root = vec2(-0.07 + 0.27 * row, 0.28);
    vec2 knee = vec2(-0.05 + 0.43 * row + 0.06 * swing, 0.59 - 0.09 * abs(row));
    vec2 tip = vec2(-0.10 + 0.58 * row + 0.13 * swing, 0.74 - 0.14 * abs(row));
    limbs = min(limbs, min(legLine(q, root, knee) - 0.053, legLine(q, knee, tip) - 0.045));
  }
  vec2 antenna = vec2(0.86 + 0.024 * stepX, 0.35 - 0.035 * stepX);
  limbs = min(limbs, min(legLine(q, vec2(0.53, 0.12), antenna) - 0.034, length(q - antenna) - 0.065));
  float head = length((q - vec2(0.39, 0.0)) * vec2(1.12, 0.91)) - 0.319;
  float shell = length((q + vec2(0.144, 0.0)) * vec2(0.91, 1.0)) - 0.557;
  float outline = min(limbs, min(head, shell));
  vec3 black = c1 * 0.14;
  vec3 base = mix(mix(c1, c0, 0.28), black, fillw(head, 0.32));
  float cheek = length((q - vec2(0.47, 0.21)) * vec2(1.28, 0.93)) - 0.085;
  base = mix(base, c2, fillw(cheek, 0.09));
  float spots = length(q - vec2(-0.48, 0.207)) - 0.093 * p_spot;
  spots = min(spots, length(q - vec2(-0.18, 0.366)) - 0.09 * p_spot);
  spots = min(spots, length(q - vec2(0.095, 0.223)) - 0.115 * p_spot);
  spots = min(spots, length(q - vec2(-0.14, 0.0)) - 0.102 * p_spot);
  float seam = q.y - 0.021 - 0.08 * max(-q.x - 0.42, 0.0);
  vec3 wing = mix(c0, mix(c1, c2, smoothstep(-0.08, 0.26, uv.y)), smoothstep(-0.33, -0.025, shell) * 0.58);
  wing = mix(wing, black, fillw(min(seam, spots), 0.09));
  float shine = length((uv - vec2(-0.32, 0.33)) * vec2(0.76, 1.75)) - 0.097;
  wing = mix(wing, c2, fillw(shine, 0.10) * 0.88);
  vec3 paint = mix(base, black, fillw(shell, 0.25));
  paint = mix(paint, wing, fillw(shell + 0.044, 0.22));
  return vec4(inked(paint, outline * 1.8), fillw(outline, 0.22));
}`,
});

export const inkTrack = defineShape({
  name: 'ladybug-ink-track',
  about: 'A winding row of stationary ink impressions, each drying from the moment it is stamped.',
  params: { span: 4, bend: 0.3, phase: 0, steps: 12, big: 0, travel: 0.85, dry: 0.5, drop: 0.16 },
  glsl: `vec4 shape(vec2 uv) {
  // Adjacent impressions never overlap. The horizontal cell selects the one print to sample.
  vec2 box = vec2(abs(p_span) * 0.5 + 0.20, p_bend + 0.38);
  vec2 point = uv * box;
  float j = floor((point.x / p_span + 0.5) * p_steps + 0.16);
  float s = (j + 0.34) / p_steps;
  float big = 1.0 - step(0.5, mod(j, 3.0));
  float valid = step(0.0, j) * (1.0 - step(p_steps, j)) * (1.0 - abs(big - p_big));
  float along = sign(p_span) * (s - 0.5);
  vec2 center = vec2((s - 0.5) * p_span, p_bend * sin(6.2831853 * along + p_phase) + 0.34 * along);
  float stamp = s * p_travel;
  float life = min(p_dry, 1.0 - 0.20 * (1.0 - s) - stamp);
  float age = clamp((U - stamp) / max(0.001, life), 0.0, 1.0);
  float swell = sin(min(1.0, age * 12.0) * 1.5707963) * (1.0 - age * age * age);
  float r = p_drop * swell * mix(0.88, 1.0, big) * (0.93 + 0.13 * hash21(vec2(j, PLAY)));
  vec2 q = (point - center) / max(r, 0.001);
  float rim = length(q) - 0.78 + 0.11 * (vnoise(clamp(q, vec2(-1.0), vec2(1.0)) * 3.4 + PLAY * 9.0) - 0.5);
  vec3 paint = mix(c0, c1 * 0.48, smoothstep(-0.25, -0.04, rim));
  float pearl = length((q - vec2(-0.22, 0.29)) * vec2(0.84, 1.24)) - 0.17;
  paint = mix(paint, c2, max(0.0, 1.0 - 3.0 * age) * fillw(pearl, 0.2));
  float opacity = EDGE > 0.2 ? 1.0 - age * age : 1.0;
  return vec4(inked(paint, rim), valid * step(0.002, r) * opacity * fillw(rim, 0.46));
}`,
});
