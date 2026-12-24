import { defineShape } from '../core/index.ts';

// Signed distance to a rounded box centred on the origin (half extents b, corner radius r).
const BOX = `float cardBox(vec2 q, vec2 b, float r) {
  float rr = min(r, min(b.x, b.y));
  vec2 a = abs(q) - (b - vec2(rr));
  return length(max(a, 0.0)) + min(max(a.x, a.y), 0.0) - rr;
}`;

/**
 * A rounded card's cast shadow on the floor. Works in a square quad; the card footprint is `w` (fraction
 * of the quad half-width) times the quad, repeated `depth` along the floor's second axis. `blur` is the
 * penumbra feather as a fraction of the card's half-width, so the same shape turns from a soft airborne
 * smear into a crisp contact shadow. With `ring` at 0 or above it draws an outline around the box instead.
 */
export const cardShadow = defineShape({
  name: 'card-shadow',
  about: 'A rounded card shadow on the floor whose penumbra sharpens with height, with a coloured bounce fringe or an outline ring.',
  params: { aspect: 1.4, w: 0.6, radius: 0.15, depth: 0.55, blur: 0.4, shiftx: 0, shifty: 0, turn: 0, weight: 1, tint: 0, flat: 0, ring: -1 },
  glsl: `${BOX}
vec4 shape(vec2 uv) {
  float depth = max(p_depth, 0.12);
  vec2 q = vec2(uv.x - p_shiftx, uv.y / depth - p_shifty);
  float cs = cos(p_turn), sn = sin(p_turn);
  q = vec2(cs * q.x - sn * q.y, sn * q.x + cs * q.y);
  float hw = max(p_w, 1e-4);
  float hh = hw * p_aspect;
  float d = cardBox(q, vec2(hw, hh), p_radius * hw);
  float band = smoothstep(-0.7, 0.8, q.x / hw * 0.72 - q.y / hh * 0.5);
  if (p_ring >= 0.0) {
    float t = hw * 0.08;
    float dr = abs(d - p_ring * hw) - t;
    float cov = fillw(dr, clamp(hw, 0.1, 1.0));
    vec3 ringHue = mix(mix(c0, c1, band), c2, smoothstep(-t, t * 0.5, dr));
    return vec4(ringHue, cov);
  }
  float blur = max(p_blur * hw, 1e-3);
  float feather = smoothstep(-blur, 0.0, d);
  vec3 bounce = mix(c0, c1, band);
  vec3 hue = mix(bounce, c2, smoothstep(-0.42 * hw, 0.0, d));
  float shade = 0.20 + 0.13 * feather * clamp(p_blur, 0.0, 1.0) + 0.09 * band;
  float s = clamp(hw * 0.4, 0.08, 0.4);
  float cov = (1.0 - feather) * fillw(d, s) * p_weight;
  if (p_flat > 0.5) {
    cov = fill(d);
    shade = 0.12 + 0.30 * p_weight + 0.12 * step(-0.36 * hw, d);
    hue = mix(bounce, c2, step(-0.34 * hw, d));
  }
  shade = mix(shade, 0.42 + 0.34 * shade, p_tint);
  return vec4(inked(hue * shade, d), cov);
}`,
});

/**
 * A face-on rounded card for the flat fallback: a two-tone body with an inner frame line, a central
 * diamond and four corner pips. `mark` turns the markings down (0 leaves a plain card body).
 */
export const cardFace = defineShape({
  name: 'card-face',
  about: 'A flat rounded playing card face with an inner frame, a central diamond and corner pips.',
  params: { radius: 0.15, mark: 1, flat: 0, tint: 0 },
  glsl: `${BOX}
vec4 shape(vec2 uv) {
  float rr = 0.88 * clamp(p_radius, 0.02, 0.45);
  float d = cardBox(uv, vec2(0.88), rr);
  float frame = abs(cardBox(uv, vec2(0.66), 0.66 * clamp(p_radius, 0.02, 0.45) + 0.06)) - 0.030;
  float diamond = (abs(uv.x) / 0.25 + abs(uv.y) / 0.32 - 1.0) * 0.20;
  vec2 c = abs(uv) - vec2(0.55, 0.60);
  float pip = (abs(c.x) + abs(c.y) - 0.075) * 0.62;
  float markD = min(frame, min(diamond, pip));
  float band = smoothstep(-0.9, 0.9, uv.x * 0.42 + uv.y * 0.38);
  vec3 body = mix(c0, c1, band);
  float light = mix(0.74 + 0.26 * smoothstep(-0.95, 0.85, uv.y * 0.8 + uv.x * 0.22), 1.0, p_flat);
  vec3 hue = body * light;
  float dots = fillw(markD, 0.10) * p_mark;
  hue = mix(hue, c2 * mix(1.0, 0.9 + 0.22 * smoothstep(-0.9, 0.9, uv.y), p_flat), dots);
  float shade = mix(1.0, 1.15, p_tint);
  return vec4(inked(hue * shade, d), fill(d));
}`,
});
