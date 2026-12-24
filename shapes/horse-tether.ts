import { defineShape } from '../core/define.ts';

/** Yard floor marks: an earth patch under the span, contact shadows at both post feet and the tether's soft shadow. */
export const tetherGround = defineShape({
  name: 'horse-tether-ground',
  about: 'Packed-earth patch, post foot contact shadows and the swaying tether shadow on the ground.',
  params: { halfU: 0.816, bandU: 0.796, liftV: 0, foot: 1, band: 1, flat: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float soft = step(0.2, EDGE);
  // Packed-earth scuffed patch under the span; compact and crisp in flat themes.
  vec2 ep = uv / mix(vec2(0.86, 0.62), vec2(0.78, 0.54), p_flat);
  float rp = length(ep) - 0.88;
  float plot = fillw(rp * 0.34, 0.7);
  float grit = hash21(floor(uv * vec2(26.0, 16.0) + SEED * 7.0));
  float pebble = step(0.95, hash21(floor(uv * vec2(14.0, 10.0) + 3.0 + SEED * 5.0))) * fillw(rp * 0.34 + 0.045, 0.2);
  // Contact shadows at the two post feet.
  vec2 fa = vec2((uv.x - p_halfU) / 0.15, (uv.y + 0.02) / 0.24);
  vec2 fb = vec2((uv.x + p_halfU) / 0.15, (uv.y + 0.02) / 0.24);
  float foot = fillw((min(length(fa), length(fb)) - 1.0) * 0.15, 0.45) * p_foot;
  // Soft shadow band of the swaying tether on the floor.
  vec2 sp = vec2(uv.x / max(0.1, p_bandU), (uv.y - p_liftV) / 0.17);
  float band = fillw((length(sp) - 1.0) * 0.17, 0.45) * p_band;
  vec3 dye = mix(c0, c1, 0.12 + 0.24 * grit);
  dye = mix(dye, c2, clamp(pebble * 0.6 + 0.08 + 0.1 * grit, 0.0, 0.5));
  dye = mix(dye, c0, max(foot * 0.85, band * 0.7));
  float cov = max(plot, max(foot, band));
  if (soft > 0.5) {
    cov = max(0.9 * cov, 0.22 * halo(max(rp, 0.0), 0.12));
    cov = max(cov, 0.14 * p_band * halo(max(length(sp) - 1.0, 0.0) * 0.17, 0.05));
  } else {
    cov = step(0.5, cov);
  }
  return vec4(dye, clamp(cov, 0.0, 1.0));
}`,
});
