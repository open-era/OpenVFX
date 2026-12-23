// A rising bubble: a thin film ring lit warm on its lower side, with a bright spot of reflected light on the upper
// side. Used with a layer's own position and size curves.
import { defineShape } from '../core/define.ts';

/**
 * A bubble. radius and width are fractions of the quad's half-size. The film ring is c0, its lower rim (where firelight
 * comes through) shades to c2, and the reflected spot is c1. With `burst` on, it is the ring alone: what is left
 * when the bubble has broken, opened wide and thin by the effect. `film` adds a faint see-through body in soft themes; flat
 * themes pass 0. `squash` flattens the bubble sideways as it wobbles (1 is round).
 */
export const bubble = defineShape({
  name: 'bubble',
  about: 'A bubble: a thin film ring, warm on its lower rim, with a bright reflected spot; film adds a faint body; burst above 0.5 draws only the ring, as the bubble breaks open.',
  params: { radius: 0.7, width: 0.12, film: 0.1, squash: 1, spot: 1, burst: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x / max(p_squash, 0.3), uv.y * max(p_squash, 0.3));
  float r = length(q);
  float d = abs(r - p_radius) - p_width * 0.5;
  // Where the lit lower rim is: the lower right of the ring.
  float low = clamp(0.5 - 0.5 * dot(q / max(r, 1e-4), normalize(vec2(-0.45, 0.9))), 0.0, 1.0);
  float rimSheen = smoothstep(0.35, 0.9, low) * clamp(0.35 + 0.65 * p_spot, 0.0, 1.0);
  vec3 ring = mix(c0, c2, rimSheen);
  float inkD = d * max(1.0, 0.12 / max(p_width, 1e-4));
  float a = fill(d);
  vec3 rgb = inked(ring, inkD);
  // The reflected spot, upper left of the film, plus a secondary sheen bead at high highlight.
  vec2 hp = vec2(-0.38, 0.4) * p_radius;
  float ds = length(q - hp) - 0.16 * p_radius * min(p_spot, 1.85);
  float spot1 = fillw(ds, 0.2) * step(0.001, p_spot);
  vec2 hp2 = vec2(-0.1, 0.56) * p_radius;
  float extra = clamp(p_spot - 1.0, 0.0, 1.0);
  float ds2 = length(q - hp2) - 0.085 * p_radius * extra;
  float spot2 = fillw(ds2, 0.2) * step(0.001, extra);
  float spotA = max(spot1, spot2) * (1.0 - step(0.5, p_burst));
  rgb = mix(rgb, c1, spotA);
  float body = p_film * (1.0 - step(0.5, p_burst)) * EDGE * (1.0 - smoothstep(0.0, p_radius, r)) * step(r, p_radius);
  return vec4(rgb, max(max(a, spotA), body));
}`,
});
