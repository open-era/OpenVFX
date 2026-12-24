import { defineShape } from '../core/define.ts';

export const floodWater = defineShape({
  name: 'flood-water',
  about: 'A flooded channel: streaked current racing downstream, pulsing foam flecks and churning whitewater collars and wakes around four boulders.',
  params: {
    phase: 0, foam: 1, spanX: 2.8, spanY: 1,
    r1x: -1.7, r1y: 0.37, r1r: 0.55,
    r2x: -0.6, r2y: -0.37, r2r: 0.49,
    r3x: 0.58, r3y: 0.37, r3r: 0.58,
    r4x: 1.72, r4y: -0.37, r4r: 0.47,
  },
  glsl: `float boulderFoam(vec2 p, vec2 c, float r, float ph) {
  if (r < 0.001) return 0.0;
  vec2 d = p - c;
  float dist = length(d);
  float ring = smoothstep(r * 1.44, r * 1.0, dist) * smoothstep(r * 0.35, r * 0.7, dist);
  float churn = 0.62 + 0.38 * sin(d.x * 23.0 + d.y * 17.0 - ph * 3.0);
  float back = d.x - r * 0.4;
  float reachW = r * (0.45 + 0.55 * clamp(back / (r * 2.4), 0.0, 1.0));
  float wake = smoothstep(reachW, reachW * 0.2, abs(d.y + r * 0.14 * sin(back * 7.0 - ph * 2.0)))
    * smoothstep(-r * 0.2, r * 0.3, back) * smoothstep(r * 3.2, r * 0.5, back);
  return clamp(ring * (0.76 + 0.24 * churn) + wake * (0.34 + 0.4 * churn), 0.0, 1.3);
}
vec4 shape(vec2 uv) {
  vec2 p = uv * SIZE;
  float quad = SIZE.x;
  float ph = p_phase * 6.283185;
  vec2 q = abs(p) - vec2(p_spanX - 0.26, p_spanY - 0.26);
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.26;
  float duv = d / quad;
  float ux = p.x / max(p_spanX, 0.001);
  float uy = p.y / max(p_spanY, 0.001);
  float wob = sin(uy * 3.4 + 0.5 * ux + 0.7);
  float swell = 0.5 + 0.5 * sin(ph - ux * 7.0 + 2.2 * uy + 0.5);
  float slow = pow(max(0.0, sin(ph - ux * 5.0 + 1.5 * wob)), 3.0);
  float fast = pow(max(0.0, sin(ph * 2.0 - ux * 14.0 - 4.2 * uy + 1.7)), 9.0);
  float fast2 = pow(max(0.0, sin(ph * 2.0 - ux * 19.0 + 5.8 * uy + 0.4)), 11.0);
  float fleck = smoothstep(0.62, 0.8, vnoise(vec2(ux * 6.5 + 2.0, uy * 5.0 + 0.7)))
    * (0.45 + 0.55 * sin(ph * 2.0 - ux * 11.0 + 1.1));
  float rf = boulderFoam(p, vec2(p_r1x, p_r1y), p_r1r, ph);
  rf = max(rf, boulderFoam(p, vec2(p_r2x, p_r2y), p_r2r, ph));
  rf = max(rf, boulderFoam(p, vec2(p_r3x, p_r3y), p_r3r, ph));
  rf = max(rf, boulderFoam(p, vec2(p_r4x, p_r4y), p_r4r, ph));
  vec3 body = mix(c0, c1, smoothstep(0.32, 0.78, swell));
  float bands = smoothstep(0.42, 0.72, 0.5 + 0.5 * sin(ph - ux * 9.0 + 1.8 * wob));
  body = mix(body, c1, bands * 0.35);
  float crest = (fast + fast2 + 0.5 * fleck) * p_foam;
  vec3 rgb = mix(body, c2, clamp(crest * 0.75, 0.0, 1.0));
  rgb = mix(rgb, c2, clamp(rf * 0.9, 0.0, 1.0));
  rgb = mix(rgb, c0, smoothstep(0.78, 1.02, abs(uy)) * 0.4);
  return vec4(inked(rgb, duv), fillw(duv, 0.3));
}`,
});
