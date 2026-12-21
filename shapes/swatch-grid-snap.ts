import { defineShape } from '../core/define.ts';

export const paletteChip = defineShape({
  name: 'palette-chip',
  about: 'A punched colour sample with a narrow rim and three printed tints along the foot.',
  params: { hole: 0.12, strip: 0.36, shine: -2 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv) - vec2(0.73);
  float edge = length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - 0.15;
  float hole = length(uv - vec2(-0.57, 0.56)) - p_hole;
  float d = max(edge, -hole);
  float cut = -0.78 + p_strip;
  vec3 tint = mix(c1, c2, 0.5 * (step(-0.26, uv.x) + step(0.26, uv.x)));
  vec3 face = mix(c0, tint, fillw(uv.y - cut, 0.1));
  float gleam = abs(uv.x - 0.42 * uv.y - p_shine) - 0.085;
  face = mix(face, c2, 0.48 * fillw(gleam, 0.1) * step(cut, uv.y));
  vec3 rim = mix(c1, c2, smoothstep(-0.8, 0.7, uv.y));
  vec3 paint = mix(rim, face, fillw(d + 0.1, 0.14));
  return vec4(inked(paint, d), fillw(d, 0.22));
}`,
});

export const registerCorners = defineShape({
  name: 'register-corners',
  about: 'Four square registration corners around an open cell.',
  params: { arm: 0.35, width: 0.1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv);
  float outer = max(q.x, q.y) - 0.84;
  float d = max(abs(outer) - 0.5 * p_width, 0.84 - p_arm - min(q.x, q.y));
  return vec4(c0, fillw(d, p_width));
}`,
});
