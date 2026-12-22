import { defineShape } from '../core/define.ts';

/** Flat outline of a swept-wing glider for the 2D fallback: aerial view with nose to the right. */
export const gliderSilhouette = defineShape({
  name: 'glider-silhouette',
  about: 'Flat aerial outline of a swept-wing glider: a slender fuselage, two swept wings and a small tail fin, nose to the right.',
  params: { sheen: 0.45 },
  glsl: `float gsCap(vec2 p, vec2 a, vec2 b, float r0, float r1) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
  return length(pa - ba * h) - mix(r0, r1, h);
}
float gsEdge(vec2 p, vec2 a, vec2 b) {
  vec2 e = b - a;
  return dot(p - a, normalize(vec2(e.y, -e.x)));
}
float gsQuad(vec2 p, vec2 a, vec2 b, vec2 c, vec2 d) {
  return max(max(gsEdge(p, a, b), gsEdge(p, b, c)), max(gsEdge(p, c, d), gsEdge(p, d, a)));
}
vec4 shape(vec2 uv) {
  vec2 p = uv;
  float dFus = gsCap(p, vec2(-0.88, 0.0), vec2(0.92, 0.03), 0.105, 0.02);
  float dWingTop = gsQuad(p, vec2(0.52, 0.04), vec2(-0.20, 0.80), vec2(-0.54, 0.80), vec2(-0.66, 0.04)) - 0.025;
  float dWingBot = gsQuad(p, vec2(0.52, -0.03), vec2(-0.64, -0.03), vec2(-0.52, -0.68), vec2(-0.20, -0.68)) - 0.025;
  float dFin = gsQuad(p, vec2(-0.48, 0.03), vec2(-0.62, 0.34), vec2(-0.80, 0.30), vec2(-0.86, 0.03)) - 0.02;
  float dWings = min(dWingTop, dWingBot);
  float dBody = min(min(dFus, dWings), dFin);
  vec3 col = mix(c1, c0, smoothstep(-0.55, 0.25, p.x * 0.55 + p.y * 0.45));
  float lit = p_sheen * stroke(dBody + 0.028, 0.024) * smoothstep(-0.8, -0.1, p.y * 0.7 + p.x * 0.4);
  col = mix(col, c2, clamp(lit, 0.0, 1.0));
  col = inked(col, dBody);
  float border = 1.0 - smoothstep(0.84, 0.99, max(abs(uv.x), abs(uv.y)));
  float glowA = EDGE * 0.28 * halo(max(dBody, 0.0), 0.12) * border;
  return vec4(col, clamp(max(fill(dBody), glowA * 0.5), 0.0, 1.0));
}`,
});
