// Tadpole body: a pear-shaped head with a bright eye and a shaded rim, snout toward +x.
import { defineShape } from '../core/define.ts';

/** A rounded tadpole body: c0 rim, c1 centre, c2 eye. */
export const tadpole = defineShape({
  name: 'tadpole-body',
  about: 'A rounded tadpole head shading from c1 at the middle to c0 at the rim, with a bright c2 eye near the snout.',
  params: { eye: 0.13, rim: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  // Pear outline: round at the head (+x), narrowing toward the tail root (-x).
  float taper = mix(0.5, 1.0, smoothstep(-0.85, 0.4, uv.x));
  vec2 q = vec2(uv.x / 0.96, uv.y / (0.78 * taper));
  float d = length(q) - 0.72;
  float shade = smoothstep(-p_rim, 0.0, d);
  vec3 col = mix(c1, c0, shade);
  // Bright eye near the front top.
  float e = length((uv - vec2(0.32, 0.16)) * vec2(1.04, 1.0)) - p_eye;
  col = mix(col, c2, (1.0 - smoothstep(-0.03, 0.05, e)));
  return vec4(inked(col, d), fill(d));
}`,
});
