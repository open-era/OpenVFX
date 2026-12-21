import { defineShape } from '../core/define.ts';

/**
 * A thin crystal cluster silhouette: three points standing on a flat base, with inner facet ridges.
 * `draw` sweeps the line on from the ground up (up to 1.2 for a full line), `erase` breaks it into
 * dashes that clear away (0 intact, 1 gone), `width` is the stroke half-width in the quad's height units.
 */
export const crystalOutline = defineShape({
  name: 'crystal-outline',
  about: 'A thin crystal cluster silhouette traced from the ground up that can dissolve into dashes, with inner facet ridges.',
  params: { width: 0.05, draw: 1.2, erase: 0, facet: 0.75 },
  glsl: `float seg(vec2 p, vec2 a, vec2 b) {
  vec2 v = b - a;
  vec2 w = p - a;
  float t = clamp(dot(w, v) / dot(v, v), 0.0, 1.0);
  return length(w - v * t);
}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * ASPECT, uv.y);
  // Outer silhouette of the three-point crystal cluster.
  float dOut = seg(q, vec2(-0.435, -0.823), vec2(-0.269, -0.084));
  dOut = min(dOut, seg(q, vec2(-0.269, -0.084), vec2(-0.185, -0.467)));
  dOut = min(dOut, seg(q, vec2(-0.185, -0.467), vec2(-0.185, 0.0)));
  dOut = min(dOut, seg(q, vec2(-0.185, 0.0), vec2(0.0, 0.823)));
  dOut = min(dOut, seg(q, vec2(0.0, 0.823), vec2(0.185, 0.0)));
  dOut = min(dOut, seg(q, vec2(0.185, 0.0), vec2(0.185, -0.467)));
  dOut = min(dOut, seg(q, vec2(0.185, -0.467), vec2(0.269, -0.084)));
  dOut = min(dOut, seg(q, vec2(0.269, -0.084), vec2(0.435, -0.823)));
  dOut = min(dOut, seg(q, vec2(0.435, -0.823), vec2(-0.435, -0.823)));
  // Inner facet ridges of the central crystal.
  float dIn = seg(q, vec2(0.0, 0.823), vec2(0.017, -0.823));
  dIn = min(dIn, seg(q, vec2(-0.185, 0.0), vec2(0.017, -0.47)));
  dIn = min(dIn, seg(q, vec2(0.185, 0.0), vec2(0.017, -0.47)));
  // Trace sweep from the ground up; a brighter band rides the moving front.
  float h = (q.y + 1.0) * 0.5;
  float lead = mix(0.012, 0.06, step(0.2, EDGE));
  float drawn = 1.0 - smoothstep(p_draw - lead, p_draw, h);
  float hot = (1.0 - smoothstep(0.0, 0.11, p_draw - h)) * step(h, p_draw);
  // Fracture erasure: the line breaks into dashes and clears away.
  float n = 0.55 * vnoise(q * vec2(6.0, 5.0) + PLAY * 8.0) + 0.45 * vnoise(q * vec2(17.0, 13.0) + 3.0 + PLAY * 3.0);
  float kept = step(p_erase * 1.06, n);
  float mask = drawn * kept;
  float w = max(p_width, 1e-4);
  float outer = stroke(dOut, w) * mask;
  float inner = stroke(dIn, w * 0.62) * mask * clamp(p_facet, 0.0, 1.0);
  vec3 lineCol = mix(c0, c1, clamp(hot * 0.85, 0.0, 1.0));
  vec3 col = mix(c2, lineCol, clamp(outer, 0.0, 1.0));
  float a = max(outer, inner);
  float glow = EDGE * 0.5 * halo(max(dOut, 0.0), w * 2.2 + 0.02) * mask;
  return vec4(mix(col, c1, 0.35 * glow), max(a, glow));
}`,
});
