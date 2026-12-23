// Shapes for a raindrop-lit skylight: a continuous cellular caustic web split into panes by the
// skylight's mullions, plus the mullion frame that casts the pane shadows.
import { defineShape } from '../core/define.ts';

/** Focused points of the light web. Each site travels a closed loop over U * 2π * cycles, so the loop is seamless. */
const sites = `
vec2 webSite(vec2 id, float ph, float off) {
  vec2 c = mod(id + 41.0, 82.0);
  float h0 = hash21(c + off);
  float h1 = hash21(c + off + 12.7);
  float dir = h1 > 0.5 ? 1.0 : -1.0;
  float a = h0 * 6.2831853 + dir * ph;
  float b = h1 * 6.2831853 - dir * ph * 0.72;
  return id + 0.5 + 0.37 * vec2(cos(a), sin(b));
}
vec3 closer(vec3 d, vec2 site, vec2 p) {
  vec2 v = site - p;
  float l = dot(v, v);
  if (l < d.x) return vec3(l, d.x, d.y);
  if (l < d.y) return vec3(d.x, l, d.y);
  if (l < d.z) return vec3(d.x, d.y, l);
  return d;
}
// x: distance to the nearest cell border, y: proximity of the third site (ridge knots).
vec2 webCell(vec2 p, float ph, float off) {
  vec2 g = floor(p);
  vec3 d = vec3(9.0);
  for (int j = -1; j <= 1; j++) {
    float fj = float(j);
    d = closer(d, webSite(g + vec2(-1.0, fj), ph, off), p);
    d = closer(d, webSite(g + vec2(0.0, fj), ph, off), p);
    d = closer(d, webSite(g + vec2(1.0, fj), ph, off), p);
  }
  float r1 = sqrt(d.x);
  return vec2(sqrt(d.y) - r1, sqrt(d.z) - r1);
}
`;

export const skylightWeb = defineShape({
  name: 'skylight-web',
  about: 'A continuous net of blue caustic light ticked through by drop ripples and divided into skylight panes.',
  params: {
    cells: 3, cycles: 2, width: 0.12, warp: 1, strength: 1, panes: 3, bar: 0.045, radius: 0.92,
  },
  glsl: `${sites}
vec4 shape(vec2 uv) {
  float on = step(0.008, p_width) * step(0.01, p_strength);
  float ph = U * 6.2831853 * floor(p_cycles + 0.5);
  float turn = PLAY * 6.2831853;
  float r = length(uv);
  float ang = atan(uv.y, uv.x);

  // Softly breathing patch edge, clipped inside the quad.
  float wobble = 0.028 * sin(ang * 5.0 + ph + turn) + 0.02 * cos(ang * 3.0 - ph * 0.5);
  float edgeR = r + wobble;
  float hardMask = fillw(edgeR - p_radius * 0.95, 0.22);
  float softMask = 1.0 - smoothstep(p_radius * 0.4, p_radius + 0.05, edgeR);
  float mask = mix(hardMask, softMask, EDGE);
  mask *= 1.0 - smoothstep(0.93, 0.995, max(abs(uv.x), abs(uv.y)));

  // Gaps where the skylight's mullions shade the pool into panes.
  vec2 panePos = (uv * 0.5 + 0.5) * p_panes;
  vec2 paneF = abs(fract(panePos + 0.5) - 0.5) * (2.0 / p_panes);
  float barDist = min(paneF.x, paneF.y);
  float gapHard = fillw(p_bar * 0.92 - barDist, 0.1);
  float gapSoft = smoothstep(p_bar * 0.7, p_bar * 1.3, barDist);
  mask *= mix(gapHard, gapSoft, EDGE);

  // Keep the line legible on tiny quads and chunky pixel grids.
  float pixelSpan = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float density = pixelSpan * p_cells * (1.0 - 0.32 * EDGE);
  float cells = p_cells / sqrt(1.0 + 38.0 * density * density);
  vec2 q = uv * cells;

  // Liquid two-frequency warp; periodic in ph so the loop closes.
  float wa = p_warp * 0.42;
  vec2 flow = vec2(
    sin(q.y * 1.35 + ph + q.x * 0.4 + turn) * 0.65 + cos(q.x * 1.05 - q.y * 0.72 - ph) * 0.35,
    cos(q.x * 1.42 - ph - q.y * 0.3 + turn) * 0.65 + sin(q.y * 1.12 + q.x * 0.66 + ph) * 0.35
  );
  vec2 p = q + flow * wa;
  float off = mod(PLAY * 37.0, 59.0);
  vec2 cell = webCell(p, ph, off);
  float ridge = cell.x;
  float knot = cell.y;

  // Drop ripples travel out through the web: periodic rings that swell the focused threads.
  float ripple = 0.5 + 0.5 * sin(length(uv - vec2(0.32 * cos(turn), 0.32 * sin(turn))) * 10.0 - ph * 2.0);
  float swell = 0.88 + 0.24 * ripple;

  float brush = p_width * swell * mix(0.78 + 0.22 * p_strength, 1.0, EDGE);
  float span = pixelSpan * cells * mix(2.0, 0.86, EDGE);
  float w = sqrt(brush * brush + span * span);

  float softRib = pow(clamp(1.0 - ridge / max(w * 2.05, 0.001), 0.0, 1.0), 1.8);
  float softCore = pow(clamp(1.0 - ridge / max(w * 0.8, 0.001), 0.0, 1.0), 2.35);
  float softKnot = pow(clamp(1.0 - knot / max(w * 2.45, 0.001), 0.0, 1.0), 2.05);
  float flatOuter = fillw((ridge - w * 1.04) / max(cells, 1.0), 0.09);
  float flatRib = fillw((ridge - w * 0.62) / max(cells, 1.0), 0.09);
  float flatCore = fillw((ridge - w * 0.27) / max(cells, 1.0), 0.07);
  float flatKnot = fillw((knot - w * 1.05) / max(cells, 1.0), 0.09);

  float flatBand = max(flatOuter, flatRib);
  float ribbon = mix(flatBand, softRib, EDGE);
  float core = mix(max(flatCore, flatKnot * 0.86), clamp(softCore + softKnot * 0.72, 0.0, 1.0), EDGE);
  float wash = EDGE * 0.34 * pow(clamp(1.0 - ridge / max(w * 5.2, 0.001), 0.0, 1.0), 2.1);
  float pool = EDGE * 0.26 * (1.0 - smoothstep(p_radius * 0.12, p_radius + 0.03, edgeR))
    * (0.72 + 0.28 * ripple);

  float glowMask = max(wash, pool);
  float cover = clamp(max(ribbon, glowMask) * mix(1.0, p_strength, EDGE), 0.0, 1.0) * mask * on;
  float inner = mix(flatRib, softRib, EDGE);
  vec3 lineRgb = mix(c1, c0, clamp(core / max(inner, 0.05), 0.0, 1.0));
  vec3 rgb = mix(c2, lineRgb, clamp(inner / max(max(ribbon, glowMask), 1e-4), 0.0, 1.0));
  return vec4(rgb, cover);
}`,
});

export const skylightFrame = defineShape({
  name: 'skylight-frame',
  about: 'The flat view of the overhead skylight: a grid of mullion bars matching the shaded pane gaps in the light web.',
  params: { panes: 3, bar: 0.045, inset: 0.985 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 panePos = (uv * 0.5 + 0.5) * p_panes;
  vec2 paneF = abs(fract(panePos + 0.5) - 0.5) * (2.0 / p_panes);
  float bd = min(paneF.x, paneF.y);
  float inside = 1.0 - smoothstep(p_inset - 0.05, p_inset, max(abs(uv.x), abs(uv.y)));
  float hardBar = fillw(bd - p_bar, 0.1);
  float softBar = 1.0 - smoothstep(p_bar * 0.55, p_bar * 1.35, bd);
  float cover = mix(hardBar, softBar, EDGE) * inside;
  float shade = smoothstep(0.0, p_bar, bd);
  vec3 rgb = c0;
  float sheen = EDGE * 0.35 * exp(-pow(abs((bd - p_bar * 0.8) / max(p_bar * 0.5, 0.001)), 2.0));
  rgb = mix(rgb, c2, sheen);
  return vec4(rgb, cover);
}`,
});
