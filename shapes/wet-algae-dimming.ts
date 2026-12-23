import { defineShape } from '../core/define.ts';

// A colony recedes in islands; the water beads keep their places as the film dries.
export const algaeFilm = defineShape({
  name: 'algae-film',
  about: 'A ragged mat of light-bearing cells, with a separate pass for the lens-like beads on it.',
  params: { hole: 0.1, grain: 8, fringe: 0.2, light: 1, bead: 0.28, dew: 0 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 seed = vec2(PLAY * 9.0, PLAY * 17.0);
    vec2 q = uv + seed;
    float broad = vnoise(q * 3.6);
    float fine = vnoise(q * 12.0);
    float r = length(uv);
    float fleck = vnoise(q * 29.0);
    float coast = (0.5 - broad) * p_fringe + (0.5 - fine) * 0.135 + (0.5 - fleck) * 0.05;
    float ring = smoothstep(0.12, 0.44, p_hole);
    float d = max(r - 0.75, p_hole - r - 0.45 * (1.0 - ring)) + coast * (1.0 - 0.34 * ring);
    float life = p_light;
    d += (1.0 - life) * (0.085 + 0.26 * (1.0 - broad)) * (1.0 - 0.48 * ring) + 0.8 * pow(abs(1.0 - life), 6.0);
    vec2 cells = uv * vec2(1.0, 0.76) * p_grain + seed + 0.24 * vec2(fine, broad);
    vec2 cell = floor(cells);
    float h = hash21(cell);
    vec2 v = fract(cells) - 0.5 - 0.27 * (vec2(h, hash21(cell + 4.3)) - 0.5);
    float lens = length(v);
    if (p_dew > 0.5) {
      float radius = p_bead * (0.56 + 0.44 * h) * sqrt(life);
      float edge = max((lens - radius) / p_grain, d + 0.012);
      float glint = length(v - vec2(-0.33, 0.38) * radius);
      float gleam = 1.0 - smoothstep(0.21, 0.66, glint / max(0.001, radius));
      float rim = smoothstep(0.58, 0.95, lens / max(0.001, radius));
      vec3 glass = mix(c1, c0, rim * 0.82 + 0.18);
      return vec4(mix(glass, c2, gleam), fillw(edge, 0.04) * step(0.47, h));
    }
    float lace = smoothstep(0.28, 0.72, fine * 0.52 + fleck * 0.34 + 0.14 * h);
    float edgeLight = 1.0 - smoothstep(0.0, 0.12, abs(d));
    float veins = smoothstep(0.29, 0.49, lens) * lace;
    vec3 bed = mix(c1, c0, smoothstep(0.18, 0.86, lace));
    vec3 lit = mix(bed, c2, clamp(0.36 * veins + 0.48 * edgeLight + 0.18 * broad, 0.0, 1.0));
    return vec4(inked(lit * (0.32 + 0.68 * life), d), fillw(d, 0.24));
  }`,
});
