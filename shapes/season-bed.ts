import { defineShape } from '../core/define.ts';

/**
 * The ground under a seasonal tree. U runs through the year: spring scatters blossom flecks over a pale patch,
 * summer settles a soft shaded ring, autumn covers it in leaf litter, and winter closes a snow blanket inward.
 */
export const seasonBed = defineShape({
  name: 'season-bed',
  about: 'A soft ground patch under a tree, cycling through spring blossom flecks, summer shade, autumn leaf litter and a winter snow blanket.',
  params: { petal: 1, grain: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x + 0.00001);
  float p = fract(U);
  float wSp = 1.0 - smoothstep(0.0, 0.25, abs(fract(p - 0.125 + 0.5) - 0.5));
  float wSu = 1.0 - smoothstep(0.0, 0.25, abs(fract(p - 0.375 + 0.5) - 0.5));
  float wAu = 1.0 - smoothstep(0.0, 0.25, abs(fract(p - 0.625 + 0.5) - 0.5));
  float wWi = 1.0 - smoothstep(0.0, 0.25, abs(fract(p - 0.875 + 0.5) - 0.5));
  float sum = max(wSp + wSu + wAu + wWi, 0.001);
  float mottle = fbm(uv * (1.8 + 1.4 * p_grain) + PLAY * 5.0);
  float edge = 0.84 + 0.05 * sin(3.0 * a + 1.7 + PLAY * 6.28) + 0.035 * sin(5.0 * a - PLAY * 4.0)
    + 0.2 * (fbm(uv * (2.6 + 1.2 * p_grain) + PLAY * 3.0 + 4.0) - 0.5);
  float dEdge = r - edge;
  vec3 base = (c0 * wSp * 0.58 + c1 * wSu + (c0 * 0.6 + c1 * 0.4) * wAu + c2 * wWi) / sum;
  base *= 0.3 + 0.24 * mottle;

  // Leaf and petal litter: one rotated fleck per grid cell, kept by the season's density.
  vec2 g = uv * 6.0 + vec2(PLAY * 9.0, PLAY * 3.0);
  vec2 cid = floor(g);
  vec2 gf = fract(g) - 0.5;
  float h = hash21(cid + 4.0);
  float h2 = hash21(cid * 1.7 + 31.0);
  float ang = h2 * 6.2831853;
  vec2 q = rot2(ang) * gf;
  float dl = length(q * vec2(2.5, 5.2)) - 0.5;
  float density = clamp((wSp * 0.55 + wSu * 0.16 + wAu * 0.9) * p_petal, 0.0, 1.0);
  float pres = smoothstep(density + 0.035, density - 0.035, h) * smoothstep(0.0, 0.07, edge - r);
  float fleck = pres * fillw(dl * 0.333, 0.08);
  vec3 fleckCol = mix(c0, c1, clamp(wAu * 0.55 + wSu * 0.45, 0.0, 0.75));
  fleckCol = mix(fleckCol, c0, 0.55 * wSp) * (0.86 + 0.28 * h2);

  // Winter snow blanket grows over the bed and melts back at the turn of spring.
  float snowAmt = smoothstep(0.04, 0.62, wWi);
  float bEdge = edge * (0.16 + 0.72 * snowAmt);
  float wob = 0.08 * sin(5.0 * a + 2.1) + 0.05 * sin(8.0 * a - 1.0)
    + 0.16 * (fbm(uv * 3.2 + PLAY * 2.0) - 0.5);
  float dSnow = (r - bEdge * (1.0 + wob)) * 1.25;
  float snowCover = fill(dSnow) * smoothstep(0.02, 0.12, wWi);
  vec3 snow = mix(c2, c1, 0.14 + 0.18 * mottle) * 0.78;
  vec2 sg = uv * 9.0 + vec2(3.0, 7.0);
  vec2 sf = fract(sg) - 0.5;
  float sh = hash21(floor(sg) + 5.0);
  float glint = smoothstep(0.9, 0.99, sh) * (1.0 - smoothstep(0.04, 0.13, length(sf))) * snowCover;
  snow = mix(snow, c0, 0.55 * glint);

  vec3 paint = mix(base, fleckCol, fleck);
  paint = mix(paint, snow, snowCover);
  float cover = max(fill(dEdge), max(fleck, snowCover));
  return vec4(paint, cover);
}`,
});
