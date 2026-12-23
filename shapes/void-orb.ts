// Shapes for a void sphere of nothingness: `voidSphere` draws the deep dark turbulent orb (with glow: 0 so
// it genuinely darkens what sits behind it), and `voidRim` draws the thin eerie bright event-horizon rim on top.
import { defineShape } from '../core/define.ts';

/**
 * The dark sphere of nothingness. Drawn with glow: 0 so its abyssal centre darkens the backdrop, while a
 * subtle deep-tinted swirl near the inner rim lets any game recolour shift its hue cleanly.
 */
export const voidSphere = defineShape({
  name: 'void-sphere',
  about: 'A dark turbulent sphere of nothingness shading deeply into its centre, drawn without glow.',
  params: { radius: 0.72, swirl: 1.2, throb: 0, tint: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float on = step(0.012, p_radius);
  float r = length(uv);
  float d = r - p_radius;
  float rn = clamp(r / max(p_radius, 0.001), 0.0, 1.0);
  // Subtle dark abyssal eddies churning inside the sphere so it reads as a 3D void rather than a flat disc.
  float spin = T * (1.2 + 0.45 * p_swirl);
  vec2 q = rot2(spin + rn * p_swirl * 1.4) * (uv / max(p_radius, 0.05)) * 2.2;
  float n = fbm(q + vec2(mod(PLAY * 29.0, 40.0), mod(PLAY * 47.0, 40.0)));
  vec3 abyss = c0 * 0.09;
  vec3 edgeShade = mix(c0 * 0.48, c1 * 0.72, smoothstep(0.68, 1.0, rn));
  vec3 col = mix(abyss, edgeShade, smoothstep(0.45, 0.98, rn) * (0.72 + 0.45 * n));
  // Keep the pupil dark while carrying the player's second colour through
  // the swirling mantle, all the way out to the brighter accent rim.
  float mantle = smoothstep(0.08, 0.64, rn + 0.18 * n);
  vec3 dye = mix(c0, c1, smoothstep(0.74, 1.0, rn)) * (0.14 + mantle * (0.43 + 0.22 * n));
  col = mix(col, dye, p_tint);
  // Subtle shadow-crescent shading gives spherical volume.
  float sphereShade = 0.84 + 0.16 * clamp(dot(uv / max(p_radius, 0.01), vec2(-0.55, 0.65)), -1.0, 1.0);
  col *= sphereShade + p_throb * 0.12 * smoothstep(0.6, 1.0, rn);
  float a = fillw(d, max(p_radius, 0.12)) * on;
  return vec4(inked(col, d), a);
}`,
});

/**
 * The thin, bright event-horizon rim hugging `voidSphere`, with subtle crawling corona ripples.
 * Painted in c0 (bad/primary), c1 (core) and c2 (secondary); fades cleanly to zero inside the quad.
 */
export const voidRim = defineShape({
  name: 'void-rim',
  about: 'A thin bright event-horizon rim with subtle crawling ripples around a void sphere.',
  params: { radius: 0.72, width: 0.055, hot: 0.45, ripple: 0.018, halo: 0.18, glow: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float on = step(0.012, p_radius) * step(0.002, p_width);
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float wave = sin(ang * 5.0 - T * 4.5 + PLAY * 6.283) * 0.55
             + sin(ang * 9.0 + T * 6.5 - PLAY * 11.7) * 0.30
             + cos(ang * 13.0 - T * 8.0 + PLAY * 19.3) * 0.15;
  float rad = p_radius + wave * p_ripple * p_radius;
  float hw = max(p_width * 0.5, PIXEL * 0.74);
  float dr = abs(r - rad);
  float dLine = dr - hw;

  float body = fillw(dLine, 0.12) * on;
  float core = fillw(dr - hw * (0.36 + 0.32 * clamp(p_hot, 0.0, 1.0)), 0.09) * on;

  float border = (1.0 - smoothstep(0.82, 1.0, max(abs(uv.x), abs(uv.y))));
  float glowA = EDGE * p_glow * 0.82 * halo(max(dLine, 0.0), p_halo) * border * on;

  float b = max(body, 1e-4);
  vec3 band = mix(c0, c1, clamp(core / b * (0.62 + 0.38 * p_hot), 0.0, 1.0));
  float inkD = dLine * max(1.0, 0.14 / max(hw, 1e-4));
  band = inked(band, inkD);

  vec3 outRgb = mix(c2, c0, clamp(glowA * 1.45, 0.0, 1.0));
  float a = body + glowA * (1.0 - body);
  vec3 rgb = (band * body + outRgb * glowA * (1.0 - body)) / max(a, 1e-4);
  return vec4(rgb, a);
}`,
});
