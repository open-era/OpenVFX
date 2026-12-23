// A pillar of cold gas lit from one side: a lumpy column with a bright ionised skin on its left (sunward) face, thin
// bands of that skin lifting off toward the edge, and a halo of starlight along the lit side.
//
// Every animated term reads U (layer time 0..1) in whole turns per layer period and never T or SEED (which change at
// each wrap of a looping layer), so a sustained play shows no jump at the seam. Per-play variety comes from PLAY.
import { defineShape } from '../core/define.ts';

export const cosmicPillar = defineShape({
  name: 'cosmic-pillar',
  about:
    'A column of gas with an ionised skin on its left face: c0 the cold body, c1 the lit skin and its halo, c2 the hot ' +
    'edge and the bands lifting off. Its half-width is `width` of the quad, its top `top` up the quad.',
  params: {
    /** Half-width of the column, as a share of the quad's half-width. */
    width: 0.42,
    /** Height of the rounded tip, from -1 (bottom) to 1 (top) of the quad. */
    top: 0.55,
    /** Depth of the lit skin, as a share of the column's width. */
    skin: 0.3,
    /** Raggedness of the outline, 0 smooth. */
    rag: 1,
    /** Lean of the column: its centre moves this far sideways per unit of quad height. */
    lean: 0.05,
    /** Bands of skin across its depth. */
    bands: 3,
    /** Whole turns the bands lift per layer period; 0 holds them still. Rounded. */
    drift: 1,
    /** Share of each band that is broken away, 0 to 1. */
    peel: 0.4,
    /** Width of the starlight halo along the lit side, in quad half-size. */
    halo: 0.16,
    /** Strength of the halo, 0 for none. */
    bloom: 1,
    /** 0 draws the body of the column, 1 only its lit skin. */
    mode: 0,
    /** Breathing of the skin, 0..1. */
    shimmer: 1,
    /** 1 is the whole column; toward 0 it is eaten away to a thin spire. */
    keep: 1,
  },
  glsl: `
float pillarStep(float x) {
  // Flat styles read bands of colour, soft ones a smooth ramp.
  float k = clamp(EDGE * 3.0, 0.0, 1.0);
  return mix(floor(x * 3.0 + 0.5) / 3.0, x, k);
}
vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float y = uv.y;
  float flare = (1.0 - smoothstep(-0.9, 0.1, y));
  float lump = vnoise(vec2(y * 3.2 + 3.0, PLAY * 13.0 + 1.7));
  float bulb = 1.0 + 0.3 * smoothstep(p_top - 0.55, p_top - 0.15, y) * (1.0 - smoothstep(p_top - 0.1, p_top + 0.25, y));
  float w = p_width * (0.66 + 0.5 * flare) * (0.6 + 0.66 * lump) * bulb;
  w += p_rag * 0.1 * (vnoise(vec2(y * 8.0, PLAY * 7.0 + 5.0)) - 0.5);
  w *= p_keep;
  float cx = p_lean * y;
  vec2 q = vec2(uv.x - cx, y);
  float d = length(vec2(q.x, max(y - p_top, 0.0))) - w;
  d = max(d, -y - 0.92);

  // Across the column: 0 at its left (sunward) edge, 1 at its right.
  float t = clamp((q.x + w) / max(2.0 * w, 0.01), 0.0, 1.0);
  float depth = max(p_skin, 0.05);
  float tear = (vnoise(vec2(y * 4.5, PLAY * 5.0 + 2.0)) - 0.5) * 0.9;
  float s = t / depth + tear * p_rag;
  float breathe = 1.0 + 0.12 * p_shimmer * cos(TURN * U);
  float skin = (1.0 - smoothstep(0.0, 1.0, s)) * breathe;
  float skinBand = pillarStep(clamp(skin, 0.0, 1.0));
  float hotEdge = 1.0 - smoothstep(0.1, 0.5, s);

  // Cold gas body, streaked along the column.
  float g = fbm(vec2(q.x * 5.0 + PLAY * 3.0, y * 1.7));
  float cold = pillarStep(0.35 + 0.65 * g);

  if (p_mode < 0.5) {
    // The body alone: deep colour in c0, mottled with c2.
    vec3 body = mix(c0 * 0.4, c0, cold);
    float mn = fbm(vec2(q.x * 6.0 - PLAY * 2.0, y * 2.4 + 7.0));
    float mottle = mix(step(0.68, mn), smoothstep(0.5, 0.75, mn), clamp(EDGE * 3.0, 0.0, 1.0)) * 0.6;
    body = mix(body, c2, mottle * (0.5 + 0.5 * (1.0 - skin)));
    return vec4(inked(body, d), fill(d));
  }

  // The skin alone, laid over the body: c0 the lit gas, c1 its hot edge, c2 the thin bands lifting off it.
  // Thin bands of skin lifting toward the lit edge, broken up along the column.
  float ph = s * p_bands + U * floor(p_drift + 0.5);
  float f = fract(ph);
  float line = 1.0 - smoothstep(0.14, 0.3, abs(f - 0.5));
  float broken = step(p_peel, vnoise(vec2(y * 5.0 + PLAY * 9.0, floor(ph) * 4.7)));
  line *= broken * (1.0 - smoothstep(0.5, 1.4, s)) * smoothstep(0.0, 0.15, s);

  float on = step(0.2, skinBand);
  vec3 col = mix(c0, c1, hotEdge * 0.9);
  col = mix(col, c2, clamp(line * 0.9, 0.0, 1.0) * (0.4 + 0.6 * (1.0 - hotEdge)));
  col *= 0.8 + 0.3 * g;
  float cover = fill(d) * mix(on, pow(clamp(skin, 0.0, 1.0), 1.1), clamp(EDGE * 3.0, 0.0, 1.0));

  // Starlight halo on the lit side only.
  float side = (1.0 - smoothstep(-0.5, 0.5, q.x / max(w, 0.1)));
  float bloom = EDGE * p_bloom * halo(max(d, 0.0), max(p_halo, 0.02)) * (0.04 + 0.96 * side) * smoothstep(-0.03, 0.01, d) * smoothstep(-0.99, -0.8, y) * (1.0 - smoothstep(0.82, 0.98, abs(uv.x)));
  float a = max(cover, bloom);
  vec3 outer = mix(c0, c1, 0.4);
  vec3 rgb = mix(outer, col, clamp(cover / max(a, 0.0001), 0.0, 1.0));
  return vec4(inked(rgb, d), a);
}`,
});
