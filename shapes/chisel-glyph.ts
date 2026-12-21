// Carved glyph and chisel bite shapes for the arcane.chisel-glyph-rise effect.
// The glyph is a faceted angular symbol cut from a slab: c0 is the cut body, c1 the hot inner groove and c2 the
// chiselled facet along one edge. Six original symbols are selected by the symbol input.
import { defineShape } from '../core/define.ts';

/** A carved rune from six distinct angular designs. `symbol` picks the design; `stroke` is the cut half-width in uv. */
export const chiselGlyph = defineShape({
  name: 'chisel-glyph',
  about: 'A thick faceted carved glyph: c0 cut body, c1 hot inner groove, c2 one chiselled facet. symbol picks one of six designs.',
  thin: '',
  params: { symbol: 0, stroke: 0.105 },
  glsl: `float cSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}

float cGlyphSdf(vec2 p) {
  int s = int(floor(p_symbol + 0.5));
  float d = 10.0;
  if (s == 0) {
    // Forked stave: two upper prongs, a central spine and two foot prongs.
    d = min(d, cSeg(p, vec2(-0.42, 0.56), vec2(0.0, 0.16)));
    d = min(d, cSeg(p, vec2(0.42, 0.56), vec2(0.0, 0.16)));
    d = min(d, cSeg(p, vec2(0.0, 0.16), vec2(0.0, -0.22)));
    d = min(d, cSeg(p, vec2(-0.38, -0.56), vec2(0.0, -0.22)));
    d = min(d, cSeg(p, vec2(0.38, -0.56), vec2(0.0, -0.22)));
  } else if (s == 1) {
    // Pennant on a stave: upright stem, raised top arm, back-slanting blade and a short foot.
    d = min(d, cSeg(p, vec2(-0.4, 0.56), vec2(-0.4, -0.56)));
    d = min(d, cSeg(p, vec2(-0.4, 0.56), vec2(0.42, 0.56)));
    d = min(d, cSeg(p, vec2(0.42, 0.56), vec2(-0.4, 0.02)));
    d = min(d, cSeg(p, vec2(-0.4, -0.56), vec2(0.12, -0.56)));
  } else if (s == 2) {
    // Double chevron: two stacked V strokes joined by a short spine.
    d = min(d, cSeg(p, vec2(-0.46, 0.56), vec2(0.0, 0.18)));
    d = min(d, cSeg(p, vec2(0.46, 0.56), vec2(0.0, 0.18)));
    d = min(d, cSeg(p, vec2(-0.46, 0.02), vec2(0.0, -0.36)));
    d = min(d, cSeg(p, vec2(0.46, 0.02), vec2(0.0, -0.36)));
    d = min(d, cSeg(p, vec2(0.0, 0.18), vec2(0.0, -0.36)));
  } else if (s == 3) {
    // Hourglass: two cap bars crossed by two blades.
    d = min(d, cSeg(p, vec2(-0.46, 0.55), vec2(0.46, 0.55)));
    d = min(d, cSeg(p, vec2(-0.46, -0.55), vec2(0.46, -0.55)));
    d = min(d, cSeg(p, vec2(-0.42, 0.55), vec2(0.42, -0.55)));
    d = min(d, cSeg(p, vec2(0.42, 0.55), vec2(-0.42, -0.55)));
  } else if (s == 4) {
    // Lozenge eye: a diamond outline around a short centre mark.
    d = min(d, cSeg(p, vec2(-0.48, 0.0), vec2(0.0, 0.6)));
    d = min(d, cSeg(p, vec2(0.0, 0.6), vec2(0.48, 0.0)));
    d = min(d, cSeg(p, vec2(0.48, 0.0), vec2(0.0, -0.6)));
    d = min(d, cSeg(p, vec2(0.0, -0.6), vec2(-0.48, 0.0)));
    d = min(d, cSeg(p, vec2(0.0, 0.16), vec2(0.0, -0.16)));
  } else {
    // Rung gate: twin stems joined by three slanted rungs.
    d = min(d, cSeg(p, vec2(-0.34, 0.56), vec2(-0.34, -0.56)));
    d = min(d, cSeg(p, vec2(0.34, 0.56), vec2(0.34, -0.56)));
    d = min(d, cSeg(p, vec2(-0.34, 0.32), vec2(0.34, 0.14)));
    d = min(d, cSeg(p, vec2(-0.34, 0.0), vec2(0.34, -0.18)));
    d = min(d, cSeg(p, vec2(-0.34, -0.32), vec2(0.34, -0.5)));
  }
  return d;
}

vec4 shape(vec2 uv) {
  float d = cGlyphSdf(uv) - p_stroke;
  // A shifted copy of the glyph leaves one faceted edge exposed along the lower right of every stroke.
  float dShift = cGlyphSdf(uv + vec2(0.065, -0.065)) - p_stroke;
  float body = fillw(d, 0.24);
  float facet = body * (1.0 - fillw(dShift, 0.24));
  float depth = clamp(-d / max(p_stroke, 1e-4), 0.0, 1.0);
  vec3 col = mix(c0, c1, smoothstep(0.24, 0.94, depth));
  col = mix(col, c2, facet * 0.95);
  float glowA = EDGE * 0.5 * halo(max(d, 0.0), 0.2);
  vec3 outCol = mix(c0, col, body);
  return vec4(inked(outCol, d), max(body, glowA));
}`,
});

/** A short chisel bite: a bright lozenge notch with a hot inner core and a rim facet. */
export const chiselCut = defineShape({
  name: 'chisel-cut',
  about: 'A bright lozenge chisel notch: c0 outer cut, c1 hot core, c2 raised facet.',
  thin: '',
  params: { reach: 0.86, mouth: 0.24 },
  glsl: `float cRhombus(vec2 p, float rx, float ry) {
  float ax = max(rx, 1e-4);
  float ay = max(ry, 1e-4);
  float f = abs(p.x) / ax + abs(p.y) / ay - 1.0;
  float g = length(vec2(1.0 / ax, 1.0 / ay));
  return f / max(g, 1e-4);
}

vec4 shape(vec2 uv) {
  float d = cRhombus(uv, p_reach, p_mouth);
  float dHot = cRhombus(uv, p_reach * 0.62, p_mouth * 0.34);
  float dFacet = cRhombus(uv + vec2(0.0, 0.07), p_reach * 0.92, p_mouth * 0.86);
  float body = fillw(d, 0.32);
  float hot = fillw(dHot, 0.32);
  float facet = body * (1.0 - fillw(dFacet, 0.32));
  vec3 col = mix(c0, c2, facet * 0.9);
  col = mix(col, c1, hot);
  float glowA = EDGE * 0.35 * halo(max(d, 0.0), 0.09);
  vec3 outCol = mix(c0, col, body);
  return vec4(inked(outCol, d), max(body, glowA));
}`,
});
