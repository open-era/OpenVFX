import { defineShape } from '../core/define.ts';

/** One depth plane. The camera moves over the grid, not the points inside each cell. */
export const parallaxStars = defineShape({
  name: 'parallax-stars',
  about: 'A field of independently scintillating stars with short diffraction points on the brightest ones.',
  params: { cells: 9, radius: 0.06, shiftX: 0, shiftY: 0, seed: 0, twinkle: 0.8, rays: 1, opening: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 field = (uv + vec2(p_shiftX, p_shiftY)) * (0.5 * p_cells);
  vec2 cell = floor(field) + p_seed;
  float phase = hash21(cell + 5.18);
  float power = hash21(cell + 29.7);
  // Leave room in each cell for a whole star, even at the highest density.
  vec2 jitter = vec2(hash21(cell + 1.6), hash21(cell + 8.4)) - 0.5;
  float scatter = clamp(1.0 - p_cells * p_radius * (1.2 + 0.65 * p_rays), 0.55, 0.81);
  vec2 q = abs(fract(field) - 0.5 - jitter * scatter) * (2.0 / p_cells);
  float room = (1.0 - 2.0 * scatter * max(abs(jitter.x), abs(jitter.y))) / p_cells;
  float beat = 0.5 + 0.5 * sin(6.2831853 * (phase + U * (2.0 + floor(3.0 * power))));
  float pulse = mix(0.56, beat * beat, p_twinkle);
  float edge = 1.0 - smoothstep(0.81, 0.94, max(abs(uv.x), abs(uv.y)));
  float size = p_radius * (0.7 + 0.58 * power) * (0.68 + 0.64 * pulse);
  float r = min(max(size, PIXEL * 0.62), room * 0.87) * edge * p_opening;
  float d = length(q);
  float arm = min(room, r * (1.0 + p_rays * (0.36 + 1.8 * pulse)));
  float crossD = max(q.x, q.y) + 4.2 * min(q.x, q.y) - arm;
  float sdf = min(d - r, crossD);
  float body = fillw(sdf, r);
  float bloom = EDGE * (0.22 + 0.32 * pulse) * halo(d, max(0.0001, 2.4 * r));
  float alpha = max(body, bloom) * smoothstep(0.0, 0.001, r);
  vec3 tint = mix(c0, c1, 0.48 * power * pulse);
  vec3 star = mix(tint, c2, (0.16 + 0.48 * pulse) * (1.0 - smoothstep(0.0, max(0.0001, r), d)));
  return vec4(inked(star, sdf * 22.0), alpha);
}`,
});
