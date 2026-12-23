// Shapes for debuff effects: a heavy downward arrow and a darkening outline around a character's body.
import { defineShape } from '../core/define.ts';

/**
 * A single heavy downward-pointing block arrow: broad shaft above, wide tapered triangular head below, with a
 * recessed bevel and downward weight shading. c0 is the main colour (bad), c1 a companion shade (secondary),
 * c2 the shadow edge (dark). Stays well inside its quad so halos never clip at the border.
 */
export const downArrow = defineShape({
  name: 'down-arrow',
  about: 'A heavy downward arrow with a broad shaft and weighted head, for stat drops and debuffs.',
  params: { weight: 1, bloom: 0.4, press: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float w = clamp(p_weight, 0.45, 1.5);
  // Broad shaft above, overlapping cleanly into the head for a forged join.
  vec2 qs = abs(vec2(uv.x, uv.y - 0.34)) - vec2(min(0.23 * w, 0.36), 0.36);
  float dShaft = length(max(qs, 0.0)) + min(max(qs.x, qs.y), 0.0);

  // Exact signed distance to a downward-pointing isosceles triangle: tip at (0, -0.75), base at y = 0.06.
  float hw = min(0.59 * w, 0.75);
  float hh = 0.81;
  vec2 p = vec2(abs(uv.x), uv.y + 0.75);
  vec2 q = vec2(hw, hh);
  vec2 a = p - q * clamp(dot(p, q) / dot(q, q), 0.0, 1.0);
  vec2 b = p - vec2(clamp(p.x, 0.0, hw), hh);
  float d2 = min(dot(a, a), dot(b, b));
  float s = max(p.x * hh - p.y * hw, p.y - hh);
  float dHead = sqrt(d2) * (s < 0.0 ? -1.0 : 1.0);

  // Slight corner rounding keeps the silhouette heavy and legible at small sizes and in pixel art.
  float d = min(dShaft, dHead) - 0.035;
  float body = fill(d);

  // Heavy top-to-tip shading: keeps c0 (bad) dominant so neon stays deep crimson rather than turning neon-pink,
  // with a darkened outer bevel and deeper weight at the tip when pressed in.
  float grad = (1.0 - smoothstep(-0.74, 0.68, uv.y));
  float rim = smoothstep(-0.24, -0.02, d);
  float ridge = 1.0 - smoothstep(0.0, 0.14, abs(d + 0.14));
  vec3 base = mix(c0, c1, 0.14 + grad * 0.16);
  vec3 col = mix(base, c2, rim * (0.26 + 0.18 * clamp(p_press, 0.0, 1.0)) + grad * 0.15);
  col = mix(col, c0, ridge * 0.25 * (1.0 - grad * 0.45));

  // Subdued halo in soft themes, tapered to zero well before the quad edge.
  float edgeFade = 1.0 - smoothstep(0.82, 0.96, max(abs(uv.x), abs(uv.y)));
  float glowA = EDGE * 0.34 * p_bloom * halo(max(d, 0.0), 0.13) * edgeFade;
  float alpha = max(body, glowA);
  vec3 rgb = mix(c0, inked(col, d), clamp(body / max(alpha, 0.0001), 0.0, 1.0));
  return vec4(rgb, alpha);
}`,
});

/**
 * A vertical body-shaped silhouette outline that darkens around a character and leaves cleanly by thinning to zero.
 * Slightly wider at the shoulders and tapered toward the feet so it reads as a body contour rather than a UI pill.
 */
export const bodyOutline = defineShape({
  name: 'body-outline',
  about: 'An upright body-contour outline that clamps and darkens around a character, thinning cleanly to zero.',
  params: { rx: 0.56, ry: 0.78, width: 0.14, dim: 0.68 },
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  // Gently taper width from shoulders (upper half) down toward the feet so it reads as a body silhouette.
  float taper = 1.0 + 0.14 * clamp(uv.y / max(p_ry, 0.1), -1.0, 1.0);
  float rx = p_rx * taper;
  float rCorner = min(rx, p_ry) * 0.62;
  vec2 halfBox = max(vec2(rx, p_ry) - vec2(rCorner), vec2(0.01));
  vec2 q = abs(uv) - halfBox;
  float bodyD = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - rCorner;

  float w = p_width * 0.5;
  float d = abs(bodyD) - w;
  // Crisp solid cutoff so flat themes never leave broken hairlines or checkerboards.
  float show = step(0.015, w) * mix(1.0, step(0.45 * px, w), step(0.001, PIXEL));
  float band = stroke(bodyD, max(w, 0.75 * PIXEL)) * show;

  // Soft themes add a subtle darkened inner shadow along the contour so the body visibly darkens for 0.2 s.
  float inner = EDGE * smoothstep(-0.34, -0.02, bodyD) * (1.0 - smoothstep(0.0, max(w, 0.02), bodyD)) * 0.45 * show;
  float edgeFade = 1.0 - smoothstep(0.86, 0.97, max(abs(uv.x), abs(uv.y)));
  float alpha = max(band, inner) * edgeFade;

  // Strongly darkened toward c2 (dark) so the outline reads darker than the bright arrow above it,
  // while retaining enough c0 (bad) tint to follow game recolours.
  float inkD = d * max(1.0, 0.12 / max(w, 1e-4));
  vec3 darkened = mix(c0, c2, clamp(p_dim, 0.0, 0.88));
  vec3 outerEdge = mix(darkened, c1, 0.18);
  vec3 bandRgb = inked(mix(darkened, outerEdge, smoothstep(-w, w, bodyD)), inkD);
  vec3 rgb = mix(darkened, bandRgb, clamp(band / max(alpha, 0.0001), 0.0, 1.0));
  return vec4(rgb, alpha);
}`,
});
