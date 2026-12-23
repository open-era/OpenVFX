// Shape for nature.bird-sky-trails: a bold, unmistakable stylized flying bird with wide flapping gull/swallow wings.
import { defineShape } from '../core/define.ts';

/**
 * Stylized flying bird seen in three-quarter sky profile flying along +x, with a sleek streamlined body,
 * pointed beak, forked swallowtail and bold sweeping two-segment flapping wings.
 * c0 is the main plumage and near wing, c1 the shaded far wing, wingtips and tail, c2 the sunlit leading edge and chest.
 */
export const skyBird = defineShape({
  name: 'sky-bird',
  about:
    'A bold stylized flying bird with wide flapping arched wings, pointed beak and forked swallowtail. ' +
    'c0 is main body and near wing, c1 shaded far wing, wingtips and tail, c2 sunlit leading wing edge and breast.',
  params: {
    /** Wingbeat phase in -1..1: positive arches wings high upward, negative sweeps them strongly downward. */
    flap: 0.5,
    /** Lagged wingtip phase in -1..1 for supple outer-wing bend during each stroke. */
    flapLag: 0.2,
    /** Subtle perspective banking foreshortening (0.75..1.0). */
    bank: 1,
  },
  thin: '',
  glsl: `
float sbSeg(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}

float sbSmin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

vec4 shape(vec2 uv) {
  float minR = max(0.026, PIXEL * 0.62);
  float f = clamp(p_flap, -1.0, 1.0);
  float fl = clamp(p_flapLag, -1.0, 1.0);
  float bank = clamp(p_bank, 0.72, 1.0);

  // Subtle wingbeat heave: body dips slightly on upstroke and lifts on power downstroke.
  vec2 q = uv - vec2(0.0, -f * 0.055);

  // ---- 1. Streamlined bird torso, distinct head, sharp beak (+x) and crisp forked swallowtail (-x).
  float dTorso = sbSeg(q, vec2(-0.34, -0.02), vec2(0.28, 0.04), max(0.056, minR), max(0.118, minR));
  float dHead = length(q - vec2(0.45, 0.11)) - max(0.098, minR);
  float dBeak = sbSeg(q, vec2(0.51, 0.115), vec2(0.77, 0.075), max(0.046, minR * 0.8), max(0.015, minR * 0.5));
  float dTailTop = sbSeg(q, vec2(-0.30, 0.0), vec2(-0.80, 0.17), max(0.052, minR), max(0.020, minR * 0.65));
  float dTailBot = sbSeg(q, vec2(-0.30, -0.03), vec2(-0.74, -0.20), max(0.048, minR), max(0.018, minR * 0.65));

  float dBody = sbSmin(dTorso, dHead, 0.055);
  dBody = sbSmin(dBody, dBeak, 0.025);
  dBody = sbSmin(dBody, min(dTailTop, dTailBot), 0.042);

  // ---- 2. Wide, bold sweeping near wing (foreground): classic arched gull/swallow silhouette.
  vec2 nShoulder = vec2(0.08, 0.04);
  vec2 nWrist = nShoulder + vec2(0.13 - abs(f) * 0.09, f * 0.48 * bank + 0.04);
  vec2 nTip = nWrist + vec2(-0.62 - (1.0 - abs(fl)) * 0.08, fl * 0.42 * bank + 0.04);
  float dNearInner = sbSeg(q, nShoulder, nWrist, max(0.118, minR), max(0.098, minR));
  float dNearOuter = sbSeg(q, nWrist, nTip, max(0.095, minR), max(0.024, minR * 0.72));
  vec2 nMid = mix(nShoulder, nWrist, 0.52) + vec2(-0.16, -0.05 * sign(f + 0.001));
  float dNearWeb = sbSeg(q, nShoulder + vec2(-0.18, 0.0), nMid, max(0.082, minR), max(0.070, minR));
  float dNearWing = sbSmin(sbSmin(dNearInner, dNearOuter, 0.055), dNearWeb, 0.052);

  // ---- 3. Sweeping far wing (behind and higher/forward for instant 3/4 sky-bird depth).
  vec2 fShoulder = vec2(0.18, 0.10);
  vec2 fWrist = fShoulder + vec2(0.16 - abs(f) * 0.06, (0.28 + f * 0.34) * bank);
  vec2 fTip = fWrist + vec2(-0.48, (0.18 + fl * 0.32) * bank);
  float dFarInner = sbSeg(q, fShoulder, fWrist, max(0.092, minR), max(0.078, minR));
  float dFarOuter = sbSeg(q, fWrist, fTip, max(0.076, minR), max(0.022, minR * 0.68));
  float dFarWing = sbSmin(dFarInner, dFarOuter, 0.048);

  float dFront = sbSmin(dBody, dNearWing, 0.036);
  float dAll = min(dFront, dFarWing);

  // ---- 4. High-contrast plumage shading across c0 (primary), c1 (secondary), c2 (accent).
  float isFront = smoothstep(-0.025, 0.025, dFarWing - dFront);
  float tipShade = smoothstep(0.24, 0.80, length(q - nShoulder)) * (1.0 - smoothstep(-0.58, 0.26, q.x));
  float tailShade = (1.0 - smoothstep(-0.68, -0.22, q.x));
  float bellyShade = (1.0 - smoothstep(-0.15, 0.03, q.y)) * (1.0 - smoothstep(-0.16, 0.28, q.x));

  // Crisp sunlit breast, crown, beak and front wing leading edge in c2 so the bird stands out ahead of its trail.
  float chestLight = smoothstep(0.06, 0.56, q.x) * smoothstep(-0.08, 0.22, q.y);
  float wingEdge = exp(-pow(length(q - mix(nShoulder, nWrist, 0.62)) / 0.28, 2.0));
  float farEdge = exp(-pow(length(q - fWrist) / 0.24, 2.0)) * (1.0 - isFront);

  vec3 frontCol = mix(c0, c1, clamp(tipShade * 0.8 + tailShade * 0.82 + bellyShade * 0.42, 0.0, 0.9));
  frontCol = mix(frontCol, c2, clamp(chestLight * 0.82 + wingEdge * 0.62, 0.0, 0.9));

  vec3 farCol = mix(c1, c0, 0.14);
  farCol = mix(farCol, c2, clamp(farEdge * 0.38, 0.0, 0.45));

  vec3 col = mix(farCol, frontCol, isFront);

  float aFill = fill(dAll);
  float aGlow = EDGE * 0.44 * halo(max(dAll, 0.0), 0.14);
  float a = max(aFill, aGlow);
  vec3 glowRgb = mix(c0, c2, 0.62);
  vec3 rgb = mix(glowRgb, inked(col, dAll), aFill / max(a, 1e-4));
  return vec4(rgb, a);
}`,
});
