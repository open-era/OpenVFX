import { defineShape } from '../core/define.ts';

// The rim faces the light; the inner wall faces away from it. The two slopes
// meet at the cut edge of the die, with no moving specular on the flat paper.
export const pressBevel = defineShape({
  name: 'press-bevel',
  about: 'A circular paper bevel with opposite lighting on the inside and outside slopes.',
  params: { inner: 0.6, outer: 0.9, facing: 1, grain: 0.3 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float tooth = vnoise(uv * 24.0 + 16.0 * SEED) - 0.5;
  float x = r + tooth * p_grain * 0.045;
  float d = max(x - p_outer, p_inner - x);
  float light = dot(uv, vec2(-0.48, 0.877)) * p_facing / max(0.01, r);
  float t = smoothstep(p_inner, p_outer, x);
  vec3 shade = mix(c1, c0, smoothstep(-0.28, 0.74, light));
  vec3 paper = mix(shade, c2, smoothstep(0.1, 0.92, light) * (0.6 + 0.4 * t));
  float occlusion = smoothstep(-0.15, 0.85, -light);
  paper *= (0.92 + tooth * p_grain * 0.26) * (1.0 - 0.68 * occlusion);
  return vec4(inked(paper, 2.5 * d), fillw(d, 0.3));
}`,
});

export const pressBed = defineShape({
  name: 'press-bed',
  about: 'Compressed paper fibres under a circular die with shadow along the high side of the cut.',
  params: { radius: 0.6, grain: 0.3, depth: 0.75 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv / p_radius;
  float grain = vnoise(q * vec2(11.0, 29.0) + SEED * 12.0) - 0.5;
  float y = dot(q, vec2(-0.48, 0.877)) + grain * 0.15 * p_grain;
  float d = length(uv) - p_radius;
  vec3 face = mix(c0, c1, smoothstep(-0.42, 0.28, y) * (0.55 + 0.45 * p_depth));
  face = mix(face, c2, 0.42 * smoothstep(0.36, 1.0, -y));
  float shade = smoothstep(0.36, 1.06, length(q + vec2(-0.16, 0.29)));
  face *= 0.92 + grain * 0.42 * p_grain - p_depth * (0.32 + 0.43 * shade);
  return vec4(inked(face, 3.0 * d), fillw(d, 0.42));
}`,
});
