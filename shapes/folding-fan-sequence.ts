import { defineShape } from '../core/define.ts';

// Work in polar coordinates about the pin. All three passes share the same
// fold index, so the cut edge and its ribs meet even partway through a turn.
export const foldingLeaf = defineShape({
  name: 'folding-leaf-sequence',
  about: 'Pleated leaf, pierced sticks and a travelling glint on the bound edge of a folding fan.',
  params: { arc: 1.2, folds: 10, inset: 0.38, pass: 0, glint: 0, tilt: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv + vec2(0.0, 0.25);
  float r = length(q);
  float a = atan(q.x, q.y + 0.00001) - p_tilt;
  float side = abs(a) - p_arc;
  float edgeDist = r * sin(clamp(side, -1.57, 1.57));
  float sector = 2.0 * p_arc / p_folds;
  float t = (a + p_arc) / sector;
  float f = fract(t);
  float ridge = abs(2.0 * f - 1.0);
  float hem = 0.918 + 0.032 * ridge;
  float panel = max(edgeDist, max(p_inset - r, r - hem));
  if (p_pass < 0.5) {
    // Two faces of each fold, a contrasting border and small lozenges.
    float slope = smoothstep(0.46, 0.54, f);
    float shade = 0.12 + 0.45 * slope + 0.19 * (1.0 - ridge);
    vec3 paper = mix(c0, c1, shade);
    float band = max(fillw(hem - r - 0.102, 0.1), fillw(r - p_inset - 0.052, 0.05));
    float jewel = abs(f - 0.5) * 0.24 + abs(r - 0.727) - 0.063;
    float trim = max(band, fillw(jewel, 0.08));
    paper = mix(paper, mix(c2, c1, 0.28 * slope), trim);
    paper = mix(paper, c1, stroke(hem - r - 0.123, 0.019));
    return vec4(inked(paper, panel * 2.4), fillw(panel, 0.24));
  }
  if (p_pass < 1.5) {
    float spoke = (1.0 - ridge) * 0.5 * sector * r;
    float stick = max(max(spoke - max(0.021, 0.42 * PIXEL), edgeDist), max(-r, r - p_inset - 0.055));
    float guard = max(abs(edgeDist) - max(0.036, 0.56 * PIXEL), max(-r, r - 0.956));
    float d = min(stick, guard);
    vec3 wood = mix(c0, c1, 0.32 * smoothstep(0.0, 0.04, abs(edgeDist)));
    wood = mix(wood, c2, stroke(r - 0.207, 0.045));
    return vec4(inked(wood, d * 4.5), fillw(d, 0.045));
  }
  float point = mix(-p_arc, p_arc, p_glint);
  float sweep = (a - point) * r;
  float pulse = smoothstep(0.0, 0.18, min(U, 1.0 - U));
  float line = max(abs(r - (hem - 0.046)) - 0.024 * pulse, abs(sweep) - 0.29 * pulse);
  float star = abs(a - point) * 0.87 + abs(r - 0.887) * 0.64 - 0.073 * pulse;
  float shine = min(max(line, edgeDist), star);
  return vec4(mix(c0, c1, smoothstep(0.02, 0.26, abs(sweep))), fillw(shine, 0.05));
}`,
});

export const fanPendant = defineShape({
  name: 'fan-sequence-pendant',
  about: 'Round hinge, a knotted cord and a silk fringe below the pivot.',
  params: { drop: 0.34, sway: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv + vec2(0.0, 0.25);
  float r = length(q);
  float v = -q.y / p_drop;
  float x = q.x - p_sway * v * p_drop;
  float thread = max(abs(x) - 0.012, max(-v, v - 0.54) * p_drop);
  float bead = length(vec2(x, q.y + p_drop * 0.48)) - 0.044;
  float fringe = max(abs(x) - 0.028 - 0.09 * (v - 0.55), max(0.54 - v, v - 1.0) * p_drop);
  float d = min(min(thread, bead), min(fringe, r - 0.085));
  vec3 silk = mix(c1, c0, smoothstep(-0.042, 0.038, x));
  silk = mix(silk, c2, max(fillw(bead, 0.06), stroke(r - 0.048, 0.032)));
  return vec4(inked(silk, d * 3.2), fillw(d, 0.065));
}`,
});
