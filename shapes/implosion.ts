// Shapes for implosion collapse: a shrinking dark void core (`implosionWell`, drawn without glow so it
// actually darkens what is behind it) and a tightening bright rim (`implosionRim`, drawn with glow on top).
import { defineShape } from '../core/define.ts';

/**
 * The shrinking dark core of an implosion. Drawn with glow: 0 so its deep centre darkens the backdrop, while
 * shading outward into c0 (secondary) and c1 (primary) so any game recolour shifts its entire hue.
 */
export const implosionWell = defineShape({
  name: 'implosion-well',
  about: 'A shrinking dark void disc that shades outward into c0 and c1, drawn without glow so its centre darkens.',
  params: { radius: 0.72, twist: 0.8 },
  glsl: `vec4 shape(vec2 uv) {
  float on = step(0.012, p_radius);
  float r = length(uv);
  float d = r - p_radius;
  float rn = clamp(r / max(p_radius, 0.001), 0.0, 1.0);
  float ang = atan(uv.y, uv.x);
  // Subtle inward pressure bands that tighten as the core shrinks.
  float grain = 0.86 + 0.14 * sin(ang * 7.0 + p_twist * (1.0 - rn) * 4.0 + PLAY * 6.283)
              * sin(rn * 9.0 - U * 8.0 + PLAY * 13.0);
  vec3 voidCol = c0 * 0.12;
  vec3 rimTint = mix(c0 * 0.68, c1 * 0.88, smoothstep(0.62, 1.0, rn));
  vec3 col = mix(voidCol, rimTint, smoothstep(0.24, 0.96, rn)) * grain;
  float a = fillw(d, max(p_radius, 0.12)) * on;
  return vec4(inked(col, d), a);
}`,
});

/**
 * The bright rim tightening around `implosionWell`. Shares the same `radius` curve so it hugs the collapsing
 * core edge, brightening toward c1 (core) as compression peaks and fading cleanly to zero inside the quad.
 */
export const implosionRim = defineShape({
  name: 'implosion-rim',
  about: 'A bright tightening rim with a hot inner line and outer glow halo around a collapsing core.',
  params: { radius: 0.72, width: 0.08, hot: 0.4, halo: 0.22, glow: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float on = step(0.012, p_radius) * step(0.002, p_width);
  float r = length(uv);
  float hw = max(p_width * 0.5, PIXEL * 0.72);
  float dr = abs(r - p_radius);
  float dLine = dr - hw;

  float body = fillw(dLine, 0.16) * on;
  float core = fillw(dr - hw * (0.35 + 0.35 * clamp(p_hot, 0.0, 1.0)), 0.12) * on;

  float border = (1.0 - smoothstep(0.82, 1.0, max(abs(uv.x), abs(uv.y))));
  float glowA = EDGE * p_glow * 0.82 * halo(max(dLine, 0.0), p_halo) * border * on;

  float b = max(body, 1e-4);
  vec3 band = mix(c0, c1, clamp(core / b * (0.65 + 0.35 * p_hot), 0.0, 1.0));
  float inkD = dLine * max(1.0, 0.14 / max(hw, 1e-4));
  band = inked(band, inkD);

  vec3 outRgb = mix(c2, c0, clamp(glowA * 1.4, 0.0, 1.0));
  float a = body + glowA * (1.0 - body);
  vec3 rgb = (band * body + outRgb * glowA * (1.0 - body)) / max(a, 1e-4);
  return vec4(rgb, a);
}`,
});
