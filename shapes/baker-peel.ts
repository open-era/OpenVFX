import { defineShape } from '../core/index.ts';

export const woodenPeel = defineShape({
  name: 'baker-peel',
  about: 'A flat wooden baker’s paddle: a rounded blade joined to a long flared handle with a hanging hole, grain running along the board.',
  params: { handle: 1.55, grain: 1, offset: 0, unit: 1 },
  glsl: `float peelBox(vec2 c, vec2 b, float r) {
  vec2 e = abs(c) - b + r;
  return length(max(e, 0.0)) + min(max(e.x, e.y), 0.0) - r;
}
float peelMix(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE / max(p_unit, 1e-3);
  float x = q.x - 0.5 * p_handle;
  vec2 p = vec2(x, q.y);
  float blade = peelBox(p, vec2(1.15, 0.32), 0.18);
  float tipX = -1.15 - p_handle;
  float flare = 1.0 - smoothstep(tipX + 0.10, tipX + 0.50, x);
  float th = 0.084 + 0.034 * flare;
  vec2 hc = vec2(-1.05 - 0.5 * p_handle, 0.0);
  float grip = peelBox(p - hc, vec2(0.10 + 0.5 * p_handle, th), 0.075);
  float d = peelMix(blade, grip, 0.13);
  float hole = length(p - vec2(tipX + 0.30, 0.0)) - 0.076;
  d = max(d, -hole);
  float ph = p_offset * 6.2831853;
  float bend = q.y + 0.055 * sin(q.x * 2.6 + ph) + 0.035 * (p_offset - 0.5);
  float grain = sin(bend * 24.0 * p_grain + 1.15 * sin(q.x * 2.2 + ph));
  float vein = smoothstep(0.22, 0.94, grain);
  vec3 wood = mix(c0, c1, 0.14 + 0.50 * vein);
  float onBlade = 1.0 - smoothstep(-0.02, 0.06, blade - grip);
  float lit = clamp(0.5 + p.y / 0.36, 0.0, 1.0);
  wood *= 0.80 + 0.34 * lit * onBlade + 0.10 * (1.0 - onBlade);
  wood = mix(wood, c2, (0.20 + 0.34 * vein) * (0.25 + 0.75 * lit));
  wood = mix(wood, c1 * 0.48, (1.0 - smoothstep(-0.32, -0.22, p.y)) * onBlade * 0.85);
  wood = mix(wood, c2, smoothstep(1.02, 1.13, x) * (0.35 + 0.25 * lit));
  wood = mix(wood, c1 * 0.52, flare * 0.35);
  return vec4(inked(wood, d * 1.5), fillw(d, 0.32));
}`,
});

export const crustLoaf = defineShape({
  name: 'crust-loaf',
  about: 'A bloomer loaf: a domed golden crust with diagonal scored cuts, a flour-dusted crown and a dark baked base.',
  params: { flour: 0.7, cuts: 0.2 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  float rx = 0.93;
  float ry = q.y > 0.0 ? 0.86 : 0.80;
  vec2 e = vec2(q.x / rx, q.y / ry);
  float r = length(e);
  float d = (r - 1.0) * min(rx, ry);
  float z = sqrt(max(0.0, 1.0 - r * r));
  float lit = clamp(0.10 + 0.62 * z + 0.42 * q.y - 0.16 * q.x, 0.0, 1.0);
  vec3 crust = mix(c1 * 0.34, c0, smoothstep(0.05, 0.62, lit));
  crust = mix(crust, c2, smoothstep(0.74, 1.0, lit) * 0.55);
  float top = smoothstep(-0.30, -0.02, q.y) * smoothstep(0.02, 0.28, z);
  float cutv = q.x * 1.45 + q.y * 1.15 + 0.42 * p_cuts;
  float wave = sin(cutv * 8.4 + 0.4 * sin(q.x * 3.0 + p_cuts * 5.0));
  float rim = smoothstep(0.05, 0.35, wave) * (1.0 - smoothstep(0.35, 0.55, wave)) * top;
  float cut = smoothstep(0.55, 0.90, wave) * top;
  crust = mix(crust, c1 * 0.40, rim * 0.80);
  crust = mix(crust, c2, cut * 0.85);
  vec2 cell = floor(q * 8.0 + p_cuts * 5.0);
  float speck = step(0.82, hash21(cell));
  crust = mix(crust, c2, speck * top * p_flour * 0.35);
  crust = mix(crust, c1 * 0.42, (1.0 - smoothstep(-0.82, -0.28, q.y)) * 0.85);
  return vec4(inked(crust, d * 1.2), fillw(d, 0.35));
}`,
});

export const loafShadow = defineShape({
  name: 'loaf-contact',
  about: 'A soft contact shadow cast on the counter beneath the falling loaf.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  float d = length(uv) - 0.86;
  vec3 shade = mix(c0, c1, 0.35) * (0.42 + 0.20 * length(uv));
  return vec4(shade, fillw(d, 0.7));
}`,
});
