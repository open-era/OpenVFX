import { defineShape } from '../core/define.ts';

// A folded paper blossom seen face-on: pointed kite petals creased along their spine (two flat paper facets per
// petal), an inner ring of petals that opens a beat after the outer ring, and a small folded heart. `open` carries
// the blossom from a closed pointed bud (0) to a full open flower (1).
export const paperFlower = defineShape({
  name: 'paper-flower',
  about: 'A faceted origami blossom of creased paper petals opening from a folded bud into a full flower.',
  params: { open: 1, petals: 6, twist: 0.16 },
  glsl: `float sideD(vec2 p, vec2 a, vec2 b) {
  vec2 e = b - a;
  return (e.x * (p.y - a.y) - e.y * (p.x - a.x)) / max(length(e), 0.0001);
}
float kiteD(vec2 p, float r0, float rm, float r1, float w) {
  vec2 a = vec2(r0, 0.0);
  vec2 b = vec2(rm, -w);
  vec2 c = vec2(r1, 0.0);
  vec2 d = vec2(rm, w);
  float m = min(min(sideD(p, a, b), sideD(p, b, c)), min(sideD(p, c, d), sideD(p, d, a)));
  return -m;
}
vec4 shape(vec2 uv) {
  float o = clamp(p_open, 0.0, 1.0);
  float cell = 6.2831853 / max(p_petals, 3.0);
  float r = length(uv);
  float ang = atan(uv.y, uv.x + 0.00001);
  float o2 = smoothstep(0.22, 1.0, o);

  // Outer ring of creased petals.
  float a1 = mod(ang + 0.5 * cell, cell) - 0.5 * cell;
  vec2 q1 = r * vec2(cos(a1), sin(a1));
  q1.x -= p_twist * q1.y;
  float r0o = mix(0.025, 0.08, o);
  float rmo = mix(0.16, 0.48, o);
  float r1o = mix(0.44, 0.95, o);
  float wo = rmo * tan(0.5 * cell) * mix(1.08, 1.0, o);
  float dO = kiteD(q1, r0o, rmo, r1o, wo);

  // Inner ring, half a petal between the outer ones.
  float a2 = mod(ang, cell) - 0.5 * cell;
  vec2 q2 = r * vec2(cos(a2), sin(a2));
  q2.x -= p_twist * q2.y;
  float r0i = mix(0.02, 0.05, o2);
  float rmi = mix(0.13, 0.33, o2);
  float r1i = mix(0.32, 0.62, o2);
  float wi = rmi * tan(0.5 * cell) * mix(1.06, 0.96, o2);
  float dI = kiteD(q2, r0i, rmi, r1i, wi);

  float heartD = r - mix(0.04, 0.07, o2);

  // Fold shading: each petal is two flat facets meeting along its creased spine.
  float ridgeO = fillw(abs(q1.y) - max(0.011, PIXEL * 0.55), 0.06);
  float depthO = mix(0.84, 1.0, smoothstep(0.0, 0.3, q1.x));
  vec3 colO = mix(mix(c1, c0, step(0.0, q1.y)), c2, ridgeO * 0.82) * depthO;
  float ridgeI = fillw(abs(q2.y) - max(0.009, PIXEL * 0.5), 0.05);
  float depthI = mix(0.88, 1.0, smoothstep(0.0, 0.25, q2.x));
  vec3 halfI = mix(mix(c2, c1, 0.55), c2, step(0.0, q2.y));
  vec3 colI = mix(halfI, c0, ridgeI * 0.62) * depthI;
  vec3 heartCol = mix(c1, c0, 0.62);

  vec3 col = mix(colO, colI, fillw(dI, 0.22));
  col = mix(col, heartCol, fillw(heartD, 0.12));
  float d = min(min(dO, dI), heartD);
  return vec4(inked(col, d), fill(d));
}`,
});
