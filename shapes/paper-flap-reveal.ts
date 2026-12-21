import { defineShape } from '../core/define.ts';

// Each column turns about the same crease. The right corner gets ahead of the
// fold while it is in the air, then settles onto the same plane as the left.
const hinge = `float flapEdge(float x) {
  float f = clamp(x * 0.55 + 0.5, 0.0, 1.0);
  float lead = p_curl * sin(p_phase) * (0.46 * f * f - 0.1);
  return -p_depth * cos(p_phase + lead);
}`;

export const letterPaper = defineShape({
  name: 'note-under-flap', about: 'A doubled paper edge with a fine ruled margin and the moving shadow of the free edge.',
  params: { depth: 0.76, phase: 0, curl: 0.5 },
  glsl: `${hinge}
vec4 shape(vec2 uv) {
  float h = p_depth + 0.066;
  float x = abs(uv.x);
  float d = max(x - 0.89, abs(uv.y + h * 0.5) - h * 0.5);
  float edge = flapEdge(uv.x);
  float reach = max(0.0, -edge) + 0.045 + 0.11 * sin(p_phase);
  float shade = 1.0 - smoothstep(reach * 0.42, reach + 0.01, -uv.y);
  float grain = vnoise(uv * vec2(32.0, 74.0) + PLAY * 7.0);
  vec3 page = mix(c0, c1, 0.12 + 0.11 * grain + 0.16 * x);
  // Preserve the tint of a dark palette while lifting the paper above the ink.
  float value = 0.25 * page.r + 0.65 * page.g + 0.10 * page.b;
  page = mix(sqrt(max(page, 0.0)), page, smoothstep(0.14, 0.48, value));
  page = mix(page, c1, 0.76 * fillw(-d - 0.054, 0.1));
  page = mix(page, c2, 0.65 * fillw(-d - 0.024, 0.06));
  page = mix(page, c2, 0.46 * shade);
  return vec4(inked(page, d * 1.7), fillw(d, 0.16));
}`,
});

export const penLines = defineShape({
  name: 'note-pen-lines', about: 'Seeded lines of joined handwriting, with long loops, spaces and a short signature.',
  params: { depth: 0.76, lines: 3, pen: 1, hand: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float stepY = p_depth * 0.81 / p_lines;
  float row = clamp(floor((-uv.y - p_depth * 0.115) / stepY), 0.0, p_lines - 1.0);
  float seed = hash21(vec2(row, p_hand));
  float last = step(p_lines - 1.5, row);
  float start = mix(-0.69, 0.035, last) + 0.035 * seed;
  float end = 0.69 - (1.0 - last) * 0.23 * seed;
  float base = -p_depth * 0.115 - stepY * (row + 0.58) + 0.019 * uv.x;
  float y = (uv.y - base) / stepY;
  float x = (uv.x - start - 0.047 * y) * (8.0 + seed * 2.4);
  float cell = floor(x);
  float nib = hash21(vec2(cell + p_hand, row + 5.0));
  float a = fract(x) * 6.2831853;
  float rise = 0.13 + 0.22 * nib;
  float line = rise * (0.5 - 0.5 * cos(a)) - 0.057 * sin(2.0 * a) + 0.04 * sin(x * 2.1);
  float weight = max(min(0.023 * p_pen, stepY * (0.085 + 0.04 * p_pen)), PIXEL * 0.55);
  float d = abs(y - line) * stepY * 0.73 - weight * (0.86 + 0.19 * sin(a));
  float loop = abs(length(vec2((fract(x) - 0.47) * 0.78, y - 0.14)) - 0.165) * stepY - weight * 0.74;
  d = min(d, loop + 0.22 * step(nib, 0.58));
  float span = 4.0 + mod(row, 2.0);
  float space = step(span - 1.0, mod(cell + floor(seed * 2.0), span)) * (1.0 - last);
  d = max(d, max(start - uv.x, uv.x - end));
  d = max(d, space - 0.5);
  float flourish = max(abs(y + 0.32 - 0.05 * sin(uv.x * 10.0)) * stepY - weight * 0.56, abs(uv.x - 0.34) - 0.39);
  d = min(d, flourish + (1.0 - last));
  vec3 ink = mix(c0, c1, last * 0.74 + 0.09 * nib);
  return vec4(ink * 0.52, fillw(d, 0.035));
}`,
});

export const foldedLeaf = defineShape({
  name: 'note-folded-leaf', about: 'A foreshortened paper flap with a clipped corner, inset border and diamond seal.',
  params: { depth: 0.76, phase: 0, curl: 0.5 },
  glsl: `${hinge}
vec4 shape(vec2 uv) {
  float edge = flapEdge(uv.x);
  float lift = sin(p_phase);
  float t = clamp(uv.y * sign(edge) / max(abs(edge), 0.001), 0.0, 1.0);
  float x = uv.x / (1.0 + 0.093 * lift * t);
  float rim = abs(edge - uv.y);
  float d = max(abs(x) - 0.839, abs(uv.y - 0.5 * edge) - abs(0.5 * edge) - 0.009);
  float corner = x - 0.667 + (t - 1.0) * p_depth;
  d = max(d, corner * 0.71);
  float back = step(0.0, edge);
  float grain = vnoise(uv * vec2(30.0, 58.0) + PLAY * 8.0);
  vec3 paper = mix(c0, c1, 0.12 + 0.52 * back + 0.18 * t + 0.09 * grain);
  paper = mix(paper, c2, 0.82 * exp(-5.0 * t) + 0.16 * lift);
  float frame = min(0.839 - abs(x), min(t, 1.0 - t) * p_depth);
  paper = mix(paper, c2, 0.86 * fillw(abs(frame - 0.068) - 0.021, 0.06));
  float badge = abs(x) + abs(t - 0.51) * p_depth;
  float seal = min(badge - 0.156, abs(badge - 0.205) - 0.014);
  float front = 1.0 - back;
  paper = mix(paper, c2, front * fillw(seal, 0.08));
  paper = mix(paper, c1, front * fillw(badge - 0.086, 0.08));
  float dogEar = max(0.667 - x, (1.0 - t) * p_depth - 0.172);
  paper = mix(paper, c2, 0.74 * fillw(dogEar - 0.013, 0.07));
  paper = mix(paper, mix(c1, c0, 0.7), fillw(dogEar, 0.07));
  float ridge = abs(t - 0.14) - 0.035;
  paper = mix(paper, c0, back * 0.48 * fillw(ridge, 0.06));
  paper = mix(paper, c0, 0.58 * fillw(rim - 0.024, 0.06));
  return vec4(inked(paper, d * 1.8), fillw(d, 0.14));
}`,
});
