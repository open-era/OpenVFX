import { defineShape } from '../core/define.ts';

/** The inside end pinches as the bead wets the surface. The meniscus stays round at the outside end. */
export const dewPetal = defineShape({
  name: 'dew-petal',
  about: 'A round water bead stretching into a cupped petal with a rolled edge and twin reflections.',
  params: { pinch: 0, gleam: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv / 0.88;
  float neck = 1.0 - p_pinch * 0.69 * (1.0 - smoothstep(-1.0, 0.55, q.x));
  q.y = (q.y - 0.085 * p_pinch * (1.0 - q.x * q.x)) / neck;
  float r = length(q);
  float d = (r - 1.0) * 0.86 * neck;
  float bowl = smoothstep(0.08, 0.84, 0.58 - 0.48 * q.y + 0.24 * q.x);
  vec3 wet = mix(c1, c0, bowl);
  float rim = smoothstep(0.67, 0.91, r) * (1.0 - smoothstep(0.90, 1.0, r));
  wet = mix(wet, c2, rim * (0.55 - 0.33 * q.y));
  float crease = abs(q.y + 0.14 * (1.0 - q.x * q.x));
  wet = mix(wet, c2, p_pinch * 0.64 * (1.0 - smoothstep(0.01, 0.12, crease)) * (1.0 - smoothstep(-0.55, 0.46, q.x)));
  vec2 shine = q - vec2(0.26 + 0.32 * p_gleam, 0.48);
  float arc = abs(length(q - vec2(-0.03, -0.05)) - 0.71) - mix(0.125, 0.076, p_pinch);
  float spec = fillw(arc, 0.1) * (1.0 - smoothstep(0.25, 0.48, length(shine)));
  float fleck = fillw(length(q - vec2(-0.13, 0.59)) - mix(0.14, 0.095, p_pinch), 0.12);
  return vec4(inked(mix(wet, c2, max(fleck, spec)), d), fill(d));
}`,
});
