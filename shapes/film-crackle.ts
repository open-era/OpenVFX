import { defineShape } from '../core/define.ts';

// All three coats use the same rough arrival time. Distances for growth are in frame
// coordinates; distances for the actual cracks are in screen heights, even on a wide reel.
const wetEdge = `float exposureAt(vec2 uv) {
  vec2 q = uv - vec2(p_start, p_height);
  float ripple = vnoise(uv * 3.6 + p_key) - 0.5;
  return p_front - length(q * vec2(1.0, 0.82)) - 0.34 * ripple;
}`;

export const crazing = defineShape({
  name: 'film-crazing',
  about: 'Splitting emulsion with a bright lip at the advancing edge and finer cracks in the worn patches.',
  params: { start: -0.6, height: 0, front: 1, key: 1, cells: 4, width: 0.014, buckle: 0.15, fine: 0 },
  glsl: `${wetEdge}
vec4 shape(vec2 uv) {
  float age = exposureAt(uv) - 0.14 * p_fine;
  vec2 paper = uv * vec2(ASPECT, 1.0);
  vec2 p = paper * p_cells + vec2(p_key, 2.7 * p_key) + 6.1 * p_fine;
  vec2 bend = vec2(vnoise(p * 2.7), vnoise(p * 2.7 + 11.4)) - 0.5;
  p += p_buckle * (bend + 0.32 * (vnoise(p * 9.0) - 0.5));
  vec2 cell = floor(p);
  vec2 f = fract(p);
  float first = 9.0;
  float second = 9.0;
  vec2 nearSite = vec2(0.0);
  vec2 nextSite = vec2(0.0);
  for (int j = -1; j <= 1; ++j) {
    for (int i = -1; i <= 1; ++i) {
      vec2 delta = vec2(float(i), float(j));
      vec2 id = cell + delta;
      vec2 centre = 0.09 + 0.82 * vec2(hash21(id), hash21(id + 17.3));
      vec2 v = delta + centre - f;
      float d2 = dot(v, v);
      if (d2 < first) {
        nextSite = nearSite;
        second = first;
        nearSite = v;
        first = d2;
      } else if (d2 < second) {
        nextSite = v;
        second = d2;
      }
    }
  }
  // The squared-distance gap divided by twice the site spacing is the distance to the bisector.
  float d = (second - first) / (2.0 * max(0.01, length(nextSite - nearSite)) * p_cells);
  float wear = vnoise(paper * 5.4 + p_key);
  float split = smoothstep(-0.045, 0.075, age);
  float fresh = 1.0 - smoothstep(0.01, 0.34, age);
  float opening = p_width * (0.48 + 0.93 * wear + 0.42 * fresh);
  float width = opening / (1.0 + 2.5 * opening * p_cells);
  float cut = PIXEL > 0.0 ? fillw(d - max(0.5 * width, 0.36 * PIXEL), width) : stroke(d, width);
  float lip = PIXEL > 0.0 ? fillw(d - max(1.16 * width, 0.62 * PIXEL), width) : stroke(d, width * 2.5);
  float wearMask = mix(1.0, smoothstep(0.39, 0.73, wear), p_fine);
  float tooth = vnoise(p * 4.7);
  float scars = smoothstep(0.2, 0.64, 0.56 * wear + 0.44 * tooth);
  float hold = mix(0.24 + 0.71 * scars, 1.0, fresh);
  vec3 silver = mix(c0, c2, 0.10 + 0.68 * fresh + 0.19 * tooth);
  return vec4(mix(c1, silver, cut), split * wearMask * hold * max(cut, 0.34 * lip));
}`,
});

export const emulsion = defineShape({
  name: 'film-emulsion-speckle',
  about: 'Mottled dye and scattered pinholes in the developed part of a film frame.',
  params: { start: -0.6, height: 0, front: 1, key: 1, grain: 1 },
  glsl: `${wetEdge}
vec4 shape(vec2 uv) {
  float age = exposureAt(uv);
  vec2 p = uv * vec2(ASPECT, 1.0) + p_key;
  float dye = vnoise(p * 3.0);
  vec2 grid = p * 31.0;
  float speck = hash21(floor(grid));
  float r = 0.002 + 0.006 * speck;
  float pit = fillw(length(fract(grid) - 0.5) / 31.0 - r, r) * step(0.88, speck);
  float density = 0.025 + 0.11 * dye * dye + 0.055 * hash21(floor(p * 110.0));
  vec3 stain = mix(c0, c2, smoothstep(0.28, 0.86, dye));
  return vec4(mix(stain, c1, pit), smoothstep(-0.16, 0.09, age) * min(1.0, p_grain * (density + 0.62 * pit)));
}`,
});
