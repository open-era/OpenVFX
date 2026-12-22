import { defineShape } from '../core/index.ts';

/** Spiral currents of a wet pool on the floor, wound inward toward a bright centre where the water lifts. */
export const slitSwirl = defineShape({
  name: 'slit-swirl',
  about: 'A wet pool seen on the floor with spiral currents wound inward toward a bright lifted centre.',
  params: { arms: 5, twist: 5, spin: 2, hole: 0.16 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x);
  float turn = 6.2831853 * (U * p_spin + SEED + PLAY * 0.31);
  float sw = cos(p_arms * a + p_twist * r + turn);
  float dLine = (0.70 - sw) * 0.22;
  float d = max(max(dLine, r - 0.90), p_hole + 0.02 - r);
  float lineA = fillw(d, 0.22);
  float rimD = abs(r - 0.88) - 0.04;
  float rimA = fill(rimD);
  float coreD = r - p_hole;
  float coreA = fill(coreD);
  float haloA = EDGE * 0.3 * halo(max(max(d, rimD), 0.0), 0.1);
  vec3 col = mix(c0, c1, smoothstep(0.0, 0.85, sw));
  col = mix(col, c2, max(coreA, rimA * 0.8));
  float alpha = max(max(lineA, rimA), max(coreA, haloA));
  return vec4(col, alpha);
}`,
});

/** A long horizontal slot of light: a thin hot capsule with a soft halo around it. */
export const slitGlow = defineShape({
  name: 'slit-glow',
  about: 'A long horizontal slot of light: a thin hot capsule with a soft halo around it.',
  params: { radius: 0.26, width: 0.11, bloom: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = vec2(clamp(uv.x, -0.38, 0.38), 0.0);
  float d = length(uv - p) - p_radius;
  float a = max(fillw(d, 0.3), EDGE * 0.55 * p_bloom * halo(max(d, 0.0), p_width * 2.2 + 0.03));
  vec3 col = mix(c0, c1, smoothstep(0.0, p_radius, -d));
  return vec4(col, a);
}`,
});
