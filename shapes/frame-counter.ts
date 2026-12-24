// Shapes for a film-leader / HUD frame counter overlay: a spinning double reticle with a sweeping wedge
// (`leaderReticle`), a four-corner film gate with sprocket notches (`frameGate`), and a jumping scan band
// with two vertical scratches (`filmFlicker`). Colours come from the layer's c0, c1 and c2 roles.
import { defineShape } from '../core/define.ts';

/** Double concentric film-leader reticle: rings, eight spokes, a sweeping wedge and a bright arm marker. */
export const leaderReticle = defineShape({
  name: 'leader-reticle',
  about:
    'A film-leader reticle: c0 outer ring and spokes, c1 inner ring and sweep marker, c2 rotating wedge in the ring band.',
  params: { outer: 0.84, inner: 0.56, sweep: 0.4, wedge: 0.85 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float outerD = abs(r - p_outer) - 0.050;
  float innerD = abs(r - p_inner) - 0.034;
  float ringD = min(outerD, innerD);
  float band = max((p_inner + 0.065) - r, r - (p_outer - 0.060));
  float crossD = min(abs(uv.x), abs(uv.y)) - 0.022;
  float diagD = abs(abs(uv.x) - abs(uv.y)) * 0.70710678 - 0.016;
  float spokesD = min(max(crossD, band), max(diagD, band));
  float lineD = min(ringD, spokesD);
  float lineA = fillw(lineD, 0.22);
  float ang = atan(uv.y, uv.x);
  float rel = mod(p_sweep - ang, 6.2831853);
  float wedgeBand = max((p_inner + 0.030) - r, r - (p_outer - 0.025));
  float wedgeA = fillw(wedgeBand, 0.45) * step(rel, p_wedge);
  vec2 mp = vec2(cos(p_sweep), sin(p_sweep)) * (0.5 * (p_inner + p_outer));
  float markD = length(uv - mp) - 0.050;
  float markA = fillw(markD, 0.12);
  vec3 lineC = mix(c1, c0, clamp((r - p_inner) / max(p_outer - p_inner, 1e-4), 0.0, 1.0));
  float wedgeOrMark = max(wedgeA, markA);
  vec3 rgb = lineA >= wedgeOrMark ? lineC : (wedgeA >= markA ? c2 : c1);
  return vec4(rgb, max(lineA, wedgeOrMark));
}`,
});

/** Rectangular film gate: four corner brackets (c0 graded to c1) and six sprocket notches (c2). */
export const frameGate = defineShape({
  name: 'frame-gate',
  about:
    'A film gate frame: four corner brackets and six sprocket notches along the sides, in c0, c1 and c2.',
  params: { corner: 0.86, arm: 0.22, thick: 0.075, sprocket: 0.62 },
  glsl: `float boxD(vec2 p, vec2 c, vec2 h) {
  vec2 d = abs(p - c) - h;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}
float roundBoxD(vec2 p, vec2 c, vec2 h, float rad) {
  vec2 d = abs(p - c) - h + rad;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - rad;
}
vec4 shape(vec2 uv) {
  vec2 q = abs(uv);
  float c = p_corner;
  float arm = p_arm;
  float hw = p_thick * 0.5;
  float dh = boxD(q, vec2(c - arm * 0.5, c - hw), vec2(arm * 0.5, hw));
  float dv = boxD(q, vec2(c - hw, c - arm * 0.5), vec2(hw, arm * 0.5));
  float brD = min(dh, dv);
  float aBr = fillw(brD, 0.22);
  float sw = p_sprocket * 0.050;
  float sh = p_sprocket * 0.105;
  float sx = c + 0.07;
  float sy = 0.46;
  float sd = roundBoxD(q, vec2(sx, sy), vec2(sw, sh), sw * 0.5);
  sd = min(sd, roundBoxD(q, vec2(sx, 0.0), vec2(sw, sh), sw * 0.5));
  float aSp = fillw(sd, 0.18);
  vec3 brC = mix(c0, c1, clamp((q.x * q.y - 0.35) * 1.1, 0.0, 0.45));
  vec3 spC = mix(c2, c1, 0.25);
  vec3 rgb = aBr >= aSp ? brC : spC;
  return vec4(rgb, max(aBr, aSp));
}`,
});

/** Projector flicker: a jumping horizontal scan band (c1/c2) and two vertical scratches (c0/c2). */
export const filmFlicker = defineShape({
  name: 'film-flicker',
  about:
    'A film flicker pass: a horizontal scan band that jumps vertically and two vertical scratches, glowing softly only in soft styles.',
  params: { band: 1, bandY: 0, bandW: 0.032, x1: 0.42, y1: 0, l1: 0.3, x2: -0.46, y2: 0.1, l2: 0.22 },
  glsl: `vec4 shape(vec2 uv) {
  float hw = max(p_bandW, PIXEL * 0.75);
  float bd = abs(uv.y - p_bandY) - hw;
  float bOn = step(0.5, p_band);
  float bMask = fillw(abs(uv.x) - 0.86, 0.25);
  float bCore = fillw(bd, 0.18) * bOn * bMask;
  float bGlow = EDGE * 0.36 * halo(max(bd, 0.0), hw * 3.2 + 0.04) * bOn * bMask;
  float sxw = max(0.024, PIXEL * 0.75);
  float d1 = max(abs(uv.x - p_x1) - sxw, abs(uv.y - p_y1) - p_l1);
  float d2 = max(abs(uv.x - p_x2) - sxw, abs(uv.y - p_y2) - p_l2);
  float s1 = fillw(d1, 0.12) * step(0.01, p_l1);
  float s2 = fillw(d2, 0.12) * step(0.01, p_l2);
  float sGlow = EDGE * 0.34 * (halo(max(d1, 0.0), 0.07) * step(0.01, p_l1) + halo(max(d2, 0.0), 0.07) * step(0.01, p_l2));
  float bandCov = max(bCore, bGlow);
  float scrCov = max(max(s1, s2), sGlow);
  float a = max(bandCov, scrCov);
  vec3 bandC = mix(c0, c1, clamp(1.0 - abs(uv.y - p_bandY) / max(hw * 2.5, 1e-4), 0.0, 1.0));
  vec3 scrC = mix(c2, c1, clamp(uv.y * 0.5 + 0.5, 0.0, 1.0));
  vec3 rgb = bandCov >= scrCov ? bandC : scrC;
  return vec4(rgb, a);
}`,
});
