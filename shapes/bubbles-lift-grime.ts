import { defineShape } from '../core/define.ts';

/** A mottled patch of grime lying flat on a surface; raising erode dissolves it from the middle outward. */
export const grimeCrust = defineShape({
  name: 'grime-crust',
  about: 'A rough mottled crust of grime with a pale loosening lip, eaten away from the middle as erode rises.',
  params: { erode: 0, grain: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float edge = 0.80 + 0.065 * sin(ang * 3.0 + p_grain * 6.3) + 0.04 * sin(ang * 7.0 - p_grain * 4.1)
    + 0.022 * sin(ang * 13.0 + 1.7 + p_grain * 2.0);
  float radial = clamp(r / max(edge, 1e-3), 0.0, 1.0);
  vec2 q = uv + vec2(p_grain * 0.37, p_grain * 0.61);
  float blot = fbm(q * 4.2) * 0.72 + 0.16 * fbm(q * 10.5 + 3.1);
  float th = p_erode * 1.75 - 0.9 * radial;
  float eat = th - blot;
  float crust = max(r - edge, eat * 0.34);
  float grit = vnoise(q * 19.0) * 0.6 + 0.4 * hash21(floor(q * 23.0));
  vec3 grime = mix(c1, c0, 0.42 * smoothstep(0.42, 0.8, blot));
  grime = mix(grime, c2, 0.42 * smoothstep(0.62, 0.94, grit) * smoothstep(0.25, 0.65, blot));
  grime *= 0.72 + 0.28 * smoothstep(0.15, 0.8, blot);
  float lip = fillw(abs(eat) * 0.34 - 0.03, 0.12) * step(0.03, p_erode) * fillw(r - edge + 0.04, 0.2);
  grime = mix(grime, c2, 0.8 * lip);
  return vec4(inked(grime, crust), fill(crust));
}`,
});

/** A clean, glossy wet patch ringed by a frothy band of suds. */
export const cleanFilm = defineShape({
  name: 'clean-film',
  about: 'A glossy wet clean disc with curved reflections, ringed by a bubbly froth of suds.',
  params: { foam: 0.55, froth: 0.7, grain: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float wob = 0.055 * sin(ang * 4.0 + p_grain * 6.3) + 0.028 * sin(ang * 9.0 - p_grain * 3.7);
  float outer = 0.83 + wob;
  float band = 0.08 + 0.30 * p_foam;
  float inner = outer - band;
  float wet = smoothstep(inner, inner * 0.25, r);
  vec3 clean = mix(c1, c0, 0.45 + 0.55 * wet);
  float arc = abs(r - inner * 0.58 + 0.14 * cos(ang - 0.9)) - 0.025;
  arc = max(arc, 0.15 - sin(ang - 0.9));
  float gloss = max(stroke(arc, 0.028), fillw(length(uv - vec2(-0.22, 0.24) * inner) - 0.085 * inner, 0.16));
  gloss = max(gloss, fillw(length(uv - vec2(-0.3, 0.12) * inner) - 0.05 * inner, 0.18));
  gloss = max(gloss, fillw(length(uv - vec2(0.34, -0.1) * inner) - 0.04 * inner, 0.16));
  gloss = max(gloss, fillw(length(uv - vec2(0.06, -0.44) * inner) - 0.048 * inner, 0.16));
  clean = mix(clean, c2, 0.85 * gloss);
  vec2 g = uv * (10.0 + 5.0 * p_froth);
  vec2 gi = floor(g);
  vec2 gf = fract(g) - 0.5;
  float h = hash21(gi + vec2(p_grain * 9.0, 2.3));
  vec2 jit = vec2(hash21(gi + 1.7), hash21(gi + 5.9)) - 0.5;
  float rad = 0.27 + 0.2 * h;
  float bd = length(gf - jit * 0.42) - rad * (0.6 + 0.4 * p_froth);
  float inBand = fillw(max(inner - r, r - outer), 0.3);
  float cell = fillw(bd, 0.24) * inBand * step(0.15, h);
  vec3 froth = mix(c2, c1, 0.35 + 0.25 * smoothstep(0.35, 0.8, vnoise(g * 0.6)));
  froth = mix(froth, c0, 0.85 * cell);
  froth = mix(froth, c1, 0.5 * fillw(bd + 0.09, 0.16) * step(0.15, h));
  float rimMix = fillw(inner - r, 0.28);
  vec3 col = mix(clean, froth, rimMix);
  float d = r - outer;
  return vec4(inked(col, d), fill(d));
}`,
});
