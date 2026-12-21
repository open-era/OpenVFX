import { defineShape } from '../core/define.ts';

export const ribbedMetalSheen = defineShape({
  name: 'ribbed-metal-sheen',
  about: 'A bank of rounded parallel ribs with a skewed reflection folded over each crest.',
  params: { pass: 0, ribs: 7, groove: 0.14, skew: 0.38, bend: 0.11, band: 0.24, travel: 0, grain: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 edge = abs(uv) - vec2(0.94, 0.92);
  float panel = max(max(edge.x, edge.y), (edge.x + edge.y + 0.11) * 0.707);
  float row = (uv.y / 0.92 + 1.0) * 0.5 * p_ribs;
  float t = fract(row) * 2.0 - 1.0;
  float flank = t / (1.0 - p_groove);
  float crown = sqrt(max(0.0, 1.0 - flank * flank));
  float seam = (abs(t) - (1.0 - p_groove)) * 0.92 / p_ribs;
  float cap = max(panel, seam);
  float grain = hash21(vec2(floor(row), p_grain));
  float along = uv.x - uv.y * p_skew - p_travel;
  // The reflected strip curls at grazing angles on both sides of a ridge.
  float arc = along + p_bend * (1.0 - crown) + 0.035 * (grain - 0.5);
  float width = p_band * (0.2 + 0.48 * crown + 0.32 * crown * crown);
  float hot = abs(arc) / width;
  float crest = 1.0 - smoothstep(0.03, 0.38, abs(flank - 0.29));
  float face = fillw(seam, 0.09);
  if (p_pass < 0.5) {
    float shine = clamp(0.12 + crown * 0.51 + 0.29 * flank, 0.0, 1.0);
    vec3 metal = mix(c1 * 0.24, c0 * 0.76, shine);
    metal = mix(metal, c2, 0.44 * crest);
    metal *= 0.78 + 0.17 * grain + 0.12 * cos(uv.x * 6.0 - uv.y);
    vec3 body = mix(c1 * 0.18, metal, face);
    return vec4(inked(body, panel * 2.4), fillw(panel, 0.12));
  }
  if (p_pass < 1.5) {
    float mask = max(cap, abs(arc) - width);
    float flash = (1.0 - smoothstep(0.05, 0.84, hot)) * (0.18 + 0.82 * crest);
    vec3 reflection = mix(c0, c1, 0.28 * crown + 0.48 * crest);
    reflection = mix(reflection, c2, flash);
    reflection *= max(0.14, 0.39 + 0.66 * crown + 0.16 * flank - 0.23 * smoothstep(0.4, 1.0, hot));
    return vec4(reflection, fillw(mask, 0.09));
  }
  float fine = max(abs(arc + 1.55 * width) - 0.16 * width, (abs(flank - 0.22) - 0.55) * 0.92 / p_ribs);
  float lip = max(0.15 * 0.92 / p_ribs, PIXEL * 0.5);
  float line = max(abs(arc - 0.17 * width) - width * (0.62 + crest * 0.51), abs(flank - 0.32) * 0.92 / p_ribs - lip);
  float detail = max(cap, min(fine, line));
  return vec4(mix(c0, c1, crest), fillw(detail, 0.038));
}`,
});
