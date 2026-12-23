import { defineShape } from '../core/define.ts';

export const ventMouth = defineShape({
  name: 'vent-mouth',
  about: 'Stone collar around an open gas vent with a bright deep throat.',
  params: { hole: 0.7, rim: 0.88, bolts: 10, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x);
  float turn = (a + 3.14159265) / 6.2831853;
  float wob = 0.026 * sin(a * 3.0 + p_phase) + 0.013 * sin(a * 7.0 - p_phase * 1.7);
  float outer = p_rim + wob;
  float inner = p_hole - 0.018 * sin(a * 5.0 + p_phase * 2.1);
  float d = r - outer;
  float inHole = fillw(r - inner, 0.32);
  float deep = clamp((inner - r) / max(inner, 1e-3), 0.0, 1.0);
  vec3 throat = mix(c1, c0, 0.32 * smoothstep(0.0, 0.28, deep));
  throat = mix(throat, c2, 0.45 * smoothstep(0.58, 1.0, deep) * (0.6 + 0.4 * cos(a * 2.0 + p_phase)));
  float segF = turn * p_bolts + p_phase * 0.3;
  float seg = floor(segF);
  float seam = abs(fract(segF) - 0.5) * 2.0;
  float f = hash21(vec2(seg + 5.0, 2.0 + floor(p_phase * 13.0)));
  float top = clamp(0.42 + 0.55 * uv.y * (0.7 + 0.3 * f) + 0.3 * (f - 0.5), 0.0, 1.0);
  vec3 collar = mix(c1, c0, top * 0.78);
  collar = mix(collar, c1, 0.75 * smoothstep(0.84, 0.99, seam));
  collar = mix(collar, c1, 0.45 * (1.0 - smoothstep(0.0, 0.16, r - inner)));
  collar = mix(collar, c2, 0.7 * stroke(r - inner - 0.02, 0.016) * (0.35 + 0.65 * smoothstep(-0.3, 0.6, uv.y)));
  collar = mix(collar, c2, 0.55 * smoothstep(0.5, 0.92, f) * stroke(r - outer + 0.045, 0.02) * smoothstep(-0.1, 0.6, uv.y - 0.5 * uv.x));
  vec3 col = mix(collar, throat, inHole);
  return vec4(inked(col, d), max(fill(d), EDGE * 0.28 * halo(max(d, 0.0), 0.07)));
}`,
});

export const sealRing = defineShape({
  name: 'seal-ring',
  about: 'A jagged crystal ice ring with faceted blocks and a bright frost crest.',
  params: { radius: 0.7, width: 0.12, arms: 8, jag: 1, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x);
  float turn = (a + 3.14159265) / 6.2831853;
  float edge = -0.022 * p_jag * (0.55 * sin(a * p_arms + p_phase) + 0.45 * sin(a * (p_arms * 2.0) + p_phase * 1.9));
  float rr = r - p_radius - edge;
  float hw = max(p_width * 0.5, 1e-4);
  float d = abs(rr) - hw;
  float band = clamp(1.0 - abs(rr) / hw, 0.0, 1.0);
  float segF = turn * p_arms + p_phase * 0.5;
  float seg = floor(segF);
  float across = abs(fract(segF) - 0.5) * 2.0;
  float f = hash21(vec2(seg + 3.0, 6.0 + floor(p_phase * 11.0)));
  float light = clamp(0.10 + 0.72 * f + 0.30 * band, 0.0, 1.0);
  vec3 col = mix(c1, c0, light);
  col = mix(col, c1, 0.72 * smoothstep(0.80, 0.98, across));
  float spark = (1.0 - smoothstep(0.08, 0.45, across)) * smoothstep(0.25, 0.7, band);
  col = mix(col, c2, 0.82 * spark * (0.45 + 0.55 * f));
  col = mix(col, c1, 0.5 * smoothstep(hw * 0.75, hw, rr));
  col = mix(col, c2, 0.65 * stroke(rr + hw * 0.68, max(hw * 0.16, 0.013)) * (0.35 + 0.65 * f));
  float inkD = d * max(1.0, 0.11 / max(p_width, 1e-4));
  float aa = max(fill(d), EDGE * 0.30 * halo(max(d, 0.0), hw * 0.5 + 0.02));
  return vec4(inked(col, inkD), aa);
}`,
});

export const frostCap = defineShape({
  name: 'frost-cap',
  about: 'Faceted ice lid with crystal wedges, etched frost rings and a bright cold core.',
  params: { radius: 0.88, arms: 8, facet: 1, phase: 0.3 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x);
  float turn = (a + 3.14159265) / 6.2831853;
  float segF = turn * p_arms + p_phase * 0.6;
  float seg = floor(segF);
  float wed = abs(fract(segF) - 0.5) * 2.0;
  float f = hash21(vec2(seg + 2.0, 4.0 + floor(p_phase * 9.0)));
  float edgeR = p_radius * (0.87 + 0.11 * f);
  float d = r - edgeR;
  float rr = clamp(r / max(p_radius, 1e-4), 0.0, 1.0);
  float plate = 0.72 - 0.44 * wed + 0.22 * f;
  vec3 col = mix(c1, c0, clamp(plate + 0.28 * rr, 0.0, 1.0));
  col = mix(col, c1, 0.72 * smoothstep(0.78, 0.99, wed) * smoothstep(0.02, 0.7, rr));
  float vein = (1.0 - smoothstep(0.08, 0.50, wed)) * smoothstep(0.22, 0.92, rr);
  col = mix(col, c2, 0.85 * vein * (0.55 + 0.45 * f));
  col = mix(col, c2, 0.9 * (1.0 - smoothstep(0.06, 0.42, rr)));
  float etch = abs(fract(rr * (2.4 + 0.5 * p_facet) + p_phase * 0.13) - 0.5) * 2.0;
  col = mix(col, c1, 0.55 * smoothstep(0.84, 0.99, etch) * smoothstep(0.2, 0.6, rr));
  col = mix(col, c1, 0.5 * smoothstep(0.90, 1.0, rr));
  float bevel = stroke(r - edgeR * 0.88, max(0.03 * p_facet, 0.015));
  col = mix(col, c2, 0.8 * bevel * smoothstep(-0.45, 0.55, uv.y - 0.45 * uv.x));
  float inkD = d * max(1.0, 0.16 / max(p_radius, 1e-4));
  return vec4(inked(col, inkD), max(fill(d), EDGE * 0.26 * halo(max(d, 0.0), 0.10)));
}`,
});
