import { defineShape } from '../core/define.ts';

/** Fold the plane into a single petal, keeping the paint front continuous across the folds. */
export const seasonalWhorl = defineShape({
  name: 'seasonal-whorl',
  about: 'A whorl of split-tipped petals with a wave of pigment running along their folds.',
  params: { count: 6, breadth: 1, season: 0, curl: 0.1, delay: 0.2 },
  glsl: `vec4 shape(vec2 uv) {
  // Leave room for the antialiased tips even as the whorl closes.
  float r = length(uv) * 1.25;
  float a = atan(uv.y, uv.x + 0.00001) + p_curl * r * r;
  float arc = 6.2831853 / p_count;
  float local = mod(a + 0.5 * arc, arc) - 0.5 * arc;
  float x = cos(local) * r;
  float y = sin(local) * r;
  float side = y / (arc * p_breadth * (0.065 + 0.41 * x));
  float nick = 0.078 * exp(-44.0 * side * side);
  float tip = 0.925 + 0.034 * sin(3.0 * (a - local) + PLAY * 6.28);
  float d = (length(vec2(2.0 * (x + nick - tip * 0.5) / tip, side)) - 1.0) * 0.32;
  float phase = fract(p_season - p_delay * (x + 0.19 * sin(2.0 * a) + 0.09 * abs(side)));
  vec3 petal = mix(c0, c1, smoothstep(0.12, 0.25, phase));
  petal = mix(petal, c2, smoothstep(0.40, 0.54, phase));
  petal = mix(petal, mix(c2, c0, 0.55), smoothstep(0.68, 0.77, phase));
  petal = mix(petal, c0, smoothstep(0.82, 0.96, phase));
  float fold = smoothstep(-0.06, 0.02, side) * (1.0 - smoothstep(0.0, 0.9, side));
  float vein = (1.0 - smoothstep(0.017, 0.055, abs(side))) * (1.0 - smoothstep(0.35, 0.79, x));
  vec3 paint = mix(petal, c1, 0.22 * fold + 0.52 * vein);
  paint *= 0.68 + 0.32 * smoothstep(0.08, 0.73, x);
  return vec4(inked(paint, d * 1.8), fillw(d, 0.25));
}`,
});
