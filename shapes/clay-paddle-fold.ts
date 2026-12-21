import { defineShape } from '../core/define.ts';

export const mixingSpade = defineShape({
  name: 'mixing-spade',
  about: 'A bevelled mixing blade with a narrow grip, a hanging hole and grain around a knot.',
  params: { blade: 1, grain: 0, face: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x / p_face, uv.y);
  float neck = smoothstep(-0.34, 0.02, q.y);
  float halfW = mix(p_blade * (0.315 - 0.05 * (q.y + 0.9)), 0.109, neck);
  halfW += 0.034 * smoothstep(0.55, 0.76, q.y);
  vec2 b = abs(q) - vec2(halfW, 0.92) + 0.075;
  float d = length(max(b, vec2(0.0))) + min(max(b.x, b.y), 0.0) - 0.075;
  d = max(d, 0.049 - length(q - vec2(0.0, 0.785)));
  float x = q.x / halfW;
  vec2 knot = (q - vec2(-0.045, -0.54 + 0.06 * p_grain)) * vec2(1.0, 0.42);
  float fibre = q.x + 0.017 * sin(8.0 * q.y + p_grain) + 0.04 * exp(-120.0 * dot(knot,knot));
  float grain = 0.5 + 0.5 * sin(58.0 * fibre + 1.6 * sin(fibre * 30.0 + q.y));
  float eye = 1.0 - smoothstep(0.003, 0.012, abs(length(knot) - 0.037));
  vec3 wood = mix(c0, c1, 0.08 + 0.53 * grain * grain + 0.33 * eye);
  wood = mix(wood, c1, 0.75 * smoothstep(0.62, 0.73, x));
  wood = mix(wood, c2, 0.6 * (1.0 - smoothstep(0.03, 0.13, abs(x + 0.66))));
  return vec4(inked(wood, d * 2.5), fillw(d, 0.16));
}`,
});

export const clayLoaf = defineShape({
  name: 'clay-loaf',
  about: 'A soft asymmetric pad of slip with a compressed lower edge and a broken wet reflection.',
  params: { depth: 0.5, phase: 0, pinch: 0.1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x, uv.y / p_depth);
  q.y += p_pinch * sin(4.8 * q.x + p_phase);
  float r = length(q);
  float d = (r - 0.84 + 0.03 * sin(q.x * 9.0 + q.y * 4.0 + p_phase)) * p_depth;
  float shade = smoothstep(-0.6, 0.48, q.y - 0.32 * q.x - 0.55 * r * r);
  vec3 clay = mix(c1, c0, 0.08 + 0.92 * shade);
  float band = abs(length(q + vec2(0.045, 0.055)) - 0.65);
  float glint = (1.0 - smoothstep(0.015, 0.085, band)) * smoothstep(0.31, 0.53, q.y);
  glint *= smoothstep(0.02, 0.11, abs(q.x - 0.16));
  return vec4(inked(mix(clay, c2, glint), d * 1.7), fillw(d, 0.35));
}`,
});
