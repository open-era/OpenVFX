// Shapes for trail.tapping-hand-blur: an upright tapping hand seen from the back with its index finger pointing down
// (morphing into a gloved fist as `glove` rises), and a separate forearm-sleeve card that sits behind it in depth.
// Local frame: fingertip bottom near uv y = -0.80, wrist near (0.10, 0.44), sleeve running up-right inside the quad.
import { defineShape } from '../core/define.ts';

/**
 * A hand with its index finger pointing down to tap: `glove` 0 bare hand with a painted nail, 1 a gloved fist with a
 * stitched seam and knuckle pad; `press` 0..1 squashes the fingertip on contact.
 * c0 hand body (primary), c1 shade and wrist (secondary), c2 nail or glove stitching (accent).
 */
export const tappingHand = defineShape({
  name: 'tapping-hand',
  about: 'An upright hand tapping downward with the index finger: c0 body, c1 shade/wrist, c2 nail or glove stitching; glove morphs it to a gloved fist, press squashes the tip.',
  params: { glove: 0, press: 0 },
  thin: '',
  glsl: `float thSeg(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - r;
}
float thBox(vec2 p, vec2 c, vec2 hs, float r) {
  vec2 q = abs(p - c) - hs;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
float thSmin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
vec4 shape(vec2 uv) {
  float g = clamp(p_glove, 0.0, 1.0);
  float press = clamp(p_press, 0.0, 1.0);
  vec2 p = uv;

  // Index finger pointing down to the tap point; it shortens and thickens toward a knuckle as the glove closes.
  vec2 fA = vec2(-0.05, 0.14);
  vec2 fB = vec2(-0.05, mix(-0.70, -0.60, g) + 0.035 * press);
  float fR = mix(0.098, 0.140, g) * (1.0 + 0.12 * press);
  float finger = thSeg(p, fA, fB, fR);

  // Back of the hand / palm, widening into a fist when gloved.
  vec2 pc = vec2(mix(0.11, 0.06, g), mix(0.32, 0.20, g));
  vec2 ph = vec2(mix(0.20, 0.33, g), mix(0.18, 0.31, g));
  float palm = thBox(p, pc, ph, 0.085 + 0.11 * g);

  // Three curled fingers / knuckles stacked on the +x side, distinct bumps along the right edge.
  float kr = mix(0.080, 0.118, g);
  float dKn = 1e3;
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    vec2 c = vec2(mix(0.40, 0.42, g), mix(0.12 + 0.14 * fi, 0.04 + 0.15 * fi, g));
    dKn = min(dKn, length(p - c) - kr);
  }

  // Thumb tucked at the upper left when bare, wrapping across the front of the fist when gloved.
  vec2 ta = mix(vec2(-0.10, 0.30), vec2(-0.14, 0.14), g);
  vec2 tb = mix(vec2(-0.36, 0.44), vec2(0.18, 0.02), g);
  float thumb = thSeg(p, ta, tb, mix(0.085, 0.122, g));

  // Wrist stub running up into the sleeve.
  float wrist = thSeg(p, vec2(0.11, 0.46), vec2(0.16, 0.60), mix(0.125, 0.160, g));

  float hand = thSmin(finger, palm, 0.045);
  hand = thSmin(hand, thSmin(dKn, thumb, 0.040), 0.035);
  hand = thSmin(hand, wrist, 0.050);

  vec3 col = c0;
  col = mix(col, c1, clamp(smoothstep(0.02, 0.42, p.x) * 0.38 + (1.0 - smoothstep(-0.5, 0.40, p.y)) * 0.14, 0.0, 0.62));
  col = mix(col, c1, smoothstep(0.42, 0.54, p.y) * 0.9);

  // Bare hand: a painted nail on the fingertip. Gloved: a stitched seam and a raised knuckle pad.
  vec2 nailC = fB + vec2(0.0, 0.048);
  float nailD = thBox(p, nailC, vec2(0.055, 0.076 * (1.0 - 0.35 * press)), 0.048);
  float nail = (1.0 - g) * (1.0 - smoothstep(-0.014, 0.016, nailD));

  float seam = (1.0 - smoothstep(0.010, 0.030, abs(p.y - 0.44))) * step(-0.18, p.x) * step(p.x, 0.42);
  float pad = abs(thBox(p, vec2(0.13, 0.25), vec2(0.15, 0.085), 0.055)) - 0.012;
  float padLine = 1.0 - smoothstep(0.008, 0.024, pad);
  float detail = g * max(seam, padLine * 0.95);

  col = mix(col, c2, clamp(nail * 0.95 + detail * 0.85, 0.0, 1.0));

  float body = fillw(hand, 0.18);
  float soft = EDGE * 0.42 * halo(max(hand, 0.0), 0.13);
  return vec4(inked(col, hand), max(body, soft));
}`,
});

/**
 * Forearm sleeve running up-right from the wrist at (0.10, 0.44) inside the shared hand frame: c0 sleeve (secondary),
 * c1 cuff band (primary), c2 trim and strap (accent). `glove` widens the cuff into a glove band with a strap tab.
 */
export const tappingCuff = defineShape({
  name: 'tapping-cuff',
  about: 'A sleeve and cuff for a tapping hand, joining the wrist and running up-right: c0 sleeve, c1 cuff band, c2 trim; glove widens the cuff.',
  params: { glove: 0 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float g = clamp(p_glove, 0.0, 1.0);
  vec2 p = uv;
  vec2 dir = vec2(0.62, 0.78);
  vec2 perp = vec2(-dir.y, dir.x);
  vec2 rel = p - vec2(0.11, 0.44);
  float u = dot(rel, dir);
  float v = dot(rel, perp);
  float rr = mix(0.120, 0.145, g);
  vec2 q = vec2(u - 0.15, v);
  float sleeve = length(max(abs(q) - vec2(0.16, rr), 0.0)) + min(max(abs(q.x) - 0.16, abs(q.y) - rr), 0.0) - 0.035;

  float uLo = mix(0.00, 0.02, g);
  float uHi = mix(0.11, 0.20, g);
  float inBand = smoothstep(uLo - 0.014, uLo + 0.014, u) * (1.0 - smoothstep(uHi - 0.014, uHi + 0.014, u));
  float trimLo = 1.0 - smoothstep(0.006, 0.024, abs(u - uLo));
  float trimHi = 1.0 - smoothstep(0.006, 0.024, abs(u - uHi));
  float strap = g * (1.0 - smoothstep(0.028, 0.046, abs(u - mix(uLo, uHi, 0.5)))) * (1.0 - smoothstep(0.058, 0.072, abs(v)));
  float trim = max(trimLo, trimHi) * 0.9;

  vec3 col = c0;
  col = mix(col, c1, clamp(smoothstep(-0.02, 0.30, u) * 0.32 * (1.0 - inBand), 0.0, 0.5));
  col = mix(col, c1, inBand * 0.95);
  col = mix(col, c2, clamp(max(trim, strap * 0.85), 0.0, 1.0));

  float body = fillw(sleeve, 0.20);
  float soft = EDGE * 0.40 * halo(max(sleeve, 0.0), 0.10);
  return vec4(inked(col, sleeve), max(body, soft));
}`,
});
