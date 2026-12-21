import { defineShape } from '../core/define.ts';

/** A hanging meniscus draws up into a narrow neck, then relaxes into a lens. */
export const broomDew = defineShape({
  name: 'broom-dew',
  about: 'A pendant drop with a reflected crescent and a contracting neck.',
  params: { neck: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float h = smoothstep(-0.36, 0.95, uv.y);
  vec2 q = vec2(uv.x / (1.0 - 0.8 * h * p_neck), uv.y);
  float d = length(q) - 0.89;
  vec3 col = mix(c1, c0, smoothstep(-0.84, -0.04, -q.y - 0.3 * q.x));
  float glint = length((q - vec2(-0.32, 0.15 - p_neck * 0.25)) * vec2(1.5, 0.95));
  float rim = abs(length(q + vec2(0.08, 0.1)) - 0.59);
  col = mix(col, c2, max(fillw(glint - 0.21, 0.25), stroke(rim, 0.1) * smoothstep(0.24, 0.66, q.x - q.y)));
  return vec4(inked(col, d), fill(d));
}`,
});
