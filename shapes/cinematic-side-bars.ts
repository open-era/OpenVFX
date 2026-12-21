import { defineShape } from '../core/define.ts';

// Measure both mattes from the sides of the viewport, not from the scene anchor.
export const sideMatte = defineShape({
  name: 'cinematic-side-matte',
  about: 'Two full-height mattes with a deep outer edge and a reflected band inside the cut.',
  params: { reach: 0.4, tint: 0.15, shoulder: 0.24 },
  glsl: `vec4 shape(vec2 uv) {
  float d = 1.0 - abs(uv.x) - p_reach;
  float x = clamp(-d / max(p_reach, 0.001), 0.0, 1.0);
  vec3 dye = mix(c0, c1, smoothstep(0.12, 0.88, x));
  float roll = 1.0 - smoothstep(0.0, p_shoulder, x);
  float light = mix(p_tint, sqrt(p_tint), 0.76 * roll);
  vec3 face = mix(dye, c2, 0.7 * roll) * light;
  return vec4(inked(face, d * 4.0), fillw(d, 0.04));
}`,
});

export const sideFillet = defineShape({
  name: 'cinematic-side-fillet',
  about: 'Narrow inlaid lines at the inner edges of the side mattes, optionally lit over just part of their length.',
  params: { reach: 0.4, thickness: 0.01, center: 0, span: 2 },
  glsl: `vec4 shape(vec2 uv) {
  float w = max(PIXEL, p_thickness);
  float x = 1.0 - abs(uv.x) - p_reach + 0.5 * w;
  float y = abs(uv.y - p_center) / p_span;
  float weight = 1.0 - smoothstep(0.14, 1.0, y);
  return vec4(mix(c1, c0, weight), stroke(x, w) * weight);
}`,
});
