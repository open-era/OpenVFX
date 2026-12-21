import { defineShape } from '../core/define.ts';

export const loopCast = defineShape({
  name: 'steel-loop-cast',
  about: 'A parallel projection of a round bar onto a raked patch of light.',
  params: { shear: 0.2, depth: 0.6, gauge: 0.13, pool: 0, rake: 0.2 },
  glsl: `vec4 shape(vec2 uv) {
  if (p_pool > 0.5) {
    vec2 v = vec2(uv.x - p_rake * uv.y, uv.y);
    float r = length(v);
    float light = 1.0 - smoothstep(0.49, 0.95, r);
    float band = smoothstep(-0.58, 0.65, v.x - 0.35 * v.y);
    vec3 body = mix(mix(c0, c1, band), c2, 0.34 * light);
    float edge = EDGE < 0.2 ? fill(r - 0.86) : light;
    return vec4(body * (0.47 + 0.37 * light), edge);
  }
  vec2 q = uv * 1.45;
  float y = q.y / p_depth;
  vec2 local = vec2(q.x - p_shear * y, y);
  vec2 n = local / max(length(local), 0.001);
  float scale = length(vec2(n.x, (n.y - p_shear * n.x) / p_depth));
  float d = abs(length(local) - (1.0 - p_gauge)) / max(scale, 0.1) - p_gauge;
  return vec4(mix(c0, c1, 0.14) * 0.32, fillw(d / 1.45, 0.08));
}`,
});
