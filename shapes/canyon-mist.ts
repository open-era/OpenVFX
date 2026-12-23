import { defineShape } from '../core/define.ts';

/**
 * The mist held between the two canyon walls. It is both the ordinary 2D fallback of the `fx.volume` mist box and
 * the drawing the flat themes use. A lightning strike at the top (`STRIKE`) lights the bank from within, and the
 * thunder pressure front ripples outward through the vapour as expanding arcs.
 */
export const canyonMist = defineShape({
  name: 'canyon-mist',
  about: 'A rolling bank of canyon mist held between two walls, lit by a lightning flash and rippled by expanding pressure fronts.',
  params: { density: 1, phase: 0, drift: 0.7, fade: 1, lit: 0, ripple: 0, amp: 1, fronts: 3 },
  thin: 'fade',
  glsl: `float mistLobe(vec2 q, vec2 c, vec2 r, float dissolve) {
  return (length((q - c) / r) - 1.0 + dissolve) * min(r.x, r.y);
}
vec4 shape(vec2 uv) {
  float fade = clamp(p_fade, 0.0, 1.0);
  if (fade <= 0.001) return vec4(0.0);
  float density = clamp(p_density, 0.25, 2.0);
  float lit = max(p_lit, 0.0);
  float ripple = p_ripple;
  float amp = max(p_amp, 0.0);
  float fronts = clamp(p_fronts, 1.0, 6.0);
  float phase = p_phase;
  vec2 q2 = vec2(uv.x * ASPECT, uv.y);
  float r = length(q2 - vec2(0.0, 0.68));
  float gy = clamp((uv.y + 1.0) * 0.5, 0.0, 1.0);
  if (EDGE < 0.2) {
    // Flat styles: a cel-shaded bank of billows held between the canyon walls with crisp ripple arcs through it.
    float f = 0.78 + 0.26 * clamp(density, 0.4, 1.8);
    float dissolve = (1.0 - fade) * 1.55;
    float d = 9.0;
    d = min(d, mistLobe(uv, vec2(0.0, -1.0 + 0.30 * f), vec2(0.98 * f + 0.10, 0.22 * f + 0.08), dissolve));
    d = min(d, mistLobe(uv, vec2(-0.80, -1.0 + 0.50 * f), vec2(0.31 * f, 0.30 * f + 0.07), dissolve));
    d = min(d, mistLobe(uv, vec2(-0.42, -1.0 + 0.58 * f), vec2(0.34 * f, 0.34 * f + 0.07), dissolve));
    d = min(d, mistLobe(uv, vec2(0.02, -1.0 + 0.60 * f), vec2(0.34 * f, 0.36 * f + 0.07), dissolve));
    d = min(d, mistLobe(uv, vec2(0.46, -1.0 + 0.58 * f), vec2(0.34 * f, 0.34 * f + 0.07), dissolve));
    d = min(d, mistLobe(uv, vec2(0.82, -1.0 + 0.50 * f), vec2(0.31 * f, 0.29 * f + 0.07), dissolve));
    d = min(d, mistLobe(uv, vec2(-0.60, -1.0 + 0.70 * f), vec2(0.26 * f, 0.27 * f + 0.06), dissolve));
    d = min(d, mistLobe(uv, vec2(-0.16, -1.0 + 0.77 * f), vec2(0.28 * f, 0.29 * f + 0.06), dissolve));
    d = min(d, mistLobe(uv, vec2(0.30, -1.0 + 0.75 * f), vec2(0.28 * f, 0.28 * f + 0.06), dissolve));
    d = min(d, mistLobe(uv, vec2(0.68, -1.0 + 0.66 * f), vec2(0.25 * f, 0.24 * f + 0.06), dissolve));
    d += 0.028 * (fbm(vec2(uv.x * 4.4 + phase * 5.0, uv.y * 4.4)) - 0.5);
    float shade = clamp(0.30 + 0.62 * fbm(vec2(uv.x * 2.8 + phase * 9.0, uv.y * 3.4 - T * 0.3)), 0.0, 1.0);
    vec3 col = mix(c0, c1, shade);
    float light = lit * (0.42 + 0.58 * (1.0 - 0.6 * gy) + 0.24 * shade);
    col = mix(col, c2, clamp(light, 0.0, 1.0));
    float cover = fillw(d, 0.22) * step(0.015, fade);
    float arcD = 9.0;
    for (int i = 0; i < 5; ++i) {
      float fi = float(i);
      float rr = ripple * 2.35 - fi * 0.5;
      float on = step(0.05, rr) * step(rr, 2.3) * step(fi + 0.5, fronts);
      float wd = 0.075 + 0.035 * (1.0 - clamp(rr / 2.3, 0.0, 1.0));
      arcD = min(arcD, mix(9.0, abs(r - rr) - wd, on));
    }
    arcD = max(arcD, d);
    float arcCover = fillw(arcD, 0.16) * clamp(amp, 0.0, 1.2) * step(0.015, fade);
    col = mix(col, c2, clamp(arcCover * 1.3, 0.0, 1.0));
    return vec4(inked(col, d), max(cover, arcCover));
  }
  // Soft styles: a rolling bank of mist with pressure rings travelling outward through the vapour.
  float drift = T * p_drift * 0.38 + phase * 5.1;
  vec2 q = vec2(uv.x * 2.0 + drift, uv.y * 2.25 + phase * 2.3);
  vec2 radial = normalize(q2 - vec2(0.0, 0.68) + vec2(0.0001, 0.0001));
  float theta = r * (2.7 + 0.62 * fronts) - ripple * 13.0;
  float wave = 0.5 + 0.5 * sin(theta);
  float crest = pow(wave, 2.4);
  float fall = (1.0 - smoothstep(0.2, 2.25, r));
  q += radial * crest * fall * amp * 0.34;
  float n1 = fbm(q);
  float n2 = fbm(q * 2.3 + vec2(3.1, -1.7));
  float billow = n1 * 0.62 + n2 * 0.38;
  float top = 0.55 + 0.46 * (billow - 0.5) - 0.09 * uv.x * uv.x + 0.04 * sin(uv.x * 3.1 + phase * 6.0);
  float body = 1.0 - smoothstep(top - 0.25, top + 0.15, gy);
  float side = (1.0 - smoothstep(0.70, 1.05, abs(uv.x) + 0.14 * (n2 - 0.5)));
  float base = smoothstep(-0.01, 0.09, gy);
  float dens = body * side * base * (0.52 + 0.66 * billow);
  float fogLevel = clamp(dens * (0.70 + 0.48 * density), 0.0, 0.94) * fade;
  float shade = clamp(0.08 + 0.78 * billow, 0.0, 1.0);
  vec3 col = mix(c0, c1, shade);
  float light = lit * (0.34 + 0.66 * (1.0 - gy * 0.7) + 0.26 * billow) * exp(-r * 0.5);
  float crestGlow = crest * fall * amp * (0.5 + 0.6 * billow) * body;
  float glow = clamp(light + crestGlow * 1.45, 0.0, 1.35);
  col = mix(col, c2, clamp(glow, 0.0, 1.0));
  float a = clamp(fogLevel * (0.78 + 0.32 * min(glow, 1.1)), 0.0, 0.95);
  return vec4(col, a);
}`,
});

/**
 * The canyon floor between the walls. A pool of lightning light gathers on the ground under the strike and rings of
 * thunder pressure roll outward across it from the back of the canyon. Lies flat on the floor (`space: 'ground'`).
 */
export const canyonFloor = defineShape({
  name: 'canyon-floor',
  about: 'A strip of canyon floor glowing under a lightning flash with rings of thunder pressure rolling outward across it.',
  params: { ripple: 0, amp: 1, lit: 0, fade: 1, phase: 0 },
  thin: 'fade',
  glsl: `vec4 shape(vec2 uv) {
  float fade = clamp(p_fade, 0.0, 1.0);
  if (fade <= 0.001) return vec4(0.0);
  float amp = max(p_amp, 0.0);
  float ripple = p_ripple;
  float lit = max(p_lit, 0.0);
  vec2 q = vec2(uv.x, (uv.y + 0.22) * 0.86);
  float r = length(q);
  float clip = (1.0 - smoothstep(0.78, 1.02, abs(uv.x))) * (1.0 - smoothstep(0.72, 1.0, abs(uv.y))) * (1.0 - smoothstep(0.52, 1.16, r));
  if (EDGE < 0.2) {
    // Flat styles: clean crisp rings of thunder pressure rolling outward across the floor.
    float arcD = 9.0;
    for (int i = 0; i < 5; ++i) {
      float fi = float(i);
      float rr = ripple * 1.12 - fi * 0.2;
      float on = step(0.04, rr) * step(rr, 0.96);
      float wd = 0.055 + 0.035 * (1.0 - clamp(rr / 0.96, 0.0, 1.0));
      arcD = min(arcD, mix(9.0, abs(r - rr) - wd, on));
    }
    float ringCover = fillw(arcD, 0.16) * clamp(amp, 0.0, 1.2) * step(0.015, fade);
    vec3 col = mix(c0, c2, 0.80);
    return vec4(col, ringCover);
  }
  // Soft styles: a soft pool of flash-lit floor with luminous rings sweeping across it.
  float theta = r * 5.0 - ripple * 13.5;
  float wave = 0.5 + 0.5 * sin(theta);
  float crest = pow(wave, 2.6);
  float rings = crest * clip * amp;
  float pool = clip * (0.10 + 0.34 * lit * exp(-r * 0.7));
  float shade = clamp(0.25 + 0.60 * rings + 0.50 * lit * exp(-r * 0.8), 0.0, 1.0);
  vec3 col = mix(c0, c1, shade);
  col = mix(col, c2, clamp(rings * 1.05 + lit * 0.45 * exp(-r * 0.9), 0.0, 1.0));
  float a = clamp((pool + rings * 0.78) * fade, 0.0, 0.9);
  return vec4(col, a);
}`,
});
