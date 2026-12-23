// Shapes for `impact.arrow-hit`: a small dull contact bite at the point of impact, and the signature pair of
// quivering ghost lines either side of the embedded shaft.
import { defineShape } from '../core/define.ts';

/**
 * A pair of curved cantilever ghost lines flanking where a stuck arrow shaft sits, pinned at the impact point on the
 * right edge of the shaft (+0.78 in uv.x) and whipping up and down at the tail (-0.78 in uv.x), with twin tail twang
 * ticks during the strongest swings. No alpha fade on flat themes: `width` thins to zero cleanly.
 */
export const arrowQuiver = defineShape({
  name: 'arrow-quiver',
  about:
    'A pair of quivering ghost lines either side of a stuck arrow shaft: c0 for the main ghost lines, c1 near the pinned tip, c2 along the trailing echo.',
  params: {
    /** Upper ghost line tail deflection in uv.y units (signed, clamped inside the quad). */
    upper: 0.45,
    /** Lower ghost line tail deflection in uv.y units (signed, clamped inside the quad). */
    lower: -0.45,
    /** Current signed swing emphasis (-1..1): positive brightens/leads the upper ghost, negative the lower. */
    swing: 0.8,
    /** Damped envelope 0..1 controlling the outer tail twang ticks. */
    spread: 1,
    /** Half-thickness of the ghost lines in uv.y units; animate to 0 to end cleanly without fading. */
    width: 0.032,
    /** Strength of the short outer vibration ticks near the tail, 0..1. */
    ticks: 1,
    /** 1 on flat themes (crisp solid lines, zero alpha dither), 0 on soft themes (subtle motion blur halo). */
    hard: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float w = p_width;
  float show = step(0.002, w) * mix(1.0, step(0.75 * px, w), p_hard);
  if (show < 0.5) return vec4(c0, 0.0);

  // Shaft span in uv.x: pinned tip at +0.78 (t = 0), whipping tail at -0.78 (t = 1).
  float span = 1.56;
  float t = clamp((0.78 - uv.x) / span, 0.0, 1.0);
  float asp = max(ASPECT, 0.25);
  float dxEnd = max(0.0, max(-0.78 - uv.x, uv.x - 0.78)) * asp;

  // Clamped-free cantilever beam shape: zero deflection and zero slope at the pinned tip.
  float bend = t * t * (1.45 - 0.45 * t);
  float db = (2.9 * t - 1.35 * t * t) / (span * asp);

  float kA = clamp(p_upper, -0.76, 0.76);
  float kB = clamp(p_lower, -0.76, 0.76);

  float dyA = abs(uv.y - bend * kA) / sqrt(1.0 + db * db * kA * kA);
  float dyB = abs(uv.y - bend * kB) / sqrt(1.0 + db * db * kB * kB);
  float dA = length(vec2(dxEnd, dyA));
  float dB = length(vec2(dxEnd, dyB));

  // Taper fine near the pinned tip where the two ghosts merge into the shaft, fuller along the whipping tail.
  float taper = 0.35 + 0.65 * smoothstep(0.08, 0.45, t);
  float leadA = clamp(p_swing, 0.0, 1.0);
  float leadB = clamp(-p_swing, 0.0, 1.0);
  float wA = w * taper * (0.8 + 0.3 * leadA);
  float wB = w * taper * (0.8 + 0.3 * leadB);

  float hardWA = max(wA, 0.75 * PIXEL);
  float hardWB = max(wB, 0.75 * PIXEL);
  float covA = stroke(dA, mix(wA, hardWA, p_hard)) * mix(1.0, step(0.7 * px, wA), p_hard);
  float covB = stroke(dB, mix(wB, hardWB, p_hard)) * mix(1.0, step(0.7 * px, wB), p_hard);

  // Subtle motion-blur halo on soft themes only.
  float haloA = (1.0 - p_hard) * EDGE * 0.36 * halo(max(dA - wA, 0.0), wA * 2.1 + 0.014);
  float haloB = (1.0 - p_hard) * EDGE * 0.36 * halo(max(dB - wB, 0.0), wB * 2.1 + 0.014);
  float softA = mix(0.58 + 0.42 * leadA, 1.0, p_hard);
  float softB = mix(0.58 + 0.42 * leadB, 1.0, p_hard);
  float aA = clamp(max(covA, haloA) * softA, 0.0, 1.0);
  float aB = clamp(max(covB, haloB) * softB, 0.0, 1.0);

  // Short outer vibration ticks near the whipping tail (t in 0.72..0.95), visible during the early strong swings.
  // On flat themes cut cleanly before they thin into all-ink hairlines.
  float tickEnv = p_ticks * smoothstep(0.32, 0.58, p_spread);
  float wTick = w * 0.92 * tickEnv;
  float tickOn = step(0.008, wTick) * mix(1.0, step(max(0.022, 0.85 * px), wTick), p_hard);
  float xTickL = 0.78 - 0.95 * span;
  float xTickR = 0.78 - 0.72 * span;
  float tTick = clamp((0.78 - uv.x) / span, 0.72, 0.95);
  float dxTick = max(0.0, max(xTickL - uv.x, uv.x - xTickR)) * asp;
  float bTick = tTick * tTick * (1.45 - 0.45 * tTick);
  float dbTick = (2.9 * tTick - 1.35 * tTick * tTick) / (span * asp);
  float sep = max(0.15, 0.22 * p_spread);
  float kTA = clamp(kA + sep, -0.84, 0.84);
  float kTB = clamp(kB - sep, -0.84, 0.84);
  float dTA = length(vec2(dxTick, abs(uv.y - bTick * kTA) / sqrt(1.0 + dbTick * dbTick * kTA * kTA)));
  float dTB = length(vec2(dxTick, abs(uv.y - bTick * kTB) / sqrt(1.0 + dbTick * dbTick * kTB * kTB)));
  float hardWT = max(wTick, 0.75 * PIXEL);
  float aTA = clamp(max(stroke(dTA, mix(wTick, hardWT, p_hard)), (1.0 - p_hard) * EDGE * 0.3 * halo(max(dTA - wTick, 0.0), wTick * 1.8 + 0.01)) * tickOn * mix(0.55 + 0.45 * leadA, 1.0, p_hard), 0.0, 1.0);
  float aTB = clamp(max(stroke(dTB, mix(wTick, hardWT, p_hard)), (1.0 - p_hard) * EDGE * 0.3 * halo(max(dTB - wTick, 0.0), wTick * 1.8 + 0.01)) * tickOn * mix(0.55 + 0.45 * leadB, 1.0, p_hard), 0.0, 1.0);
  float aT = max(aTA, aTB);
  float dT = min(dTA, dTB);

  // Colour: c0 (accent) carries the quiver ghost lines, blending to c1 near the pinned tip and c2 on the trailing echo.
  float trailMix = clamp((aB * (1.0 - leadB) + aA * (1.0 - leadA)) * 0.38, 0.0, 0.45);
  vec3 baseCol = mix(c1, c0, smoothstep(0.06, 0.42, t));
  vec3 lineCol = mix(baseCol, c2, trailMix);
  vec3 col = mix(lineCol, c0, clamp(aT * 0.85, 0.0, 1.0));

  float a = max(max(aA, aB), aT);
  float dMin = min(dA - wA, dB - wB);
  dMin = mix(dMin, min(dMin, dT - wTick), tickOn);
  float inkD = dMin * max(1.0, 0.16 / max(w, 0.001));
  float border = mix((1.0 - smoothstep(0.88, 0.98, max(abs(uv.x), abs(uv.y)))), 1.0, p_hard);
  return vec4(inked(col, inkD), a * border);
}`,
});

/**
 * A tight directional contact bite right where the arrow point embeds: a small V-crease opening backward along -x
 * with a compact surface pinch line, giving tactile impact weight without any bright flash.
 */
export const impactNotch = defineShape({
  name: 'impact-notch',
  about:
    'A compact directional contact bite at an impact point: c0 for the V-crease arms, c1 for the surface pinch, c2 at the sharp apex.',
  params: {
    /** Opening reach of the V-crease arms, 0.1..0.85 in uv units. */
    open: 0.65,
    /** Half-width of the crease lines; animate to 0 to vanish cleanly without fading. */
    width: 0.07,
    /** 1 on flat themes (crisp solid cut, zero alpha dither), 0 on soft themes. */
    hard: 0,
  },
  glsl: `float arrowSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}

vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float w = p_width;
  float show = step(0.002, w) * mix(1.0, step(0.75 * px, w), p_hard);
  if (show < 0.5) return vec4(c0, 0.0);

  // Two short splayed wood-bite stress ticks fanning backward from the entry point.
  vec2 apex = vec2(0.16, 0.0);
  vec2 armU = apex + vec2(-0.56, 0.58) * p_open;
  vec2 armL = apex + vec2(-0.56, -0.58) * p_open;
  float dArm = min(arrowSeg(uv, apex + vec2(-0.08, 0.08), armU), arrowSeg(uv, apex + vec2(-0.08, -0.08), armL));

  // Short perpendicular surface pinch right where the tip embeds.
  float creaseH = 0.44 * p_open;
  float dCrease = arrowSeg(uv, vec2(0.24, -creaseH), vec2(0.24, creaseH));

  float wCrease = w * 0.78;
  float hardW = max(w, 0.75 * PIXEL);
  float hardWC = max(wCrease, 0.75 * PIXEL);
  float covArm = stroke(dArm, mix(w, hardW, p_hard));
  float covCrease = stroke(dCrease, mix(wCrease, hardWC, p_hard)) * mix(1.0, step(0.75 * px, wCrease), p_hard);

  float d = min(dArm - w, dCrease - wCrease);
  float a = max(covArm, covCrease);
  float apexHot = (1.0 - smoothstep(0.04, 0.34, length(uv - apex)));
  vec3 col = mix(c0, c2, apexHot * 0.7);
  col = mix(col, c1, clamp(covCrease * (1.0 - covArm * 0.6), 0.0, 1.0));

  float inkD = d * max(1.0, 0.16 / max(w, 0.001));
  float border = mix((1.0 - smoothstep(0.88, 0.98, max(abs(uv.x), abs(uv.y)))), 1.0, p_hard);
  return vec4(inked(col, inkD), a * border);
}`,
});
