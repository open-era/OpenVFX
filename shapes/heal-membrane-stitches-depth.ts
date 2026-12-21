import { defineShape } from '../core/define.ts';

/** The floor under a torn membrane: a pool of its light with ripples spreading out from the closing seam. */
export const membranePool = defineShape({
  name: 'membrane-pool',
  about: 'A pool of healing light on the ground beneath a torn membrane, with ripples spreading from its seam.',
  params: { radius: 0.72, power: 1.9, rings: 2.4, speed: 1.35, seam: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float edge = r - p_radius;
  float inside = clamp(1.0 - r / p_radius, 0.0, 1.0);
  float fall = pow(inside, p_power);
  // Healing waves swell outward across the pool from under the film.
  float wave = 0.5 + 0.5 * cos((r * p_rings - U * p_speed * 3.0 + SEED * 0.37) * 6.2831853);
  float band = smoothstep(0.66, 0.94, wave) * smoothstep(0.03, 0.24, r) * (1.0 - smoothstep(p_radius * 0.55, p_radius, r));
  // A bright streak follows the wavy seam the film stands on.
  float spine = 0.16 * uv.y + 0.07 * sin(6.0 * uv.y + 1.3 + SEED);
  float off = (uv.x - spine) / max(0.06, 0.16 * p_seam);
  float streak = exp(-off * off) * smoothstep(0.08, 0.38, inside);
  vec3 col = mix(c1, c0, fall);
  col = mix(col, c2, clamp(band * 0.72 + streak * 0.55, 0.0, 1.0));
  col = mix(col, c0, clamp(streak * fall * 0.45, 0.0, 1.0));
  // Soft themes get a see-through falloff and a halo; flat themes keep an opaque pool with a clean edge.
  float soft = step(0.2, EDGE);
  float body = max(0.2 + 0.62 * fall, band * 0.6 + streak * 0.4);
  float a = mix(1.0, body, soft) * fill(edge);
  a = max(a, EDGE * 0.5 * halo(max(edge, 0.0), 0.2));
  return vec4(inked(col, edge), clamp(a, 0.0, 1.0));
}`,
});
