// Shapes for energy.hand-spark-flash: a snapping stylized hand and a sharp fingertip spark flash.
import { defineShape } from '../core/define.ts';

/**
 * A stylized hand angled up-right in a quick snapping/casting pose, palm facing the viewer.
 * c0: main hand body, c1: flash-lit fingertips, palm rim and cuff trim, c2: wrist sleeve cuff.
 */
export const snapHand = defineShape({
  name: 'snap-hand',
  about: 'A stylized snapping hand angled up-right: c0 hand body, c1 flash-lit fingers and cuff trim, c2 sleeve cuff.',
  params: { open: 0.6, lit: 0.8, glowAmt: 1 },
  thin: '',
  glsl: `float shSeg(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - r;
}
float shSmin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
vec4 shape(vec2 uv) {
  // Local hand frame: +y points up-right toward the flash, +x points down-right toward the thumb.
  vec2 uDir = vec2(0.587785, 0.809017);
  vec2 rDir = vec2(0.809017, -0.587785);
  vec2 q = vec2(dot(uv, rDir), dot(uv, uDir));

  float op = clamp(p_open, 0.0, 1.2);
  float lit = clamp(p_lit, 0.0, 1.2);

  // Forearm and wrist rising from lower-left, kept strictly inside uv [-1, 1].
  float arm = shSeg(q, vec2(-0.04, -0.74), vec2(-0.02, -0.34), 0.132);
  // Rounded palm.
  vec2 pq = abs(q - vec2(-0.01, -0.10)) - vec2(0.185, 0.155);
  float palm = length(max(pq, 0.0)) + min(max(pq.x, pq.y), 0.0) - 0.11;
  float base = shSmin(arm, palm, 0.06);

  // Four fingers with natural staggered lengths (pinky -> ring -> middle -> index) fanning as the snap releases.
  float rF = max(0.060, PIXEL * 0.95);
  float dFingers = 1e3;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    float bx = mix(-0.22, 0.17, fi / 3.0);
    float by = 0.06 + 0.06 * sin(3.14159265 * (fi + 0.35) / 3.6);
    float fan = (fi - 1.55) * (0.048 + 0.068 * op);
    float len = (0.26 + 0.145 * sin(3.14159265 * (fi + 0.35) / 3.7)) * (0.9 + 0.1 * op);
    vec2 a = vec2(bx, by);
    vec2 b = vec2(bx + fan * 1.42, by + len);
    dFingers = min(dFingers, shSeg(q, a, b, rF));
  }

  // Thumb angled lower-outward on the +x side so the silhouette reads unmistakably as a hand.
  vec2 tA = vec2(0.17, -0.17);
  vec2 tB = vec2(0.43 + 0.09 * op, 0.05 + 0.07 * op);
  float thumb = shSeg(q, tA, tB, max(0.070, PIXEL * 1.0));

  float d = shSmin(base, min(dFingers, thumb), 0.042);

  // Colour zones: c2 sleeve below cuff, c0 hand body, c1 flash-lit fingertips and cuff trim.
  float cuffMask = (1.0 - smoothstep(-0.50, -0.44, q.y));
  float cuffTrim = (1.0 - smoothstep(0.0, 0.052, abs(q.y + 0.47)));
  float tipLight = smoothstep(-0.12, 0.48, q.y) * (0.52 + 0.38 * lit);
  float snapRim = (1.0 - smoothstep(0.02, 0.44, length(q - vec2(0.22, 0.30)))) * (0.48 + 0.45 * lit);
  vec3 handCol = mix(c0, c1, clamp(tipLight + snapRim, 0.0, 0.92));
  vec3 col = mix(handCol, c2, cuffMask);
  col = mix(col, c1, cuffTrim * 0.85);

  float bodyA = fillw(d, 0.16);
  float rimGlow = EDGE * 0.45 * p_glowAmt * lit * smoothstep(-0.2, 0.42, q.y) * halo(max(d, 0.0), 0.16);
  float a = max(bodyA, rimGlow);
  return vec4(inked(col, d), a);
}`,
});

/**
 * A crisp, brief starburst spark flash with long, needle-sharp primary flare rays, interleaved secondary accent
 * spikes and a tight blazing diamond core.
 * c0: primary flare rays, c1: secondary interleaved spikes, c2: blazing diamond core.
 */
export const sparkFlash = defineShape({
  name: 'spark-flash',
  about: 'A sharp starburst spark flash with long primary flare needles, secondary accent spikes and a tight bright core.',
  params: { open: 1, rays: 6, sharp: 0.78, glowAmt: 1 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float op = clamp(p_open, 0.0, 1.25);
  if (op <= 0.01) return vec4(0.0);

  float r = length(uv);
  float a = atan(uv.y, uv.x);
  float n = clamp(floor(p_rays + 0.5), 4.0, 10.0);
  float sec = 6.283185307 / n;

  // Primary needle-sharp flare rays folded cleanly into a local ray frame (smooth Euclidean SDF).
  float idx1 = floor(a / sec + 0.5);
  float ca1 = a - idx1 * sec;
  vec2 lp1 = vec2(cos(ca1), sin(ca1)) * r;
  float jitter1 = 0.82 + 0.18 * hash21(vec2(mod(idx1 + 16.0, n), floor(SEED * 73.0)));
  // Prominent opposing glint axes so the flash reads as a razor-sharp spark glint, not a round blob.
  float axisBoost = (mod(abs(idx1), max(1.0, floor(n * 0.5))) < 0.5) ? 1.18 : 0.86;
  float tip1 = min(0.92, 0.82 * jitter1 * axisBoost) * op;
  float t1 = clamp(lp1.x / max(tip1, 0.01), 0.0, 1.0);
  float w1 = max((0.125 * (1.0 - 0.30 * p_sharp)) * pow(1.0 - t1, 1.35) * op, PIXEL * 0.9 * (1.0 - t1 * 0.6));
  float dPrimary = length(lp1 - vec2(clamp(lp1.x, 0.0, tip1), 0.0)) - w1;

  // Interleaved shorter secondary accent spikes between primary rays.
  float a2 = a + sec * 0.5;
  float idx2 = floor(a2 / sec + 0.5);
  float ca2 = a2 - idx2 * sec;
  vec2 lp2 = vec2(cos(ca2), sin(ca2)) * r;
  float tip2 = 0.62 * op;
  float t2 = clamp(lp2.x / max(tip2, 0.01), 0.0, 1.0);
  float w2 = max(0.088 * pow(1.0 - t2, 1.30) * op, PIXEL * 0.85 * (1.0 - t2 * 0.5));
  float dSec = length(lp2 - vec2(clamp(lp2.x, 0.0, tip2), 0.0)) - w2;

  // Tight hot 4-point star-diamond core at the flash centre.
  float coreR = 0.21 * op;
  float dCore = mix(r, (abs(uv.x) + abs(uv.y)) * 0.78, 0.58) - coreR;

  float dRays = min(dPrimary, dSec);
  float dAll = min(dRays, dCore);

  // Distinct colour regions so primary, accent and core all read cleanly in every theme.
  vec3 col = c0;
  float secMask = (1.0 - smoothstep(-0.025, 0.025, dSec - dPrimary));
  col = mix(col, c1, secMask * 0.92);
  float coreMask = (1.0 - smoothstep(-0.025, 0.032, dCore));
  col = mix(col, c2, coreMask);

  float bodyA = fillw(dAll, 0.13);
  float glowA = EDGE * 0.64 * p_glowAmt * halo(max(dAll, 0.0), 0.22 * op + 0.025);
  float aOut = max(bodyA, glowA);
  // Keep toon ink crisp around tapered ray tips instead of filling thin spikes solid ink.
  float inkD = dAll * mix(1.15, 2.35, smoothstep(0.18, 0.68, r));
  return vec4(inked(col, inkD), aOut);
}`,
});
