// Curved boomerang blade shape with painted wingtips, gleaming leading edge and optional soft-theme spin blur.
import { defineShape } from '../core/define.ts';

/**
 * A symmetric curved boomerang crescent centred on its balance point so rotating it spins cleanly in place.
 * c0 paints the main body, c1 the painted wingtip bands and inner trailing edge, and c2 the gleaming outer leading edge.
 * Kept comfortably inside 0.80 of the quad so quad borders stay clear even with halo and spin blur.
 */
export const boomerangBlade = defineShape({
  name: 'boomerang-blade',
  about: 'A curved, tapered boomerang blade: c0 main body, c1 wingtip stripes and inner bevel, c2 sharpened leading edge.',
  params: {
    arc: 0.62,
    span: 1.24,
    thick: 0.175,
    shift: 0.43,
    whirl: 0.7,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv + vec2(0.0, p_shift);
  float ang = abs(atan(q.x, q.y));
  float a = min(ang, p_span);
  float t = a / max(p_span, 0.1);
  vec2 spine = vec2(sin(a), cos(a)) * p_arc;
  float thick = p_thick * (1.0 - 0.52 * t * t);
  float d = length(vec2(abs(q.x), q.y) - spine) - thick;
  float bodyA = fill(d);

  // Tri-tone blade detail: c0 body, c1 painted wingtip bands and inner bevel, c2 sharpened outer edge and elbow crest.
  float rq = length(q) - p_arc;
  float tipBand = smoothstep(0.54, 0.64, t);
  float innerBevel = smoothstep(0.0, -thick * 0.62, rq);
  float outerEdge = smoothstep(thick * 0.08, thick * 0.56, rq);
  float crest = 1.0 - smoothstep(0.14, 0.26, t);
  vec3 col = mix(c0, c1, clamp(max(tipBand, innerBevel * 0.72), 0.0, 1.0));
  col = mix(col, c2, clamp(max(outerEdge * 0.92, crest * 0.62), 0.0, 1.0));
  vec3 bodyRgb = inked(col, d);

  // Soft-theme halo and aerodynamic spin-blur ring around the wingtips; zero on hard-edged themes to avoid flat-theme haze.
  float rUv = length(uv);
  float softMask = smoothstep(0.18, 0.38, EDGE);
  float spinRing = softMask * p_whirl * 0.3 * exp(-pow(abs((rUv - 0.64) / 0.09), 2.0)) * (1.0 - smoothstep(0.78, 0.92, rUv));
  float glowA = softMask * 0.48 * halo(max(d, 0.0), 0.13) * (1.0 - smoothstep(0.8, 0.95, rUv));
  float outA = max(bodyA, max(glowA, spinRing));
  vec3 auraCol = mix(c0, c2, 0.45);
  vec3 outRgb = mix(auraCol, bodyRgb, bodyA);
  return vec4(outRgb, outA);
}`,
});
