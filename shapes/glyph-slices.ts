import { defineShape } from '../core/define.ts';

/**
 * One horizontal band of a bold original rune. Stack the whole set of `slices` at their intact places and they draw
 * the full glyph; pull them apart into lanes and each band is a strip with its own cut edges.
 */
export const glyphSlice = defineShape({
  name: 'glyph-slice',
  about: 'A horizontal band of a bold original rune, with a hot core, a scanning glint and an optional cut inset.',
  params: { slice: 0, slices: 4, glyph: 0, weight: 0.24, inset: 0, glint: 2 },
  glsl: `float segD(vec2 p, vec2 a, vec2 b) {
  vec2 v = b - a;
  return length(p - a - v * clamp(dot(p - a, v) / max(dot(v, v), 1e-5), 0.0, 1.0));
}

float runeD(vec2 g) {
  float d;
  if (p_glyph < 0.5) {
    d = segD(g, vec2(0.0, -0.86), vec2(0.0, 0.28));
    d = min(d, segD(g, vec2(0.0, 0.20), vec2(-0.62, 0.82)));
    d = min(d, segD(g, vec2(0.0, 0.20), vec2(0.62, 0.82)));
    d = min(d, segD(g, vec2(-0.46, -0.34), vec2(0.46, -0.34)));
    d = min(d, segD(g, vec2(-0.28, -0.86), vec2(0.28, -0.86)));
  } else if (p_glyph < 1.5) {
    vec2 q = vec2(abs(g.x), g.y);
    d = segD(q, vec2(0.0, 0.86), vec2(0.74, 0.0));
    d = min(d, segD(q, vec2(0.74, 0.0), vec2(0.0, -0.86)));
    d = min(d, segD(g, vec2(-0.34, 0.0), vec2(0.34, 0.0)));
  } else if (p_glyph < 2.5) {
    d = segD(g, vec2(-0.56, -0.86), vec2(-0.56, 0.86));
    d = min(d, segD(g, vec2(0.56, -0.86), vec2(0.56, 0.86)));
    d = min(d, segD(g, vec2(-0.56, 0.44), vec2(0.56, 0.44)));
    d = min(d, segD(g, vec2(-0.56, 0.0), vec2(0.56, 0.0)));
    d = min(d, segD(g, vec2(-0.56, -0.44), vec2(0.56, -0.44)));
  } else {
    d = segD(g, vec2(-0.66, 0.84), vec2(0.66, 0.84));
    d = min(d, segD(g, vec2(0.66, 0.84), vec2(-0.66, -0.84)));
    d = min(d, segD(g, vec2(-0.66, -0.84), vec2(0.66, -0.84)));
    d = min(d, segD(g, vec2(-0.34, 0.0), vec2(0.34, 0.0)));
  }
  return d;
}

vec4 shape(vec2 uv) {
  float n = max(p_slices, 1.0);
  float band = 2.0 / n;
  float index = clamp(p_slice, 0.0, n - 1.0);
  float lo = -1.0 + index * band;
  float hi = lo + band;
  float mid = lo + band * 0.5;
  // The quad carries a transparent margin above and below its band, so its own edge never cuts a stroke.
  float pad = band * 0.25;
  float gy = (lo - pad) + (uv.y * 0.5 + 0.5) * (band + 2.0 * pad);
  vec2 g = vec2(uv.x, gy);
  // One art pixel in glyph coordinates (PIXEL is measured along the thin quad's short axis).
  float px = PIXEL * 1.5 / n;
  float w = max(p_weight * 0.5, 0.5 * px);
  float dGlyph = runeD(g) - w;
  // While the slices are still joined the band edge is a hard partition; once split apart the inset trims each
  // fragment and its cut edge takes the ink outline.
  float cut = step(1e-4, p_inset);
  float keep = band * 0.5 * (1.0 - clamp(p_inset, 0.0, 0.85));
  float dClip = abs(gy - mid) - keep;
  float d = mix(dGlyph, max(dGlyph, dClip), cut);
  float joined = step(lo, gy) * (1.0 - step(hi, gy));
  float a = fill(d) * mix(joined, 1.0, cut);
  // Body shades across the glyph; the stroke core runs hot, the glint band sweeps a pale highlight over it.
  vec3 base = mix(c0, c1, clamp(0.62 - 0.5 * g.y, 0.0, 1.0));
  float depth = max(dGlyph + w, 0.0);
  float hotW = max(w * 0.45, 0.35 * px);
  float hot = 1.0 - smoothstep(0.0, hotW, depth);
  float gx = (gy - p_glint) / 0.24;
  float gl = exp(-gx * gx);
  base = mix(base, c2, clamp(0.4 * gl, 0.0, 1.0));
  vec3 col = mix(base, c2, hot * 0.78);
  col = inked(col, d * 1.8);
  return vec4(col, a);
}`,
});
