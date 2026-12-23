import { defineShape } from '../core/index.ts';

export const terrine = defineShape({
  name: 'pate-terrine',
  about: 'Fluted ceramic dish with a rolled lip seen from slightly above.',
  params: { depth: 0.41, rim: 0.09 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv + vec2(0.0, 0.16);
  vec2 b = vec2(0.79, p_depth) - 0.21;
  vec2 r = abs(q) - b;
  float lip = length(max(r, 0.0)) + min(max(r.x, r.y), 0.0) - 0.21;
  vec2 s = abs(q + vec2(0.0, 0.115)) - b + vec2(0.035, 0.0);
  float wall = length(max(s, 0.0)) + min(max(s.x, s.y), 0.0) - 0.21;
  float d = min(wall, lip) - p_rim;
  float flute = smoothstep(-0.5, 0.95, sin(q.x * 81.0));
  vec3 col = mix(c1, c0, 0.12 + 0.42 * flute) * 0.67;
  col = mix(col, c1 * 0.68, fillw(lip - p_rim, 0.15));
  col = mix(col, mix(c0, c2, 0.45 + 0.32 * q.y), fillw(abs(lip - p_rim * 0.55) - p_rim * 0.33, 0.1));
  col = mix(col, c2, fillw(abs(lip - p_rim * 0.69) - 0.009, 0.05) * smoothstep(-0.3, 0.3, q.y - q.x));
  return vec4(inked(col, 2.0 * d), fillw(d, 0.22));
}`,
});

export const pate = defineShape({
  name: 'pate-folds',
  about: 'Soft ridges compressed at a sliding edge, with a satin track and a bead of displaced spread.',
  params: { depth: 0.41, head: 0, tilt: 0.2, swath: 0.34, count: 7, curl: 0.11, relief: 1, seed: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv + vec2(0.0, 0.16);
  vec2 r = abs(q) - vec2(0.58, p_depth - 0.21);
  float grain = vnoise(q * vec2(55.0, 80.0) + p_seed);
  float d = length(max(r, 0.0)) + min(max(r.x, r.y), 0.0) - 0.21 + 0.018 * (grain - 0.5);
  float x = q.x + p_tilt * q.y;
  float ahead = x - p_head;
  float h = q.y / p_depth;
  float track = abs(q.y + 0.013 * sin(q.x * 6.0 + p_seed)) - p_swath;
  float pressed = (1.0 - smoothstep(-0.034, 0.024, ahead)) * (1.0 - smoothstep(-0.028, 0.024, track));
  float push = (1.0 - smoothstep(0.0, 0.115, abs(ahead - 0.047))) * (1.0 - smoothstep(-0.03, 0.035, track));
  float bend = p_curl * (h * h - 0.32 + 0.23 * sin(9.0 * q.x + 3.0 * h + p_seed));
  float phase = (q.x + bend - 0.038 * push) * (3.96 * p_count) + p_seed;
  float roll = 0.5 + 0.5 * sin(phase);
  float crest = pow(roll, 3.0);
  float furrow = pow(abs(1.0 - roll), 2.0);
  float fleck = smoothstep(0.73, 0.91, grain);
  float roughness = p_relief * (1.0 - pressed);
  float seam = 1.0 - smoothstep(0.0, 0.038, abs(track + 0.01));
  float polish = 0.5 + 0.5 * cos(7.0 * h + 0.8 * sin(3.0 * q.x + p_seed));
  vec3 col = mix(c0, c1, 0.17 + 0.11 * h * h + 0.08 * grain);
  col = mix(col, c1 * 0.48, min(0.96, 0.83 * furrow * roughness));
  col = mix(col, c2, min(0.92, 0.68 * crest * roughness + 0.24 * pressed * polish));
  col *= 1.0 - 0.23 * fleck - 0.24 * smoothstep(-0.055, 0.0, d);
  float gleamY = q.y / p_swath - 0.065 * sin(q.x * 4.5 + p_seed);
  float gleam = length(vec2((q.x + 0.21) * 1.85, (gleamY - 0.52) * 13.0));
  float trace = length(vec2((q.x - 0.22) * 2.65, (gleamY + 0.68) * 21.0));
  float sheen = (1.0 - smoothstep(0.42, 1.0, min(gleam, trace))) * pressed;
  col = mix(col, c2, 0.64 * seam * (1.0 - smoothstep(-0.1, 0.0, ahead)) + 0.63 * sheen);
  col = mix(col, c1 * 0.45, 0.67 * push);
  col = mix(col, c2, smoothstep(0.45, 1.0, push));
  return vec4(inked(col, 3.0 * d), fillw(d, 0.15));
}`,
});

export const spreader = defineShape({
  name: 'pate-spreader',
  about: 'Round tipped spreading knife with a bevel, polished shoulder and a pinned grip.',
  params: { head: 0, tilt: 0.2, swath: 0.34, blade: 0.09, lift: 0, presence: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv + vec2(-p_head, 0.16 - p_lift);
  q.x += p_tilt * q.y;
  q /= max(0.001, p_presence);
  float y = q.y;
  float w = p_blade;
  float shoulder = p_swath + 0.04;
  float neck = smoothstep(shoulder - 0.16, shoulder, y);
  float tip = min(y + p_swath - w, 0.0);
  float bx = q.x + w * (0.68 - 0.34 * neck);
  float blade = max(length(vec2(bx, tip)) - w * (1.0 - 0.58 * neck), y - shoulder - 0.07);
  float gx = q.x + 0.34 * w;
  float gripY = clamp(y, shoulder + 0.105, 0.91);
  float grip = length(vec2(gx, y - gripY)) - (0.058 + 0.023 * smoothstep(0.52, 0.91, y));
  float bolster = max(abs(gx) - 0.074, abs(y - shoulder - 0.065) - 0.033);
  float d = min(blade, min(grip, bolster));
  float bevel = smoothstep(0.42, 0.56, bx / w);
  float glint = 1.0 - smoothstep(0.035, 0.11, abs(y - 0.7 * bx + 0.18 * p_head));
  vec3 steel = mix(c0, c1, 0.48 + 0.19 * bx / w - 0.36 * glint);
  steel = mix(steel, mix(c0, c2, 0.58), bevel);
  steel = mix(steel, c1 * 0.36, 1.0 - smoothstep(-0.68, -0.52, bx / w));
  vec3 handle = mix(c2 * 0.37, c2, smoothstep(-0.065, 0.02, gx));
  float pin = length(vec2(gx, abs(y - 0.5 * (shoulder + 1.04)) - 0.105)) - 0.018;
  handle = mix(handle, c0, fillw(pin, 0.05));
  vec3 col = mix(steel, handle, fillw(grip, 0.08));
  col = mix(col, mix(c0, c1, 0.44), fillw(bolster, 0.08));
  return vec4(inked(col, d * 2.6), fillw(d * p_presence, 0.09) * smoothstep(0.0, 0.1, p_presence));
}`,
});
