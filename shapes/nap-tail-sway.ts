import { defineShape } from '../core/define.ts';

/** A skewed window patch of sunlight on the floor, with optional shadowed mullion bars. */
export const napSunPatch = defineShape({
  name: 'nap-sun-patch',
  about: 'A warm skewed window patch on the floor, split by shadowed mullion bars.',
  params: { slant: 0.18, panes: 2, dapple: 0.55 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x - p_slant * uv.y, uv.y);
  vec2 di = abs(q) - vec2(0.64, 0.56);
  float d = length(max(di, 0.0)) + min(max(di.x, di.y), 0.0) - 0.16;
  float bw = 0.024;
  float cut = -1.0;
  if (p_panes > 0.5 && p_panes < 2.5) cut = max(cut, bw - abs(q.x - 0.44));
  if (p_panes > 2.5) cut = max(cut, bw * 0.85 - min(abs(q.x - 0.44), abs(q.x + 0.60)));
  if (p_panes > 1.5) cut = max(cut, bw * 1.12 - abs(q.y + 0.45));
  d = max(d, cut);
  float r = length(uv * vec2(1.0, 1.12));
  vec3 sun = mix(c1, c0, smoothstep(0.05, 0.72, r));
  sun = mix(sun, c2, 0.50 * smoothstep(0.70, 0.97, r));
  float dap = smoothstep(0.34, 0.7, fbm(uv * 3.1 + vec2(3.7, 1.9)));
  sun = mix(sun, mix(c0, c2, 0.4), p_dapple * 0.28 * dap);
  sun *= 0.94 + 0.1 * vnoise(uv * 4.7 + 0.6);
  return vec4(sun, fillw(d, 0.42));
}`,
});

/**
 * A seated cat in profile with its head dipped, ears pricked and a slow breath: the hard core of its cast shadow.
 * Distances are in quad units before the zoom, so the caller multiplies them back for the edge width.
 */
export const napCatShadow = defineShape({
  name: 'nap-cat-shadow',
  about: 'A seated napping cat in profile: rounded haunch, sloping back, dipped head, ears and folded paw.',
  params: { zoom: 1, breath: 0, ear: 1, softness: 0.06, tone: 0.55 },
  glsl: `float catOval(vec2 p, vec2 r) {
  return (length(p / r) - 1.0) * min(r.x, r.y);
}
float catLimb(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 v = b - a;
  float t = clamp(dot(p - a, v) / max(dot(v, v), 0.00001), 0.0, 1.0);
  return length(p - a - v * t) - mix(ra, rb, t);
}
float catJoin(float a, float b, float k) {
  float h = max(k - abs(a - b), 0.0) / k;
  return min(a, b) - h * h * k * 0.25;
}
float catSeg(vec2 p, vec2 a, vec2 b) {
  vec2 v = b - a;
  float t = clamp(dot(p - a, v) / max(dot(v, v), 0.00001), 0.0, 1.0);
  return length(p - a - v * t);
}
float catEarDist(vec2 p, vec2 a, vec2 b, float w) {
  vec2 v = b - a;
  float t = clamp(dot(p - a, v) / max(dot(v, v), 0.00001), 0.0, 1.0);
  float r = w * pow(1.0 - t, 1.3) + 0.007;
  return length(p - a - v * t) - r;
}
vec4 shape(vec2 uv) {
  vec2 q = uv / p_zoom;
  float b = p_breath;
  float haunch = catOval(q - vec2(-0.26, -0.16 + 0.012 * b), vec2(0.30 + 0.008 * b, 0.32 + 0.028 * b));
  float back = catLimb(q, vec2(-0.22, 0.02 + 0.008 * b), vec2(-0.01, 0.19 + 0.030 * b), 0.175, 0.145);
  float chest = catLimb(q, vec2(-0.02, 0.17), vec2(0.055, -0.42), 0.155, 0.078);
  float body = catJoin(haunch, back, 0.085);
  body = catJoin(body, chest, 0.10);
  float paw = catOval(q - vec2(0.105, -0.492), vec2(0.125, 0.068));
  body = catJoin(body, paw, 0.035);
  vec2 hc = vec2(0.075, 0.278 + 0.024 * b);
  float head = catOval(q - hc, vec2(0.165, 0.140));
  float muzzle = catOval(q - (hc + vec2(0.110, -0.060)), vec2(0.082, 0.056));
  head = catJoin(head, muzzle, 0.042);
  body = catJoin(body, head, 0.070);
  float e = p_ear;
  float earA = catEarDist(q, hc + vec2(-0.085, 0.085), hc + vec2(-0.135, 0.085 + 0.190 * e), 0.068);
  float earB = catEarDist(q, hc + vec2(0.055, 0.100), hc + vec2(0.075, 0.100 + 0.205 * e), 0.066);
  float ears = min(earA, earB);
  float d = catJoin(body, ears, 0.024);
  vec2 eyePos = q - (hc + vec2(0.062, 0.030));
  float lid = stroke(eyePos.y + 10.0 * eyePos.x * eyePos.x, 0.013) * fillw(abs(eyePos.x) - 0.050, 0.03);
  float nose = catOval(q - (hc + vec2(0.188, -0.080)), vec2(0.020, 0.015));
  float wrap = smoothstep(-0.28, 0.42, q.y + 0.045 * sin(6.0 * q.x));
  vec3 shade = mix(c0 * p_tone, c1 * min(1.0, p_tone + 0.18), 0.12 + 0.42 * wrap);
  float edge = smoothstep(-p_softness, 0.0, d);
  shade = mix(shade, c1 * 0.82, 0.50 * edge);
  float inEar = fillw(ears, 0.10) * 0.35;
  shade = mix(shade, mix(c0, c1, 0.55) * (p_tone + 0.14), inEar);
  shade = mix(shade, c0 * (p_tone * 0.5), fillw(head, 0.14) * 0.24);
  shade = mix(shade, c1 * 0.95, 0.82 * lid);
  shade = mix(shade, c0 * (p_tone * 0.55), fillw(nose, 0.03));
  // The folded front leg reads as a seam down the chest from shoulder to paw.
  float crease = stroke(catSeg(q, vec2(0.005, 0.07), vec2(0.048, -0.40)), 0.012);
  shade = mix(shade, c0 * (p_tone * 0.62), 0.55 * crease);
  return vec4(shade, fillw(d * p_zoom, 0.28));
}`,
});

/** The long tail of the seated cat lying along the floor and curling up, swaying with a travelling wave. */
export const napTailShadow = defineShape({
  name: 'nap-tail-shadow',
  about: 'A tapering cat tail sweeping along the floor with a lifted curl and a soft lazy wave.',
  params: { zoom: 1, phase: 0, sway: 0.85, curl: 0.42, softness: 0.06, tone: 0.55 },
  glsl: `vec2 tailPoint(float s) {
  float wavePhase = p_phase - 2.6 * s;
  float w = p_sway * (0.06 + 0.30 * s * s) * sin(wavePhase);
  float x = -0.47 + 1.17 * s - 0.08 * s * s
    - 0.05 * abs(p_sway) * s * s * (1.0 - cos(wavePhase));
  float y = -0.46 - 0.075 * sin(3.1415926 * min(1.0, s * 1.35))
    + p_curl * (0.03 * s + 0.58 * s * s * s) + w;
  return vec2(x, y);
}
vec2 tailSpan(vec2 q) {
  float d = 1.0;
  float along = 0.0;
  vec2 a = tailPoint(0.0);
  for (int i = 0; i < 8; i++) {
    vec2 b = tailPoint(float(i + 1) * 0.125);
    vec2 ab = b - a;
    float t = clamp(dot(q - a, ab) / max(dot(ab, ab), 0.00001), 0.0, 1.0);
    float s = (float(i) + t) * 0.125;
    float r = mix(0.088, 0.048, s) + 0.016 * smoothstep(0.72, 0.94, s);
    float dist = length(q - a - ab * t) - r;
    if (dist < d) { d = dist; along = s; }
    a = b;
  }
  return vec2(d, along);
}
vec4 shape(vec2 uv) {
  vec2 q = uv / p_zoom;
  vec2 sp = tailSpan(q);
  float wrap = smoothstep(-0.28, 0.42, q.y + 0.045 * sin(6.0 * q.x));
  vec3 shade = mix(c0 * p_tone, c1 * min(1.0, p_tone + 0.18), 0.12 + 0.42 * wrap);
  float edge = smoothstep(-p_softness, 0.0, sp.x);
  shade = mix(shade, c1 * 0.82, 0.50 * edge);
  float tuft = smoothstep(0.70, 0.92, sp.y);
  shade = mix(shade, mix(c1, c2, 0.35) * 0.9, 0.55 * tuft);
  shade = mix(shade, c2 * 0.85, 0.35 * smoothstep(0.9, 0.99, sp.y));
  return vec4(shade, fillw(sp.x * p_zoom, 0.18));
}`,
});
