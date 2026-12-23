// Shapes for arcane.raised-hands-sparks: two stylized raised open hands and an unfolding radiant spark blossom.
import { defineShape } from '../core/define.ts';

/**
 * A stylized open hand raised upward with palm facing forward/upward and fingers fanned skyward.
 * `flip` 0 draws the left hand (thumb on +x toward centre), `flip` 1 mirrors it for the right hand.
 * c0: main hand body, c1: top bloom-lit rim & cuff accent, c2: sleeve/wrist cuff.
 */
export const raisedHand = defineShape({
  name: 'raised-hand',
  about: 'A stylized open hand raised upward with fanned fingers: c0 hand, c1 bloom-lit fingertips and rim, c2 cuff.',
  params: { flip: 0, spread: 1, lift: 1, glowAmt: 1 },
  thin: '',
  glsl: `float rhSeg(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - r;
}
float rhSmin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
vec4 shape(vec2 uv) {
  vec2 p = vec2(p_flip > 0.5 ? -uv.x : uv.x, uv.y);
  float sp = clamp(p_spread, 0.4, 1.6);
  float lf = clamp(p_lift, 0.3, 1.6);

  // Forearm and wrist rising from below, kept comfortably inside uv [-1, 1] so the quad never clips.
  float arm = rhSeg(p, vec2(-0.14, -0.70), vec2(-0.06, -0.32), 0.135);
  // Cupped open palm.
  vec2 pq = abs(p - vec2(-0.02, -0.07)) - vec2(0.19, 0.155);
  float palm = length(max(pq, 0.0)) + min(max(pq.x, pq.y), 0.0) - 0.115;
  float base = rhSmin(arm, palm, 0.065);

  // Four upward-fanned fingers (pinky on -x to index on +x).
  float rF = max(0.068, PIXEL * 0.95);
  float dFingers = 1e3;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    float bx = mix(-0.22, 0.17, fi / 3.0);
    float by = 0.08 + 0.08 * sin(3.14159265 * (fi + 0.4) / 3.8);
    float fan = (fi - 1.45) * 0.095 * sp;
    float len = (0.33 + 0.105 * sin(3.14159265 * (fi + 0.5) / 4.0)) * (0.88 + 0.12 * lf);
    vec2 a = vec2(bx, by);
    vec2 b = vec2(bx + fan * 1.42, by + len);
    dFingers = min(dFingers, rhSeg(p, a, b, rF));
  }

  // Thumb angled inward (+x) toward the blooming sparks between the palms.
  vec2 tA = vec2(0.16, -0.13);
  vec2 tB = vec2(0.47 + 0.075 * sp, 0.11 + 0.08 * lf);
  float thumb = rhSeg(p, tA, tB, max(0.074, PIXEL * 1.0));

  float d = rhSmin(base, min(dFingers, thumb), 0.044);

  // Colour zones: c2 sleeve below cuff, c0 hand body, c1 bloom-lit fingertips and cuff trim.
  float cuffMask = (1.0 - smoothstep(-0.49, -0.43, p.y));
  float cuffTrim = (1.0 - smoothstep(0.0, 0.054, abs(p.y + 0.46)));
  float tipLight = smoothstep(-0.16, 0.46, p.y) * 0.72 + smoothstep(0.16, 0.46, p.x) * 0.25;
  float palmGlow = (1.0 - smoothstep(0.02, 0.38, length(p - vec2(0.04, 0.04)))) * 0.48;
  vec3 handCol = mix(c0, c1, clamp(tipLight + palmGlow, 0.0, 0.88));
  vec3 col = mix(handCol, c2, cuffMask);
  col = mix(col, c1, cuffTrim * 0.85);

  float bodyA = fillw(d, 0.17);
  float topGlow = EDGE * 0.44 * p_glowAmt * smoothstep(-0.22, 0.36, p.y) * halo(max(d, 0.0), 0.16);
  float a = max(bodyA, topGlow);
  return vec4(inked(col, d), a);
}`,
});

/**
 * An unfolding multi-petal flower of sparks: pointed radiant petals open outward while detached spark buds
 * bloom beyond each petal tip, with interleaved inner star rays and a hot luminous heart.
 * c0: primary petal body, c1: accent star rays and outer blooming spark buds, c2: hot luminous bloom heart.
 */
export const sparkBloom = defineShape({
  name: 'spark-bloom',
  about: 'A radiant multi-petal spark blossom with interleaved star rays and blooming outer spark buds.',
  params: { open: 1, petals: 7, twist: 0.28, budDist: 0.85, glowAmt: 1 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float op = clamp(p_open, 0.0, 1.25);
  if (op <= 0.01) return vec4(0.0);

  float r = length(uv);
  float a = atan(uv.y, uv.x);
  float n = clamp(floor(p_petals + 0.5), 3.0, 12.0);
  float sec = 6.283185307 / n;

  // Primary blooming spark petals folded into a local petal frame (kept comfortably inside uv [-1, 1]).
  float a1 = a - p_twist * 0.42 * r;
  float idx1 = floor(a1 / sec + 0.5);
  float ca1 = a1 - idx1 * sec;
  vec2 lp1 = vec2(cos(ca1), sin(ca1)) * r;
  float tip1 = 0.49 * op;
  float base1 = 0.06 * op;
  float t1 = clamp((lp1.x - base1) / max(tip1 - base1, 0.01), 0.0, 1.0);
  float w1 = (0.018 + 0.092 * sin(3.14159265 * pow(t1, 0.68))) * op * (1.0 - 0.45 * t1);
  float dPetal = length(lp1 - vec2(clamp(lp1.x, base1, tip1), 0.0)) - w1;

  // Detached diamond spark buds blooming outward past each petal tip as the blossom opens.
  float budR = clamp(p_budDist, 0.28, 0.66) * op;
  vec2 bp = lp1 - vec2(budR, 0.0);
  float budSz = max(0.050 * op, PIXEL * 1.1);
  float dBud = (abs(bp.x) * 0.68 + abs(bp.y) * 1.25) - budSz;

  // Interleaved sharp star rays between petals.
  float a2 = a + sec * 0.5 + p_twist * 0.25 * r;
  float idx2 = floor(a2 / sec + 0.5);
  float ca2 = a2 - idx2 * sec;
  vec2 lp2 = vec2(cos(ca2), sin(ca2)) * r;
  float tip2 = 0.56 * op;
  float base2 = 0.045 * op;
  float t2 = clamp((lp2.x - base2) / max(tip2 - base2, 0.01), 0.0, 1.0);
  float w2 = (0.013 + 0.042 * (1.0 - t2)) * op;
  float dRay = length(lp2 - vec2(clamp(lp2.x, base2, tip2), 0.0)) - w2;

  // Center luminous heart.
  float dCore = r - 0.135 * op;

  float dMain = min(min(dPetal, dRay), dCore);
  float dAll = min(dMain, dBud);

  // Colouring: petals c2 -> c0 -> c1, rays c2 -> c1, outer spark buds bright c1/c2.
  vec3 petalCol = mix(c0, c1, smoothstep(0.35, 0.92, t1));
  petalCol = mix(c2, petalCol, smoothstep(0.06, 0.32, t1));
  vec3 rayCol = mix(c2, c1, smoothstep(0.14, 0.68, t2));
  vec3 budCol = mix(c2, c1, smoothstep(0.0, budSz, length(bp)));

  vec3 col = petalCol;
  if (dRay < dPetal) col = rayCol;
  if (dBud < dMain) col = budCol;
  col = mix(col, c2, smoothstep(0.15 * op, 0.03 * op, r));

  float bodyA = fillw(dAll, 0.12);
  float edgeFade = (1.0 - smoothstep(0.78, 0.98, r));
  float softHalo = EDGE * 0.54 * p_glowAmt * edgeFade * halo(max(dAll, 0.0), 0.16 * op + 0.02);
  float alpha = max(bodyA, softHalo);
  return vec4(inked(col, dAll), alpha);
}`,
});
