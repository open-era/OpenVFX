// Ghost arm lifting from body: a slumped body silhouette with a lit shoulder socket, and the articulated
// spectral arm that pulls free of it and unfolds upward. Both are distance fields so they read in every theme:
// translucent with soft light in soft styles, solid with ink outlines in flat ones.
import { defineShape } from '../core/define.ts';

const SDF = `
float sdCap(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}
float sdEll(vec2 p, vec2 c, vec2 r) {
  vec2 q = (p - c) / r;
  return (length(q) - 1.0) * min(r.x, r.y);
}
float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
vec2 polar(float a) { return vec2(cos(a), sin(a)); }
`;

export const bodyFigure = defineShape({
  name: 'ghost-arm-body',
  about: 'A slumped standing body silhouette with a lit shoulder socket where a ghost arm pulls free.',
  params: { socket: 0.8, phase: 0, pulse: 0.5, erode: 0, sway: 0 },
  glsl: `${SDF}
vec4 shape(vec2 uv) {
  float ph = p_phase * 6.2831853;
  float lean = 0.05 + 0.07 * p_sway;
  // Head, tilted toward the shoulder the arm leaves.
  vec2 hq = uv - vec2(0.10 + lean, 0.60);
  float ca = cos(-0.22 - 0.32 * p_sway), sa = sin(-0.22 - 0.32 * p_sway);
  hq = vec2(ca * hq.x - sa * hq.y, sa * hq.x + ca * hq.y);
  float d = sdEll(hq, vec2(0.0), vec2(0.163, 0.205));
  // Neck, shoulders, torso and the hem/legs that run into the floor.
  d = smin(d, sdCap(uv, vec2(0.08 + lean, 0.44), vec2(0.03, 0.32), 0.062, 0.10), 0.06);
  d = smin(d, sdCap(uv, vec2(-0.33, 0.26), vec2(0.35, 0.29), 0.12, 0.11), 0.09);
  d = smin(d, sdEll(uv, vec2(0.0, -0.16), vec2(0.30, 0.50)), 0.10);
  // Two legs running into the floor under the hem.
  d = smin(d, sdCap(uv, vec2(-0.12, -0.50), vec2(-0.16, -0.74), 0.17, 0.20), 0.10);
  d = smin(d, sdCap(uv, vec2(0.12, -0.50), vec2(0.10, -0.74), 0.17, 0.20), 0.12);
  // Wispy erosion as the effect ends.
  float n = fbm(uv * 3.4 + vec2(p_phase * 7.0, 2.1));
  float cut = (n - (1.06 - p_erode * 1.16)) * 0.42;
  d = max(d, cut);
  // Shading: c1 deep shade to c0 body, lit by the socket at the right shoulder where the arm left.
  vec2 so = uv - vec2(0.31, 0.27);
  float aura = exp(-length(so) * 4.6) * (0.35 + 0.65 * p_socket);
  float pulse = 1.0 + 0.10 * p_pulse * sin(ph + uv.y * 4.5);
  float lit = clamp(0.34 + 0.26 * uv.x + 0.30 * aura * pulse + 0.10 * (1.0 - smoothstep(-0.10, 0.0, d)), 0.0, 1.0);
  vec3 rgb = mix(c1, c0, lit);
  rgb = mix(rgb, c2, clamp(aura * 1.15 + 0.18 * smoothstep(-0.11, -0.02, d), 0.0, 1.0));
  float soft = EDGE > 0.2 ? 1.0 : 0.0;
  float inside = fillw(d, 1.0);
  float a = inside;
  if (soft > 0.5) a = inside * (0.58 + 0.14 * p_pulse * (0.5 + 0.5 * sin(ph + uv.y * 3.2)));
  float edgeWin = (1.0 - smoothstep(0.82, 1.0, max(abs(uv.x), abs(uv.y))));
  float haloA = soft * halo(max(d, 0.0), 0.22) * (0.14 + 0.26 * aura) * edgeWin;
  float outA = a + haloA * (1.0 - a);
  vec3 outRgb = mix(c2, rgb, clamp(a / max(outA, 1e-3), 0.0, 1.0));
  return vec4(inked(outRgb, d), outA);
}`,
});

export const ghostArm = defineShape({
  name: 'ghost-arm',
  about: 'A spectral articulated arm: shoulder, upper arm, elbow, forearm, palm and five fingers pulling from a hanging pose up into a spread reach.',
  params: { lift: 1, spread: 0.85, wave: 0, flicker: 1, dissolve: 0, phase: 0 },
  glsl: `${SDF}
float finger(vec2 p, vec2 a, vec2 b, vec2 c, float r0, float r1, float r2) {
  return min(sdCap(p, a, b, r0, r1), sdCap(p, b, c, r1, r2));
}
vec4 shape(vec2 uv) {
  float ph = p_phase * 6.2831853;
  float L = clamp(p_lift, 0.0, 1.0);
  vec2 root = vec2(-0.50, -0.30);
  float a1 = mix(-1.20, 1.02, L) + 0.04 * sin(ph + L * 4.0);
  float a2 = mix(-0.12, 1.55, L);
  vec2 elbow = root + polar(a1) * 0.44;
  vec2 wrist = elbow + polar(a2) * 0.40;
  float handA = a2 + mix(0.24, -0.05, L);
  vec2 palm = wrist + polar(handA) * 0.14;
  vec2 side = vec2(-sin(handA), cos(handA));
  // Tapered limb: shoulder, upper arm, forearm and palm.
  float d = sdCap(uv, root, elbow, 0.165, 0.115);
  d = smin(d, sdCap(uv, elbow, wrist, 0.115, 0.070), 0.05);
  d = smin(d, sdCap(uv, wrist, palm, 0.070, 0.120), 0.035);
  // A narrower hot vein down the middle of the limb.
  float core = min(sdCap(uv, root, elbow, 0.062, 0.042), sdCap(uv, elbow, wrist, 0.042, 0.026));
  core = min(core, sdCap(uv, wrist, palm, 0.026, 0.046));
  // Four fanned fingers with two joints each.
  float fan = 0.075 + 0.15 * p_spread;
  float fld = 1e3;
  for (int i = 0; i < 4; i++) {
    float fi = float(i) - 1.5;
    float wob = p_wave * 0.14 * sin(T * 4.2 + ph * 3.0 + float(i) * 0.9);
    vec2 base = palm + polar(handA) * (0.088 + 0.02 * (1.0 - abs(fi))) + side * (fi * (0.055 + 0.030 * p_spread));
    float fang = handA + fi * fan + wob;
    float flen = 0.22 - abs(fi) * 0.028;
    vec2 mid = base + polar(fang) * (flen * 0.54);
    vec2 tip = mid + polar(fang + 0.10 * p_wave * sin(T * 3.3 + ph + float(i)) - fi * 0.06) * (flen * 0.46);
    fld = min(fld, finger(uv, base, mid, tip, 0.052, 0.042, 0.032));
  }
  // Thumb on the palm's other side.
  vec2 tb = palm + side * 0.075 - polar(handA) * 0.02;
  float ta = handA + 0.85 + 0.30 * p_spread + p_wave * 0.12 * sin(T * 3.8 + ph + 2.1);
  vec2 tm = tb + polar(ta) * 0.095;
  vec2 tt = tm + polar(ta + 0.22 * p_spread) * 0.085;
  fld = min(fld, finger(uv, tb, tm, tt, 0.058, 0.046, 0.034));
  d = smin(d, fld, 0.035);
  // Dissolve into wisps at the end.
  float n = fbm(uv * 3.4 + vec2(p_phase * 8.0, 4.2));
  float cut = (n - (1.07 - p_dissolve * 1.17)) * 0.40;
  d = max(d, cut);
  // Colour: c0 primary body, c1 secondary shade at the root, c2 core hot vein, fingertips and dissolving rim.
  float along = clamp(length(uv - root) / 1.35, 0.0, 1.0);
  float shade = clamp(0.50 + 0.34 * (uv.x * 0.55 - uv.y * 0.25) + 0.10 * sin(uv.y * 5.0 - U * 6.0), 0.0, 1.0);
  vec3 rgb = mix(c1, c0, 0.30 + 0.70 * shade);
  float vein = fillw(core, 0.26);
  float tip = smoothstep(0.50, 1.0, along);
  float rim = (1.0 - smoothstep(0.0, 0.075, -d)) * (0.25 + 0.55 * p_dissolve);
  rgb = mix(rgb, c2, clamp(vein * 0.80 + tip * 0.50 + rim, 0.0, 1.0));
  float flick = 0.5 + 0.5 * sin(T * 11.5 + ph * 4.0 + uv.y * 6.0 + uv.x * 5.0);
  float fa = clamp(p_flicker, 0.0, 2.0);
  rgb *= 1.0 - 0.22 * fa * (0.35 + 0.65 * flick);
  float soft = EDGE > 0.2 ? 1.0 : 0.0;
  float inside = fillw(d, 1.0);
  float a = inside;
  if (soft > 0.5) a = inside * (0.92 - 0.14 * fa * (0.35 + 0.65 * flick));
  float edgeWin = (1.0 - smoothstep(0.82, 1.0, max(abs(uv.x), abs(uv.y))));
  float haloA = soft * halo(max(d, 0.0), 0.16) * (0.24 + 0.08 * (1.0 - flick) * fa + 0.14 * p_dissolve) * edgeWin;
  float outA = a + haloA * (1.0 - a);
  vec3 outRgb = mix(c0, rgb, clamp(a / max(outA, 1e-3), 0.0, 1.0));
  // A finer ink sliver than the theme default keeps the outline on the thin fingers from swallowing them.
  return vec4(inked(outRgb, d * 1.8), outA);
}`,
});
