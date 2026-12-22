import { defineShape } from '../core/index.ts';

const HELPERS = `float sdEllipse(vec2 p, vec2 c, vec2 r, float rot) {
  vec2 q = rot2(-rot) * (p - c);
  return (length(q / r) - 1.0) * min(r.x, r.y);
}
float sdSeg(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}
`;

// A side-view platypus swimming to the right: stocky body, rounded head, a broad flat duck bill with a nostril,
// small eye and a wide paddle tail. `wag` sweeps the flat tail up and down.
export const platypusSwimmer = defineShape({
  name: 'platypus-swimmer',
  about: 'A side-view platypus swimming forward with a broad duck bill, paddle tail, eye and shaded back.',
  params: { wag: 0 },
  glsl: `${HELPERS}vec4 shape(vec2 uv) {
  vec2 p = uv * 1.16;
  float ty = 0.015 + 0.10 * p_wag;
  float dBody = sdEllipse(p, vec2(-0.05, 0.0), vec2(0.50, 0.245), 0.05);
  float dRump = sdEllipse(p, vec2(-0.38, -0.01), vec2(0.25, 0.195), -0.06);
  float dNeck = sdEllipse(p, vec2(0.36, 0.085), vec2(0.26, 0.185), 0.22);
  float dHead = sdEllipse(p, vec2(0.58, 0.145), vec2(0.185, 0.16), 0.10);
  float dTail = sdEllipse(p, vec2(-0.82, ty), vec2(0.235, 0.145), -0.12 + 0.30 * p_wag);
  dTail = min(dTail, sdSeg(p, vec2(-0.44, 0.0), vec2(-0.74, ty * 0.7), 0.15, 0.12));
  float dBill = sdEllipse(p, vec2(0.85, 0.045), vec2(0.24, 0.070), 0.02);
  float dBillLow = sdEllipse(p, vec2(0.83, 0.010), vec2(0.20, 0.045), -0.015);
  float billD = min(dBill, dBillLow);
  float dAll = min(min(min(dBody, dRump), min(dNeck, dHead)), min(dTail, billD));
  vec3 col = c0;
  float back = smoothstep(-0.03, 0.11, p.y - (0.01 + 0.06 * p.x));
  col = mix(col, c1, back * 0.84);
  float tailMask = fillw(dTail, 0.26);
  col = mix(col, c1, tailMask * 0.42);
  float grooves = 0.5 + 0.5 * cos((p.x + 0.50) * 34.0 + (p.y - ty) * 12.0 + p_wag * 1.2);
  col = mix(col, c1, tailMask * smoothstep(0.66, 0.94, grooves) * 0.6);
  float belly = sdEllipse(p, vec2(0.16, -0.115), vec2(0.40, 0.105), 0.04);
  col = mix(col, c2, fillw(belly, 0.26) * 0.82);
  col = mix(col, c2, fillw(billD, 0.22) * 0.95);
  float lip = sdSeg(p, vec2(0.72, 0.022), vec2(1.04, 0.008), 0.011, 0.007);
  col = mix(col, c1, fillw(lip, 0.07) * 0.85);
  col = mix(col, INK, fillw(length(p - vec2(0.985, 0.068)) - 0.014, 0.04));
  vec2 ep = vec2((p.x - 0.63) / 0.86, p.y - 0.212);
  float eyeRing = length(ep) - 0.058;
  float eye = length(ep) - 0.040;
  col = mix(col, c2, fillw(eyeRing, 0.07) * 0.85);
  col = mix(col, INK, fillw(eye, 0.06));
  col = mix(col, c0, fillw(length(ep - vec2(-0.014, 0.016)) - 0.012, 0.035));
  return vec4(inked(col, dAll), fillw(dAll, 0.26));
}`,
});

// The platypus's two broad webbed paddles, laid on a nearer card so the feet read in front of the body in 3D.
// `paddle` sweeps the front and hind paddles through a downward kick.
export const platypusPaddles = defineShape({
  name: 'platypus-paddles',
  about: 'Two webbed platypus paddles kicking front and back, with toe ridges.',
  params: { paddle: 0 },
  glsl: `${HELPERS}vec4 shape(vec2 uv) {
  vec2 p = uv;
  float k = clamp(p_paddle, 0.0, 1.0);
  vec2 fc = vec2(0.10 + 0.10 * k, -0.21 - 0.055 * k);
  float fr = 0.30 - 0.72 * k;
  float dFront = sdEllipse(p, fc, vec2(0.175, 0.062), fr);
  vec2 hc = vec2(-0.30 - 0.075 * k, -0.205 + 0.045 * k);
  float hr = -0.36 + 0.66 * k;
  float dHind = sdEllipse(p, hc, vec2(0.155, 0.056), hr);
  float d = min(dFront, dHind);
  vec3 col = mix(c1, c2, 0.72);
  col = mix(col, c1, fillw(d, 0.24) * 0.36);
  vec2 fq = rot2(-fr) * (p - fc);
  float toes = 0.5 + 0.5 * cos(fq.x * 42.0);
  col = mix(col, c1, fillw(dFront, 0.2) * smoothstep(0.74, 0.96, toes) * 0.5);
  return vec4(inked(col, d), fillw(d, 0.24));
}`,
});

// Wavy caustic rings of light rippling out over the riverbed beneath the swimmer. Thin bands (no ink outline) so
// they stay bright in flat themes and never break into dots in pixel art.
export const bedCaustics = defineShape({
  name: 'bed-caustics',
  about: 'Three wobbly caustic light rings rippling out over a riverbed.',
  params: { phase: 0, width: 0.08, grow: 0 },
  glsl: `float ringDist(vec2 p, float r0, float ph) {
  float a = atan(p.y, p.x);
  float r = length(p);
  float wob = 0.085 * sin(3.0 * a + ph) + 0.04 * sin(5.0 * a - 2.0 * ph + 1.3);
  return abs(r - r0 - wob);
}
vec4 shape(vec2 uv) {
  vec2 p = uv;
  float w = p_width;
  float g = p_grow;
  float e1 = ringDist(p, 0.27 + g + 0.03 * sin(p_phase), p_phase);
  float e2 = ringDist(p, 0.52 + g * 0.8 + 0.03 * sin(p_phase * 1.3 + 0.9), p_phase * 1.15 + 0.8);
  float e3 = ringDist(p, 0.77 + g * 0.6, p_phase * 0.9 + 2.1);
  float a1 = stroke(e1, w * 0.5);
  float a2 = stroke(e2, w * 0.46);
  float a3 = stroke(e3, w * 0.41);
  float rad = length(p);
  vec3 col = mix(c0, c1, smoothstep(0.22, 0.62, rad));
  col = mix(col, c2, smoothstep(0.62, 0.86, rad) * 0.85);
  return vec4(col, max(a1, max(a2, a3)));
}`,
});
