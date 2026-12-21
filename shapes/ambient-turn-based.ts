import { defineShape } from '../core/define.ts';

// One facing fighter of a stand-off rank, drawn upright on a card fixed in the scene: a tall torso ellipse, a round
// head just above it and a raised blade leaning out from the shoulder. The card's own coordinates: x is right in
// [-0.62, 0.62] and y is height in figure units (feet at 0, head centre 1.25, raised blade top near 1.43), so a
// range row can place each fighter's card at its own depth and scale without changing the drawing.
export const standoffFighter = defineShape({
  name: 'turn-based-fighter',
  about: 'A facing fighter: a tall torso, a round head and a raised blade leaning out, soft in glowing themes and inked in flat ones.',
  params: { tilt: 0, side: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * 0.62, (uv.y + 1.0) * 0.8 - 0.05);
  float ku = 1.25;
  // Torso: a tall ellipse centred at 0.52, leaning by the tilt.
  float c = cos(p_tilt);
  float s = sin(p_tilt);
  vec2 b = q - vec2(0.0, 0.52);
  vec2 br = vec2(c * b.x + s * b.y, -s * b.x + c * b.y);
  float rrB = length(vec2(br.x / 0.26, br.y / 0.52));
  float dB = (rrB - 1.0) * 0.26;
  // Head: a circle centred at 1.25.
  float rrH = length(q - vec2(0.0, 1.25)) / 0.19;
  float dH = (rrH - 1.0) * 0.19;
  // Raised blade: a slim capsule centred toward the other rank and leaning back by side.
  float wr = 1.5707963 - p_side * 0.12;
  vec2 wd = vec2(cos(wr), sin(wr));
  vec2 wp = q - vec2(-p_side * 0.4, 0.8);
  float along = dot(wp, wd);
  float across = dot(wp, vec2(wd.y, -wd.x));
  float dW = length(vec2(max(abs(along) - 0.6, 0.0), across)) - 0.030;
  float soft = step(0.2, EDGE);
  float aB = 0.0;
  float aH = 0.0;
  if (soft > 0.5) {
    float tb = clamp(1.0 - rrB, 0.0, 1.0);
    float ub = tb * tb * (3.0 - 2.0 * tb);
    aB = ub * ub;
    float th = clamp(1.0 - rrH, 0.0, 1.0);
    float uh = th * th * (3.0 - 2.0 * th);
    aH = uh * uh;
  } else {
    aB = fill(dB * ku);
    aH = fill(dH * ku);
  }
  float aW = fillw(dW * ku, 0.35);
  float a1 = max(aB, aH);
  vec3 rgb1 = soft > 0.5 ? c0 : inked(c0, min(dB, dH) * ku);
  float aOut = a1 + aW * (1.0 - a1);
  vec3 rgb = aOut > 1e-4 ? (rgb1 * a1 + c1 * aW * (1.0 - a1)) / aOut : vec3(0.0);
  return vec4(rgb, clamp(aOut, 0.0, 1.0));
}`,
});

// The close-up stare: two narrow glowing eyes on the hero's face with a soft halo behind the head. Every size is a
// fraction of the card's half-size, so the card places it over the hero's head at any zoom.
export const stareEyes = defineShape({
  name: 'turn-based-eyes',
  about: 'A pair of narrow glowing eyes with a soft halo behind the head, for the close-up at the end of a stand-off.',
  params: { sep: 0.043, yo: 0.017, hl: 0.1, hw: 0.04, ga: 0, ha: 0, hr: 0.857 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float xh = clamp(1.0 - r / max(p_hr, 1e-4), 0.0, 1.0);
  float wh = xh * xh * (3.0 - 2.0 * xh);
  float aHalo = p_ha * wh * wh;
  float aEye = 0.0;
  float aGlow = 0.0;
  for (int i = 0; i < 2; i++) {
    float sgn = i == 0 ? -1.0 : 1.0;
    vec2 e = uv - vec2(sgn * p_sep, p_yo);
    float hl = max(p_hl, 1e-4);
    float hw = max(p_hw, 1e-4);
    float rr = length(vec2(e.x / hl, e.y / hw));
    float d = (rr - 1.0) * min(hl, hw);
    aEye = max(aEye, fillw(d * 3.0, 0.3));
    float xg = clamp(1.0 - length(e) / hl, 0.0, 1.0);
    float wg = xg * xg * (3.0 - 2.0 * xg);
    aGlow = max(aGlow, p_ga * wg * wg);
  }
  float aE = clamp(max(aEye, aGlow), 0.0, 1.0);
  float aOut = aHalo + aE * (1.0 - aHalo);
  vec3 rgb = aOut > 1e-4 ? (c1 * aHalo + c0 * aE * (1.0 - aHalo)) / aOut : vec3(0.0);
  return vec4(rgb, clamp(aOut, 0.0, 1.0));
}`,
});
