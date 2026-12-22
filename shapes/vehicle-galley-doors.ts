import { defineShape } from '../core/define.ts';

export const galleyLocker = defineShape({
  name: 'galley-locker',
  about: 'Rolled metal surround, a recessed shelf of plates and a pair of handled cups.',
  params: { shelf: 0, stack: 0.3, open: 0, part: 0 },
  glsl: `float boxG(vec2 q, vec2 b, float r) {
  vec2 v = abs(q) - b + r;
  return length(max(v, 0.0)) + min(max(v.x, v.y), 0.0) - r;
}
vec4 shape(vec2 coords) {
  vec2 uv = coords * vec2(1.16, 1.12);
  float edge = boxG(uv, vec2(0.998, 0.755), 0.085);
  float well = boxG(uv, vec2(0.856, 0.647), 0.056);
  vec3 frame = mix(c0 * 0.58, c1, 0.48 + uv.y * 0.48);
  frame = mix(frame, c2, fillw(abs(uv.y - 0.701) - 0.018, 0.1));
  vec3 inside = c0 * (0.14 + 0.17 * p_open + 0.1 * uv.y);
  vec2 cup = vec2(abs(uv.x - 0.094) - 0.31, uv.y - p_shelf - 0.185);
  float body = boxG(cup, vec2(0.168 + cup.y * 0.14, 0.154), 0.059);
  float handle = abs(length((cup - vec2(0.185, 0.02)) * vec2(0.88, 1.1)) - 0.102) - 0.036;
  inside = mix(inside, mix(c1, c2, 0.42 + cup.x), fillw(min(body, handle), 0.18));
  inside = mix(inside, c2, fillw(boxG(cup - vec2(0.0, 0.132), vec2(0.19, 0.021), 0.014), 0.07));
  float h = uv.y + 0.575;
  float plate = boxG(vec2(uv.x - 0.13, mod(h, 0.094) - 0.047), vec2(0.51 + mod(h, 0.094), 0.036), 0.034);
  inside = mix(inside, mix(c1, c2, 0.68), fillw(max(plate, max(-h, h - p_stack)), 0.08));
  inside = mix(inside, c1, fillw(abs(uv.y - p_shelf) - 0.043, 0.14));
  inside = mix(inside, c2, fillw(abs(uv.y - p_shelf - 0.025) - 0.014, 0.05));
  if (p_part > 0.5 && p_part < 1.5) return vec4(inside, fillw(well - 0.03, 0.25));
  if (p_part > 1.5) return vec4(inked(frame, edge * 1.8), fillw(edge, 0.25) * (1.0 - fillw(well + 0.01, 0.2)));
  vec3 paint = mix(frame, inside, fillw(well, 0.3));
  return vec4(inked(paint, edge * 1.8), fillw(edge, 0.25));
}`,
});

export const galleyLeaf = defineShape({
  name: 'galley-leaf',
  about: 'A vented door seen in perspective about a fixed vertical hinge, with a recessed paddle latch.',
  params: { angle: 0, depth: 0.2, latch: 0, gleam: 0.5 },
  glsl: `float recess(vec2 q, vec2 b, float r) {
  vec2 v = abs(q) - b + r;
  return length(max(v, 0.0)) + min(max(v.x, v.y), 0.0) - r;
}
vec4 shape(vec2 coords) {
  vec2 uv = coords * vec2(1.16, 1.12);
  float swing = sin(p_angle);
  float span = 1.738 * cos(p_angle);
  float x = uv.x + 0.869;
  float f = clamp(x / span, 0.0, 1.0);
  float z = p_depth * f * swing;
  float y = (uv.y + z * 0.36) / (1.0 + z);
  float thick = 0.106 * swing;
  float side = recess(vec2(x - (span + thick) * 0.5, y), vec2((span + thick) * 0.5, 0.66), 0.04);
  float face = recess(vec2(x - span * 0.5, y), vec2(span * 0.5, 0.66), 0.04);
  vec2 local = vec2(f * 2.0 - 1.0, y);
  float bevel = recess(local, vec2(0.855, 0.574), 0.066);
  float shine = 1.0 - smoothstep(0.0, 0.36, abs(f + y * 0.36 - p_gleam + 0.63 * swing));
  vec3 enamel = mix(c0, c1, 0.18 + 0.46 * swing + 0.12 * (0.6 - y));
  enamel = mix(enamel, c2, 0.22 * shine);
  enamel = mix(enamel, c1 * 0.45, fillw(abs(bevel) - 0.021, 0.09));
  float vent = recess(vec2(local.x + 0.09, abs(y - 0.385) - 0.05), vec2(0.48, 0.024), 0.023);
  enamel = mix(enamel, c1 * 0.22, fillw(vent, 0.08));
  vec2 q = local - vec2(0.51, -0.115);
  float grip = recess(q, vec2(0.203, 0.179), 0.055);
  enamel = mix(enamel, c1 * 0.18, fillw(grip, 0.17));
  enamel = mix(enamel, c2, fillw(recess(q - vec2(0.0, p_latch * 0.086), vec2(0.117, 0.104), 0.025), 0.14));
  float hinge = recess(vec2(x - 0.022, abs(uv.y) - 0.408), vec2(0.063, 0.113), 0.019);
  vec3 metal = mix(c1 * 0.32, enamel, fillw(face, 0.13));
  metal = mix(metal, c2, fillw(hinge, 0.09));
  float d = min(side, hinge);
  return vec4(inked(metal, d * 1.7), fillw(d, 0.2));
}`,
});

export const galleySwing = defineShape({
  name: 'galley-swing',
  about: 'Tapered elliptical sweep following the bottom corner of an opening door.',
  params: { angle: 0, depth: 0.2, weight: 0.04 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = vec2((uv.x * 1.45 + 0.869) / 1.738, (-uv.y * 1.18 - 0.67) / (p_depth * 1.02));
  float a = atan(p.y, p.x + 0.0001);
  float lag = p_angle - a;
  float taper = smoothstep(0.0, 0.1, a) * (1.0 - smoothstep(0.12, 0.93, lag));
  float d = abs(length(p) - 1.0) / max(0.55, length(vec2(cos(a) / 1.738, sin(a) / (p_depth * 1.02))));
  float ends = max(-lag, max(lag - 0.93, -a));
  float line = max(d - p_weight * taper, ends);
  return vec4(mix(c0, c1, taper), fillw(line, 0.06) * smoothstep(0.0, 0.1, taper));
}`,
});
