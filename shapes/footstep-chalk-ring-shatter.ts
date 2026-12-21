import { defineShape } from '../core/define.ts';

// A dry chalk circle on the floor: a thick outer stroke and a thin inner companion line. As `break` rises the
// stroke opens radial fracture gaps, the arcs slide outward and thin, then crumble away one at a time.
export const chalkCircle = defineShape({
  name: 'chalk-circle',
  about: 'A rough chalk ring that fractures into arcs and crumbles away as break rises.',
  params: { width: 0.15, grain: 1, seed: 1, break: 0, pieces: 14, slide: 0.2 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * 1.38;
  vec2 paper = q + vec2(p_seed, 0.7 * p_seed);
  float tooth = vnoise(paper * 34.0);
  float grit = hash21(floor(paper * 84.0));
  float drift = vnoise(paper * 4.0) - 0.5;
  float r = length(q);
  float turn = atan(q.y, q.x + 0.00001) / 6.2831853 + 0.5 + p_seed * 0.137;
  float cells = max(1.0, floor(p_pieces + 0.5));
  float scaled = turn * cells;
  float idx = floor(scaled);
  float f = fract(scaled);
  float h = hash21(vec2(mod(idx, cells) + p_seed * 13.0, 5.0));
  float h2 = hash21(vec2(mod(idx, cells) + p_seed * 29.0 + 4.0, 11.0));
  float cellAng = 6.2831853 / cells;
  float da = min(f, 1.0 - f) * cellAng;
  float br = clamp(p_break, 0.0, 1.0);
  float slide = p_slide * pow(br, 1.5) * (0.25 + 0.75 * h);
  float vanish = 0.42 + 0.5 * h2;
  float live = clamp((vanish - br) / 0.18, 0.0, 1.0);
  float wob = 0.026 * (h2 - 0.5) * br;
  float rough = p_grain * (0.05 * (tooth - 0.5) + 0.032 * (grit - 0.5));
  float thick = 0.5 * p_width * (0.82 + 0.36 * (h - 0.2));
  float band = abs(r - 1.0 - slide + wob) - thick * live + rough;
  float gap = br * 0.34 * cellAng;
  float gapD = gap - da;
  float innerSlide = p_slide * 0.55 * pow(br, 1.5) * (0.25 + 0.75 * h2);
  float innerBand = abs(r - 0.8 - innerSlide) - 0.3 * p_width * live + rough * 0.8;
  float innerGap = br * 0.4 * cellAng - da;
  float d = min(max(band, gapD), max(innerBand, innerGap));
  d += 0.07 * (1.0 - live);
  float porous = 0.55 * tooth + 0.45 * grit;
  float tone1 = smoothstep(0.28, 0.72, porous + 0.18 * drift);
  float tone2 = smoothstep(0.45, 0.88, 0.45 * tooth + 0.55 * grit);
  vec3 chalk = mix(c0, c1, 0.85 * tone1);
  chalk = mix(chalk, c2, 0.62 * tone2);
  return vec4(inked(chalk, d * 5.0), fillw(d / 1.38, 0.12));
}`,
});

// The powdered impression of a boot sole left where the foot came down: a treaded forefoot and heel that wears
// away unevenly as `wear` rises.
export const bootPrint = defineShape({
  name: 'boot-print',
  about: 'A chalky boot sole print with tread grooves that crumbles away as wear rises.',
  params: { seed: 1, grain: 1, wear: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x, uv.y * 1.02);
  float x = q.x + 0.1 * q.y;
  vec2 paper = q + vec2(p_seed, 0.6 * p_seed);
  float tooth = vnoise(paper * 30.0);
  float grit = hash21(floor(paper * 74.0));
  float drift = vnoise(paper * 4.5) - 0.5;
  float porous = 0.55 * tooth + 0.45 * grit;
  float rough = p_grain * (0.05 * (tooth - 0.5) + 0.032 * (grit - 0.5));
  float fore = (length(vec2(x / 0.46, (q.y - 0.4) / 0.48)) - 1.0) * 0.46;
  float heel = (length(vec2((x + 0.02) / 0.3, (q.y + 0.62) / 0.31)) - 1.0) * 0.3;
  float arch = (length(vec2(x / 0.27, (q.y + 0.1) / 0.56)) - 1.0) * 0.27;
  float sole = min(min(fore, heel), arch) + rough;
  float bars = abs(fract(q.y * 6.5 + 0.8 * abs(x) + p_seed * 0.7) - 0.5) - 0.32;
  float groove = clamp(-bars / 0.32, 0.0, 1.0);
  sole = max(sole, (groove - 0.42) * 0.09);
  float fade = p_wear * 1.55 - (0.58 * porous + 0.42 * (0.5 + drift));
  sole = max(sole, 0.36 * fade);
  vec3 pigment = mix(c0, c1, 0.85 * smoothstep(0.22, 0.78, 0.55 * porous + 0.45 * (0.5 + drift)));
  pigment = mix(pigment, c2, 0.65 * smoothstep(0.42, 0.9, porous));
  return vec4(inked(pigment, sole * 4.5), fillw(sole, 0.2));
}`,
});
