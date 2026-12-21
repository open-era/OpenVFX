import { defineShape } from '../core/index.ts';

export const creamSwirl = defineShape({
  name: 'cream-swirl',
  about: 'A pool of thick cream with slowly turning spiral folds, tiny air bubbles and a separate pass of glossy sheen crescents.',
  params: { phase: 0, twist: 2.8, gloss: 0.8, sheen: 0 },
  glsl: `vec4 shape(vec2 point) {
  // The pool turns about its centre: a whole turn over a loop wraps seamlessly.
  vec2 q = rot2(6.2831853 * p_phase) * point;
  float r = length(q);
  float a = atan(q.y, q.x + 0.00001);
  // Spiral folds of thick cream winding out from the middle.
  float arm = a + r * p_twist;
  float swirl = 0.5 + 0.5 * cos(arm * 2.0);
  if (p_sheen > 0.5) {
    // Glossy sheen crescents riding the fold crests between the middle and the rim.
    float band = 0.80 - swirl;
    float span = max(0.34 - r, r - 0.78) * 1.6;
    float d = max(band, span);
    float hot = smoothstep(0.88, 0.99, swirl);
    vec3 rgb = mix(c0, c1, hot * (0.45 + 0.55 * p_gloss));
    return vec4(rgb, fillw(d, 0.3));
  }
  float wob = 0.032 * sin(3.0 * a + PLAY * 6.0) + 0.018 * sin(5.0 * a - PLAY * 3.0) + 0.011 * sin(8.0 * a + PLAY * 9.0);
  float poolR = 0.86 + wob;
  float d = r - poolR;
  float fold = smoothstep(0.16, 0.80, swirl);
  vec2 dir = q / max(r, 1e-4);
  float lit = clamp(0.5 + 0.5 * dot(dir, vec2(-0.55, 0.62)), 0.0, 1.0);
  // Thick cream: deeper shade in the valleys, pale cream across the folds where the light lands.
  vec3 body = mix(c1, c0, clamp(0.30 + 0.42 * fold + 0.28 * lit, 0.0, 1.0));
  // A warm butter-cream tint on the crests of the folds.
  body = mix(body, c2, 0.24 * p_gloss * fold * smoothstep(0.12, 0.68, r));
  // Deeper shade curling round the rim.
  body = mix(body, c1, 0.62 * smoothstep(-0.14, 0.0, d));
  // A few tiny bubbles trapped under the surface, turning with the cream.
  vec2 g = q * 4.4 + vec2(PLAY * 13.0, PLAY * 7.0);
  vec2 cell = floor(g);
  vec2 f = fract(g) - 0.5 - (vec2(hash21(cell + 1.3), hash21(cell + 4.1)) - 0.5) * 0.62;
  float hb = hash21(cell + 8.7);
  float bub = fillw(abs(length(f) - (0.10 + 0.09 * hb)) - 0.032, 0.26) * step(0.56, hb);
  body = mix(body, c0, 0.6 * bub);
  return vec4(inked(body, d * 1.7), fillw(d, 0.34));
}`,
});
