import { defineShape } from '../core/define.ts';

export const striderShell = defineShape({
  name: 'strider-shell',
  about: 'Tapered wing cases, a metallic collar and a pair of round eyes seen from above.',
  params: { shine: 0.4 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x, abs(uv.y));
  float back = length(vec2((q.x + 0.31) * 1.62, q.y / (0.54 + 0.28 * q.x))) - 0.88;
  float neck = length((q - vec2(0.32, 0.0)) * vec2(2.75, 1.15)) - 0.79;
  float head = length((q - vec2(0.68, 0.0)) * vec2(3.3, 1.45)) - 0.72;
  float eye = length((q - vec2(0.72, 0.45)) * vec2(3.4, 1.0)) - 0.26;
  float d = min(min(back, neck), min(head, eye));
  float stripe = abs(q.y - 0.32 - q.x * 0.31);
  vec3 body = mix(c1, c0, smoothstep(0.04, 0.23, q.y) * 0.8);
  body = mix(body, c2, fillw(stripe - 0.048, 0.1) * smoothstep(-0.82, -0.36, q.x));
  body = mix(body, c1, fillw(neck, 0.24));
  body = mix(body, c0, fillw(neck + 0.16, 0.22));
  body = mix(body, c1, fillw(head, 0.2));
  body = mix(body, c2, fillw(eye, 0.2));
  float gleam = length((uv - vec2(0.32, 0.26)) * vec2(2.8, 1.0));
  body = mix(body, c2, fillw(gleam - 0.20, 0.13) * p_shine);
  return vec4(inked(body, d), fillw(d, 0.4));
}`,
});

export const footLens = defineShape({
  name: 'strider-foot-lens',
  about: 'A concave water lens with a shaded lip and a crescent of reflected sky.',
  params: { depth: 0.7 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * 1.32;
  float r = length(q);
  float d = r - 0.88;
  float slope = dot(q, vec2(-0.42, -0.91));
  float glint = smoothstep(0.08, 0.74, slope) * stroke(r - 0.67, 0.21);
  vec3 col = mix(c0, c1, smoothstep(0.02, 0.66, r) * p_depth);
  col = mix(col, c2, max(glint, smoothstep(0.73, 0.91, r) * 0.62));
  return vec4(inked(col, d), fillw(d, 0.47));
}`,
});

export const skateWave = defineShape({
  name: 'strider-wave',
  about: 'An expanding capillary wave that separates into two low bright arcs as it dissipates.',
  params: { age: 0.2, weight: 0.1, tilt: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float t = p_age;
  float radius = 0.19 + 0.70 * t * (1.65 - 0.65 * t);
  float side = (uv.y + uv.x * p_tilt) / max(0.01, r);
  float cut = 1.85 * t * t - 0.66;
  float wave = max(abs(r - radius) - p_weight * (0.56 - 0.34 * t), (cut - abs(side)) * 0.34);
  float echo = max(abs(r - radius * 0.68) - p_weight * 0.29, (0.57 + t * 0.68 - side) * 0.28);
  float d = min(wave, echo);
  vec3 col = mix(c0, c1, smoothstep(-0.28, 0.5, side));
  col = mix(col, c2, smoothstep(0.74, 1.02, -side));
  return vec4(col, fillw(d, 0.11));
}`,
});
