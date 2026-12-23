// Shapes for Baggage Tug Cart Train: the cart clevis hitch jaw, the dropping steel drawbar arm,
// and the bouncing T-handle locking hitch pin.
import { defineShape } from '../core/define.ts';

/**
 * The cart-side steel clevis hitch jaw sitting on the +x side of the coupling eye.
 * c0 is the machined rim highlight, c1 the specular glint, c2 the heavy steel clevis body.
 */
export const hitchClevis = defineShape({
  name: 'hitch-clevis',
  about: 'A heavy steel cart clevis jaw with a forked towing socket and bevelled rim.',
  params: {
    scale: 1,
    recoil: 0,
  },
  glsl: `float clevisBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  if (p_scale <= 0.02) return vec4(0.0);

  vec2 p = (uv - vec2(0.0, -p_recoil * 0.14)) / max(p_scale, 0.02);
  float edgeMargin = (1.0 - smoothstep(0.85, 1.0, abs(uv.x))) * (1.0 - smoothstep(0.85, 1.0, abs(uv.y)));
  float hard = 1.0 - smoothstep(0.1, 0.3, EDGE);

  // Heavy cart bumper plate on the right (+x) and upper/lower clevis fork plates around the eye at (-0.18, 0).
  float dMount = clevisBox(p - vec2(0.46, 0.0), vec2(0.24, 0.34), 0.06);
  float dUpperFork = clevisBox(p - vec2(0.06, 0.19), vec2(0.32, 0.095), 0.045);
  float dLowerFork = clevisBox(p - vec2(0.06, -0.19), vec2(0.32, 0.095), 0.045);
  float dJaw = min(dMount, min(dUpperFork, dLowerFork));

  // Recessed pin eye bore collar on the clevis forks.
  float dBore = length(p - vec2(-0.12, 0.0)) - 0.10;
  float bodyFill = fill(dJaw);
  float haloA = EDGE * 0.42 * halo(max(dJaw, 0.0), 0.16) * edgeMargin;

  // Machined metallic bevel shading across the clevis steel.
  float bevel = (1.0 - smoothstep(-0.22, 0.32, p.y)) * 0.32;
  float edgeLip = smoothstep(-0.08, 0.0, dJaw) * 0.52;
  float boltA = fill(length(p - vec2(0.50, 0.18)) - 0.055);
  float boltB = fill(length(p - vec2(0.50, -0.18)) - 0.055);
  float bolts = max(boltA, boltB);

  vec3 col = mix(c2, c0, clamp(edgeLip + bevel * 0.5, 0.0, 0.85));
  col = mix(col, c1, clamp(bolts * 0.65 + (1.0 - smoothstep(0.0, 0.22, abs(dBore))) * 0.25, 0.0, 0.85));
  col = inked(col, dJaw * max(1.0, 0.14 / max(p_scale, 0.05)));

  float a = bodyFill + haloA * (1.0 - bodyFill);
  vec3 rgb = (col * bodyFill + mix(c2, c0, 0.5) * haloA * (1.0 - bodyFill)) / max(a, 1e-4);
  return vec4(rgb, clamp(a * mix(edgeMargin, 1.0, hard), 0.0, 1.0));
}`,
});

/**
 * The tug-side heavy steel drawbar arm extending from -x with a round lunette towing eye at its nose.
 * Pivots cleanly around its left hinge as it drops onto the cart hitch.
 * c0 is the main steel drawbar body, c1 the machined top highlight, c2 the towing eye collar.
 */
export const drawbarArm = defineShape({
  name: 'drawbar-arm',
  about: 'A steel baggage-tug drawbar arm with a round towing lunette eye at its leading nose.',
  params: {
    scale: 1,
    angle: 0,
    flash: 0,
  },
  glsl: `float armBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  if (p_scale <= 0.02) return vec4(0.0);

  // Pivot around the tug-side hinge at (-0.66, 0) so positive angle lifts the lunette nose above the hitch before dropping down.
  vec2 pivot = vec2(-0.66, 0.0);
  vec2 p = (rot2(p_angle) * (uv / max(p_scale, 0.02) - pivot)) + pivot;

  float edgeMargin = (1.0 - smoothstep(0.85, 1.0, abs(uv.x))) * (1.0 - smoothstep(0.85, 1.0, abs(uv.y)));
  float hard = 1.0 - smoothstep(0.1, 0.3, EDGE);

  // Tapered steel tow-bar shaft from left hinge (-0.72) to towing eye collar (+0.16).
  float dShaft = armBox(p - vec2(-0.32, 0.0), vec2(0.40, 0.105), 0.045);
  // Round steel lunette towing eye at the nose (+0.16, 0) with a hollow pin hole inside.
  float eyeDist = length(p - vec2(0.16, 0.0));
  float dEyeOuter = eyeDist - 0.19;
  float dEyeHole = 0.085 - eyeDist;
  float dEye = max(dEyeOuter, dEyeHole);
  float dBar = min(dShaft, dEye);

  float barFill = fill(dBar);
  float haloA = EDGE * (0.45 + 0.35 * p_flash) * halo(max(dBar, 0.0), 0.18) * edgeMargin;

  // Metallic top-ridge bevel and hot contact flash along the towing lunette eye.
  float topSheen = smoothstep(-0.02, 0.09, p.y) * 0.45;
  float eyeMask = step(dEye, dShaft + 0.01);
  vec3 col = mix(c0, c2, eyeMask * 0.48);
  col = mix(col, c1, clamp(topSheen + p_flash * 0.55 * eyeMask, 0.0, 0.9));
  col = inked(col, dBar * max(1.0, 0.14 / max(p_scale, 0.05)));

  float a = barFill + haloA * (1.0 - barFill);
  vec3 rgb = (col * barFill + mix(c0, c1, 0.35) * haloA * (1.0 - barFill)) / max(a, 1e-4);
  return vec4(rgb, clamp(a * mix(edgeMargin, 1.0, hard), 0.0, 1.0));
}`,
});

/**
 * The locking T-handle steel hitch pin that drops into the coupling eye, bounces once, and seats cleanly.
 * c0 is the high-visibility painted pin handle, c1 the metallic shaft sheen, c2 the locking collar flange.
 */
export const hitchPin = defineShape({
  name: 'hitch-pin',
  about: 'A T-handle steel locking hitch pin with a flanged collar and bright lock gleam.',
  params: {
    scale: 1,
    gleam: 0,
  },
  glsl: `float pinBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  if (p_scale <= 0.02) return vec4(0.0);

  vec2 p = uv / max(p_scale, 0.02);
  float edgeMargin = (1.0 - smoothstep(0.85, 1.0, abs(uv.x))) * (1.0 - smoothstep(0.85, 1.0, abs(uv.y)));
  float hard = 1.0 - smoothstep(0.1, 0.3, EDGE);

  // Heavy cylindrical pin shaft, wide flanged lock collar, and rounded top T-handle loop.
  float dShaft = pinBox(p - vec2(0.0, -0.14), vec2(0.085, 0.36), 0.04);
  float dCollar = pinBox(p - vec2(0.0, 0.20), vec2(0.18, 0.07), 0.03);
  float dHandle = pinBox(p - vec2(0.0, 0.36), vec2(0.28, 0.095), 0.055);
  float dPin = min(dShaft, min(dCollar, dHandle));

  float pinFill = fill(dPin);
  float haloA = EDGE * (0.48 + 0.38 * p_gleam) * halo(max(dPin, 0.0), 0.20) * edgeMargin;

  // High-vis handle in c0 (accent), collar flange in c2 (primary), machined shaft streak in c1 (core).
  float shaftStreak = exp(-pow(abs((p.x + 0.025) * 14.0), 2.0)) * 0.55;
  float isCollar = step(dCollar, min(dShaft, dHandle) + 0.005);
  float isShaft = step(dShaft, min(dCollar, dHandle) + 0.005);
  vec3 col = c0;
  col = mix(col, c2, isCollar * 0.72 + isShaft * 0.35);
  col = mix(col, c1, clamp(shaftStreak * isShaft + p_gleam * 0.55, 0.0, 0.9));
  col = inked(col, dPin * max(1.0, 0.13 / max(p_scale, 0.05)));

  float a = pinFill + haloA * (1.0 - pinFill);
  vec3 rgb = (col * pinFill + mix(c0, c1, 0.45) * haloA * (1.0 - pinFill)) / max(a, 1e-4);
  return vec4(rgb, clamp(a * mix(edgeMargin, 1.0, hard), 0.0, 1.0));
}`,
});
