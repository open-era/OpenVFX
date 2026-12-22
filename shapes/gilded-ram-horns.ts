import { defineShape } from '../core/define.ts';

/**
 * Flat front view of one curled ram horn, matching the solid prism of the effect: a tapered spiral band around a
 * centre, with the same analytic outline in the effect's local units. Used where a host draws a solid as a silhouette.
 */
export const ramHornSilhouette = defineShape({
  name: 'ram-horn-silhouette',
  about: 'Flat view of a curled ram horn: a tapered spiral band with a rounded base and tip, shaded like a horn solid.',
  params: { curl: 5.35, girth: 1, mirror: 1, glow: 0.25 },
  glsl: `const vec2 RH_C = vec2(0.72, -0.06);
const float RH_TH0 = 2.6;
float ramHornSdf(vec2 p, float curl, float girth) {
  vec2 q = p - RH_C;
  float rho = max(length(q), 1e-5);
  float phi = atan(q.y, q.x);
  float th1 = RH_TH0 - curl;
  float t = clamp((RH_TH0 - phi) / max(curl, 1e-4), 0.0, 1.0);
  float r = mix(0.54, 0.11, t);
  float w = 0.2 * girth * pow(max(1.0 - t, 0.0), 1.1) + 0.024;
  float band = abs(rho - r) - w;
  // Angular cuts at the root and the tip; negative inside the sweep, so they only bind at its ends.
  float clipBase = rho * (phi - RH_TH0);
  float clipTip = rho * (th1 - phi);
  return max(max(band, clipBase), clipTip);
}
vec4 shape(vec2 uv) {
  vec2 p = vec2(0.62 + p_mirror * uv.x * 0.64, 0.17 + uv.y * 0.64);
  float d = ramHornSdf(p, p_curl, p_girth);
  float body = fill(d);
  vec3 n = normalize(vec3((p.x - 0.52) * 1.5, (p.y - 0.12) * 1.5, 0.82));
  float key = clamp(0.38 + 0.62 * dot(n, normalize(vec3(-0.48, 0.72, 0.55))), 0.0, 1.0);
  vec3 col = mix(c1 * 0.62, c0, key);
  float rim = (1.0 - abs(n.z)) * (1.0 - abs(n.z));
  col += c2 * rim * 0.6;
  col = inked(col, d);
  float border = 1.0 - smoothstep(0.84, 0.99, max(abs(uv.x), abs(uv.y)));
  float glowA = EDGE * 0.5 * p_glow * halo(max(d, 0.0), 0.14) * border;
  return vec4(col, clamp(max(body, glowA * 0.55), 0.0, 1.0));
}`,
});
