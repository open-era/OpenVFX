import { defineShape } from '../core/define.ts';

/** A four-point glint: a long horizontal streak, a shorter upright ray, a hot core, and a soft halo in soft themes. */
export const glintStar = defineShape({
  name: 'glint-star',
  about: 'A four-point glint with a long streak, an upright ray, a hot centre and a soft halo in soft themes.',
  params: { core: 0.23, thin: 0.17, cross: 0.72, aura: 0.22 },
  glsl: `vec4 shape(vec2 uv) {
  // The star fills 68% of its quad, leaving room for the soft aura to die out before the border.
  vec2 q = abs(uv) / 0.68;
  float thin = max(p_thin, 0.03);
  float dh = q.x + q.y / thin - 1.0;
  float dv = q.y / max(p_cross, 0.05) + q.x / thin - 1.0;
  float r = length(q);
  float d = min(min(dh, dv), r - p_core) * 0.68;
  float body = fillw(d, 0.24);
  float edgeFade = 1.0 - smoothstep(0.8, 1.0, max(abs(uv.x), abs(uv.y)));
  float aura = EDGE * 0.8 * halo(max(d, 0.0), max(p_aura, 0.05)) * edgeFade;
  vec3 col = mix(c1, c0, smoothstep(0.0, p_core * 2.4, r));
  col = mix(col, c2, clamp(aura * 1.6, 0.0, 1.0) * (1.0 - body));
  return vec4(col, clamp(max(body, aura * 0.72), 0.0, 1.0));
}`,
});
