// Shapes for a spoon touching a liquid surface: a ripple crest with a bright leading rim and a
// wide trailing trough, and the shallow meniscus dish pressed into the surface at the touch.
import { defineShape } from '../core/define.ts';

/** A water ripple crest. radius and width are fractions of the quad's half-size. */
export const rippleCrest = defineShape({
  name: 'ripple-crest',
  about: 'A water ripple crest: bright leading rim fading into a wide trailing trough behind it.',
  params: { radius: 0.7, width: 0.12, wake: 1.8, bloom: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float outer = p_radius + p_width * 0.5;
  float inner = max(0.0, p_radius - p_width * 0.5 - p_width * p_wake);
  float d = max(r - outer, inner - r);
  float trail = smoothstep(inner, p_radius, r);
  float lead = smoothstep(p_radius - p_width * 0.15, outer - p_width * 0.05, r);
  vec3 col = mix(c2, c1, trail);
  col = mix(col, c0, lead);
  float a = max(fill(d), EDGE * 0.5 * p_bloom * halo(max(d, 0.0), p_width + 0.01));
  float inkD = d * max(1.0, 0.12 / max(p_width, 1e-4));
  return vec4(inked(col, inkD), a);
}`,
});

/** The dish of water where the spoon presses the surface: deep centre and bright raised rim. */
export const meniscusDish = defineShape({
  name: 'meniscus-dish',
  about: 'A shallow dark dish with a bright raised rim, for a liquid surface pressed by a spoon.',
  params: { radius: 0.62, rim: 0.26, bloom: 0.8 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = r - p_radius;
  vec3 col = mix(c2, c1, smoothstep(p_radius * 0.1, p_radius * 0.72, r));
  col = mix(col, c0, smoothstep(p_radius * (1.0 - p_rim), p_radius * 0.99, r));
  float a = max(fill(d), EDGE * 0.45 * p_bloom * halo(max(d, 0.0), p_radius * p_rim * 0.55 + 0.015));
  return vec4(inked(col, d), a);
}`,
});
