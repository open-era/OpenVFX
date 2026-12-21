// Shapes for a character shadow drawn in three tones blended by an ordered dither: the cast figure silhouette with
// its stippled penumbra fringe, and the dark dithered contact pool at the feet.
import { defineShape } from '../core/define.ts';

/**
 * A long cast figure shadow lying on the floor. `mode` 0 draws the body silhouette in three tones: feet and lower
 * legs c0 (deep umbra), torso and arms c1 (mid tone), head and outer skin c2 (lightest), with the transitions
 * between tones blended by a 4x4 ordered dither of `grain`-unit cells spread by `blend`. `mode` 1 draws only the
 * dithered penumbra fringe outside the silhouette in c2, stippling denser next to the body. `keep` 1 leaves the
 * shadow whole; lowering it dissolves the cells away in the dither order until nothing is left. The quad is the
 * half-length and half-width of the shadow in effect units; the character's feet sit at uv.x = -0.735.
 */
export const threeToneShadow = defineShape({
  name: 'three-tone-shadow',
  about: 'A cast figure shadow in three dithered tones (c0 deep umbra, c1 mid, c2 light), with a stippled penumbra fringe.',
  params: { mode: 0, fringe: 0.1, grain: 0.11, blend: 0.11, keep: 1 },
  glsl: `// Tapered capsule from a (radius ra) to b (radius rb): negative inside.
float ttSeg(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}
// The cast figure: a standing character, one hand on the hip and the other arm stretched out, feet apart.
float ttBody(vec2 p, float L, float W) {
  float d = 1e6;
  // Legs with a clear gap between them.
  vec2 hipA = vec2(-0.12 * L, -0.15 * W), hipB = vec2(-0.12 * L, 0.15 * W);
  vec2 kneeA = vec2(-0.42 * L, -0.27 * W), kneeB = vec2(-0.42 * L, 0.27 * W);
  vec2 footA = vec2(-0.68 * L, -0.34 * W), footB = vec2(-0.68 * L, 0.34 * W);
  vec2 toeA = vec2(-0.735 * L, -0.36 * W), toeB = vec2(-0.735 * L, 0.36 * W);
  d = min(d, ttSeg(p, hipA, kneeA, 0.11 * W, 0.08 * W));
  d = min(d, ttSeg(p, kneeA, footA, 0.08 * W, 0.062 * W));
  d = min(d, ttSeg(p, footA, toeA, 0.07 * W, 0.05 * W));
  d = min(d, ttSeg(p, hipB, kneeB, 0.11 * W, 0.08 * W));
  d = min(d, ttSeg(p, kneeB, footB, 0.08 * W, 0.062 * W));
  d = min(d, ttSeg(p, footB, toeB, 0.07 * W, 0.05 * W));
  // Pelvis, waist, chest and shoulders.
  d = min(d, ttSeg(p, vec2(-0.13 * L, -0.10 * W), vec2(-0.13 * L, 0.10 * W), 0.155 * W, 0.155 * W));
  d = min(d, ttSeg(p, vec2(-0.11 * L, 0.0), vec2(0.01 * L, 0.0), 0.155 * W, 0.13 * W));
  d = min(d, ttSeg(p, vec2(0.01 * L, 0.0), vec2(0.21 * L, 0.0), 0.13 * W, 0.185 * W));
  d = min(d, ttSeg(p, vec2(0.20 * L, -0.21 * W), vec2(0.20 * L, 0.21 * W), 0.1 * W, 0.1 * W));
  // Neck and head with a short ponytail at the top.
  d = min(d, ttSeg(p, vec2(0.27 * L, 0.0), vec2(0.42 * L, 0.0), 0.055 * W, 0.05 * W));
  d = min(d, length(p - vec2(0.52 * L, 0.02 * W)) - 0.24 * W);
  d = min(d, ttSeg(p, vec2(0.63 * L, 0.06 * W), vec2(0.78 * L, 0.12 * W), 0.065 * W, 0.018 * W));
  // Near arm akimbo: elbow out and the hand back on the hip, leaving a triangle of light.
  d = min(d, ttSeg(p, vec2(0.19 * L, -0.20 * W), vec2(-0.02 * L, -0.62 * W), 0.078 * W, 0.062 * W));
  d = min(d, ttSeg(p, vec2(-0.02 * L, -0.62 * W), vec2(-0.12 * L, -0.32 * W), 0.062 * W, 0.052 * W));
  d = min(d, length(p - vec2(-0.13 * L, -0.29 * W)) - 0.055 * W);
  // Far arm stretched out and forward.
  d = min(d, ttSeg(p, vec2(0.19 * L, 0.20 * W), vec2(0.37 * L, 0.48 * W), 0.078 * W, 0.062 * W));
  d = min(d, ttSeg(p, vec2(0.37 * L, 0.48 * W), vec2(0.56 * L, 0.62 * W), 0.062 * W, 0.05 * W));
  d = min(d, length(p - vec2(0.58 * L, 0.64 * W)) - 0.055 * W);
  return d;
}
// Pick one of the three tones for field value v, blending the boundaries through the dither threshold b.
vec3 ttTone(float v, float blend, float b) {
  float b1 = clamp((v - 0.42) / blend + 0.5, 0.0, 1.0);
  float b2 = clamp((v - 0.78) / blend + 0.5, 0.0, 1.0);
  float lvl = (b < b1 ? 1.0 : 0.0) + (b < b2 ? 1.0 : 0.0);
  return lvl < 0.5 ? c0 : (lvl < 1.5 ? c1 : c2);
}
vec4 shape(vec2 uv) {
  float L = max(SIZE.x, 0.05), W = max(SIZE.y, 0.05);
  vec2 p = uv * SIZE;
  float cell = max(p_grain, 1.15 * PIXEL * max(SIZE.x, SIZE.y));
  vec2 gp = p / cell + vec2(PLAY * 7.31, PLAY * 4.17);
  float b = bayer4(floor(gp + 0.5));
  float d = ttBody(p, L, W);
  if (p_mode > 0.5) {
    // Penumbra fringe: dithered c2 dots thinning out from the silhouette edge, solid right at the edge.
    float fr = min(p_fringe, 0.20 * L);
    float c = 1.0 - clamp(d / max(fr, 0.02), 0.0, 1.0);
    float a = step(b, c * 0.88 * p_keep) * step(0.0, d);
    return vec4(c2, a);
  }
  // Tone field: feet and lower legs deep, torso and arms mid, head and outer skin light.
  float t = clamp((p.x + 0.735 * L) / (1.30 * L), 0.0, 1.0);
  float skin = clamp(-d / (0.10 * W), 0.0, 1.0);
  float v = clamp(0.96 * t + 0.04 * (1.0 - skin), 0.0, 1.0);
  vec3 tone = ttTone(v, max(p_blend, 0.01), b);
  float a = fillw(d, 0.12) * step(b, p_keep);
  return vec4(inked(tone, d), a);
}`,
});

/**
 * The contact pool under a character's feet on the floor: an ellipse in three dithered tones, c0 deepest in the
 * middle through c1 to c2 at the rim, its outer edge stippled away with the same 4x4 dither. `keep` erodes it away.
 */
export const threeToneContact = defineShape({
  name: 'three-tone-contact',
  about: 'An elliptical contact-shadow pool in three dithered tones (c0 core, c1 mid, c2 rim), stippled outer edge.',
  params: { grain: 0.11, blend: 0.11, keep: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 h = max(SIZE, vec2(1e-4));
  vec2 p = uv * h;
  float r = length(p / h);
  float cell = max(p_grain, 1.15 * PIXEL * max(SIZE.x, SIZE.y));
  vec2 gp = p / cell + vec2(PLAY * 7.31, PLAY * 4.17);
  float b = bayer4(floor(gp + 0.5));
  float v = clamp(r / 0.82, 0.0, 1.0);
  float b1 = clamp((v - 0.42) / max(p_blend, 0.01) + 0.5, 0.0, 1.0);
  float b2 = clamp((v - 0.62) / max(p_blend, 0.01) + 0.5, 0.0, 1.0);
  float lvl = (b < b1 ? 1.0 : 0.0) + (b < b2 ? 1.0 : 0.0);
  vec3 tone = lvl < 0.5 ? c0 : (lvl < 1.5 ? c1 : c2);
  float cover = 1.0 - clamp((r - 0.50) / 0.32, 0.0, 1.0);
  float a = step(b, cover * p_keep);
  return vec4(tone, a);
}`,
});
