// Loot beam shapes: a tall vertical pillar of light and a twinkling star crown for high-rarity drops.
// Both loop seamlessly over U in 0..1 (strictly periodic in U, using PLAY, never reading T or SEED).
import { defineShape } from '../core/define.ts';

/**
 * A vertical pillar of light: c0 main beam sheath, c1 hot inner core.
 * Animate `reach` 0..1 for the fast upward launch, and `width` 1..0 on close so flat themes narrow cleanly to nothing.
 * `loop` is 1 when looping (reads U) and 0 during the non-looping launch (reads `phase` ramped to 0 at hand-off).
 */
export const lootPillar = defineShape({
  name: 'loot-pillar',
  about: 'A tall pillar of light, bright at the base and fading or tapering toward the top, with subtle rising energy shimmer.',
  params: {
    reach: 1,
    width: 0.44,
    taper: 0.48,
    shimmer: 1,
    loop: 1,
    phase: 0,
    calm: 0,
    bloom: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float TAU = 6.2831853;
  float ph = p_loop * U + p_phase;
  float h = (uv.y + 1.0) * 0.5;
  float ax = abs(uv.x);
  // Leave generous margin at bottom (h0 = 0.08) and top (h1 = 0.94) so base glow and top tip never touch the quad border.
  float h0 = 0.08;
  float top = h0 + (0.94 - h0) * clamp(p_reach, 0.001, 1.0);

  if (h > top + 0.05 || h < 0.01 || p_width <= 0.004) return vec4(0.0);

  // Local height along the current pillar span, 0 at floor .. 1 at top tip.
  float hn = clamp((h - h0) / max(top - h0, 0.001), 0.0, 1.0);
  float motion = 1.0 - 0.8 * p_calm;

  // Gentle breathing pulse (1 cycle per period) + rising shimmer wave (2 cycles per period, strictly periodic).
  float breath = 0.5 - 0.5 * cos(TAU * ph);
  float wave = 0.5 + 0.5 * sin(hn * 14.0 - TAU * 2.0 * ph * motion + PLAY * 6.2831);
  float shimmer = p_shimmer * (0.14 * breath + 0.18 * wave * motion);

  // Pillar half-width: flares slightly at the base over the item, then narrows smoothly skyward.
  float baseFlare = 0.24 * exp(-hn * 8.5);
  float tipPinch = mix((1.0 - smoothstep(0.86, 1.0, hn)), 1.0, EDGE);
  float halfW = p_width * (1.0 + baseFlare - p_taper * pow(hn, 0.75)) * tipPinch * (1.0 + 0.08 * shimmer);
  halfW = max(halfW, 0.0);

  // Signed distance to the vertical shaft; scale vertical cap by quad aspect so toon ink thickness matches the sides.
  float aspectY = SIZE.y / max(SIZE.x, 0.01);
  float dSide = ax - halfW;
  float dCap = max(h0 - h, h - top) * 2.0 * aspectY;
  float d = max(dSide, dCap);

  // Guard for flat/pixel themes: vanish cleanly before collapsing into a 1px dark ink sliver or stray dot.
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float minW = max(0.75 * px, 0.04 * (1.0 - EDGE));
  float vis = step(minW, halfW);

  // In glowing themes the pillar is brightest at the bottom and fades softly toward the top.
  // In flat themes (toon/pixel) it stays solid and tapers into a sleek spire so there is no grey haze or checkerboard.
  float softFade = pow(clamp(1.0 - hn * 0.92, 0.0, 1.0), 0.72) * smoothstep(h0 - 0.03, h0 + 0.02, h) * (0.86 + 0.24 * shimmer);
  float vertA = mix(1.0, softFade, EDGE);

  float body = fillw(d, clamp(halfW * 2.1, 0.16, 0.7)) * vertA * vis;
  float edgeFade = (1.0 - smoothstep(0.76, 0.96, ax)) * (1.0 - smoothstep(0.86, 0.98, abs(uv.y)));
  float glowA = EDGE * 0.58 * p_bloom * halo(max(d, 0.0), p_width * 1.15 + 0.08) * softFade * edgeFade * vis;
  float a = max(body, glowA);

  // Bright inner core shaft (c1) inside the coloured sheath (c0), strongest near the item at the bottom.
  // Smooth glowing gradient in soft themes; crisp cel-shaded core stripe in flat (toon/pixel) themes.
  float inner = 1.0 - clamp(ax / max(halfW, 0.001), 0.0, 1.0);
  float coreField = inner + 0.16 * (1.0 - hn) + 0.12 * shimmer;
  float coreMask = smoothstep(mix(0.60, 0.32, EDGE), mix(0.66, 0.82, EDGE), coreField);
  vec3 hi = mix(c1, mix(c0 * 1.15, c1, 0.88), EDGE);
  vec3 rgb = mix(c0, hi, coreMask * mix(0.92, 0.95, EDGE));

  // Scale ink outline proportionally to local shaft width so the slender upper beam never turns all ink in toon.
  float inkD = d * max(1.0, 0.24 / max(halfW, 0.001));
  vec3 col = mix(c0, inked(rgb, inkD), clamp(body / max(a, 0.0001), 0.0, 1.0));
  return vec4(col, a);
}`,
});

/**
 * A seamless twinkling star crown for the top of high-rarity loot beams (4 or 6 crisp rays + radiant centre).
 * Uses PLAY and periodic U (never SEED), so it loops seamlessly across periods.
 */
export const lootCrown = defineShape({
  name: 'loot-crown',
  about: 'A twinkling symmetrical star crown with soft halo for high-rarity loot beams; loops seamlessly.',
  params: {
    spikes: 4,
    radius: 0.82,
    inner: 0.24,
    sharp: 2.1,
    bloom: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float n = max(3.0, floor(p_spikes + 0.5));
  float ang = atan(uv.y, uv.x);
  float sector = fract(ang / 6.2831853 * n + 0.5);
  float s = abs(sector - 0.5) * 2.0;
  float edge = mix(p_inner, 1.0, pow(1.0 - s, p_sharp)) * p_radius;
  float d = r - edge;

  float body = fillw(d, 0.45);
  float edgeFade = 1.0 - smoothstep(0.84, 1.0, r);
  float glowA = EDGE * 0.68 * p_bloom * halo(max(d, 0.0), 0.26) * edgeFade;
  float a = max(body, glowA);

  vec3 lit = mix(c1, c0, smoothstep(0.0, p_radius * 0.7, r));
  vec3 col = mix(c0, inked(lit, d), clamp(body / max(a, 0.0001), 0.0, 1.0));
  return vec4(col, a);
}`,
});
