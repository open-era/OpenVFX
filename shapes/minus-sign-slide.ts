import { defineShape } from '../core/define.ts';

/** A thick rounded minus bar, lit from above, with a bright gloss streak across its face. */
export const minusBar = defineShape({
  name: 'minus-bar',
  about: 'A rounded minus bar with a shaded underside, a bevel rim and a gloss streak along the top face.',
  params: { gloss: 0.55, bevel: 0.42 },
  glsl: `vec4 shape(vec2 uv) {
  // Capsule in a quad whose ASPECT is the bar's length over its thickness. The capsule fills the middle
  // 0.72 of the quad height, leaving a uniform margin for the ink outline.
  vec2 q = vec2(uv.x * ASPECT, uv.y);
  float d = length(vec2(max(abs(q.x) - max(ASPECT - 1.0, 0.0), 0.0), q.y)) - 0.72;
  float v = clamp(uv.y / 0.72, -1.0, 1.0);
  // Face: c0 across the top, shading into c1 on the underside.
  vec3 face = mix(c0, c1, smoothstep(-0.25, 0.95, -v));
  // Bevel rim picks up c2 around the edge.
  float rim = smoothstep(-0.42, -0.06, d);
  face = mix(face, c2, rim * p_bevel);
  // Gloss streak along the upper third, fading toward the rounded ends.
  float gloss = fillw(abs(v - 0.42) - 0.09, 0.16) * (1.0 - smoothstep(0.55, 0.94, abs(uv.x)));
  face = mix(face, mix(c2, c0, 0.45), gloss * p_gloss);
  return vec4(inked(face, d), fill(d));
}`,
});

/** A rounded readout plate with a diagonal face, an accent rim and a soft gloss band. */
export const minusPlate = defineShape({
  name: 'minus-plate',
  about: 'A rounded readout chip with a two-tone face, an accent rim and a gloss band across the top.',
  params: { gloss: 0.45 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * ASPECT, uv.y);
  float R = 0.46;
  vec2 box = vec2(max(ASPECT - 0.12 - R, 0.0), 0.88 - R);
  float d = length(max(abs(q) - box, 0.0)) - R;
  // Two-tone face: c0 on the left socket side, shading into c1 under the digits on the right.
  float t = clamp(0.5 + 0.42 * (uv.x - 0.22 * uv.y), 0.0, 1.0);
  vec3 face = mix(c0, c1, t);
  // Rim just inside the edge picks up c2.
  float rim = smoothstep(-0.16, -0.05, d);
  face = mix(face, c2, rim * 0.85);
  // A soft gloss band across the upper face.
  float gloss = fillw(abs(uv.y - 0.50) - 0.14, 0.26) * (1.0 - smoothstep(0.55, 0.98, abs(uv.x)));
  face = mix(face, c2, gloss * p_gloss * 0.5);
  return vec4(inked(face, d), fill(d));
}`,
});
