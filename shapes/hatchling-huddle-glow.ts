// Shapes for nature.hatchling-huddle-glow: a broad leaf lying on the ground and a tiny glowing hatchling.
import { defineShape } from '../core/index.ts';

/**
 * A broad pointed leaf lying on the ground (`space: 'ground'`), stem toward the huddle: c0 leaf body,
 * c1 deeper edge and underside shade, c2 midrib, side veins and the warm light spilling from the nest.
 */
export const broadLeaf = defineShape({
  name: 'hatchling-leaf',
  about: 'A long pointed leaf with a stem, midrib and side veins, warmed from its stem end by a nearby glow.',
  params: { width: 0.36, veins: 5, bend: 0, glow: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  // The blade bows gently off the ground.
  float y = uv.y - p_bend * x * x * 0.55;
  // Blade from a narrow base at x = -0.72 to a pointed tip at x = 0.96.
  float s = clamp((x + 0.72) / 1.68, 0.0, 1.0);
  float prof = max(0.0, sin(3.14159265 * pow(max(s, 1e-5), 0.72)));
  float w = max(0.05, p_width) * pow(prof, 0.85);
  // One side of the blade is a touch fuller, as a real leaf is.
  float wSide = w * (1.0 + 0.07 * smoothstep(-w, w, y));
  float dBlade = max(abs(y) - wSide, max(-0.74 - x, x - 0.96));
  // Thin stem running back toward the middle of the bed.
  float dStem = max(abs(y) - 0.022, abs(x + 0.85) - 0.16);
  float d = min(dBlade, dStem);
  // Midrib and slanting side veins.
  float dMid = max(abs(y) - 0.022 * (1.0 - 0.5 * s), max(-0.72 - x, x - 0.84));
  float veinN = max(2.0, floor(p_veins + 0.5));
  float vs = (x - abs(y) * 0.75 + 0.72) / 1.68;
  float vc = fract(vs * veinN + 0.2) - 0.5;
  float dSide = abs(vc) * (1.344 / veinN) - 0.014 * (1.0 - 0.6 * s);
  dSide = max(dSide, max(dBlade + 0.025, abs(x - 0.08) - 0.60));
  float dVein = min(dMid, dSide);
  // Light comes from the stem end, where the huddle sits.
  float fromStem = 1.0 - s;
  float lit = clamp(p_glow * (0.30 + 0.70 * fromStem), 0.0, 1.2);
  float inner = clamp((w - abs(y)) / max(0.05, p_width * 0.55), 0.0, 1.0);
  // The lower half and thin edges of the blade stay in the deeper c1 shade; the upper face takes c0.
  float sideLit = smoothstep(-0.35, 0.55, y / max(wSide, 0.05));
  float tone = clamp(0.34 * inner + 0.48 * sideLit + 0.22 * fromStem, 0.0, 1.0);
  vec3 body = mix(c1, c0, tone);
  body = mix(body, c2, clamp(lit * fromStem * 0.60 * inner, 0.0, 0.85));
  // Veins are dark against the blade away from the light and glow warm close to the huddle.
  vec3 veinDark = mix(c1, INK, 0.30);
  vec3 veinCol = mix(veinDark, c2, clamp(lit * fromStem * 0.90, 0.0, 0.88));
  float mVein = fillw(dVein, 0.08);
  vec3 col = mix(body, veinCol, mVein);
  float mStem = fillw(dStem, 0.10);
  col = mix(col, mix(c1, c0, 0.45 + 0.35 * lit), mStem * 0.85);
  return vec4(inked(col, d), fill(d));
}`,
});

/**
 * A little newly hatched creature, upright: plump body, big round head with tiny ear tufts, tucked arms,
 * a small beak, dark eyes with glints and a breathing belly light.
 * c0 lit body, c1 warm glow heart, rim, cheeks, beak highlight and glints, c2 warmer aura around the belly.
 */
export const hatchling = defineShape({
  name: 'hatchling',
  about: 'A small upright glowing hatchling with ear tufts, bright eyes and a pulsing belly light.',
  params: { glow: 0.7, breath: 0.5, seed: 0.5 },
  glsl: `float hhSmin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
vec4 shape(vec2 uv) {
  float b = clamp(p_breath, 0.0, 1.0);
  // Inhale swells the little body a touch taller.
  vec2 q = vec2(uv.x / (1.0 + 0.015 * b), uv.y / (1.012 + 0.045 * b));
  // Plump egg body, round head, smoothly joined with a small neck.
  float dBody = (length(vec2(q.x / 0.52, (q.y + 0.28) / 0.50)) - 1.0) * 0.50;
  float dHead = (length(vec2((q.x - 0.02 * (p_seed - 0.5)) / 0.42, (q.y - 0.38) / 0.40)) - 1.0) * 0.40;
  float d = hhSmin(dBody, dHead, 0.04);
  // Tiny ear tufts on the crown.
  float dTuftL = length(q - vec2(-0.26, 0.72)) - 0.095;
  float dTuftR = length(q - vec2(0.26, 0.72)) - 0.095;
  d = hhSmin(d, min(dTuftL, dTuftR), 0.035);
  // Little arms tucked at the sides.
  float dArmL = (length(vec2((q.x + 0.52) / 0.15, (q.y + 0.12) / 0.21)) - 1.0) * 0.15;
  float dArmR = (length(vec2((q.x - 0.52) / 0.15, (q.y + 0.12) / 0.21)) - 1.0) * 0.15;
  d = hhSmin(d, min(dArmL, dArmR), 0.04);
  float inside = clamp(-d / 0.20, 0.0, 1.0);
  // c0 lit body shaded deeper toward the underside and rim with ink (keeps the hue).
  vec3 shadeCol = mix(c0, INK, 0.40);
  vec3 col = mix(shadeCol, c0, 0.22 + 0.74 * inside * smoothstep(-0.80, 0.66, q.y));
  // Breathing belly light: a c2 aura around a hot c1 heart.
  float bd = length(vec2(q.x / 0.21, (q.y + 0.34) / 0.23));
  float belly = 1.0 - smoothstep(0.0, 1.0, bd);
  float aura = 1.0 - smoothstep(0.35, 1.40, length(vec2(q.x / 0.36, (q.y + 0.30) / 0.38)));
  float glowAmt = clamp(p_glow, 0.0, 1.5) * (0.70 + 0.30 * b);
  col = mix(col, c2, clamp(aura * glowAmt * 0.60, 0.0, 1.0));
  col = mix(col, c1, clamp(belly * glowAmt * 0.94, 0.0, 1.0));
  // Glowing rim along the crown and shoulders.
  col = mix(col, c1, clamp(0.36 * glowAmt * (1.0 - inside) * smoothstep(0.02, 0.60, q.y), 0.0, 1.0));
  // Soft cheeks.
  float cheeks = 1.0 - smoothstep(0.0, 1.0, length(vec2((abs(q.x) - 0.30) / 0.10, (q.y - 0.13) / 0.08)));
  col = mix(col, c1, clamp(cheeks * 0.38 * (0.4 + 0.6 * glowAmt), 0.0, 1.0));
  // Small bright beak below the eyes.
  float dBeak = abs(q.x) * 1.9 + abs(q.y - 0.19) - 0.075;
  col = mix(col, mix(c2, c1, 0.55), fillw(dBeak, 0.08));
  // Dark eyes with a bright glint.
  float ex = 0.19 + 0.015 * (p_seed - 0.5);
  float dEyeL = (length(vec2((q.x + ex) / 0.085, (q.y - 0.40) / 0.105)) - 1.0) * 0.085;
  float dEyeR = (length(vec2((q.x - ex) / 0.085, (q.y - 0.40) / 0.105)) - 1.0) * 0.085;
  float dEye = min(dEyeL, dEyeR);
  col = mix(col, INK, fillw(dEye, 0.06) * 0.94);
  float dGlintL = length(q - vec2(-ex - 0.026, 0.438)) - 0.027;
  float dGlintR = length(q - vec2(ex - 0.026, 0.438)) - 0.027;
  float dGlint = min(dGlintL, dGlintR);
  col = mix(col, c1, fillw(dGlint, 0.035));
  return vec4(inked(col, d), fill(d));
}`,
});
