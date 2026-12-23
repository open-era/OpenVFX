import { defineShape } from '../core/define.ts';

/** A sheet of paper lying on a surface: deckled edge, fibre grain, a sticky sheen band and one curled corner. */
export const paperSheet = defineShape({
  name: 'adhesive-paper',
  about: 'A sheet of paper on a surface with deckled edges, fibre grain, an adhesive sheen band and a curled corner.',
  params: { sheen: 0.5, curl: 0.9 },
  glsl: `float cutSheet(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  float n = fbm(uv * 5.2 + vec2(3.1, 1.7));
  float deckle = (n - 0.5) * 0.05 + (vnoise(uv * 19.0 + 2.0) - 0.5) * 0.02;
  float d = cutSheet(uv, vec2(0.82, 0.74), 0.045) - deckle;
  float fibre = 0.6 * vnoise(vec2(uv.x * 11.0, uv.y * 66.0) + 7.0) + 0.4 * vnoise(vec2(uv.x * 26.0, uv.y * 28.0) + 1.0);
  float grain = fbm(uv * 8.5 + 4.0);
  // Dull paper body, deeper toward the near edge, with a grain like dried pulp.
  vec3 col = mix(c0, c1, 0.32 + 0.3 * grain + 0.2 * (fibre - 0.5));
  col = mix(col, c1, 0.26 * (1.0 - smoothstep(-0.8, 0.1, uv.y)) + 0.12 * smoothstep(0.2, 0.86, uv.x));
  // A broad pale sheen where the old adhesive film sat, so the sheet reads as paper, not a flat slab.
  float band = 0.5 + 0.5 * sin((uv.x * 0.8 - uv.y * 1.2) * 2.1 + 0.7);
  float sheen = smoothstep(0.3, 0.78, band) * smoothstep(0.15, 0.55, fbm(uv * 2.4 + 9.0));
  col = mix(col, c2, p_sheen * sheen);
  col = mix(col, c2, 0.14 * smoothstep(0.64, 0.86, fibre));
  // A bright lip along the far edge and the deckled rim, so the sheet catches light in soft themes.
  float rim = smoothstep(-0.08, -0.005, d);
  col = mix(col, c2, 0.42 * rim * smoothstep(0.0, 0.65, uv.y + 0.35));
  // A curled dog-ear at the upper-right corner.
  float fold = uv.x * 0.72 + uv.y * 0.72 - 0.99;
  col = mix(col, c1, fillw(fold, 0.4) * p_curl);
  col = mix(col, c2, stroke(fold, 0.012) * p_curl * 0.8);
  float a = fill(d) + EDGE * 0.26 * halo(max(d, 0.0), 0.03);
  return vec4(inked(col, d), clamp(a, 0.0, 1.0));
}`,
});

/** The torn film of adhesive left on the sheet where scales have lifted: rough islands with a glossy pulled rim. */
export const gluePatch = defineShape({
  name: 'adhesive-residue',
  about: 'A ragged footprint of dry adhesive left on a surface, with flakes torn out and a glossy pulled rim.',
  params: { wear: 0.65, gloss: 0.72, seed: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv + vec2(p_seed * 4.7, p_seed * 2.3);
  float r = length(uv);
  float body = fbm(p * 2.2 + 1.3);
  float edge = r - (0.54 + p_wear * (body - 0.45) * 0.7);
  // Torn cells where the film let go: bigger bites at high wear, a mostly solid stamp at low wear.
  float tooth = 0.5 * vnoise(p * 7.5) + 0.5 * fbm(p * 3.8 + 2.0);
  float bite = (tooth - (0.78 - 0.12 * p_wear)) * 2.8 * smoothstep(0.15, 0.55, p_wear);
  float d = max(edge, bite);
  float rim = smoothstep(-0.22, -0.015, d);
  float grain = 0.55 * vnoise(p * 22.0) + 0.45 * tooth;
  vec3 col = mix(c1, c0, 0.35 + 0.5 * grain * (1.0 - 0.35 * rim));
  col = mix(col, c2, p_gloss * (0.62 * rim + 0.34 * smoothstep(0.52, 0.8, grain) * (1.0 - rim)));
  col *= 0.9 + 0.12 * body;
  return vec4(inked(col, d), fillw(d, 0.3));
}`,
});
