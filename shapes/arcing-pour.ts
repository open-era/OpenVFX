// Shapes for water.bucket-arc-splash: a wet puddle spreading on the floor under the arcing jet,
// with a bright foam front where the stream crashes down and a wet sheen across the water.
import { defineShape } from '../core/define.ts';

/** Ground pool: c0 wet body, c1 deep shade, c2 bright foam front and sheen. */
export const arcPuddle = defineShape({
  name: 'arc-wet-puddle',
  about: 'A spreading wet puddle with an irregular rim, a bright foam front and a wet sheen: c0 body, c1 shade, c2 foam.',
  params: { grow: 0.6, foam: 0.7, sheen: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float ang = atan(uv.y, uv.x + 1e-5);
  float r = length(uv);
  float wob = 0.07 * sin(ang * 3.0 + SEED * 6.283) + 0.045 * sin(ang * 5.0 - SEED * 4.1) + 0.03 * sin(ang * 8.0 + SEED * 2.3);
  float edge = mix(0.42, 0.76, clamp(p_grow, 0.0, 1.0)) + wob;
  float d = r - edge;
  float fq = (r - edge + 0.055) / 0.045;
  float front = exp(-fq * fq) * clamp(p_foam, 0.0, 1.0);
  float bands = 0.5 + 0.5 * sin(uv.x * 5.5 + uv.y * 4.0 + SEED * 7.0 + r * 3.0);
  float sheen = smoothstep(0.35, 0.85, bands) * clamp(p_sheen, 0.0, 1.0) * smoothstep(-0.18, -0.02, d);
  vec3 rgb = mix(c1, c0, smoothstep(-0.3, -0.02, d));
  rgb = mix(rgb, c2, clamp(front + 0.45 * sheen, 0.0, 1.0));
  return vec4(inked(rgb, d), fill(d));
}`,
});
