import { defineShape } from '../core/define.ts';

export const sunkenVault = defineShape({
  name: 'sunken-vault',
  about: 'Chamfered wedge stones, spring blocks and a recessed inner lip around the opening.',
  params: { opening: 0.67, cut: 11, tide: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(abs(uv.x), uv.y + 0.035);
  float r = length(vec2(q.x, max(q.y, 0.0)));
  float a = atan(q.x, max(0.0001, q.y));
  float sector = a * p_cut / 3.141593 + 0.5;
  float joint = q.y > 0.0 ? sector : -q.y * 5.0;
  float seam = abs(fract(joint) - 0.5);
  float key = 1.0 - step(1.0, sector);
  float rim = 0.86 + 0.075 * key + 0.014 * cos(floor(joint) * 5.0);
  float inset = p_opening - 0.035 * key;
  float course = max(max(inset - r, r - rim), -0.8 - q.y);
  float slab = max(course, (seam - 0.467) * 0.21);
  float foot = max(abs(q.x - (p_opening + 0.86) * 0.5) - (0.86 - p_opening) * 0.5 - 0.072,
    min(abs(q.y + 0.79) - 0.059, abs(q.y + 0.018) - 0.051));
  float d = min(slab, foot);
  float face = smoothstep(inset + 0.045, inset + 0.064, r);
  float sheen = 0.5 + 0.5 * cos(19.0 * uv.x + 7.0 * q.y + p_tide);
  float tone = 0.31 + 0.15 * cos(floor(joint) * 8.7) + 0.16 * q.y + 0.1 * sheen;
  vec3 stone = mix(c1, c0, tone);
  stone = mix(c1 * 0.42, stone, face);
  stone = mix(stone, c2, 0.65 * key + 0.23 * smoothstep(0.25, 0.45, seam));
  if (foot < slab) stone = mix(c1, c2, 0.32 + 0.48 * step(0.0, max(q.y + 0.018, q.y + 0.79 - step(-0.45,q.y))));
  float bevel = 1.0 - smoothstep(0.008, 0.026, abs(d));
  return vec4(inked(mix(stone, c0, 0.45 * bevel), d * 2.4), fillw(d, 0.18));
}`,
});

export const archWater = defineShape({
  name: 'arch-water',
  about: 'Slanted light shafts and folded wave caustics in the water beyond an arch.',
  params: { opening: 0.67, tide: 0, beams: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float y = uv.y + 0.035;
  float d = max(length(vec2(uv.x, max(y,0.0))) - p_opening - 0.008, -0.82 - y);
  float x = uv.x - y * 0.34 + 0.034 * sin(6.0 * y + p_tide);
  float fan = 0.5 + 0.5 * sin(x * 13.0 + 0.8 * cos(7.0 * x - p_tide));
  float shaft = pow(fan, 3.0) + 0.28 * pow(0.5 + 0.5 * sin(37.0 * x + p_tide), 5.0);
  float wave = y * 19.0 + 1.1 * sin(9.0 * uv.x + p_tide) + 0.45 * sin(21.0 * x - p_tide);
  float caustic = smoothstep(0.88, 1.0, cos(wave)) * smoothstep(0.22, 0.85, fan);
  float depth = smoothstep(-0.9, 0.65, y);
  vec3 water = mix(c1 * 0.64, c0, 0.15 + 0.82 * depth);
  water = mix(water, c2, clamp(p_beams * (shaft * (0.18 + 0.35 * depth) + 0.42 * caustic),0.0,1.0));
  return vec4(inked(water, d * 2.0), fillw(d, 0.32));
}`,
});

export const turtleShade = defineShape({
  name: 'turtle-shade',
  about: 'A swimming shadow with a tapered carapace, paired steering paddles and long banked foreflippers.',
  params: { strokeAngle: 0, bank: 0, span: 1, tint: 0.065, tide: 0 },
  glsl: `float paddle(vec2 p, vec2 start, vec2 end, float width, float hook) {
  vec2 v = end - start;
  float t = clamp(dot(p - start, v) / dot(v,v), 0.0, 1.0);
  vec2 center = start + t * v + vec2(hook * t * (1.0-t), 0.0);
  return length(p - center) - width * (0.85 + 0.22 * sin(t * 3.141593) - 0.52 * t * t);
}
vec4 shape(vec2 uv) {
  vec2 p = uv;
  p.y += 0.011 * sin(12.0 * p.x + p_tide) + 0.006 * sin(23.0 * p.x - p_tide);
  float side = p.y < 0.0 ? -1.0 : 1.0;
  p.y = abs(p.y);
  vec2 shell = vec2((p.x + 0.055) * 0.76, p.y * (1.0 - 0.28 * p.x));
  float carapace = length(shell) - 0.35 + 0.007 * cos(12.0 * atan(shell.y, shell.x));
  float head = length((p - vec2(0.63, 0.0)) * vec2(0.84, 1.0)) - 0.136;
  float neck = paddle(p, vec2(0.31,0.0), vec2(0.75,0.0), 0.108, 0.0);
  float tail = paddle(p, vec2(-0.42,0.0), vec2(-0.68,0.01), 0.075, 0.0);
  // Project the stroke around the shoulder through the bank of the shell.
  float swing = p_strokeAngle + side * 0.08;
  vec3 tip = vec3(sin(swing), cos(swing) * cos(p_bank), side * cos(swing) * sin(p_bank));
  vec2 shoulder = vec2(0.205,0.218);
  vec2 reach = shoulder + p_span * 0.593 * tip.xy / (1.0 + 0.29 * tip.z);
  float fore = paddle(p, shoulder, reach, 0.135, 0.42);
  float rear = paddle(p, vec2(-0.32,0.166), vec2(-0.626,0.394 + 0.053 * sin(swing)), 0.121, -0.08);
  float d = min(min(carapace, min(head, neck)), min(tail, min(fore, rear)));
  float lip = 1.0 - smoothstep(0.0, 0.052, -d);
  float scute = stroke(carapace + 0.069, 0.013) * smoothstep(-0.48, 0.15, p.x);
  vec3 body = mix(c0, c1, 0.18 + 0.32 * p.y) * p_tint;
  body = mix(body, c2, 0.16 * scute + 0.42 * lip);
  return vec4(inked(body, d * 1.6), fillw(d,0.22));
}`,
});
