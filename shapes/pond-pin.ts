import { defineShape } from '../core/index.ts';

// Tangents from the tip to the round head meet the circle at y = -r² / h.
export const pondPin = defineShape({
  name: 'pond-pin',
  about: 'A pointed water marker with an open eye and a four-point reflection.',
  params: { eye: 0.29 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(abs(uv.x), uv.y - 0.28);
  float head = length(q);
  float side = dot(q + vec2(0.0, 1.18), vec2(0.8509, -0.5254));
  float edge = q.y > -0.326 ? head - 0.62 : side;
  float rim = max(edge, p_eye - head);
  float star = (pow(sqrt(q.x) + sqrt(abs(q.y)), 2.0) - p_eye * 0.8) * 0.38;
  vec3 face = mix(c1, c0, smoothstep(-0.7, 0.58, q.y - uv.x * 0.62));
  float glint = length((q - vec2(0.31, 0.34)) * vec2(1.0, 1.45)) - 0.075;
  face = mix(face, c2, fillw(glint, 0.07));
  return vec4(star < rim ? c2 : inked(face, rim), max(fillw(rim, 0.38), fillw(star, 0.1)));
}`,
});
