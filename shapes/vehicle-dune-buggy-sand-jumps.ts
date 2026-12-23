// Sculpted dune crest lip shape: a smooth wind-carved sand ridge whose windward crest takes rounded knobbly tyre
// tread impressions while its lip peels upward into a curling wave of loose sand.
import { defineShape } from '../core/define.ts';

export const duneCrestLip = defineShape({
  name: 'dune-crest-lip',
  about: 'A wind-carved dune crest ridge bitten by knobbly tyres, peeling a curling sand lip upward. c0 sunlit windward sand, c1 lee slope shadow and tread grooves, c2 sunlit crest highlight.',
  params: {
    /** Crest height as a share of the quad half-size. */
    height: 0.68,
    /** How far the sand wave curls off the crest lip, 0..1. */
    curl: 0.85,
    /** Depth of the rounded knobbly lug scallops bitten into the crest ramp, 0..1. */
    bite: 0.75,
    /** Number of knobbly lug impressions across the approach ramp. */
    lugs: 4,
    /** Phase slide of the lug impressions along the ramp, 0..1. */
    slide: 0,
    /** Thickness multiplier of the peeling curl tongue. */
    width: 1,
    /** Soft sunlit rim glow on soft-edged themes. */
    bloom: 0.55,
  },
  glsl: `float sminLip(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
float smaxLip(float a, float b, float k) {
  return -sminLip(-a, -b, k);
}
vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y;
  float cx = 0.06 + 0.10 * p_curl;
  float dx = x - cx;
  // Asymmetric wind-carved dune silhouette: gentle windward ramp on the left, steeper lee slip face on the right.
  float w = mix(0.62, 0.36, smoothstep(-0.24, 0.24, dx));
  float t = dx / max(w, 1e-4);
  float mound = p_height * exp(-t * t * 1.45);
  float base = -0.48 + 0.14 * x * x;

  // Gentle rounded knobbly tread scoops along the windward crest face (smooth scallops, never sharp spikes).
  float rampMask = smoothstep(-0.62, -0.24, x) * (1.0 - smoothstep(cx - 0.08, cx + 0.06, x));
  float lugPhase = (x - p_slide * 0.45) * max(p_lugs, 1.0) * 7.5;
  float lug = 0.5 + 0.5 * cos(lugPhase);
  float biteCut = p_bite * 0.036 * rampMask * lug;

  float topY = base + mound - biteCut;
  float dTop = (y - topY) * 0.8;
  float dBot = base - y;
  float dEnds = abs(x + 0.04) - 0.80;
  float dMound = smaxLip(smaxLip(dTop, dBot, 0.08), dEnds, 0.10);

  // Peeling sand-wave lip curling up and forward off the crest peak (exact branch-cut-free circular arc SDF).
  vec2 cc = vec2(cx + 0.24, base + p_height + 0.04);
  float rc = 0.30 + 0.10 * p_curl;
  vec2 rel = uv - cc;
  float aStart = 2.86;
  float aEnd = aStart - 1.75 * clamp(p_curl, 0.12, 1.0);
  float aMid = 0.5 * (aStart + aEnd);
  float aHalf = 0.5 * (aStart - aEnd);
  vec2 pArc = rot2(-aMid) * rel;
  vec2 qArc = vec2(pArc.x, abs(pArc.y));
  vec2 sc = vec2(cos(aHalf), sin(aHalf));
  float dArc = (sc.x * qArc.y > sc.y * qArc.x)
    ? length(qArc - rc * sc)
    : abs(length(qArc) - rc);
  float arcT = clamp((aHalf - atan(pArc.y, pArc.x)) / max(2.0 * aHalf, 1e-4), 0.0, 1.0);
  float lipThick = mix(0.125, 0.026, arcT) * max(p_width, 0.25) * clamp(p_height * 1.4, 0.0, 1.0);
  float dLip = dArc - lipThick;

  float d = sminLip(dMound, dLip, 0.10);
  float edgeFade = 1.0 - smoothstep(0.86, 0.98, max(abs(x), abs(y)));
  // Keep edge crisp even on soft themes so the dune silhouette reads as solid sand, not a fuzzy grey halo.
  float bodyA = fillw(d, 0.35) * edgeFade;
  float glowA = EDGE * p_bloom * 0.32 * halo(max(d, 0.0), 0.14) * smoothstep(-0.35, 0.1, y - base) * edgeFade;
  float a = max(bodyA, glowA);

  // Subtle wind-ripple sand texture; wrapped small coordinates keep hash precision stable across GPUs.
  float grain = fbm(uv * 4.0 + vec2(p_slide * 1.2, SEED * 2.0));
  // Sunlit windward face in c0, shaded lee slip face and tread impressions in c1.
  float leeShade = smoothstep(cx - 0.04, cx + 0.16, x);
  float baseShade = (1.0 - smoothstep(-0.05, 0.28, y - base)) * 0.55;
  float lugShade = clamp(rampMask * lug * p_bite * 0.55, 0.0, 1.0);
  float shadowMix = clamp(max(max(leeShade * 0.82, baseShade), lugShade), 0.0, 1.0);
  vec3 sand = mix(c0, c1, shadowMix);
  sand *= 0.92 + 0.18 * grain;

  // Warm sunlit crest highlight ONLY along the upper windward crest edge and curling lip tip (never the bottom base).
  float topEdge = smoothstep(-0.10, 0.0, dTop) * (1.0 - smoothstep(-0.02, 0.06, dTop)) * smoothstep(cx + 0.14, cx - 0.12, x);
  float curlTip = (1.0 - smoothstep(-0.02, 0.10, dLip)) * smoothstep(0.15, 0.85, arcT);
  vec3 lit = mix(sand, c2, clamp(max(topEdge * 0.72, curlTip * 0.65), 0.0, 1.0));
  // Tint any soft outer glow with primary sand colour c0 instead of pale c2 so it never forms a grey outline.
  vec3 col = mix(c0, inked(lit, d), clamp(bodyA / max(a, 1e-4), 0.0, 1.0));
  return vec4(col, a);
}`,
});
