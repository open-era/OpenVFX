import { defineShape } from '../core/define.ts';

export const dampFoot = defineShape({
  name: 'hamper-damp-foot',
  about: 'A soft damp patch of cold condensation on the floor under the hamper, with a slightly ragged edge.',
  params: { phase: 0, wet: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv * vec2(1.0, 1.2));
  float n = vnoise(uv * 2.4 + vec2(p_phase * 0.7, p_phase)) * 0.6
          + vnoise(uv * 4.8 - vec2(p_phase, 0.9)) * 0.4;
  float edge = r + 0.14 * (n - 0.5);
  float body = clamp(1.0 - smoothstep(0.42, 1.0, edge), 0.0, 1.0);
  float inner = 1.0 - smoothstep(0.0, 0.72, edge);
  vec3 colour = mix(c0, c1, smoothstep(0.1, 0.8, inner));
  colour = mix(colour, c2, smoothstep(0.55, 0.95, inner) * 0.6);
  float soft = body * (0.62 + 0.38 * n);
  float coverage = EDGE > 0.2 ? soft : fillw(edge - 0.9, 0.35) * 0.72;
  return vec4(inked(colour, edge - 0.9), coverage * p_wet);
}`,
});
