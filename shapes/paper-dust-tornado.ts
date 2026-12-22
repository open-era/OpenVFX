import { defineShape } from '../core/define.ts';

/** An irregular skirt of dust settled on the floor: a denser inner band and a ragged, feathered rim. */
export const dustSkirt = defineShape({
  name: 'dust-skirt',
  about: 'An irregular skirt of settled dust on the floor, dense along an inner band and ragged at its rim.',
  params: { ring: 0.62, band: 0.3, ragged: 0.34, swirl: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x);
  vec2 dir = vec2(cos(a), sin(a));
  float n1 = vnoise(dir * 2.3 + vec2(SEED * 6.1 + p_swirl, 1.4));
  float n2 = vnoise(dir * 5.7 + vec2(-p_swirl * 0.6, SEED * 3.3 + 2.1));
  float edge = p_ring + p_ragged * ((n1 - 0.5) * 1.1 + (n2 - 0.5) * 0.42);
  edge = clamp(edge, 0.12, 0.94);
  float inner = max(0.0, edge - p_band * (0.9 + 0.5 * n2));
  float bodyD = max(r - edge, inner - r);
  float body = fillw(bodyD, 0.55);
  float bandD = abs(r - mix(inner, edge, 0.62)) - p_band * (0.24 + 0.1 * n1);
  float dense = fillw(bandD, 0.4);
  vec3 col = mix(c0, c1, dense);
  float rim = 1.0 - clamp(abs(r - edge) / max(p_band * 0.5, 0.03), 0.0, 1.0);
  col = mix(col, c2, 0.3 * rim * rim);
  float cover = max(body * (0.72 + 0.28 * dense), EDGE * 0.5 * halo(max(bodyD, 0.0), 0.16));
  return vec4(inked(col, bodyD), clamp(cover, 0.0, 1.0));
}`,
});
