import { defineShape } from '../core/define.ts';

// Side-view frog body facing +x: plump torso, head with a broad snout, two big eye bumps on top,
// back patches, pale belly and throat. `tuck` curls the head down and rounds the back.
export const frogBody = defineShape({
  name: 'frog-body',
  about: 'Side-view frog torso and head with bulging eyes, back patches and pale belly.',
  params: { tuck: 0.0, throat: 0.2 },
  glsl: `float blob(vec2 p, vec2 c, vec2 r) {
  vec2 q = (p - c) / r;
  return (length(q) - 1.0) * min(r.x, r.y);
}
float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
vec4 shape(vec2 uv) {
  vec2 p = uv;
  float tuck = p_tuck;
  float dBack = blob(p, vec2(-0.12, -0.04 + 0.02*tuck), vec2(0.54 - 0.03*tuck, 0.40 + 0.03*tuck));
  float dHead = blob(p, vec2(0.42 + 0.03*tuck, 0.09 - 0.10*tuck), vec2(0.36, 0.30 + 0.02*tuck));
  float dSnout = blob(p, vec2(0.75 - 0.02*tuck, 0.02 - 0.08*tuck), vec2(0.20, 0.155));
  float dEyeA = blob(p, vec2(0.46, 0.38 - 0.06*tuck), vec2(0.21, 0.19));
  float dEyeB = blob(p, vec2(0.17, 0.42 - 0.04*tuck), vec2(0.16, 0.15));
  float dThroat = blob(p, vec2(0.48, -0.16 - 0.03*tuck), vec2(0.22, 0.14 + 0.06*p_throat));
  float d = smin(dBack, dHead, 0.10);
  d = smin(d, dSnout, 0.07);
  d = smin(d, smin(dEyeA, dEyeB, 0.05), 0.05);
  d = smin(d, dThroat, 0.07);
  // Body paint: primary skin, secondary along the back and seams, accent belly and eyes.
  vec3 col = c0;
  float back = smoothstep(-0.08, 0.42, p.y + 0.20*(p.x + 0.1));
  col = mix(col, c1, 0.58 * back);
  col = mix(col, c1, 0.28 * (1.0 - smoothstep(-0.38, 0.0, p.y)));
  // back patches
  float spots = min(blob(p, vec2(-0.26, 0.20), vec2(0.15, 0.12)),
    min(blob(p, vec2(0.00, 0.26), vec2(0.12, 0.095)), blob(p, vec2(-0.46, 0.05), vec2(0.11, 0.09))));
  col = mix(col, c1 * 0.78, 0.90 * fillw(spots, 0.12));
  // pale belly, chin and throat
  float belly = blob(p, vec2(0.04, -0.30), vec2(0.38, 0.16));
  col = mix(col, c2, 0.72 * fillw(belly, 0.22));
  float throat = blob(p, vec2(0.49, -0.16 - 0.03*tuck), vec2(0.19, 0.11 + 0.05*p_throat));
  col = mix(col, c2, 0.68 * fillw(throat, 0.17));
  // eyes: pale bulbs with dark pupils and a glint
  vec2 eA = vec2(0.46, 0.38 - 0.06*tuck);
  vec2 eB = vec2(0.17, 0.42 - 0.04*tuck);
  float eyeW = min(blob(p, eA, vec2(0.15, 0.135)), blob(p, eB, vec2(0.12, 0.11)));
  col = mix(col, c2, fillw(eyeW, 0.11));
  vec2 look = vec2(0.030, 0.008);
  float pupil = min(blob(p, eA + look, vec2(0.074, 0.086)), blob(p, eB + look, vec2(0.060, 0.070)));
  col = mix(col, c1 * 0.50, fillw(pupil, 0.08));
  float glint = blob(p, eA + look + vec2(-0.036, 0.045), vec2(0.032, 0.036));
  col = mix(col, c0, fillw(glint, 0.05));
  // mouth line and nostril
  float mY = -0.04 + 0.60 * (p.x - 0.46) * (p.x - 0.46);
  float mouth = abs(p.y - mY) - 0.020;
  mouth = max(mouth, max(0.47 - p.x, p.x - 0.92));
  col = mix(col, c1 * 0.62, 0.88 * fillw(mouth, 0.07));
  float nostril = blob(p, vec2(0.85, 0.11 - 0.07*tuck), vec2(0.026, 0.022));
  col = mix(col, c1 * 0.62, fillw(nostril, 0.04));
  return vec4(inked(col, d * 1.15), fillw(d, 0.32));
}`,
});

// One folded frog leg from hip (-0.64, 0) to webbed foot (+0.86, -0.15): thigh, knee, shin,
// spread toes and membrane. Rotate the layer to swing the leg; `knee` bends it up.
export const frogLimb = defineShape({
  name: 'frog-limb',
  about: 'Bent frog leg with a knuckled knee and a webbed foot, rotated to tuck or reach.',
  params: { thick: 0.30, knee: 0.55, web: 0.75 },
  glsl: `float cap(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
  return length(pa - ba * h) - r;
}
float blob(vec2 p, vec2 c, vec2 r) {
  vec2 q = (p - c) / r;
  return (length(q) - 1.0) * min(r.x, r.y);
}
float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
vec4 shape(vec2 uv) {
  vec2 p = uv;
  float w = p_thick;
  float k = p_knee;
  float web = p_web;
  vec2 hip = vec2(-0.60, 0.02);
  vec2 knee = vec2(0.00, 0.05 + 0.22 * k);
  vec2 ankle = vec2(0.30, -0.06 - 0.09 * k);
  float thigh = cap(p, hip, knee, w * 0.95);
  float kneecap = blob(p, knee, vec2(w * 1.18, w * 1.02));
  float shin = cap(p, knee, ankle, w * 0.74);
  float d = smin(smin(thigh, kneecap, 0.08), shin, 0.08);
  vec2 toe = vec2(ankle.x + 0.20 + 0.18 * web, ankle.y - 0.04 - 0.02 * web);
  float foot = cap(p, ankle, toe, w * 0.55);
  float lobeA = cap(p, toe, toe + vec2(0.05 * web, 0.13 * web), w * 0.25);
  float lobeB = cap(p, toe, toe + vec2(0.16 * web, 0.00 * web), w * 0.25);
  float lobeC = cap(p, toe, toe + vec2(0.07 * web, -0.12 * web), w * 0.23);
  float pad = blob(p, toe + vec2(0.05 * web, 0.0), vec2(0.11 * web + 0.03, 0.10 * web + 0.025));
  float toes = min(lobeA, min(lobeB, lobeC));
  d = smin(d, smin(foot, smin(pad, toes, 0.05), 0.05), 0.08);
  vec3 col = mix(c1, c0, smoothstep(-w * 1.0, w * 1.0, p.y - 0.3 * knee.y));
  float stripe = smoothstep(0.70, 0.96, cos(p.x * 10.0 + p.y * 4.0));
  col = mix(col, c1 * 0.80, 0.32 * stripe);
  col = mix(col, c2, 0.85 * fillw(toes, 0.12));
  col = mix(col, c2 * 0.95, 0.38 * fillw(pad, 0.16));
  return vec4(inked(col, d * 1.15), fillw(d, 0.30));
}`,
});
