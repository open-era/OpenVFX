// Shape for trail.dashed-bird-trail: a bold stylized flying bird with two sweeping flapping wings and a forked tail.
import { defineShape } from '../core/define.ts';

/**
 * Stylized flying bird seen in three-quarter profile, facing +x, with a compact torso, rounded head, pointed beak,
 * forked swallow tail and two broad sickle wings that rise and fall with the wingbeat.
 * c0 is the main plumage and near wing, c1 the shaded far wing, tail and wing tips, c2 the sunlit chest, beak and
 * leading edge.
 */
export const dashedBird = defineShape({
  name: 'dashed-bird',
  about:
    'A bold flying bird facing +x with a rounded head, pointed beak, forked tail and two sweeping flapping wings. ' +
    'c0 is the body and near wing, c1 the far wing, tail and tips, c2 the chest, beak and leading edge.',
  params: {
    /** Wingbeat phase in -1..1: positive lifts the wings high, negative sweeps them down. */
    flap: 0.35,
  },
  thin: '',
  glsl: `
float dbSeg(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}

float dbBlend(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

vec4 shape(vec2 uv) {
  float f = clamp(p_flap, -1.0, 1.0);
  float minR = max(0.026, PIXEL * 0.62);
  vec2 q = uv;

  // ---- Torso, rounded head, pointed beak and forked swallow tail.
  vec2 b0 = vec2(-0.30, -0.02);
  vec2 b1 = vec2(0.24, 0.03);
  float dTorso = dbSeg(q, b0, b1, max(0.10, minR), max(0.145, minR));
  float dHead = length(q - vec2(0.40, 0.09)) - max(0.115, minR);
  float dBeak = dbSeg(q, vec2(0.47, 0.085), vec2(0.76, 0.045), max(0.050, minR), max(0.014, minR * 0.6));
  float dTailA = dbSeg(q, vec2(-0.27, 0.0), vec2(-0.74, 0.19), max(0.060, minR), max(0.018, minR * 0.6));
  float dTailB = dbSeg(q, vec2(-0.27, -0.04), vec2(-0.70, -0.20), max(0.055, minR), max(0.016, minR * 0.6));
  float dBody = dbBlend(dTorso, dHead, 0.06);
  dBody = dbBlend(dBody, dBeak, 0.025);
  dBody = dbBlend(dBody, min(dTailA, dTailB), 0.045);

  // ---- Near wing: a broad sickle sweeping back and up or down with the wingbeat.
  vec2 n0 = vec2(0.06, 0.03);
  vec2 n1 = n0 + vec2(0.10 - 0.05 * abs(f), 0.30 * f + 0.06);
  vec2 n2 = n1 + vec2(-0.56 - 0.06 * (1.0 - abs(f)), 0.28 * f + 0.10);
  float dNwIn = dbSeg(q, n0, n1, max(0.135, minR), max(0.105, minR));
  float dNwOut = dbSeg(q, n1, n2, max(0.105, minR), max(0.026, minR * 0.72));
  float dNwWeb = dbSeg(q, n0 + vec2(-0.20, -0.01), mix(n0, n1, 0.55) + vec2(-0.12, 0.0), max(0.10, minR), max(0.082, minR));
  float dNearWing = dbBlend(dbBlend(dNwIn, dNwOut, 0.055), dNwWeb, 0.05);

  // ---- Far wing: offset forward and higher for a clear three-quarter silhouette.
  vec2 f0 = vec2(0.17, 0.08);
  vec2 f1 = f0 + vec2(0.15, 0.20 + 0.26 * f);
  vec2 f2 = f1 + vec2(-0.44, 0.14 + 0.25 * f);
  float dFwIn = dbSeg(q, f0, f1, max(0.10, minR), max(0.078, minR));
  float dFwOut = dbSeg(q, f1, f2, max(0.078, minR), max(0.02, minR * 0.66));
  float dFarWing = dbBlend(dFwIn, dFwOut, 0.05);

  float dFront = dbBlend(dBody, dNearWing, 0.04);
  float dAll = min(dFront, dFarWing);

  // ---- Plumage shading across the three layer colours.
  float frontMask = smoothstep(-0.025, 0.025, dFarWing - dFront);
  float tailMask = 1.0 - smoothstep(-0.62, -0.28, q.x);
  float tipMask = smoothstep(0.46, 0.90, length(q - n0));
  float bellyMask = (1.0 - smoothstep(-0.12, 0.03, q.y)) * (1.0 - smoothstep(-0.10, 0.22, q.x));
  vec3 bodyCol = mix(c0, c1, clamp(tailMask * 0.52 + tipMask * 0.46 + bellyMask * 0.2, 0.0, 0.72));
  float chest = smoothstep(0.08, 0.48, q.x) * smoothstep(-0.06, 0.20, q.y);
  float wingEdge = exp(-pow(length(q - mix(n0, n1, 0.58)) / 0.22, 2.0));
  float farEdge = exp(-pow(length(q - f1) / 0.2, 2.0)) * (1.0 - frontMask);
  bodyCol = mix(bodyCol, c2, clamp(chest * 0.78 + wingEdge * 0.45, 0.0, 0.86));
  vec3 farCol = mix(c1, c0, 0.24);
  farCol = mix(farCol, c2, clamp(farEdge * 0.32, 0.0, 0.4));
  vec3 col = mix(farCol, bodyCol, frontMask);

  float aFill = fill(dAll);
  float aGlow = EDGE * 0.26 * halo(max(dAll, 0.0), 0.11);
  float a = max(aFill, aGlow);
  vec3 glowCol = mix(c0, c2, 0.55);
  vec3 rgb = mix(glowCol, inked(col, dAll), aFill / max(a, 1e-4));
  return vec4(rgb, a);
}
`,
});
