import { defineShape } from '../core/define.ts';

/**
 * A torn paper scrap with a folded corner, a soft bend and a few printed rules.
 * `pass` 0 draws it as a flat shadow silhouette, 1 as the paper itself; the silhouette is the same in both passes,
 * so the paper and its shadow stay matched. Everything stays well inside the quad so the soft shadow's penumbra
 * never touches its border.
 */
export const paperScrap = defineShape({
  name: 'paper-scrap',
  about: 'A torn paper scrap with a folded corner, a bowed crease and faint printed rules; pass 0 is its shadow silhouette.',
  params: { w: 0.72, h: 0.72, tear: 0.5, fold: 0.5, bend: 0.25, lines: 0.5, phase: 0.4, pass: 1 },
  glsl: `float boxD(vec2 q, vec2 hs) {
  vec2 e = abs(q) - hs;
  return length(max(e, 0.0)) + min(max(e.x, e.y), 0.0);
}
vec4 shape(vec2 uv) {
  vec2 q = uv;
  vec2 hs = vec2(0.66 * p_w, 0.66 * p_h);
  // A gentle bow across the sheet makes it read as loose paper rather than a card.
  q.y += p_bend * 0.17 * (q.x * q.x - 0.11);
  // Torn edge: rough noise driven by p_phase so the shadow and the paper share the same silhouette.
  float rough = p_tear * (
    0.062 * (vnoise(q * 6.0 + vec2(p_phase * 13.0, p_phase * 7.0)) - 0.5) * 2.0 +
    0.024 * (vnoise(q * 18.0 + vec2(p_phase * 5.0, p_phase * 17.0)) - 0.5));
  float d = boxD(q, hs) + rough;
  // The top-right corner folds back over the face of the scrap, showing its underside.
  vec2 n = vec2(0.70710678);
  float f = (hs.x + hs.y) * 0.70710678 * (1.0 - 0.48 * p_fold);
  float s = dot(q, n) - f;
  bool flap = false;
  if (p_fold > 0.001) {
    d = max(d, s);
    flap = s < 0.0 && boxD(q - 2.0 * n * s, hs) < 0.0;
  }
  if (p_pass < 0.5) {
    // Flat themes get a solid offset silhouette; soft themes get a feathered penumbra around the same shape.
    if (EDGE < 0.2) return vec4(c0, fillw(d, 0.42));
    float shade = 0.5 * fillw(d, 0.55) + 0.24 * halo(max(d, 0.0), 0.18);
    return vec4(c0, min(shade, 0.74));
  }
  float lit = smoothstep(-hs.x - hs.y, hs.x + hs.y, q.x + q.y);
  vec3 paper = mix(c0, c1, 0.08 + 0.34 * (1.0 - lit));
  // A crisp fold crease across the face.
  float crease = exp(-pow(abs((q.x * 0.72 - q.y * 0.3 + 0.05) / 0.045), 2.0));
  paper = mix(paper, c1, 0.22 * crease);
  // Three ruled print lines across the middle of the scrap; left off in art-pixel themes, where they would crowd.
  if (p_lines > 0.01 && PIXEL < 0.04) {
    float lw = 0.040;
    float lm = max(abs(q.y + 0.20 - 0.08 * q.x) - lw, abs(q.x + 0.09) - hs.x * 0.50);
    lm = min(lm, max(abs(q.y - 0.02 - 0.08 * q.x) - lw * 0.8, abs(q.x + 0.03) - hs.x * 0.44));
    lm = min(lm, max(abs(q.y - 0.21 - 0.08 * q.x) - lw * 0.8, abs(q.x) - hs.x * 0.48));
    paper = mix(paper, c2, 0.74 * fillw(lm, 0.3) * p_lines);
  }
  vec3 col = flap ? mix(c1, c0, 0.18) : paper;
  return vec4(inked(col, d), fillw(d, 0.44));
}`,
});
