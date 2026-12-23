import { defineShape } from '../core/index.ts';

/**
 * A tiny shrimp seen from the side, head toward +x: a slender arched body with a plump thorax, a pointed rostrum and
 * two long swept antennae, a dark eye, a short tail fan of three uropods, three swimmerets under the thorax and a
 * bright sheen stripe along the back. `wave` and `phase` wriggle the tail, `curl` curls the abdomen further.
 * Colours: c0 the back, c1 the tail fan, antennae, rostrum, legs, grooves and belly, c2 the back sheen and eye glint.
 */
export const shrimp = defineShape({
  name: 'shrimp',
  about: 'A tiny slender arched shrimp seen from the side with swept antennae, a short tail fan, swimmerets and a bright back stripe.',
  params: { wave: 0.5, phase: 0, curl: 0 },
  glsl: `float shTail(float t) {
  float tail = clamp(1.0 - t * 1.9, 0.0, 1.0);
  return tail * tail;
}
float shY(float t) {
  float x = mix(-0.58, 0.60, t);
  float tail = shTail(t);
  float y = 0.10 - 0.42 * x * x - 0.10 * tail;
  return y + (p_curl * 0.40 + p_wave * 0.18 * sin(6.2831853 * p_phase + t * 5.2)) * tail;
}
vec2 shSp(float t) {
  return vec2(mix(-0.58, 0.60, t), shY(t));
}
float shR(float t) {
  return 0.052 + 0.158 * exp(-pow(abs((t - 0.58) / 0.27), 2.0));
}
float shSeg(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 ba = b - a;
  float h = clamp(dot(p - a, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(p - (a + ba * h)) - mix(ra, rb, h);
}
vec4 shape(vec2 uv) {
  vec2 q = uv * 1.32;
  float t = clamp((q.x + 0.58) / 1.18, 0.0, 1.0);
  float yc = shY(t);
  float rr = shR(t);
  // Body: four tapered capsules along the arched spine.
  float dBody = shSeg(q, shSp(0.0), shSp(0.30), shR(0.0), shR(0.30));
  dBody = min(dBody, shSeg(q, shSp(0.30), shSp(0.60), shR(0.30), shR(0.60)));
  dBody = min(dBody, shSeg(q, shSp(0.60), shSp(0.82), shR(0.60), shR(0.82)));
  dBody = min(dBody, shSeg(q, shSp(0.82), shSp(1.0), shR(0.82), shR(1.0)));
  // Tail fan: three short lobes spreading from the tail root.
  vec2 tb = shSp(0.0);
  vec2 td = normalize(shSp(0.02) - shSp(0.16));
  vec2 tn = vec2(-td.y, td.x);
  float dFan = shSeg(q, tb, tb + td * 0.26 + tn * 0.16, 0.048, 0.072);
  dFan = min(dFan, shSeg(q, tb, tb + td * 0.32, 0.048, 0.070));
  dFan = min(dFan, shSeg(q, tb, tb + td * 0.26 - tn * 0.16, 0.048, 0.072));
  // Head: rostrum spike and two long swept antennae.
  vec2 hd = shSp(1.0);
  float dRost = shSeg(q, hd, hd + vec2(0.30, 0.09), 0.045, 0.014);
  float dAnt = shSeg(q, hd + vec2(0.03, 0.04), hd + vec2(0.20, 0.24), 0.022, 0.012);
  dAnt = min(dAnt, shSeg(q, hd + vec2(0.20, 0.24), hd + vec2(0.36, 0.40), 0.012, 0.008));
  dAnt = min(dAnt, shSeg(q, hd + vec2(0.05, 0.00), hd + vec2(0.25, 0.17), 0.020, 0.011));
  dAnt = min(dAnt, shSeg(q, hd + vec2(0.25, 0.17), hd + vec2(0.38, 0.28), 0.011, 0.008));
  // Swimmerets under the thorax.
  float dLegs = 1.0;
  for (int i = 0; i < 3; i++) {
    float lt = 0.50 + float(i) * 0.08;
    vec2 lb = shSp(lt) + vec2(0.0, -shR(lt) * 0.80);
    dLegs = min(dLegs, shSeg(q, lb, lb + vec2(-0.10, -0.15), 0.024, 0.014));
  }
  // Eye: dark bead with a bright glint.
  vec2 eye = shSp(0.88) + vec2(0.01, 0.065);
  float dEye = length(q - eye) - 0.048;
  float dGlint = length(q - eye - vec2(0.016, 0.018)) - 0.018;
  // Colours.
  float groove = smoothstep(0.62, 0.94, abs(fract(t * 7.5 + 0.2) - 0.5) * 2.0) * (1.0 - smoothstep(0.24, 0.62, t));
  vec3 bodyCol = mix(c0, c1, groove * 0.58);
  float top = (q.y - yc) / max(rr, 0.04);
  float sheen = smoothstep(0.12, 0.50, top) * (1.0 - smoothstep(0.62, 0.92, top));
  bodyCol = mix(bodyCol, c2, sheen * 0.72);
  float belly = (1.0 - smoothstep(-0.85, -0.25, top));
  bodyCol = mix(bodyCol, c1, belly * 0.62);
  vec3 col = bodyCol;
  float d = dBody;
  if (dFan < d) { d = dFan; col = mix(c1, c2, 0.12); }
  if (dLegs < d) { d = dLegs; col = c1; }
  if (dAnt < d) { d = dAnt; col = mix(c1, c2, 0.2); }
  if (dRost < d) { d = dRost; col = mix(c1, c2, 0.4); }
  if (dEye < d) { d = dEye; col = INK; }
  if (dGlint < d) { d = dGlint; col = c2; }
  col = inked(col, d);
  float cover = fillw(d, 0.32);
  if (EDGE > 0.2) cover = max(cover, 0.2 * halo(max(d, 0.0), 0.075));
  return vec4(col, cover);
}`,
});
