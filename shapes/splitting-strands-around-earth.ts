import { defineShape } from '../core/define.ts';

/** An irregular rounded continent patch, bright in the core and darker at its ragged rim. */
export const landmass = defineShape({
  name: 'landmass',
  about: 'An irregular rounded continent patch, lit at the core and darker at the rim.',
  params: { wobble: 0.22, seed: 0.35, bloom: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * 0.88, uv.y * 1.3);
  float r = length(q);
  float ang = atan(q.y, q.x);
  float w = sin(ang * 3.0 + p_seed * 9.0) * 0.34
          + sin(ang * 5.0 - p_seed * 17.0) * 0.22
          + sin(ang * 2.0 + p_seed * 5.0) * 0.3
          + sin(ang * 7.0 + p_seed * 23.0) * 0.08;
  float edgeR = 0.55 + p_wobble * w;
  float d = r - edgeR;
  float a = max(fill(d), EDGE * 0.5 * p_bloom * halo(max(d, 0.0), 0.12));
  vec3 body = mix(c1, c0, smoothstep(0.0, 0.45, -d));
  return vec4(inked(body, d), a);
}`,
});
