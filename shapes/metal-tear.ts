// Torn sheet metal: three shapes sharing one jagged vertical rip geometry so the dark split,
// the two peeling curled foil edges and the hot sheared rim align pixel-for-pixel.
import { defineShape } from '../core/define.ts';

const SHARED_PARAMS = {
  /** Half-length of the tear along y, in uv units (0..0.95). */
  len: 0.86,
  /** Half-width of the dark split opening at its widest, in uv units. */
  open: 0.22,
  /** Width of the peeled, curling foil flaps on each side, in uv units. */
  curl: 0.48,
  /** Jaggedness of the centerline, interlocking teeth and peeled petals (0.25..1.8). */
  jag: 1,
  /** Per-play random value in 0..1 shared across all three layers. */
  seed: 0.37,
};

const TEAR_GLSL = `
float tearHash(float n, float s) {
  return hash21(vec2(n, s));
}
// Piecewise-linear sharp zigzag in -1..1 (no smooth curves: torn metal kinks sharply).
float tearKink(float x, float s) {
  float i = floor(x);
  return mix(tearHash(i, s), tearHash(i + 1.0, s), x - i) * 2.0 - 1.0;
}
// Bold jagged petal lobe in 0..1 for peeled-back foil strips.
float tearLobe(float yn, float count, float phase, float s) {
  float p = yn * count + phase;
  float idx = floor(p);
  float tri = 1.0 - abs(fract(p) * 2.0 - 1.0);
  float amp = 0.68 + 0.32 * tearHash(idx, s);
  return pow(clamp(tri, 0.0, 1.0), 0.52) * amp;
}
struct TearGeom {
  float xL;
  float xR;
  float flapL;
  float flapR;
  float yn;
  float env;
  float dGap;
  float dLeft;
  float dRight;
};
TearGeom tearEval(vec2 uv, float len, float openW, float curlW, float jag, float seed) {
  TearGeom g;
  float s1 = 7.0 + fract(seed) * 73.0;
  float s2 = s1 + 19.0;
  float safeLen = max(len, 0.05);
  g.yn = clamp((uv.y + safeLen) / (2.0 * safeLen), 0.0, 1.0);
  float endTaper = smoothstep(0.0, 0.14, g.yn) * (1.0 - smoothstep(0.86, 1.0, g.yn));
  // Wide along the middle of the rip, pinching to razor-sharp vertical slits at top and bottom.
  g.env = pow(sin(g.yn * 3.14159265), 0.56);

  // Mostly vertical jagged rip along y (modest centerline wander so it reads as a metal seam, not a bolt).
  float bigZig = tearKink(g.yn * 4.5, s1);
  float fineZig = tearKink(g.yn * 11.0, s2);
  float crack = (0.068 * bigZig + 0.045 * fineZig) * jag * endTaper;

  // Interlocking jagged sawteeth on left and right inner edges.
  float jagAmt = 0.42 + 0.58 * jag;
  float serL = 0.68 + 0.54 * abs(tearKink(g.yn * 8.0 + 0.21, s1 + 11.0)) * jagAmt;
  float serR = 0.68 + 0.54 * abs(tearKink(g.yn * 8.0 + 0.67, s1 + 23.0)) * jagAmt;

  g.xL = crack - openW * g.env * serL;
  g.xR = crack + openW * g.env * serR;

  // Wide, bold peeling foil flaps with 3-4 ragged jagged tongues curling outward on each side.
  float lobeL = tearLobe(g.yn, 3.2, 0.14 + 0.35 * fract(seed * 3.1), s1 + 37.0);
  float lobeR = tearLobe(g.yn, 3.2, 0.62 + 0.35 * fract(seed * 5.7), s1 + 53.0);
  float kinkL = 0.84 + 0.28 * tearKink(g.yn * 10.0, s1 + 71.0);
  float kinkR = 0.84 + 0.28 * tearKink(g.yn * 10.0, s1 + 83.0);
  float petalMix = clamp(0.38 + 0.48 * jag, 0.24, 1.0);
  float profL = mix(0.86, clamp(0.46 + 0.82 * lobeL * kinkL, 0.38, 1.24), petalMix);
  float profR = mix(0.86, clamp(0.46 + 0.82 * lobeR * kinkR, 0.38, 1.24), petalMix);

  float peelEnv = pow(sin(clamp((g.yn - 0.04) / 0.92, 0.0, 1.0) * 3.14159265), 0.48);
  g.flapL = curlW * peelEnv * profL;
  g.flapR = curlW * peelEnv * profR;

  float dy = abs(uv.y) - safeLen;
  float midG = 0.5 * (g.xL + g.xR);
  float hwG = 0.5 * (g.xR - g.xL);
  vec2 qG = vec2((abs(uv.x - midG) - hwG) * 0.86, dy);
  g.dGap = length(max(qG, 0.0)) + min(max(qG.x, qG.y), 0.0);

  float dyF = abs(uv.y) - safeLen * 0.92;
  float midL = g.xL - 0.5 * g.flapL;
  vec2 qL = vec2((abs(uv.x - midL) - 0.5 * g.flapL) * 0.86, dyF);
  g.dLeft = length(max(qL, 0.0)) + min(max(qL.x, qL.y), 0.0);

  float midR = g.xR + 0.5 * g.flapR;
  vec2 qR = vec2((abs(uv.x - midR) - 0.5 * g.flapR) * 0.86, dyF);
  g.dRight = length(max(qR, 0.0)) + min(max(qR.x, qR.y), 0.0);
  return g;
}`;

/** The jagged dark rift opened through the torn sheet metal. */
export const metalSplit = defineShape({
  name: 'metal-split',
  about: 'The jagged vertical opening ripped through sheet metal: c1 dark crevice shaded with c0 and a thin c2 inner lip.',
  params: { ...SHARED_PARAMS },
  glsl: `${TEAR_GLSL}
vec4 shape(vec2 uv) {
  TearGeom g = tearEval(uv, p_len, p_open, p_curl, p_jag, p_seed);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float live = step(max(0.014, 0.85 * px), p_open) * step(0.07, p_len);
  float inside = fill(g.dGap) * live;
  float rim = smoothstep(-0.075, -0.005, g.dGap);
  float depth = clamp(-g.dGap / max(p_open, 0.04), 0.0, 1.0);
  vec3 deep = mix(c0 * (0.44 - 0.18 * depth), c1, 0.18);
  vec3 col = mix(deep, c2, rim * 0.36);
  return vec4(inked(col, g.dGap), inside);
}`,
});

/** Two jagged metal edges peeling and curling outward like rolled foil. */
export const metalPeel = defineShape({
  name: 'metal-peel',
  about: 'Peeling, curling metal flaps on both sides of a jagged tear: c0 foil body, c1 curled shadow and c2 metallic specular ridge.',
  params: { ...SHARED_PARAMS, sheen: 1 },
  glsl: `${TEAR_GLSL}
vec4 shape(vec2 uv) {
  TearGeom g = tearEval(uv, p_len, p_open, p_curl, p_jag, p_seed);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float live = step(max(0.016, 0.85 * px), p_curl) * step(0.07, p_len);
  float dFlap = min(g.dLeft, g.dRight);
  float isLeft = g.dLeft < g.dRight ? 1.0 : 0.0;
  float fLeft = clamp((g.xL - uv.x) / max(g.flapL, 1e-4), 0.0, 1.0);
  float fRight = clamp((uv.x - g.xR) / max(g.flapR, 1e-4), 0.0, 1.0);
  float f = mix(fRight, fLeft, isLeft);
  float sideSign = mix(1.0, -1.0, isLeft);

  // Cylindrical foil roll shading:
  // inner tear bend (0..0.18) -> curved metallic face (0.2..0.72) -> bright specular roll crest (0.55..0.74) -> curled-under outer lip (0.78..1.0).
  float roll = sin(f * 3.14159265);
  float specCrest = pow(max(0.0, sin(clamp((f - 0.3) / 0.48, 0.0, 1.0) * 3.14159265)), 2.2);
  float crease = 0.5 + 0.5 * sin(uv.y * 13.0 + sideSign * uv.x * 11.0 + p_seed * 19.0);
  float outerLip = smoothstep(0.66, 0.92, f);
  float innerBend = 1.0 - smoothstep(0.0, 0.22, f);
  // Subtle rolled-back groove just inside the outer curl so it reads as curled foil in 2D.
  float curlGroove = smoothstep(0.64, 0.72, f) * (1.0 - smoothstep(0.72, 0.82, f));

  vec3 col = mix(c1, c0, clamp(0.18 + 0.78 * roll + 0.1 * crease, 0.0, 1.0));
  col = mix(col, c2, specCrest * (0.44 + 0.42 * p_sheen));
  col = mix(col, c1, clamp(outerLip * 0.78 + curlGroove * 0.4 + innerBend * 0.44, 0.0, 0.86));

  float a = fill(dFlap) * live;
  float softRim = EDGE * 0.32 * p_sheen * halo(max(dFlap, 0.0), 0.055) * live;
  float outA = max(a, softRim);
  vec3 outRgb = mix(c0, inked(col, dFlap), clamp(a / max(outA, 1e-4), 0.0, 1.0));
  return vec4(outRgb, outA);
}`,
});

/** Freshly sheared glowing edges along the jagged tear that cool to dark. */
export const metalHeat = defineShape({
  name: 'metal-heat',
  about: 'The hot glowing jagged rim along a fresh metal tear: c1 white-hot core, c0 glowing accent and c2 cooling metal.',
  params: { ...SHARED_PARAMS, width: 0.065, heat: 1 },
  glsl: `${TEAR_GLSL}
vec4 shape(vec2 uv) {
  TearGeom g = tearEval(uv, p_len, p_open, p_curl, p_jag, p_seed);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float hw = p_width * 0.5;
  float live = step(max(0.007, 0.65 * px), hw) * step(0.07, p_len);
  float dRim = abs(g.dGap);
  float coreBand = stroke(g.dGap, max(hw * 0.45 * p_heat, 0.5 * PIXEL)) * step(0.18, p_heat);
  float bodyBand = stroke(g.dGap, max(hw, 0.75 * PIXEL));
  float haloA = EDGE * 0.55 * p_heat * halo(max(dRim - hw, 0.0), p_width * 1.85 + 0.03);
  float a = max(bodyBand, haloA) * live;
  vec3 hot = mix(c2, c0, clamp(0.28 + 0.72 * p_heat, 0.0, 1.0));
  vec3 rgb = mix(hot, c1, clamp(coreBand * p_heat, 0.0, 1.0));
  return vec4(rgb, a);
}`,
});
