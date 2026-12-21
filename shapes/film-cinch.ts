import { defineShape } from '../core/define.ts';

// Cross sections of a wet sheet on the ground. The neck closes first at the
// centre; liquid displaced from the two rims collects in a rounded weld.
export const filmCinch = defineShape({
  name: 'film-cinch',
  about: 'Two capillary rims drawing into a single wet seam, with travelling thin-film reflections.',
  params: { pull: 0, phase: 0, ripple: 0.1, gauge: 0.05, fringes: 2, gloss: 1, layer: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x / 0.94;
  float ax = abs(x);
  float cap = sqrt(max(0.0, 1.0 - x*x*x*x));
  float phase = p_phase + x * 5.2;
  float lag = ax * 0.42 + 0.035 * sin(phase);
  float seal = smoothstep(lag, lag + 0.54, p_pull);
  float slack = 1.0 - seal;
  float bend = p_ripple * (0.8 * sin(phase) + 0.2 * sin(phase * 2.4));
  float y = uv.y - bend * cap * (0.18 + 0.82 * slack);
  float curl = 0.047 * sin(phase * 1.6 + p_pull * 4.0) + 0.019 * sin(phase * 3.4 - y * 3.0);
  float waist = 0.56 + 0.15 * x*x + curl + y * 0.035 * cos(phase);
  float radius = cap * (p_gauge + waist * slack);
  float d = max(abs(y) - radius, ax - 1.0);
  float f = y / max(radius, 0.012);
  float fold = sin(3.0 * x + p_phase + f * 1.4) + 0.42 * cos(6.0 * x - f * 2.5);
  float fringe = 0.5 + 0.5 * cos(p_fringes * (f * 2.7 + fold) + 3.6 * p_pull);
  float rim = 1.0 - smoothstep(0.0, 0.09, abs(d));
  if (p_layer < 0.5) {
    vec3 film = mix(c1, c0, 0.3 + 0.58 * fringe);
    film = mix(film, c2, smoothstep(0.54, 1.0, fringe) * 0.54 + 0.32 * rim);
    float opacity = EDGE > 0.2 ? 0.21 + 0.27 * fringe + 0.38 * rim : 1.0;
    return vec4(inked(film, d * 2.5), fillw(d, 0.18) * opacity);
  }
  if (p_layer < 1.5) {
    float line = abs(d + 0.035) - (EDGE > 0.2 ? 0.032 : 0.043);
    float glint = abs(f - 0.42 * sin(4.0 * x + p_phase + p_pull * 3.0) - 0.18 * sin(5.0 * x + p_phase));
    float shine = glint - p_gloss * (0.052 + 0.09 * smoothstep(-0.4, 0.9, cos(phase * 2.5 + f)));
    float edge = min(line, max(shine * radius, d + 0.07));
    vec3 wet = mix(c1, c0, smoothstep(-0.5, 0.9, sin(phase * 2.2 + f)));
    return vec4(mix(wet, c2, 0.3 * rim), fillw(max(edge, ax - 1.0), 0.045) * (1.0 - smoothstep(0.79, 0.98, seal)));
  }
  float weld = p_gauge * cap * (0.23 + 0.87 * seal);
  float bevel = y / max(weld, 0.001);
  float crest = 1.0 - smoothstep(0.0, 0.38, abs(bevel - 0.24));
  vec3 ridge = mix(c1, c0, smoothstep(-0.9, 0.16, bevel));
  ridge = mix(ridge, c2, crest * (0.72 + 0.28 * cos(phase * 2.0)));
  float edge = max(abs(y) - weld, ax - 1.0);
  return vec4(ridge, fillw(edge, 0.055));
}`,
});
