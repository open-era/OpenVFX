import { defineShape } from '../core/define.ts';

export const nurseryBird = defineShape({
  name: 'nursery-bird',
  about: 'Die-cut songbird with a forked tail, a round cheek and a petal wing.',
  params: { lit: 0, facing: 1 },
  glsl: `float feather(vec2 p, vec2 a, vec2 b, float r, float tip) {
  vec2 v = b - a;
  float t = clamp(dot(p - a, v) / dot(v, v), 0.0, 1.0);
  return length(p - a - t * v) - mix(r, tip, t);
}
vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x * p_facing, uv.y);
  float body = length((p + vec2(0.025, 0.13)) * vec2(0.83, 1.0)) - 0.43;
  float head = length(p - vec2(0.29, 0.21)) - 0.327;
  float neck = max(0.12 - abs(body - head), 0.0);
  float d = min(body, head) - neck * neck / 0.48;
  float tail = min(feather(p, vec2(-0.32,-0.13), vec2(-0.78,0.18), 0.14,0.055),
                   feather(p, vec2(-0.30,-0.19), vec2(-0.79,-0.08), 0.125,0.045));
  float bill = max(0.53 - p.x, abs(p.y - 0.176) * 0.86 + (p.x - 0.814) * 0.42);
  d = min(d, min(tail, bill));
  float wing = feather(p, vec2(-0.035,-0.15), vec2(-0.49,0.14), 0.228,0.035);
  float cheek = length(p - vec2(0.35,0.092)) - 0.088;
  float eye = length(p - vec2(0.421,0.276)) - max(0.057, PIXEL * 0.63);
  vec3 paper = mix(c0, c2, 0.78 * p_lit);
  vec3 rgb = mix(c1, c0, 0.33 + 0.48 * p_lit);
  rgb = mix(rgb, paper, fillw(wing, 0.33));
  rgb = mix(rgb, c2, fillw(min(cheek, max(bill, 0.586 - p.x)), 0.14));
  rgb = mix(rgb, c1 * 0.16, fillw(eye, 0.12));
  rgb = mix(rgb, c2, fillw(length(p - vec2(0.438,0.3)) - 0.017, 0.035));
  rgb = mix(c2, rgb, fillw(d, 0.16));
  return vec4(inked(rgb, (d - 0.065) * 1.65), fillw(d - 0.065, 0.21));
}`,
});

export const nurseryLight = defineShape({
  name: 'nursery-light',
  about: 'Soft pool of night light with a scalloped fringe in flat art.',
  params: { light: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x + 0.00001);
  float edge = r - (0.76 + 0.052 * cos(12.0 * a)) * p_light;
  vec3 rgb = mix(c1, c0, smoothstep(0.22, 0.82, r));
  float pool = 1.0 - smoothstep(0.26, 0.98, r);
  float cover = EDGE > 0.2 ? pool * p_light * 0.86 : fill(edge);
  return vec4(rgb, cover);
}`,
});

export const nurseryStar = defineShape({
  name: 'nursery-star',
  about: 'Four-point paper star with bowed sides and a luminous heart.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = abs(uv) * vec2(1.15, 1.0);
  float d = max(dot(p, vec2(0.92, 0.36)), dot(p, vec2(0.36, 0.92))) - 0.34;
  d = min(d, min(0.33 * p.x + p.y, p.x + 0.33 * p.y) - 0.30);
  return vec4(inked(mix(c1, c0, smoothstep(0.03, 0.54, length(p))), d), fillw(d, 0.3));
}`,
});
