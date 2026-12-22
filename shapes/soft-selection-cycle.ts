import { defineShape } from '../core/index.ts';

// Four small shapes for ui.soft-selection-cycle: the row of icon tiles, the soft halo behind the chosen
// tile, the soft rounded selection frame (also used for the landing ripple), and the landing sparkles.

// A rounded rectangular frame: soft outer and inner glow around a crisp line with a bright hairline core.
// The layer's quad is square; all sizes are shares of the quad's half-size.
export const selectionFrame = defineShape({
  name: 'selection-frame',
  about: 'A soft rounded frame with a bright core line and a gentle halo, for a selection outline or landing ripple.',
  params: { halfW: 0.7, halfH: 0.7, corner: 0.2, width: 0.06, glow: 0.18, inner: 0.14, core: 0.42 },
  glsl: `float sdRoundBox(vec2 p, vec2 h, float r) {
  vec2 q = abs(p) - vec2(max(h.x - r, 0.0), max(h.y - r, 0.0));
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  float d = sdRoundBox(uv, vec2(p_halfW, p_halfH), p_corner);
  float line = stroke(d, p_width);
  float core = stroke(d, p_width * p_core);
  float outer = halo(max(d, 0.0), max(p_glow, 0.001)) * step(0.0, d);
  float inner = p_inner > 0.0001 ? halo(max(-d, 0.0), p_inner) * step(d, 0.0) : 0.0;
  float soft = smoothstep(0.1, 0.45, EDGE);
  float aura = soft * (0.72 * outer + 0.35 * inner);
  float a = max(max(line, core), aura);
  vec3 rgb = mix(c2, c0, clamp(max(line, aura * 0.6), 0.0, 1.0));
  rgb = mix(rgb, c1, clamp(core, 0.0, 1.0));
  return vec4(rgb, a);
}`,
});

// A soft rounded patch with a glow that spills outward past its rim. Soft themes see the pool of light,
// flat themes see a solid rounded highlight shape behind the chosen icon.
export const selectionHalo = defineShape({
  name: 'selection-halo',
  about: 'A soft rounded pool of light under a selection, with an outer spill into the surrounding row.',
  params: { halfW: 0.72, halfH: 0.72, corner: 0.22, blur: 0.28 },
  glsl: `float sdRoundBox(vec2 p, vec2 h, float r) {
  vec2 q = abs(p) - vec2(max(h.x - r, 0.0), max(h.y - r, 0.0));
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  float d = sdRoundBox(uv, vec2(p_halfW, p_halfH), p_corner);
  float body = fillw(d, p_halfW * 0.8);
  float spill = halo(max(d, 0.0), max(p_blur, 0.001)) * step(0.0, d);
  float soft = smoothstep(0.1, 0.45, EDGE);
  float a = max(body * mix(1.0, 0.5, soft), soft * 0.9 * spill);
  vec3 rgb = mix(mix(c2, c1, clamp(spill * 0.5, 0.0, 1.0)), c0, clamp(body, 0.0, 1.0));
  return vec4(rgb, a);
}`,
});

// A row of rounded icon tiles, each holding a small filled pictogram; the active tile grows slightly.
// Coordinates are normalised by the quad half-height: x spans -ASPECT..ASPECT.
export const selectionRow = defineShape({
  name: 'selection-row',
  about: 'A horizontal row of rounded icon tiles with six simple pictograms, one of them highlighted.',
  params: { count: 4, gap: 1.3, half: 0.55, corner: 0.16, border: 0.06, rim: 0.16, glyph: 0.68, active: 0 },
  glsl: `float sdRoundBox(vec2 p, vec2 h, float r) {
  vec2 q = abs(p) - vec2(max(h.x - r, 0.0), max(h.y - r, 0.0));
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
float pictogram(vec2 q, float kind) {
  float d = 0.0;
  if (kind < 0.5) {
    d = abs(length(q) - 0.47) - 0.22;
  } else if (kind < 1.5) {
    d = abs(q.x) + abs(q.y) - 0.72;
  } else if (kind < 2.5) {
    float a = max(abs(q.x) - 0.25, abs(q.y) - 0.68);
    float b = max(abs(q.x) - 0.68, abs(q.y) - 0.25);
    d = min(a, b);
  } else if (kind < 3.5) {
    float a = dot(q, vec2(1.0, 0.0));
    float b = dot(q, vec2(-0.5, 0.866));
    float c = dot(q, vec2(-0.5, -0.866));
    d = max(max(a, b), c) - 0.52;
  } else if (kind < 4.5) {
    float a = abs(q.x) * 2.0 + abs(q.y) - 0.72;
    float b = abs(q.x) + abs(q.y) * 2.0 - 0.72;
    d = min(a, b);
  } else {
    float l = max(abs(q.x + 0.44) - 0.18, abs(q.y) - 0.64);
    float m = max(abs(q.x) - 0.18, abs(q.y) - 0.46);
    float r = max(abs(q.x - 0.44) - 0.18, abs(q.y) - 0.58);
    d = min(min(l, m), r);
  }
  return d;
}
vec4 shape(vec2 uv) {
  vec2 P = vec2(uv.x * ASPECT, uv.y);
  float soft = smoothstep(0.1, 0.45, EDGE);
  vec3 outRgb = vec3(0.0);
  float outA = 0.0;
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float on = step(fi + 0.5, p_count);
    float xi = (fi - (p_count - 1.0) * 0.5) * p_gap;
    float boost = on * (1.0 - step(0.5, abs(fi - p_active)));
    float grow = 1.0 + 0.055 * boost;
    vec2 q = (P - vec2(xi, 0.0)) / grow;
    float dTile = sdRoundBox(q, vec2(p_half), p_corner);
    float face = fillw(dTile, p_half * 0.85);
    float edge = stroke(dTile, p_half * p_border * (1.0 + 0.65 * boost));
    float rim = soft * halo(max(dTile, 0.0), max(p_rim, 0.001)) * step(0.0, dTile);
    float gs = p_half * p_glyph;
    vec2 qg = q / max(gs, 0.001);
    float dg = pictogram(qg, mod(fi, 6.0));
    float glyphA = fillw(dg * gs, gs * 0.75);
    float ai = max(max(face, edge), max(glyphA, rim * 0.65)) * on;
    vec3 ci = mix(c1, c0, clamp(max(max(edge, rim), 0.28 * boost), 0.0, 1.0));
    ci = mix(ci, c2, clamp(glyphA, 0.0, 1.0));
    float na = ai + outA * (1.0 - ai);
    outRgb = (ci * ai + outRgb * outA * (1.0 - ai)) / max(na, 0.0001);
    outA = na;
  }
  return vec4(outRgb, outA);
}`,
});

// Small four-point sparkles that pop around the icon the selection has just reached, one after another.
// Coordinates are normalised by the quad half-height: x spans -ASPECT..ASPECT.
export const selectionGlints = defineShape({
  name: 'selection-glint',
  about: 'A few bright four-point sparkles around the icon the cycling selection has just landed on.',
  params: { count: 4, gap: 1.3, half: 0.42, size: 0.1, glints: 2, phase: 0, calm: 0 },
  glsl: `float star(vec2 q, float r) {
  float a = abs(q.x) * 2.4 + abs(q.y) - r;
  float b = abs(q.x) + abs(q.y) * 2.4 - r;
  return min(a, b);
}
vec4 shape(vec2 uv) {
  vec2 P = vec2(uv.x * ASPECT, uv.y);
  float soft = smoothstep(0.1, 0.45, EDGE);
  float s = fract(U + p_phase) * p_count;
  float k = floor(s);
  float f = s - k;
  float ff = f;
  if (p_calm > 0.5) {
    k = floor(p_phase * p_count);
    ff = 0.4;
  }
  float ki = mod(k, p_count);
  float heat = smoothstep(0.0, 0.14, ff) * (1.0 - smoothstep(0.30, 0.78, ff));
  float env = mix(heat, 0.85, step(0.5, p_calm));
  float xi = (ki - (p_count - 1.0) * 0.5) * p_gap;
  vec3 outRgb = vec3(0.0);
  float outA = 0.0;
  for (int g = 0; g < 3; g++) {
    float fg = float(g);
    float show = step(fg + 0.5, p_glints);
    vec2 seed = vec2(ki + 1.3, fg * 7.1 + 2.7);
    vec2 h = vec2(hash21(seed), hash21(seed + vec2(5.7, 3.1)));
    float ang = h.x * 6.2831853 + PLAY * 6.2831853;
    float rad = p_half * (1.08 + 0.30 * h.y) * (1.0 + 0.15 * ff);
    vec2 c = vec2(xi, 0.0) + vec2(cos(ang), sin(ang)) * rad;
    float r = p_size * (0.55 + 0.55 * h.y) * env * (1.22 - 0.22 * ff);
    float d = star(P - c, r);
    float a = fillw(d, r) + soft * 0.8 * halo(max(d, 0.0), max(r * 1.2, 0.001));
    a *= show * step(0.001, r);
    vec3 col = c0;
    if (g == 1) col = c1;
    if (g == 2) col = c2;
    float na = a + outA * (1.0 - a);
    outRgb = (col * a + outRgb * outA * (1.0 - a)) / max(na, 0.0001);
    outA = na;
  }
  return vec4(outRgb, outA);
}`,
});
