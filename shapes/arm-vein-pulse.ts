import { defineShape } from '../core/index.ts';

// One arm silhouette in arm-local coordinates: x toward the thumb side, y toward the shoulder.
// The right arm sits at x = +0.465, the left is its mirror, so one evaluation draws both arms.
const ARM = `
float veinSeg(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}
float veinSegC(vec2 p, vec2 a, vec2 b, float ra, float rb, float k) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h) * k;
}
float armJoin(float a, float b, float k) {
  float h = max(k - abs(a - b), 0.0) / k;
  return min(a, b) - 0.25 * k * h * h;
}
float armBase(vec2 a) {
  float upper = veinSeg(a, vec2(0.015, 0.700), vec2(-0.030, 0.080), 0.175, 0.132);
  float fore = veinSeg(a, vec2(-0.030, 0.080), vec2(0.006, -0.440), 0.132, 0.082);
  float bulge = veinSeg(a, vec2(-0.018, -0.020), vec2(-0.004, -0.180), 0.152, 0.128);
  float arm = armJoin(upper, fore, 0.075);
  arm = armJoin(arm, bulge, 0.050);
  float wrist = veinSeg(a, vec2(0.006, -0.440), vec2(0.010, -0.550), 0.082, 0.098);
  float palm = veinSeg(a, vec2(0.010, -0.550), vec2(0.012, -0.670), 0.112, 0.122);
  arm = armJoin(arm, wrist, 0.045);
  arm = armJoin(arm, palm, 0.050);
  float fingers = veinSeg(a, vec2(-0.088, -0.655), vec2(-0.100, -0.845), 0.035, 0.027);
  fingers = min(fingers, veinSeg(a, vec2(-0.030, -0.665), vec2(-0.034, -0.895), 0.036, 0.028));
  fingers = min(fingers, veinSeg(a, vec2(0.028, -0.660), vec2(0.036, -0.865), 0.035, 0.027));
  fingers = min(fingers, veinSeg(a, vec2(0.086, -0.630), vec2(0.104, -0.810), 0.032, 0.024));
  float thumb = veinSeg(a, vec2(0.088, -0.535), vec2(0.165, -0.630), 0.048, 0.037);
  thumb = armJoin(thumb, veinSeg(a, vec2(0.165, -0.630), vec2(0.170, -0.715), 0.033, 0.025), 0.022);
  arm = armJoin(arm, min(fingers, thumb), 0.032);
  return arm;
}
vec2 armCoord(vec2 uv, float tilt, float girth) {
  vec2 m = vec2(abs(uv.x), uv.y);
  vec2 d = m - vec2(0.465, 0.0);
  float c = cos(tilt), s = sin(tilt);
  vec2 l = vec2(d.x * c + d.y * s, -d.x * s + d.y * c);
  return vec2(l.x / girth, l.y);
}
`;

export const armBody = defineShape({
  name: 'arm-body',
  about: 'A pair of forearms and open hands, softly shaded with a lit rim.',
  params: { girth: 1, tilt: 0.17 },
  glsl: `${ARM}
vec4 shape(vec2 uv) {
  vec2 a = armCoord(uv, p_tilt, p_girth);
  float d = armBase(a);
  if (d > 0.08) return vec4(0.0);
  float inner = max(-d, 0.0);
  float shade = smoothstep(-0.90, 0.74, a.y);
  vec3 base = mix(c0, c1, 0.08 + 0.24 * shade + 0.12 * clamp(inner / 0.17, 0.0, 1.0));
  float band = smoothstep(0.0, 0.032, inner) * (1.0 - smoothstep(0.032, 0.095, inner));
  vec3 col = mix(base, c2, band * 0.30);
  return vec4(inked(col, d * 1.35), fillw(d, 0.16));
}`,
});

export const armVeins = defineShape({
  name: 'arm-veins',
  about: 'A branching network of glowing veins down both arms, lit behind a travelling pulse front.',
  params: { girth: 1, tilt: 0.17, front: 0.94, wake: 0.42, width: 1, cap: 1 },
  glsl: `${ARM}
vec4 shape(vec2 uv) {
  vec2 a = armCoord(uv, p_tilt, p_girth);
  float d = armBase(a);
  if (d > 0.09) return vec4(0.0);
  // Main vessels: winding trunks and cross-links running from shoulder through palm to fingers.
  float vm = 1e3;
  vm = min(vm, veinSeg(a, vec2(0.012, 0.660), vec2(-0.022, 0.520), 0.030, 0.032));
  vm = min(vm, veinSeg(a, vec2(-0.022, 0.520), vec2(0.012, 0.340), 0.032, 0.029));
  vm = min(vm, veinSeg(a, vec2(0.012, 0.340), vec2(-0.016, 0.150), 0.029, 0.031));
  vm = min(vm, veinSeg(a, vec2(-0.016, 0.150), vec2(0.010, -0.040), 0.031, 0.028));
  vm = min(vm, veinSeg(a, vec2(0.010, -0.040), vec2(-0.012, -0.220), 0.028, 0.025));
  vm = min(vm, veinSeg(a, vec2(-0.012, -0.220), vec2(0.006, -0.380), 0.025, 0.021));
  vm = min(vm, veinSeg(a, vec2(0.006, -0.380), vec2(0.008, -0.500), 0.021, 0.018));
  vm = min(vm, veinSeg(a, vec2(0.008, -0.500), vec2(0.010, -0.640), 0.018, 0.015));
  vm = min(vm, veinSeg(a, vec2(0.010, -0.640), vec2(0.006, -0.720), 0.015, 0.013));
  vm = min(vm, veinSeg(a, vec2(0.095, 0.590), vec2(0.070, 0.440), 0.022, 0.024));
  vm = min(vm, veinSeg(a, vec2(0.070, 0.440), vec2(0.094, 0.250), 0.024, 0.021));
  vm = min(vm, veinSeg(a, vec2(0.094, 0.250), vec2(0.062, 0.060), 0.021, 0.023));
  vm = min(vm, veinSeg(a, vec2(0.062, 0.060), vec2(0.080, -0.120), 0.023, 0.020));
  vm = min(vm, veinSeg(a, vec2(0.080, -0.120), vec2(0.052, -0.280), 0.020, 0.018));
  vm = min(vm, veinSeg(a, vec2(0.052, -0.280), vec2(0.058, -0.420), 0.018, 0.015));
  vm = min(vm, veinSeg(a, vec2(0.058, -0.420), vec2(0.072, -0.560), 0.015, 0.013));
  vm = min(vm, veinSeg(a, vec2(0.072, -0.560), vec2(0.074, -0.640), 0.013, 0.011));
  vm = min(vm, veinSeg(a, vec2(-0.100, 0.620), vec2(-0.072, 0.460), 0.021, 0.023));
  vm = min(vm, veinSeg(a, vec2(-0.072, 0.460), vec2(-0.094, 0.270), 0.023, 0.020));
  vm = min(vm, veinSeg(a, vec2(-0.094, 0.270), vec2(-0.062, 0.080), 0.020, 0.022));
  vm = min(vm, veinSeg(a, vec2(-0.062, 0.080), vec2(-0.080, -0.100), 0.022, 0.018));
  vm = min(vm, veinSeg(a, vec2(-0.080, -0.100), vec2(-0.048, -0.260), 0.018, 0.017));
  vm = min(vm, veinSeg(a, vec2(-0.048, -0.260), vec2(-0.050, -0.400), 0.017, 0.014));
  vm = min(vm, veinSeg(a, vec2(-0.016, 0.150), vec2(0.062, 0.060), 0.016, 0.014));
  vm = min(vm, veinSeg(a, vec2(0.010, -0.040), vec2(-0.080, -0.100), 0.016, 0.013));
  vm = min(vm, veinSeg(a, vec2(-0.012, -0.220), vec2(0.052, -0.280), 0.015, 0.013));
  vm = min(vm, veinSeg(a, vec2(0.006, -0.380), vec2(-0.050, -0.400), 0.014, 0.012));
  vm = min(vm, veinSeg(a, vec2(-0.022, 0.520), vec2(-0.072, 0.460), 0.015, 0.013));
  vm = min(vm, veinSeg(a, vec2(0.006, -0.720), vec2(-0.084, -0.740), 0.016, 0.012));
  vm = min(vm, veinSeg(a, vec2(0.006, -0.720), vec2(-0.026, -0.800), 0.016, 0.012));
  vm = min(vm, veinSeg(a, vec2(0.006, -0.720), vec2(0.030, -0.805), 0.016, 0.012));
  vm = min(vm, veinSeg(a, vec2(0.072, -0.660), vec2(0.088, -0.770), 0.015, 0.011));
  vm = min(vm, veinSeg(a, vec2(0.080, -0.560), vec2(0.134, -0.618), 0.016, 0.012));
  // Finer vessels branching toward the skin and out along each finger.
  float k = max(p_cap, 0.0);
  float vf = 1e3;
  vf = min(vf, veinSegC(a, vec2(0.094, 0.250), vec2(0.126, 0.180), 0.016, 0.008, k));
  vf = min(vf, veinSegC(a, vec2(-0.062, 0.080), vec2(-0.118, 0.020), 0.016, 0.008, k));
  vf = min(vf, veinSegC(a, vec2(0.080, -0.120), vec2(0.106, -0.200), 0.015, 0.007, k));
  vf = min(vf, veinSegC(a, vec2(-0.048, -0.260), vec2(-0.082, -0.320), 0.014, 0.007, k));
  vf = min(vf, veinSegC(a, vec2(0.052, -0.280), vec2(0.076, -0.350), 0.014, 0.007, k));
  vf = min(vf, veinSegC(a, vec2(-0.094, 0.270), vec2(-0.124, 0.350), 0.015, 0.007, k));
  vf = min(vf, veinSegC(a, vec2(0.070, 0.440), vec2(0.122, 0.500), 0.016, 0.008, k));
  vf = min(vf, veinSegC(a, vec2(-0.072, 0.460), vec2(-0.122, 0.530), 0.016, 0.008, k));
  vf = min(vf, veinSegC(a, vec2(0.062, 0.060), vec2(0.105, 0.120), 0.013, 0.006, k));
  vf = min(vf, veinSegC(a, vec2(-0.050, -0.400), vec2(-0.072, -0.470), 0.012, 0.006, k));
  vf = min(vf, veinSegC(a, vec2(-0.084, -0.740), vec2(-0.098, -0.840), 0.014, 0.008, k));
  vf = min(vf, veinSegC(a, vec2(-0.026, -0.800), vec2(-0.033, -0.888), 0.014, 0.008, k));
  vf = min(vf, veinSegC(a, vec2(0.030, -0.805), vec2(0.035, -0.858), 0.014, 0.008, k));
  vf = min(vf, veinSegC(a, vec2(0.088, -0.770), vec2(0.100, -0.807), 0.013, 0.007, k));
  vf = min(vf, veinSegC(a, vec2(0.134, -0.618), vec2(0.162, -0.700), 0.014, 0.008, k));
  float wm = vm * p_width;
  float wf = vf * p_width;
  float mask = fillw(d, 0.16);
  float capOn = smoothstep(0.0, 0.08, p_cap);
  float cm = fillw(wm, 0.045) * mask;
  float cf = fillw(wf, 0.032) * mask * capOn;
  float cover = max(cm, cf);
  float behind = a.y - p_front;
  float passed = smoothstep(-0.025, 0.03, behind);
  float wakeGlow = exp(-max(behind, 0.0) / max(p_wake, 0.05));
  float lightOn = passed * max(wakeGlow, 0.42);
  float soft = EDGE > 0.2 ? EDGE : 0.0;
  float glowM = soft * mask * lightOn * halo(max(wm, 0.0), 0.060) * 0.55;
  float glowF = soft * mask * lightOn * halo(max(wf, 0.0), 0.040) * 0.35 * capOn;
  float glow = max(glowM, glowF);
  float innerM = clamp((-wm - 0.016) / 0.016, 0.0, 1.0);
  float innerF = clamp((-wf - 0.006) / 0.008, 0.0, 1.0);
  float inner = cm >= cf ? innerM : innerF;
  vec3 col = mix(mix(c0, c1, 0.10), mix(c1, c2, inner), lightOn);
  float alpha = max(cover, glow);
  vec3 rgb = mix(c1, col, clamp(cover, 0.0, 1.0));
  return vec4(rgb, alpha);
}`,
});

export const armCrest = defineShape({
  name: 'arm-crest',
  about: 'A bright band of light sweeping down both arms as the pulse passes.',
  params: { girth: 1, tilt: 0.17, front: 0.5, band: 0.05 },
  glsl: `${ARM}
vec4 shape(vec2 uv) {
  vec2 a = armCoord(uv, p_tilt, p_girth);
  float d = armBase(a);
  if (d > 0.09) return vec4(0.0);
  float dy = a.y - p_front + 0.16 * a.x;
  float b = dy / max(p_band, 0.01);
  float core = exp(-b * b);
  float wide = exp(-b * b * 0.22);
  float behind = a.y - p_front;
  float trail = exp(-max(behind, 0.0) / 0.24) * smoothstep(-0.02, 0.04, behind);
  float soft = EDGE > 0.2 ? EDGE : 0.0;
  float mask = fillw(d, 0.16);
  float coreA = core * mask;
  float rim = halo(max(d, 0.0), 0.07);
  float glow = soft * (wide * mask * 0.45 + trail * mask * 0.35 + core * rim * 0.85 + wide * rim * 0.4);
  float alpha = max(coreA, glow);
  vec3 col = mix(c0, c1, smoothstep(0.15, 0.85, core));
  return vec4(col, alpha);
}`,
});
