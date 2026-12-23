// Shapes for faceted landscapes: a range of flat triangles that flip from shadow to light in hard bands.
import { defineShape } from '../core/define.ts';

/**
 * A mountain range made of flat triangles. The quad spans the range left to right (uv.x) and base to sky (uv.y).
 * Each cell between two peaks is cut into two triangles; every triangle is one flat colour, in shadow or in light.
 * A band of light travels across the range once a loop, in the direction `angle` (radians, the higher the steeper it
 * marches down the slope): a face flips to light with a hard edge as the band reaches it and back to shadow as the
 * band leaves. c0 is the lit face, c1 the face in shadow, c2 the crystal faces that catch the light in another colour. A face brightens as it flips.
 */
export const facetRange = defineShape({
  name: 'facet-range',
  about: 'A range of flat triangles; a band of light sweeps across it and each face flips with a hard edge. c0 lit, c1 shadow, c2 crystal faces.',
  params: { facets: 9, height: 0.7, angle: 0.5, duty: 0.6, shade: 0.5, shift: 0, haze: 0 },
  glsl: `float hh(float i) {
  return 0.35 + 0.65 * hash21(vec2(i * 1.7 + p_shift, 3.1 + PLAY * 17.0));
}
float env(float x) {
  return smoothstep(0.03, 0.13, x) * (1.0 - smoothstep(0.87, 0.97, x));
}
vec4 shape(vec2 uv) {
  float N = floor(p_facets + 0.5);
  float X = clamp(uv.x * 0.5 + 0.5, 0.0, 0.9999);
  // The ground sits a little above the quad's bottom and the peaks stay under its top, so no face meets an edge.
  float Y = uv.y * 0.5 + 0.5 - 0.07;
  float xs = X * N;
  float i = floor(xs);
  float f = xs - i;
  // The range sinks to the ground at both ends, so it has no cut side.
  float h0 = hh(i) * p_height * 0.85 * env(X);
  float h1 = hh(i + 1.0) * p_height * 0.85 * env(X);
  float ys = mix(h0, h1, f);
  float d = (Y - ys) * 2.0;
  float upper = step(h0 * (1.0 - f), Y);
  float id = i * 2.0 + upper;
  float cx = (i + mix(0.3333, 0.6667, upper)) / N;
  float cy = mix(h0 * 0.3333, (h0 + h1) * 0.3333, upper);
  float proj = cx * cos(p_angle) - cy * 2.0 * sin(p_angle);
  float ph = clamp((proj + 0.9 * sin(p_angle)) / (1.0 + 0.9 * sin(p_angle)), 0.0, 1.0) * 0.94 + 0.05 * hash21(vec2(id, 9.0));
  float t = fract(U - ph);
  float lit = step(t, p_duty);
  float spark = lit * step(t, 0.05);
  float crystal = step(0.78, hash21(vec2(id, 5.7 + p_shift)));
  float tone = 1.0 + p_shade * (hash21(vec2(id, 1.3 + p_shift)) - 0.5) * 0.7;
  float depth = 0.65 + 0.35 * clamp(Y / max(ys, 0.01), 0.0, 1.0);
  vec3 col = lit > 0.5 ? mix(c0, c2, crystal) * (0.85 + 0.25 * upper) * tone : c1 * 0.55 * (0.9 + 0.2 * upper) * tone;
  col *= 1.0 + 0.7 * spark;
  col = mix(col, c1 * 0.5, p_haze);
  col *= depth;
  return vec4(inked(col, d), fill(d) * step(0.0, Y));
}`,
});
