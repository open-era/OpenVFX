import { defineShape } from '../core/define.ts';

// Fold about the waterline before rotating, so even the moving bevels are mirrored.
export const prismImage = defineShape({
  name: 'triangle-prism-image',
  about: 'Three bevelled faces of a triangular light, or their broken image in water.',
  params: { turn: 0, phase: 0, reflection: 0, ripple: 0.07, aperture: 0.38, sweep: 0.3 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  float coverage = 1.0;
  if (p_reflection > 0.5) {
    q.y = -q.y;
    float wave = 5.0 * q.y + p_phase;
    float drift = p_ripple * (0.68 + 0.38 * q.y);
    q.x += drift * (0.63 * sin(3.0 * wave) + 0.37 * sin(31.0 * q.y - p_phase));
    float slat = abs(fract(4.6 * q.y + 0.12 * sin(wave) + 0.08 * q.x) - 0.5);
    coverage = fillw((slat - (0.4 - 0.07 * q.y)) / 4.6, 0.045);
  }
  float ct = cos(p_turn), st = sin(p_turn);
  vec2 v = vec2(ct * q.x + st * q.y, ct * q.y - st * q.x);
  float leftFace = 0.5 * v.y - 0.8660254 * v.x;
  float rightFace = 0.5 * v.y + 0.8660254 * v.x;
  float face = max(max(leftFace, rightFace), -v.y);
  float edge = face - 0.405;
  float d = max(edge, 0.405 * p_aperture - face);
  float facet = face == -v.y ? 0.8 : (leftFace > rightFace ? 0.07 : 0.39);
  float bevel = smoothstep(0.31, 0.33, face);
  vec3 tint = mix(c0, c1, mix(facet, 1.0 - facet, bevel));
  float stripe = abs(q.x + 0.38 * q.y - p_sweep);
  float gleam = max(0.76 * stroke(d + 0.022, 0.026), 0.82 * fillw(stripe - 0.048, 0.1));
  tint = mix(tint, c2, gleam);
  float a = max(fillw(d, 0.3), EDGE * 0.36 * halo(max(d, 0.0), 0.11));
  if (p_reflection > 0.5) {
    tint = mix(tint, c1, 0.28);
    a *= coverage * (1.0 - EDGE * (0.24 + 0.19 * q.y));
  }
  return vec4(inked(tint, d * 2.8), a);
}`,
});

export const mirrorSkim = defineShape({
  name: 'triangle-mirror-skim',
  about: 'A tapered line of reflected light with a travelling pinpoint at the surface.',
  params: { glint: 0, breadth: 0.09 },
  glsl: `vec4 shape(vec2 uv) {
  float d = abs(uv.y) - p_breadth * (1.0 - smoothstep(0.1, 0.91, abs(uv.x)));
  d = max(d, abs(uv.x) - 0.91);
  vec2 g = abs(uv - vec2(p_glint, 0.0));
  float star = sqrt(7.0 * g.x) + sqrt(g.y) - 0.89;
  vec3 tint = mix(c0, c1, 0.5 + 0.5 * uv.x);
  return vec4(mix(tint, c2, fillw(star, 0.3)), max(fillw(d, 0.16), fillw(star, 0.28)));
}`,
});
