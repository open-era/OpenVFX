import { defineShape } from '../core/define.ts';

export const scrollDesk = defineShape({
  name: 'scroll-desk',
  about: 'Bevelled planks with a contact shadow that tightens under the descending sheet.',
  params: { contact: 1, span: 0.6, depth: 0.4 },
  glsl: `vec4 shape(vec2 uv) {
    float x = abs(uv.x);
    float side = x - 0.88 + 0.1 * max(uv.y, -0.58);
    float top = max(side, abs(uv.y) - 0.59);
    float front = max(side, abs(uv.y + 0.69) - 0.11);
    float d = min(top, front);
    float seam = abs(fract(uv.y * 2.55) - 0.5);
    float grain = uv.y * 28.0 + 0.65 * sin(uv.x * 9.0 + 4.0 * uv.y) + PLAY * 4.0;
    vec3 wood = mix(c0, c1, 0.16 + 0.08 * sin(grain));
    wood *= 0.70 + 0.13 * smoothstep(0.0, 0.4, seam);
    wood *= 1.0 - 0.42 * fillw(seam - 0.026, 0.06);
    vec2 contactBox = vec2(x - p_span, abs(uv.y + 0.05) - p_depth);
    float shadow = length(max(contactBox + 0.09, vec2(0.0))) - 0.09;
    wood *= 1.0 - (0.11 + 0.42 * p_contact) * halo(max(0.0, shadow), 0.32 - 0.21 * p_contact);
    vec3 lip = mix(c2 * 0.59, c2, 0.83 * smoothstep(-0.79, -0.59, uv.y));
    lip = mix(lip, c1, 0.84 * fillw(abs(uv.y + 0.61) - 0.019, 0.05));
    lip *= 1.0 - 0.58 * fillw(abs(x - 0.76) - 0.032, 0.05);
    vec3 paint = mix(wood, lip, fillw(front, 0.1));
    return vec4(inked(paint, d * 1.6), fillw(d, 0.25));
  }`,
});

export const scrollLeaf = defineShape({
  name: 'scroll-leaf',
  about: 'A lettered sheet bending between turned rollers, with visible coils at the near ends.',
  params: { span: 0.68, bow: 0, radius: 0.11, skew: 0 },
  glsl: `vec4 shape(vec2 uv) {
    float s = clamp(uv.x / (p_span - 0.72 * p_radius), -1.0, 1.0);
    float bend = smoothstep(0.0, 1.0, abs(s));
    float y = 1.21 * uv.y - p_bow * bend - p_skew * s;
    float x = abs(uv.x) / (1.0 - 0.105 * y);
    float sheet = max(x - p_span, abs(y) - 0.42);
    float r = p_radius;
    float edge = x - p_span;
    float tube = max(abs(edge) - r, abs(y - 0.06) - 0.49);
    vec2 foot = vec2(edge, (y + 0.43) * 0.92);
    float base = length(foot) - r;
    float cap = length(vec2(edge, (y - 0.55) * 1.6)) - r;
    float roller = min(tube, min(base, cap));
    float d = min(sheet, roller);
    float shade = 0.23 + 0.47 * smoothstep(-0.29, -0.05, edge) - 0.16 * y;
    float darkness = 1.0 - smoothstep(0.22, 0.56, (c0.r + c0.g + c0.b) / 3.0);
    vec3 paper = mix(c0, c1, mix(shade, 0.81, darkness));
    float trim = abs(abs(y) - 0.352) - 0.012;
    vec2 page = vec2(uv.x / ((1.0 - 0.105 * y) * (p_span - r)), y);
    float crest = abs(page.x + 0.52) * 0.62 + abs(page.y);
    float emblem = min(abs(crest - 0.185) - 0.023, crest - 0.082);
    float row = floor((y + 0.24) / 0.12);
    float end = 0.55 + 0.31 * fract(PLAY + row * 0.39);
    float line = max(abs(mod(y + 0.24, 0.12) - 0.06) - 0.019, max(-0.07 - page.x, page.x - end));
    float script = min(emblem, max(abs(y) - 0.235, line));
    paper = mix(paper, c2 * 0.66, fillw(min(trim, script), 0.055));
    float band = abs(abs(y - 0.06) - 0.395) - 0.042;
    float lit = 1.0 - smoothstep(0.0, 1.17, abs(edge / r + 0.32));
    vec3 roll = mix(c2 * (0.61 + 0.39 * lit), c1, lit * lit * 0.66);
    roll = mix(roll, c0, 0.74 * fillw(band, 0.06));
    float coil = abs(length(foot - vec2(0.012, 0.0)) - 0.48 * r) - 0.14 * r;
    vec3 endFace = mix(c0, c2 * 0.54, fillw(min(coil, -base - 0.023), 0.04));
    roll = mix(roll, endFace, fillw(base, 0.07));
    vec3 paint = mix(paper, roll, fillw(roller, 0.08));
    return vec4(inked(paint, 1.7 * d), fillw(d, 0.18));
  }`,
});
