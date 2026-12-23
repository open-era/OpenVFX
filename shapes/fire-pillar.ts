// Twisting flame pillar shape: a roaring vertical column of fire with a scorching core and spiralling flame bands.
import { defineShape } from '../core/define.ts';

/** Keep the floor signal intact in small pixel views until the fire takes its place. */
export const pillarRing = defineShape({
  name: 'pillar-ring',
  about: 'A two-tone floor marker with a minimum stroke in art pixels.',
  params: { radius: 0.65, width: 0.15 },
  glsl: `vec4 shape(vec2 uv) {
  float line = length(uv) - p_radius;
  float halfBand = max(p_width * 0.5, max(0.78 * PIXEL, 0.52 * length(fwidth(uv))));
  float edge = abs(line) - halfBand;
  vec3 col = mix(c1, c0, step(0.0, line));
  return vec4(inked(col, edge * 1.8), stroke(line, halfBand) * step(0.001, p_width));
}`,
});

/**
 * A roaring vertical column of fire anchored near the bottom of its quad (`base` to `top` in uv.y).
 * `reach` (0..1) drives both the 0.15 s upward eruption and the downward collapse into smoke; `cool` (0..1) cools
 * the core toward the deeper shade as the pillar falls back to the floor.
 *
 * Soft themes draw a scorching hot core, diagonal helical flame ribs, jagged crown tongues and a soft bloom;
 * flat themes (`flat > 0.5`) draw a bold three-tone cel-shaded flame silhouette with crisp ink outlines and no alpha smudges.
 */
export const flamePillar = defineShape({
  name: 'flame-pillar',
  about: 'A roaring, twisting vertical flame column rising from the ground with a hot core, helical bands and jagged crown tongues.',
  params: {
    base: -0.82,
    top: 0.78,
    colW: 0.44,
    reach: 1,
    twist: 1.8,
    scroll: 7.5,
    licks: 1,
    cool: 0,
    flat: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  if (p_reach <= 0.015) return vec4(0.0);

  float span = max(p_top - p_base, 0.01);
  float h = (uv.y - p_base) / span;
  float tip = clamp(p_reach, 0.0, 1.0);
  float hn = h / max(tip, 0.001);

  // Wrapped upward scroll phase so GPU hash precision stays exact at any time.
  float tScroll = mod(T * p_scroll, 62.831853);
  float phase = h * p_twist * 6.2831853 - tScroll + PLAY * 6.2831853;

  // Energetic helical S-sway along the column, rooted cleanly at the floor.
  float swayMask = smoothstep(0.0, 0.18, h) * (1.0 - smoothstep(0.75, 1.12, hn));
  float sway = sin(phase) * p_colW * 0.15 * swayMask;
  float x = uv.x - sway;
  float xn = x / max(p_colW, 0.01);

  // Turbulent rising flame licks + strong counter-twisting diagonal helical bands.
  vec2 nUv = vec2(xn * 1.9 + sin(phase) * 0.35, h * 3.8 - mod(T * p_scroll * 0.62, 64.0)) + PLAY * 13.7;
  float turb = fbm(nUv) - 0.48;
  float s1 = sin(phase + xn * 2.6);
  float s2 = sin(phase * 1.5 - xn * 2.2 + 1.2);
  float helix = s1 * 0.65 + s2 * 0.35;

  // Column profile: wide rooted base, full vertical pillar up to hn = 0.80, then roaring jagged flame crown at the top.
  float rootFlare = 1.0 + 0.24 * (1.0 - smoothstep(0.0, 0.18, h));
  float topTaper = pow(clamp((1.0 - smoothstep(0.78, 1.06, hn)), 0.0, 1.0), 0.65);
  float lickMask = p_licks * smoothstep(0.0, 0.12, h) * (1.0 - smoothstep(0.15, 1.12, hn));
  // Carved helical ridges along the sides make the pillar visibly twist upward.
  float wOuter = p_colW * rootFlare * topTaper + p_colW * (0.32 * turb + 0.20 * s1) * lickMask;
  wOuter = max(wOuter, 0.001);

  // Rounded base seated smoothly into the ground ring (avoids a flat horizontal bar at y = 0).
  float baseCurve = 0.045 * (1.0 - min(1.0, xn * xn * 0.72));
  float dBot = -(h + baseCurve) * span;
  // Jagged roaring flame tongues licking up past the crown.
  float crownTongues = (0.11 * turb + 0.055 * cos(xn * 4.5 + phase * 0.7)) * p_licks * smoothstep(0.12, 0.45, tip);
  float dTop = (h - tip - crownTongues) * span;
  float dSide = abs(x) - wOuter;
  float d = max(dSide, max(dBot, dTop));

  // Scorching twisted inner core + bright spiralling surface bands.
  float coreW = p_colW * (0.46 + 0.12 * s2) * pow(clamp((1.0 - smoothstep(0.45, 0.96, hn)), 0.0, 1.0), 0.75);
  float dCore = max(abs(x + sway * 0.35) - max(coreW, 0.001), max(dBot, dTop));
  float band = smoothstep(0.12, 0.88, helix) * smoothstep(0.0, 0.12, hn) * (1.0 - smoothstep(0.18, 1.02, hn));
  float heat = 1.0 - p_cool * 0.72;

  // Keep halo strictly inside all four quad borders so quad-clipped stays near 0%.
  vec2 border = 1.0 - smoothstep(0.80, 0.98, abs(uv));
  float edgeMask = border.x * border.y;

  if (p_flat > 0.5) {
    float body = fill(d);
    if (body <= 0.001) return vec4(0.0);
    // Bold cel-shaded bands: c1 deep outer tongues & helical troughs, c0 vivid flame pillar + bands, c2 scorching core.
    float midMask = step(d, -p_colW * 0.18) * step(-0.35, helix) + step(0.42, band) * step(d, -p_colW * 0.04);
    float coreMask = step(dCore, 0.0) * step(p_cool, 0.55);
    vec3 col = mix(c1, c0, clamp(midMask, 0.0, 1.0));
    col = mix(col, c2, clamp(coreMask + step(0.76, band) * step(p_cool, 0.35), 0.0, 1.0));
    float inkScale = max(1.0, 0.18 / max(tip * p_colW, 0.02));
    return vec4(inked(col, d * inkScale), body);
  }

  float body = fill(d);
  float glowA = EDGE * 0.56 * halo(max(d, 0.0), 0.24) * edgeMask * smoothstep(0.0, 0.12, tip);
  float cov = max(body, glowA);
  if (cov <= 0.001) return vec4(0.0);

  float inner = clamp(-d / max(p_colW * 0.65, 0.01), 0.0, 1.0);
  float coreCov = fillw(dCore, 0.55);
  // Deep troughs between helical bands make the spiralling flames pop dramatically.
  float bandShade = clamp(inner * 0.78 + band * 0.55 - (1.0 - band) * 0.18, 0.0, 1.0);
  vec3 col = mix(c1, c0, smoothstep(0.0, 0.62, bandShade));
  col = mix(col, c2, clamp((coreCov * 0.88 + band * 0.48) * heat, 0.0, 1.0));
  vec3 outRgb = mix(mix(c1, c0, 0.55), col, clamp(body / max(cov, 0.001), 0.0, 1.0));
  return vec4(outRgb, cov * (0.85 + 0.15 * heat));
}`,
});
