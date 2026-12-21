// Brain shapes for the rhythmic brain pulse effect: a scalloped two-hemisphere brain icon with sulci folds, a small
// cerebellum and a brainstem, plus an outer halo that hugs the same silhouette and swells on each beat.
import { defineShape } from '../core/define.ts';

// Shared signed-distance description of the brain in uv coords (-1..1), shifted up so the silhouette is centred.
const BRAIN = `
float bEll(vec2 p, vec2 c, vec2 r) {
  vec2 q = (p - c) / r;
  return (length(q) - 1.0) * min(r.x, r.y);
}
float bSmin(float a, float b, float k) {
  float h = max(k - abs(a - b), 0.0) / k;
  return min(a, b) - 0.25 * k * h * h;
}
float bSmax(float a, float b, float k) {
  return -bSmin(-a, -b, k);
}
float bCap(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h) - r;
}
float brainLobe(vec2 p) {
  float d = bEll(p, vec2(-0.28, 0.12), vec2(0.40, 0.46));
  d = bSmin(d, bEll(p, vec2(0.28, 0.12), vec2(0.40, 0.46)), 0.09);
  d = bSmin(d, bEll(p, vec2(-0.16, 0.40), vec2(0.21, 0.19)), 0.08);
  d = bSmin(d, bEll(p, vec2(0.16, 0.40), vec2(0.21, 0.19)), 0.08);
  d = bSmin(d, bEll(p, vec2(-0.44, 0.30), vec2(0.19, 0.20)), 0.08);
  d = bSmin(d, bEll(p, vec2(0.44, 0.30), vec2(0.19, 0.20)), 0.08);
  d = bSmin(d, bEll(p, vec2(-0.56, 0.02), vec2(0.15, 0.18)), 0.07);
  d = bSmin(d, bEll(p, vec2(0.56, 0.02), vec2(0.15, 0.18)), 0.07);
  d = bSmin(d, bEll(p, vec2(-0.48, -0.16), vec2(0.17, 0.17)), 0.07);
  d = bSmin(d, bEll(p, vec2(0.48, -0.16), vec2(0.17, 0.17)), 0.07);
  // Small notch between the two top lobes.
  float notch = bEll(p, vec2(0.0, 0.63), vec2(0.06, 0.10));
  return bSmax(d, -notch, 0.035);
}
float brainCereb(vec2 p) {
  float d = bEll(p, vec2(-0.21, -0.34), vec2(0.235, 0.17));
  return bSmin(d, bEll(p, vec2(0.21, -0.34), vec2(0.235, 0.17)), 0.07);
}
float brainStem(vec2 p) {
  float d = bCap(p, vec2(0.0, -0.32), vec2(0.0, -0.51), 0.102);
  return bSmin(d, bCap(p, vec2(0.0, -0.51), vec2(0.012, -0.67), 0.086), 0.04);
}
float brainBase(vec2 p) {
  float d = bSmin(brainLobe(p), brainCereb(p), 0.055);
  return bSmin(d, brainStem(p), 0.045);
}
`;

export const brainBody = defineShape({
  name: 'brain-pulse-body',
  about:
    'A scalloped two-hemisphere brain icon with winding sulci folds, a cerebellum and stem. c0 primary gyri, ' +
    'c1 secondary folds and rim, c2 accent hot light; lit 0..1 brightens the whole brain in rhythm.',
  params: { lit: 1, folds: 1 },
  glsl: `${BRAIN}
vec4 shape(vec2 uv) {
  vec2 p = uv - vec2(0.0, 0.08);
  float dLobe = brainLobe(p);
  float dCereb = brainCereb(p);
  float dStem = brainStem(p);
  float d = brainBase(p);
  if (d > 0.13) return vec4(0.0);

  float fold = clamp(p_folds, 0.0, 1.6);
  float inLobe = 1.0 - smoothstep(-0.03, 0.03, dLobe);
  float inCereb = 1.0 - smoothstep(-0.03, 0.03, dCereb);

  // Winding sulci: warped noise contours become the grooves between the gyri.
  vec2 q = p * 3.3;
  vec2 w = vec2(vnoise(q + vec2(7.3, 2.1)), vnoise(q + vec2(-4.6, 9.2))) - 0.5;
  float r1 = abs(vnoise(q * 1.2 + w * 2.1) - 0.5) * 2.0;
  float r2 = abs(vnoise(q * 2.15 + w * 3.0 + 4.4) - 0.5) * 2.0;
  float gw = mix(0.10, 0.32, clamp((fold - 0.35) / 1.15, 0.0, 1.0));
  float g1 = 1.0 - smoothstep(gw * 0.55, gw, r1);
  float g2 = 1.0 - smoothstep(gw * 0.45, gw * 0.85, r2);
  float groove = max(g1, g2 * (0.35 + 0.35 * clamp(fold, 0.0, 1.5)));

  // Central fissure between the hemispheres, with a slight wobble.
  float fiss = abs(p.x - 0.012 * sin(p.y * 11.0 + 0.7));
  float fissure = 1.0 - smoothstep(0.015, 0.032, fiss);
  // Cerebellar folia: curved horizontal stripes.
  float st = abs(sin((p.y + 0.22 * p.x * p.x) * 42.0));
  float folia = 1.0 - smoothstep(0.22, 0.48, st);

  float g = max(groove * inLobe, fissure * inLobe * 0.9);
  g = max(g, folia * inCereb * 0.85);

  float lit = clamp(p_lit, 0.0, 1.0);
  float edgeRim = smoothstep(-0.16, -0.01, d);
  float centre = exp(-dot(p * vec2(1.15, 1.0), p * vec2(1.15, 1.0)) * 2.4);
  float hot = clamp(lit * (0.55 + 0.45 * centre), 0.0, 1.0);

  // Trough sits in the deep secondary shade; each beat lifts the gyri to primary and accent.
  vec3 col = mix(c1, c0, 0.16 + 0.84 * lit);
  col = mix(col, c2, hot * (0.5 + 0.36 * centre) * (1.0 - 0.5 * g));
  vec3 grooveCol = c1 * (0.58 + 0.14 * lit);
  col = mix(col, grooveCol, clamp(g * (0.55 + 0.32 * min(fold, 1.5)), 0.0, 0.92));
  col = mix(col, c1 * 0.82, edgeRim * 0.45);

  // Brainstem: darker shaft with a bright central ridge.
  float stemRegion = (1.0 - smoothstep(-0.03, 0.03, dStem)) * (1.0 - smoothstep(-0.48, -0.40, p.y));
  float stemRidge = (1.0 - smoothstep(0.012, 0.05, abs(p.x - 0.004))) * stemRegion;
  col = mix(col * 0.86, mix(c0, c2, hot * 0.5), stemRidge * 0.55);

  float body = fillw(d, 0.16);
  float soft = EDGE * 0.42 * halo(max(d, 0.0), 0.11) * (0.35 + 0.65 * lit);
  float a = max(body, soft);
  return vec4(inked(col, d * 1.2), a);
}`,
});

export const brainHalo = defineShape({
  name: 'brain-pulse-halo',
  about:
    'A glowing outline that follows the brain silhouette at a gap and swells outward on each beat. c0 accent at ' +
    'rest, c1 core at the peak; gap and width are animated from the effect.',
  params: { lit: 1, gap: 0.06, width: 0.03 },
  glsl: `${BRAIN}
vec4 shape(vec2 uv) {
  vec2 p = uv - vec2(0.0, 0.08);
  float line = brainBase(p) - p_gap;
  float lit = clamp(p_lit, 0.0, 1.0);
  float w = max(p_width, 0.004);
  float cov = stroke(line, w);
  float bloom = EDGE * 0.5 * halo(abs(line), w * 3.2 + 0.08) * (0.4 + 0.6 * lit);
  float a = max(cov, bloom);
  // Keep a margin inside the quad so the halo fades before the cell edge.
  a *= 1.0 - smoothstep(0.86, 0.97, max(abs(uv.x), abs(uv.y)));
  vec3 col = mix(c0, c1, clamp(0.2 + 0.8 * lit, 0.0, 1.0));
  return vec4(col, a);
}`,
});
