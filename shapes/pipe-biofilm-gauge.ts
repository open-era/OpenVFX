// Shapes for the pipe biofilm buildup gauge: an irregular slime pool spread on the floor and the flat stand-in
// silhouette for the upright solid vessel meshes.
import { defineShape } from '../core/define.ts';

/** An irregular glossy slime pool lying on the floor, with a bright rim, a soft glint and trapped bubbles. */
export const biofilmPool = defineShape({
  name: 'biofilm-pool',
  about: 'An irregular glossy slime pool spreading on the floor, with a bright wet rim, a soft glint and trapped bubbles.',
  params: { fill: 0.86, phase: 0, gloss: 0.55, bubbles: 5 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float wob = 0.085 * sin(ang * 3.0 + p_phase) + 0.05 * sin(ang * 5.0 - 2.0 * p_phase + 1.3)
    + 0.03 * sin(ang * 8.0 + p_phase * 0.7);
  float edge = p_fill * (0.80 + wob);
  float d = r - edge;
  float body = fill(d);
  float rim = smoothstep(edge - 0.24 * max(p_fill, 0.08), edge, r);
  vec3 col = mix(c0, c1, clamp(0.45 + 0.55 * (1.0 - rim), 0.0, 1.0));
  col = mix(col, c2, rim * 0.78);
  float glint = (1.0 - smoothstep(0.0, 0.32, length(uv - vec2(-0.22, 0.26) * p_fill))) * p_gloss;
  col = mix(col, c2, glint * 0.72);
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    if (fi < p_bubbles) {
      float a = fi * 2.399 + p_phase;
      float rr = sqrt((fi + 0.8) / (p_bubbles + 1.0)) * 0.54 * p_fill;
      vec2 bp = vec2(cos(a + 0.6), sin(a + 0.6)) * rr;
      float br = (0.045 + 0.03 * fract(fi * 0.618 + p_phase * 0.13)) * max(p_fill, 0.25);
      float bd = length(uv - bp) - br;
      col = mix(col, c0, fillw(bd, 0.16) * 0.78);
      float ringD = abs(bd + br * 0.30) - br * 0.26;
      col = mix(col, c2, fillw(ringD, 0.16) * 0.82);
    }
  }
  return vec4(inked(col, d), body);
}`,
});

/** A rounded upright column silhouette: the flat stand-in for an upright vessel mesh on hosts without meshes. */
export const vesselBar = defineShape({
  name: 'vessel-bar',
  about: 'A rounded upright column silhouette with a soft specular stripe, the flat stand-in for a solid mesh.',
  params: { gloss: 0.6 },
  glsl: `vec4 shape(vec2 uv) {
  float d = max(abs(uv.x) - 0.78, abs(uv.y) - 0.96);
  float body = fill(d);
  float x = clamp(uv.x / 0.78, -1.0, 1.0);
  float shade = 0.5 + 0.5 * cos(x * 2.2 - 0.5);
  vec3 col = mix(c1, c0, shade);
  float stripe = (1.0 - smoothstep(0.0, 0.10, abs(uv.x + 0.34))) * (1.0 - smoothstep(0.78, 0.96, abs(uv.y)));
  col = mix(col, c2, stripe * p_gloss);
  return vec4(inked(col, d), body);
}`,
});
