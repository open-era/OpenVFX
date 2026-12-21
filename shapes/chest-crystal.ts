import { defineShape } from '../core/index.ts';

export const chestCrystal = defineShape({
  name: 'chest-crystal',
  about: 'A faceted chest gem with a pointed crown, cut waist, bright central table and a highlight sweeping across it.',
  params: { gleam: 0.35 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(abs(uv.x), uv.y);
  // Convex six-sided silhouette: pointed crown, wide shoulders, cut waist, pointed base.
  float d1 = 0.7937 * q.x + 0.6084 * q.y - 0.5232;
  float d2 = 0.9812 * q.x - 0.1927 * q.y - 0.5013;
  float d3 = 0.8480 * q.x - 0.5300 * q.y - 0.4558;
  float d = max(d1, max(d2, d3));
  float lit = step(0.0, uv.x);
  vec3 face = mix(c1, c0, lit);
  if (uv.y > 0.26) {
    face = mix(mix(c1, c0, 0.42), mix(c0, c2, 0.28), lit);
  } else if (uv.y < -0.30) {
    face = mix(mix(c1, c0, 0.16), mix(c0, c1, 0.55), lit);
  } else {
    face = mix(mix(c1, c0, 0.62), mix(c0, c2, 0.16), lit);
  }
  // Narrow central table facet, brightest in the crown.
  float table = abs(uv.x) - 0.085;
  if (table < 0.0) face = mix(face, c0, 0.55);
  if (uv.y > 0.34 && table < 0.0) face = mix(face, c2, 0.32);
  // Cut seams between the crown, waist and base, and the edges of the table.
  float seamY = min(abs(uv.y - 0.26), abs(uv.y + 0.30));
  face = mix(face, c1, 0.45 * stroke(seamY, 0.012));
  face = mix(face, c2, 0.52 * stroke(table, 0.010));
  // Hot core in the middle of the stone.
  float core = clamp(1.0 - length(vec2(uv.x * 1.5, uv.y * 0.72)) / 0.62, 0.0, 1.0);
  face = mix(face, c2, 0.52 * core * core);
  // A bright glint sweeps across the facets as the crystal pulses.
  float sweep = uv.x * 0.9 + uv.y * 0.55;
  float gl = 1.0 - smoothstep(0.0, 0.15, abs(sweep - (p_gleam * 2.2 - 1.1)));
  face = mix(face, c2, 0.62 * gl);
  face = mix(face, c2, 0.28 * p_gleam * core);
  return vec4(inked(face, d), fill(d));
}`,
});
