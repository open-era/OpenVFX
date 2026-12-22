import { defineShape } from '../core/define.ts';

// Flat-theme card for the ground tray solid: the moulded tray seen from above at the shallow game angle.
export const eggTrayCard = defineShape({
  name: 'egg-tray-card',
  about: 'A moulded egg tray seen from above: a broad lip around a grid of round cup hollows.',
  params: { cols: 3, rows: 2, dx: 0.59, dy: 0.84, cupU: 0.27, cupV: 0.38, aspect: 2.84 },
  glsl: `vec4 shape(vec2 uv) {
  // Work in tray units along the card's width: p.y is depth squeezed by the card aspect, so corners stay round.
  vec2 p = vec2(uv.x, uv.y / p_aspect);
  float hr = 0.1;
  vec2 ho = vec2(0.965, 0.965 / p_aspect);
  vec2 qo = abs(p) - (ho - hr);
  float outer = length(max(qo, vec2(0.0))) + min(max(qo.x, qo.y), 0.0) - hr;
  float gr = 0.045;
  vec2 gu = vec2(p_cols * p_dx * 0.5, p_rows * p_dy * 0.5 / p_aspect);
  vec2 qg = abs(p) - (gu - gr);
  float grid = length(max(qg, vec2(0.0))) + min(max(qg.x, qg.y), 0.0) - gr;
  vec2 cell = vec2(uv.x / p_dx + (p_cols - 1.0) * 0.5, uv.y / p_dy + (p_rows - 1.0) * 0.5);
  vec2 fr = fract(cell) - 0.5;
  vec2 off = vec2(fr.x * p_dx, fr.y * p_dy);
  float rr = length(off / vec2(p_cupU, p_cupV));
  float rEdge = min(p_cupU, p_cupV);
  float inGrid = fillw(grid, 0.09);
  float cup = fillw((rr - 1.0) * rEdge * 1.8, 0.09) * inGrid;
  // tray plate and raised lip
  vec3 body = mix(c0, c2, 0.16 + 0.16 * smoothstep(-0.85, 0.85, uv.y));
  vec3 lip = mix(c0, c2, 0.48);
  float groove = fillw(abs(grid - 0.035) - 0.018, 0.07);
  lip = mix(lip, c1, 0.45 * groove);
  float rimBand = smoothstep(-0.006, 0.006, grid);
  vec3 col = mix(body, lip, rimBand);
  // cup hollows with a raised rim around each opening
  vec3 bowl = mix(c1, c0, 0.6 * smoothstep(0.1, 1.0, rr));
  bowl = mix(bowl, c2, 0.34 * (1.0 - smoothstep(0.0, 0.6, rr)));
  float cupRim = fillw(abs(rr - 1.08) * rEdge * 1.8 - 0.02, 0.07) * inGrid;
  bowl = mix(bowl, c2, 0.55 * cupRim);
  col = mix(col, bowl, cup);
  return vec4(inked(col, outer), fillw(outer, 0.16));
}`,
});
