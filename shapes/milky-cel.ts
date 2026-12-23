import { defineShape } from '../core/define.ts';

/** A round milky cel panel pinned at the origin: wavy pale bands inside a rimmed leaf, bright when lit. */
export const milkyCel = defineShape({
  name: 'milky-cel',
  about: 'A round milky cel panel with wavy pale bands, a bright rim and a pinned handle that lights up when lit.',
  params: { sheen: 0, bands: 3, lit: 0, swirl: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  // Round milky leaf sits above a short pinned handle at the pivot (uv 0,0).
  vec2 q = uv - vec2(0.0, 0.50);
  float r = length(q);
  float a = atan(q.y, q.x);
  float face = r - 0.43;

  // Milky bands: concentric creams that ripple with the cel's own sheen.
  float wave = (0.35 + 2.2 * p_swirl) * sin(a * 2.0 + p_swirl * 6.2831853 + p_sheen * 2.4);
  float rings = sin(r * (7.0 + p_bands * 9.0) - p_sheen * 6.2831853 + wave);
  float band = smoothstep(-0.35, 0.55, rings);
  float milk = fbm(q * (3.2 + p_bands * 0.7) + vec2(p_sheen * 11.0, p_swirl * 5.0 + p_sheen * 7.0));

  // Unlit the cel is a dull deep cream; lit it turns pale with a bright rim and deeper bands.
  vec3 dull = mix(c1, c0, 0.08 + 0.28 * band);
  vec3 bright = mix(mix(c0, c2, 0.24), c1, 0.18 + 0.30 * band);
  bright = mix(bright, c2, 0.18 * (1.0 - smoothstep(0.0, 0.42, r)));
  vec3 paint = mix(dull, bright, p_lit);
  paint = mix(paint, c2, 0.14 * milk * (0.25 + 0.75 * p_lit));
  // The hub where the ribs gather at the foot of the leaf.
  float hub = fillw(length(q - vec2(0.0, -0.345)) - 0.095, 0.12);
  paint = mix(paint, mix(c1, c2, 0.15 + 0.85 * p_lit), hub * 0.92);
  // A thin milky rim line inside the edge.
  float inner = fillw(abs(r - 0.355) - 0.015, 0.03);
  paint = mix(paint, mix(c1, c0, 0.2 + 0.3 * p_lit), inner * 0.8);
  // The outer rim brightens sharply as the cel lights.
  float rim = fillw(abs(r - 0.395) - 0.022, 0.05);
  paint = mix(paint, mix(c1, c2, p_lit), rim);
  // Glossy milk highlight on the upper left, strongest when lit.
  float gloss = fillw(length(q - vec2(-0.125, 0.155)) - 0.115, 0.14) * fillw(r - 0.34, 0.12);
  paint = mix(paint, mix(c0, c2, 0.45), gloss * (0.14 + 0.72 * p_lit));

  // Short pinned handle down to the pivot.
  float gt = clamp((0.07 - uv.y) / 0.16, 0.0, 1.0);
  float gripW = mix(0.058, 0.040, gt);
  float box = max(abs(uv.x) - gripW, max(uv.y - 0.095, -uv.y - 0.045));
  float pin = length(uv - vec2(0.0, -0.012)) - 0.062;
  float hd = min(box, pin);
  vec3 handlePaint = mix(c1, c2, p_lit * 0.55);
  handlePaint = mix(handlePaint, c0, fillw(length(uv - vec2(0.0, -0.012)) - 0.026, 0.03));
  handlePaint = mix(handlePaint, c2, fillw(abs(uv.y - 0.082) - 0.014, 0.03) * (0.35 + 0.65 * p_lit));

  float d = min(face, hd);
  vec3 col = mix(handlePaint, paint, fillw(face, 0.06));
  return vec4(inked(col, d * 1.5), fillw(d, 0.10));
}`,
});
