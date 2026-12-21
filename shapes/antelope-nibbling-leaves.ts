import { defineShape } from '../core/define.ts';

/** A slender antelope in side view, facing right, its muzzle dipping down to nibble a leafy twig. */
export const antelope = defineShape({
  name: 'antelope-nibbling',
  about: 'A side-view antelope with long swept horns, slender legs and a tail tuft, bowing its muzzle down to nibble.',
  params: { dip: 0.35, sway: 0, jaw: 0 },
  thin: '',
  glsl: `float sminK(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
float sdSeg(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}
float sdEll(vec2 p, vec2 c, vec2 r) {
  vec2 q = (p - c) / r;
  return (length(q) - 1.0) * min(r.x, r.y);
}
vec4 shape(vec2 uv) {
  // The body sways on planted hooves; the head bows down toward the twig and the jaw works as it chews.
  vec2 p = uv;
  p.x -= p_sway * 0.045 * smoothstep(-0.86, 0.18, uv.y);
  vec2 head = vec2(0.46, 0.46) + vec2(0.115, -0.25) * p_dip + vec2(p_sway * 0.03, 0.0);
  vec2 m0 = head + vec2(0.03, -0.015);
  vec2 m1 = head + vec2(0.245, -0.075 + p_jaw * 0.028);

  // Body: barrel, chest, rump, neck, head and muzzle blended into one silhouette.
  float dTorso = sdEll(p, vec2(-0.24, -0.20), vec2(0.43, 0.235));
  float dChest = sdEll(p, vec2(0.07, -0.13), vec2(0.175, 0.225));
  float dHip = sdEll(p, vec2(-0.55, -0.15), vec2(0.19, 0.225));
  float dNeck = sdSeg(p, vec2(0.13, -0.03), head + vec2(-0.06, -0.07), 0.125, 0.088);
  float dHead = sdEll(p, head, vec2(0.14, 0.10));
  float dMuzzle = sdSeg(p, m0, m1, 0.06, 0.044);
  float dBody = sminK(sminK(sminK(dTorso, dChest, 0.08), dHip, 0.06),
    sminK(sminK(dNeck, dHead, 0.05), dMuzzle, 0.035), 0.03);

  // Slender legs with a knee bend, planted on the ground line.
  float gy = -0.86;
  float dHindF = min(sdSeg(p, vec2(-0.41, -0.27), vec2(-0.46, -0.57), 0.055, 0.034),
    sdSeg(p, vec2(-0.46, -0.57), vec2(-0.43, gy + 0.04), 0.034, 0.026));
  float dForeF = min(sdSeg(p, vec2(0.13, -0.28), vec2(0.185, -0.57), 0.05, 0.032),
    sdSeg(p, vec2(0.185, -0.57), vec2(0.165, gy + 0.04), 0.032, 0.025));
  float dHindN = min(sdSeg(p, vec2(-0.50, -0.27), vec2(-0.575, -0.56), 0.058, 0.036),
    sdSeg(p, vec2(-0.575, -0.56), vec2(-0.545, gy + 0.04), 0.036, 0.028));
  float dForeN = min(sdSeg(p, vec2(0.05, -0.28), vec2(0.085, -0.57), 0.054, 0.034),
    sdSeg(p, vec2(0.085, -0.57), vec2(0.07, gy + 0.04), 0.034, 0.027));
  float dHoof = min(min(sdSeg(p, vec2(-0.45, gy + 0.035), vec2(-0.40, gy + 0.035), 0.034, 0.03),
    sdSeg(p, vec2(-0.565, gy + 0.035), vec2(-0.515, gy + 0.035), 0.036, 0.032)),
    min(sdSeg(p, vec2(0.15, gy + 0.035), vec2(0.20, gy + 0.035), 0.032, 0.028),
    sdSeg(p, vec2(0.055, gy + 0.035), vec2(0.105, gy + 0.035), 0.034, 0.03)));

  // Two long horns swept back over the shoulders, ears behind the head and a short tufted tail.
  vec2 hb = head + vec2(0.02, 0.085);
  float dHornA = min(min(sdSeg(p, hb, hb + vec2(-0.07, 0.13), 0.027, 0.021),
    sdSeg(p, hb + vec2(-0.07, 0.13), hb + vec2(-0.19, 0.24), 0.021, 0.015)),
    sdSeg(p, hb + vec2(-0.19, 0.24), hb + vec2(-0.34, 0.32), 0.015, 0.009));
  vec2 hb2 = hb + vec2(0.035, 0.015);
  float dHornB = min(min(sdSeg(p, hb2, hb2 + vec2(-0.06, 0.14), 0.025, 0.019),
    sdSeg(p, hb2 + vec2(-0.06, 0.14), hb2 + vec2(-0.17, 0.27), 0.019, 0.014)),
    sdSeg(p, hb2 + vec2(-0.17, 0.27), hb2 + vec2(-0.30, 0.37), 0.014, 0.008));
  float dHorn = min(dHornA, dHornB);
  float dEar = min(sdSeg(p, head + vec2(-0.05, 0.055), head + vec2(-0.20, 0.155), 0.038, 0.015),
    sdSeg(p, head + vec2(-0.02, 0.085), head + vec2(-0.16, 0.20), 0.034, 0.013));
  float dTail = min(sdSeg(p, vec2(-0.64, -0.16), vec2(-0.755, -0.07), 0.031, 0.022),
    sdEll(p, vec2(-0.785, -0.035), vec2(0.058, 0.040)));

  // Markings: darker back to lighter flank, pale belly, flank stripe, face blaze, ridged horns.
  vec3 bodyCol = mix(c1, c0, smoothstep(-0.47, 0.10, p.y));
  bodyCol = mix(bodyCol, c2, 0.58 * (1.0 - smoothstep(-0.44, -0.22, p.y)));
  float dStripe = sdSeg(p, vec2(-0.58, -0.10), vec2(-0.02, -0.13), 0.036, 0.030);
  bodyCol = mix(bodyCol, c2, 0.85 * fillw(dStripe, 0.08));
  float dBlaze = sdSeg(p, head + vec2(0.05, 0.055), head + vec2(0.23, 0.0), 0.019, 0.013);
  bodyCol = mix(bodyCol, c2, 0.9 * fillw(dBlaze, 0.07));
  float dEye = sdEll(p, head + vec2(0.05, 0.04), vec2(0.021, 0.017));
  bodyCol = mix(bodyCol, c1, fillw(dEye, 0.04));
  float dHornLen = length(p - head);
  vec3 legFarCol = mix(c1, c0, 0.10);
  vec3 legNearCol = mix(c0, c1, 0.35);
  vec3 hoofCol = mix(c1, c2, 0.6);
  vec3 hornCol = mix(c2, c0, 0.22 + 0.55 * smoothstep(0.05, 0.55, dHornLen));
  hornCol = mix(hornCol, c1, 0.30 * step(0.5, fract(dHornLen * 40.0)));
  vec3 earCol = mix(c2, c0, 0.35);
  vec3 tailCol = mix(c2, c0, 0.20);

  // Paint from the far side forward: far legs, tail, ears, horns, body, near legs, hooves.
  float cLF = fillw(min(dHindF, dForeF), 0.12);
  float cTail = fillw(dTail, 0.12);
  float cEar = fillw(dEar, 0.10);
  float cHorn = fillw(dHorn, 0.10);
  float cBody = fillw(dBody, 0.45);
  float cNear = fillw(min(dHindN, dForeN), 0.12);
  float cHoof = fillw(dHoof, 0.10);
  vec3 col = legFarCol;
  col = mix(col, tailCol, cTail);
  col = mix(col, earCol, cEar);
  col = mix(col, hornCol, cHorn);
  col = mix(col, bodyCol, cBody);
  col = mix(col, legNearCol, cNear);
  col = mix(col, hoofCol, cHoof);
  float dAll = min(min(min(dHindF, dForeF), min(dHindN, dForeN)), min(min(dTail, dEar), min(dHorn, dBody)));
  float aAll = max(max(max(cLF, cNear), max(cHoof, cTail)), max(max(cEar, cHorn), cBody));
  return vec4(inked(col, dAll), aAll);
}`,
});

/** A leafy twig entering from the right, its pointed leaves fanning along a bending stem. */
export const leafySprig = defineShape({
  name: 'leafy-sprig',
  about: 'A bending twig with eight pointed leaves along its stem, quivering when tugged.',
  params: { bend: 0.2, tremor: 0 },
  thin: '',
  glsl: `float sdSeg2(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}
vec4 leafAt(vec2 p, vec2 c, float ang, float L, float W, float tone) {
  vec2 q = rot2(-ang) * (p - c);
  float t = clamp(q.x / L, -1.0, 1.0);
  float hw = W * (1.0 - t * t);
  float d = max(abs(q.x) - L, (abs(q.y) - hw) * 0.8);
  vec3 col = mix(c1, c0, clamp(0.58 + 0.28 * tone + 0.14 * t, 0.0, 1.0));
  col = mix(col, c2, 0.14 + 0.16 * tone + 0.14 * smoothstep(0.1, 0.95, t));
  float vein = stroke(q.y, 0.012) * (1.0 - t * t);
  col = mix(col, c2, 0.45 * vein);
  return vec4(col, d);
}
vec4 shape(vec2 uv) {
  // The stem bends from its root at the right edge toward the tip on the left.
  float w = 1.0 - smoothstep(-0.65, 0.95, uv.x);
  vec2 p = uv - p_bend * vec2(0.020, -0.110) * w;
  p.y += 0.014 * p_tremor * w * sin(uv.x * 17.0 + 1.3);

  float dStem = min(min(sdSeg2(p, vec2(0.86, 0.10), vec2(0.56, 0.16), 0.062, 0.050),
    sdSeg2(p, vec2(0.56, 0.16), vec2(0.26, 0.10), 0.050, 0.038)),
    min(sdSeg2(p, vec2(0.26, 0.10), vec2(-0.04, 0.00), 0.038, 0.028),
    sdSeg2(p, vec2(-0.04, 0.00), vec2(-0.30, -0.14), 0.028, 0.018)));

  // Eight leaves fanned along the stem; larger, brighter ones toward the nibbled tip.
  vec4 acc = leafAt(p, vec2(0.72, 0.35), 1.95, 0.27, 0.125, 0.25);
  vec4 l2 = leafAt(p, vec2(0.616, -0.112), -1.82, 0.26, 0.120, 0.55);
  if (l2.w < acc.w) acc = l2;
  vec4 l3 = leafAt(p, vec2(0.475, 0.409), 1.48, 0.27, 0.125, 0.75);
  if (l3.w < acc.w) acc = l3;
  vec4 l4 = leafAt(p, vec2(0.338, -0.179), -1.50, 0.26, 0.120, 0.35);
  if (l4.w < acc.w) acc = l4;
  vec4 l5 = leafAt(p, vec2(0.187, 0.322), 1.32, 0.27, 0.125, 0.60);
  if (l5.w < acc.w) acc = l5;
  vec4 l6 = leafAt(p, vec2(0.024, -0.246), -1.40, 0.26, 0.120, 0.85);
  if (l6.w < acc.w) acc = l6;
  vec4 l7 = leafAt(p, vec2(-0.074, 0.187), 1.15, 0.26, 0.120, 0.45);
  if (l7.w < acc.w) acc = l7;
  vec4 l8 = leafAt(p, vec2(-0.527, -0.266), 3.65, 0.26, 0.125, 0.15);
  if (l8.w < acc.w) acc = l8;

  vec3 stemCol = mix(c1, c0, 0.35);
  stemCol = mix(stemCol, c2, 0.20 * (1.0 - smoothstep(-0.4, 0.5, uv.x)));
  float cStem = fillw(dStem, 0.12);
  float cLeaf = fillw(acc.w, 0.22);
  vec3 col = mix(stemCol, acc.rgb, cLeaf);
  float dAll = min(acc.w, dStem);
  return vec4(inked(col, dAll), max(cStem, cLeaf));
}`,
});
