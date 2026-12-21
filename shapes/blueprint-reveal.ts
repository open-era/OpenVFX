import { defineShape } from '../core/define.ts';

// Each pass uses the same paper coordinates so the pigment, ruling and ink meet at one wet edge.
export const blueprint = defineShape({
  name: 'blueprint-reveal',
  about: 'A dog-eared sheet with a developing wash, graph ruling and house elevation.',
  params: { height: 0.71, fold: 0.24, phase: 0, ripple: 0.16, pen: 0.028, divisions: 12, front: 0, pass: 0, lift: 0 },
  glsl: `float bpBox(vec2 pt, vec2 halfSize) {
  vec2 q = abs(pt) - halfSize;
  return max(q.x, q.y);
}
float bpLine(vec2 pt, vec2 a, vec2 b) {
  vec2 ab = b - a;
  return length(pt - a - ab * clamp(dot(pt - a, ab) / dot(ab, ab), 0.0, 1.0));
}
vec4 shape(vec2 uv) {
  vec2 corner = vec2(0.94, p_height) - uv;
  float cut = (p_fold - corner.x - corner.y) * 0.7071;
  float sheet = max(bpBox(uv, vec2(0.94, p_height)), cut);
  float lip = max(cut, max(corner.x, corner.y) - p_fold);
  float paper = fillw(sheet, 0.12);
  float grain = vnoise(uv * vec2(42.0, 87.0) + p_phase);
  vec3 paperTone = mix(c0, sqrt(max(c0, vec3(0.0))), p_lift);
  if (p_pass < 0.5) {
    float fibre = max(paperTone.r, max(paperTone.g, paperTone.b));
    vec3 stock = mix(paperTone, vec3(sqrt(fibre)), p_lift * 0.85);
    stock = mix(stock, c1, 0.035 + 0.09 * grain + 0.045 * (1.0 - uv.y));
    stock = mix(stock, c2, 0.6 * stroke(sheet + 0.014, 0.025));
    return vec4(inked(stock, sheet), paper);
  }
  if (p_pass > 3.5) {
    float ridge = smoothstep(-0.7 * p_fold, 0.0, cut);
    vec3 turn = mix(c2, mix(c0, c1, 0.75), ridge);
    return vec4(inked(turn, lip * 2.5), fillw(lip, 0.09));
  }
  vec2 q = vec2(uv.x, uv.y / p_height);
  float wave = 0.45 * sin(6.0 * uv.y + p_phase) + 0.55 * (vnoise(uv * 9.0 + p_phase) - 0.5);
  float wet = uv.x - 0.24 * uv.y + p_ripple * wave + 0.026 * (grain - 0.5) - p_front;
  float inside = max(sheet + 0.041, 0.018 - lip);
  if (p_pass < 1.5) {
    float pool = 0.08 + 0.18 * (q.y + 1.0) + 0.08 * grain;
    vec3 dye = mix(c0, c1, pool) * (0.53 + 0.22 * smoothstep(-0.55, 0.0, wet));
    dye = mix(dye, c2, 0.8 * fillw(-wet - 0.046, 0.08));
    return vec4(dye, fillw(max(inside, wet), 0.09));
  }
  float frame = bpBox(q, vec2(0.834, 0.84));
  float mask = max(inside, wet + 0.08);
  if (p_pass < 2.5) {
    float gap = 1.668 / p_divisions;
    vec2 grid = abs(fract(uv / gap + 0.5) - 0.5) * gap;
    float rule = min(grid.x, grid.y);
    float border = stroke(frame, 0.017);
    float lines = max(border, stroke(rule, 0.006) * fillw(frame, 0.1));
    vec3 ruling = PIXEL > 0.0 ? mix(c0, c1, 0.15) * 0.66 : mix(c2, c1, 0.48) * 0.74;
    return vec4(mix(ruling, c0, border), lines * fillw(mask, 0.08));
  }
  // Front elevation: doubled roof line, gable light, door, paired sash windows and footing.
  vec2 side = vec2(abs(q.x), q.y);
  float roof = bpLine(side, vec2(0.0, 0.65), vec2(0.654, 0.055));
  float eave = bpLine(side, vec2(0.0, 0.54), vec2(0.605, -0.01));
  float wall = bpLine(side, vec2(0.529, 0.054), vec2(0.529, -0.53));
  float base = bpLine(q, vec2(-0.69, -0.53), vec2(0.69, -0.53));
  float door = abs(bpBox(q - vec2(0.0, -0.31), vec2(0.117, 0.22)));
  float attic = abs(length(uv - vec2(0.0, 0.222 * p_height)) - 0.09);
  vec2 sash = side - vec2(0.326, -0.221);
  float panes = abs(bpBox(sash, vec2(0.106, 0.134)));
  float mullion = max(min(abs(sash.x), abs(sash.y)), bpBox(sash, vec2(0.106, 0.134)));
  float house = min(min(roof, wall), min(base, door));
  float trim = min(min(eave, attic), PIXEL > 0.015 ? panes : min(panes, mullion * 1.6));
  float nib = PIXEL > 0.0 ? p_pen * 0.68 : p_pen;
  float drawing = max(stroke(house, nib * 1.45), stroke(trim, nib));
  // Dimension lines appear last, with little diagonal witness marks at the ends.
  vec2 dim = side - vec2(0.529, -0.683);
  float witness = bpLine(dim, vec2(-0.038, -0.049), vec2(0.038, 0.049));
  float guide = min(witness, bpLine(side, vec2(0.0, -0.683), vec2(0.61, -0.683)));
  float measure = stroke(guide, p_pen * 0.75) * fillw(wet + 0.34, 0.09);
  return vec4(mix(mix(c1, c2, 0.58), paperTone * (1.0 + 0.65 * p_lift), drawing), max(drawing, measure) * fillw(mask + 0.075, 0.08));
}`,
});
