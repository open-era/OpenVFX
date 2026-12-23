import { defineShape } from '../core/define.ts';

// Shared arm geometry, in the shape's uv coordinates (the quad spans -1..1 in both axes, y up, the arm along x).
// The forearm is a tapered capsule from the elbow end (-0.70) to the wrist (0.42); the effect file uses the same
// axis and radius to lay its cable turns on the surface.
export const ARM_X0 = -0.70;
export const ARM_X1 = 0.42;

const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);

/** Centre line of the forearm across its length, in uv. */
export function armAxisUv(x: number): number {
  return 0.035 - 0.055 * clamp01((x + 0.70) / 1.12);
}

/** Half-thickness of the forearm at x, in uv. */
export function armRadiusUv(x: number): number {
  return 0.25 - 0.105 * clamp01((x + 0.70) / 1.12);
}

/** A bare forearm with a rolled sleeve cuff and relaxed hand. */
export const armSkin = defineShape({
  name: 'cable-coil-arm',
  about: 'A bare forearm in three-quarter view with a ribbed sleeve cuff at the elbow and a relaxed hand.',
  params: {},
  glsl: `float acCap(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}
float acBand(float a, float b, float x) {
  return smoothstep(a - 0.015, a + 0.015, x) * (1.0 - smoothstep(b - 0.015, b + 0.015, x));
}
vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y;
  // Forearm axis and half-thickness, the same lines the cable wraps use.
  float s = clamp((x + 0.70) / 1.12, 0.0, 1.0);
  float axis = 0.035 - 0.055 * s;
  float rad = 0.25 - 0.105 * s;
  float dFore = acCap(uv, vec2(-0.70, 0.035), vec2(0.42, -0.020), 0.25, 0.145);
  // Rolled ribbed sleeve cuff at the elbow end of the forearm.
  float dCuff = acCap(uv, vec2(-0.73, 0.035), vec2(-0.63, 0.035), 0.238, 0.256);
  // Relaxed hand seen from the back of the hand: palm, rounded finger mass and a thumb folded alongside.
  float dPalm = acCap(uv, vec2(0.47, -0.020), vec2(0.62, -0.038), 0.146, 0.134);
  float dFing = acCap(uv, vec2(0.60, -0.036), vec2(0.80, -0.050), 0.122, 0.082);
  float dThumb = acCap(uv, vec2(0.50, 0.062), vec2(0.64, 0.112), 0.056, 0.042);
  float dSkin = min(min(dFore, dPalm), min(dFing, dThumb));
  float d = min(dSkin, dCuff);
  // Cylindrical shading: t is -1 on the underside of the arm and 1 along the top.
  float t = clamp((y - axis) / max(rad, 0.05), -1.0, 1.0);
  float roundness = sqrt(max(0.0, 1.0 - t * t));
  float lam = clamp(0.50 * roundness + 0.56 * t, 0.0, 1.0);
  vec3 skin = mix(c0 * 0.58, c0, 0.30 + 0.70 * lam);
  skin = mix(skin, c2, 0.30 * smoothstep(0.50, 0.96, t) * roundness);
  // Finger grooves across the hand and the wrist crease.
  float grooves = step(0.0, 1.0 - abs(fract((y + 0.036) / 0.056) - 0.5) * 2.0);
  skin *= 1.0 - 0.26 * smoothstep(0.70, 0.74, x) * (1.0 - smoothstep(0.005, 0.011, abs(fract((y + 0.066) / 0.036 + 0.5) - 0.5) * 0.036));
  skin *= 1.0 - 0.22 * acBand(0.36, 0.41, x) * (1.0 - smoothstep(0.0, 0.035, abs(y + 0.020)));
  // Knit cuff with a bright rolled edge.
  float rib = 0.5 + 0.5 * cos(46.0 * (y - 0.035));
  vec3 cuff = mix(c1, c0, 0.24 + 0.30 * rib);
  cuff = mix(cuff, c2, 0.42 * smoothstep(-0.69, -0.60, x));
  float onCuff = smoothstep(-0.025, 0.025, dCuff - dSkin);
  vec3 col = mix(skin, cuff, onCuff);
  col *= 1.0 - 0.05 * grooves * smoothstep(0.72, 0.80, x);
  return vec4(inked(col, d), fillw(d, 0.16));
}`,
});
