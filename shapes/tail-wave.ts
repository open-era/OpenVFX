// Ground contact for the tail wave: a soft contact shadow under the fan of roots, and one expanding ripple
// per tail root, each starting as that tail begins to whip, so the wave reads on the floor too.
import { defineShape } from '../core/define.ts';

export const tailGround = defineShape({
  name: 'tail-ground',
  about: 'A soft contact shadow with a row of ground rings, one per root, rippling in sequence.',
  params: {
    count: 5, rootHalf: 0.21, reach: 0.52, start: 0.24, stagger: 0.17, travel: 0.72,
    ringW: 0.07, poolW: 0.29, poolD: 0.21,
  },
  glsl: `vec4 shape(vec2 uv) {
  float n = max(1.0, floor(p_count + 0.5));
  // Soft contact shadow pooled under the fan of roots.
  vec2 radii = vec2(max(p_poolW, 0.01), max(p_poolD, 0.01));
  float sr = length(uv / radii);
  float shadowD = (sr - 1.0) * min(radii.x, radii.y);
  // Soft themes can draw the shadow see-through; flat themes have no see-through paint, so it is solid there.
  float pool = fill(shadowD) * mix(1.0, 0.55, clamp((EDGE - 0.2) / 0.3, 0.0, 1.0));

  // One ring per tail root, timed to that tail's whip start.
  float band = 0.0;
  float heat = 0.0;
  for (int j = 0; j < 6; j++) {
    float fj = float(j);
    float on = step(fj, n - 0.5);
    float f = n > 1.5 ? fj / (n - 1.0) : 0.5;
    vec2 c = vec2(mix(-p_rootHalf, p_rootHalf, f), 0.0);
    float age = (T - p_start - fj * p_stagger) / max(p_travel, 0.02);
    float live = step(0.0, age) * step(age, 1.0);
    float grow = clamp(age, 0.0, 1.0);
    float r = mix(0.05, p_reach, 1.0 - pow(1.0 - grow, 2.4));
    float w = p_ringW * (1.0 - 0.30 * grow) * (1.0 - grow);
    float d = abs(length(uv - c) - r) - w * 0.5;
    float m = fill(d) * live * on;
    band = max(band, m);
    heat = max(heat, m * (1.0 - grow));
  }
  vec3 ringCol = mix(c0, c2, clamp(heat, 0.0, 1.0));
  vec3 col = mix(c1, ringCol, clamp(band, 0.0, 1.0));
  return vec4(col, max(pool, band));
}`,
});
