import { defineShape } from '../core/define.ts';

/** A striped woven cloth panel lying flat: wavy stripes, pinstripes, fine crossed weave, fold shading and a stitched hem. */
export const clothWeave = defineShape({
  name: 'cloth-weave',
  about: 'A striped woven cloth panel with wavy stripes, accent pinstripes, crossed weave threads, fold shading and a stitched hem; c0 is the cloth, c1 the stripes, c2 the pinstripes and hem.',
  params: { fold: 0.5, weave: 18 },
  glsl: `vec4 shape(vec2 uv) {
  // Rounded cloth panel.
  vec2 dq = abs(uv) - vec2(0.86, 0.84);
  float d = length(max(dq, 0.0)) + min(max(dq.x, dq.y), 0.0) - 0.08;
  // Wavy fold line that bends the stripes across the fabric.
  float bend = sin(uv.y * 2.4 + 0.7) * 0.34 + sin(uv.y * 4.6 - 1.2) * 0.16;
  // Broad alternating cloth stripes following the fold.
  float phase = (uv.x + bend) * 5.2;
  float s = 0.5 + 0.5 * sin(phase);
  float stripe = smoothstep(0.36, 0.64, s);
  // Accent pinstripes riding the crest of each broad stripe.
  float pin = smoothstep(0.84, 0.9, s) * (1.0 - smoothstep(0.96, 1.0, s));
  // Fine crossed weave threads over the whole panel.
  float warp = 0.5 + 0.5 * sin((uv.x * 0.9 + uv.y * 0.3 + bend) * p_weave);
  float weft = 0.5 + 0.5 * sin((uv.y - uv.x * 0.18) * p_weave * 0.82);
  float thread = warp * weft;
  // Soft fold shading so the flat panel still curves.
  float fold = 0.72 + 0.28 * (0.5 + 0.5 * sin((uv.x + bend) * 2.6 + 0.9));
  vec3 cloth = mix(c0, c1, clamp(stripe * 0.86 + p_fold * 0.18 * thread, 0.0, 1.0));
  cloth = cloth * fold;
  cloth = mix(cloth, c2, pin * 0.9);
  // Hem band with a dashed stitch line inside it.
  float hemD = abs(d + 0.085) - 0.03;
  float band = fillw(hemD, 0.1);
  float turn = fract((uv.x * 0.72 - uv.y * 0.5) * 11.0 + PLAY * 4.0);
  float dash = step(0.4, turn) * (1.0 - step(0.84, turn));
  float seamD = abs(d + 0.085) - 0.009;
  vec3 col = mix(cloth, c2, band * 0.82);
  col = mix(col, c2, fillw(seamD, 0.05) * dash);
  return vec4(inked(col, d), fill(d));
}`,
});
