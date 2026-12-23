import { defineShape } from '../core/define.ts';

export const soilCut = defineShape({
  name: 'compaction-soil-cut',
  about: 'A cut through porous ground with a sinking crust and two displaced shoulders.',
  params: { pressure: 0, depth: 0.38, salt: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(1.0, 0.58);
  float x = abs(q.x);
  float grain = vnoise(vec2(q.x * 28.0, p_salt));
  float shoulder = 1.0 - smoothstep(0.0, 0.15, abs(x - 0.81));
  float lip = 0.035 * (grain - 0.5) + p_pressure * (0.10 * shoulder - 0.065 * (1.0 - smoothstep(0.68, 0.85, x)));
  float below = lip - q.y;
  float rough = vnoise(q * 16.0 + p_salt);
  float wall = x + 0.52 * max(0.0, below) - 0.94 + 0.065 * rough;
  float d = max(max(-below, wall), -q.y - p_depth + 0.07 * rough + 0.13 * x * x);
  float band = below + 0.045 * sin(q.x * 6.0 + p_salt) + 0.042 * rough;
  vec3 rgb = mix(c1, c0, 0.23 + 0.34 * rough + 0.32 * (1.0 - smoothstep(0.07, 0.14, band)));
  rgb *= 0.52 + 0.33 * smoothstep(-p_depth, 0.0, q.y);
  vec2 g = q * vec2(19.0, 26.0) + p_salt;
  float fleck = hash21(floor(g));
  float pebble = length(fract(g) - 0.5) - 0.27 * fleck;
  rgb = mix(rgb, mix(c1 * 0.34, c2, step(0.85, fleck)), fillw(pebble / 21.0, 0.02));
  rgb = mix(rgb, c0, 1.0 - smoothstep(0.014, 0.029, below));
  return vec4(inked(rgb, d * 3.5), fillw(d, 0.12));
}`,
});

export const gravelCourse = defineShape({
  name: 'compaction-gravel-course',
  about: 'Staggered beds of irregular bevelled chips that turn and pack into a shallow seam.',
  params: { pressure: 0, salt: 1, count: 9, height: 0.43, sink: 0.16 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(1.0, 0.58);
  float packedAmt = smoothstep(0.0, 1.0, p_pressure);
  float fines = vnoise(q * vec2(45.0, 56.0) + p_salt);
  float top = mix(p_height * 0.89, 0.122 - p_sink, packedAmt);
  float edge = abs(q.x) + 0.29 * q.y - 0.69 - packedAmt * 0.032;
  float dist = max(edge, max(q.y - top, -q.y - 0.015 - packedAmt * 0.066)) + 0.065 * (fines - 0.48);
  vec3 rgb = mix(c1, c0, smoothstep(0.49, 0.81, fines)) * (0.32 + 0.27 * fines);
  float rows = clamp(floor(p_count * p_height / 1.48 + 0.5), 3.0, 5.0);
  for (int i = 0; i < 5; ++i) {
    float row = float(i);
    float level = row / (rows - 1.0);
    float n = p_count - mod(row, 2.0) - 2.0 * floor(level + 0.2);
    float stride = (1.42 - 0.18 * level + 0.12 * p_pressure) / n;
    float col = floor(q.x / stride + n * 0.5);
    float cx = (col + 0.5 - n * 0.5) * stride;
    vec2 key = vec2(col + p_salt, row + 3.0);
    float a = hash21(key), b = hash21(key + 5.9), c = hash21(key + 9.3);
    float press = smoothstep(0.0, 1.0, p_pressure + 0.11 * (b - 0.5) * sin(3.14159 * p_pressure));
    float start = p_height * (row + 0.42 + 0.42 * (a - 0.5)) / rows;
    float end = (level - 0.5) * 0.176 + 0.018 - p_sink + 0.038 * (b - 0.5);
    float cy = mix(start, end, press);
    float ry = mix(p_height * 0.66, 0.204, press) * (0.78 + 0.46 * c) / rows;
    vec2 cell = vec2((q.x - cx) / (stride * 0.49), (q.y - cy) / ry);
    vec2 v = rot2((a - 0.5) * (0.9 - 0.65 * press)) * cell;
    float face = max(abs(v.x + v.y * (c - 0.5) * 0.38), abs(v.y + v.x * (b - 0.5) * 0.32));
    float bevel = abs(v.x) * 0.71 + abs(v.y) * 0.72;
    float sd = max(max(face - 0.88, bevel - (0.86 + 0.13 * a)), abs(cell.x) - 0.98);
    if (row < rows && col >= 0.0 && col < n && sd < 0.0) {
      vec3 rock = mix(c0, c2, 0.12 + 0.78 * a);
      rock = mix(rock, c1, 0.38 * b);
      rock = mix(rock, c1 * 0.48, step(v.y + 0.34, v.x * 0.44) * 0.7);
      rock = mix(rock, c2, 0.65 * step(0.39, v.y - 0.24 * v.x));
      rgb = mix(rock, c1 * 0.3, smoothstep(-0.18, -0.05, sd));
      dist = sd * min(ry, stride * 0.49);
    }
  }
  return vec4(inked(rgb, dist * 6.0), fillw(dist, 0.04));
}`,
});

export const tampFoot = defineShape({
  name: 'compaction-tamp-foot',
  about: 'A broad striking face with bevelled ends, a striped flange and a central ram.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x, (uv.y + 1.0) * 0.31 - 0.035);
  float x = abs(q.x);
  float plate = max(max(x - 0.95, abs(q.y - 0.096) - 0.096), x + 0.7 * q.y - 1.02);
  float boss = max(x + 0.9 * q.y - 0.65, abs(q.y - 0.21) - 0.104);
  float shaft = max(x - 0.123, abs(q.y - 0.36) - 0.19);
  float d = min(min(plate, boss), shaft);
  vec3 rgb = mix(c1 * 0.55, c0, 1.0 - smoothstep(-0.055, 0.055, q.x));
  if (boss < 0.0) rgb = mix(c1 * 0.48, c0, 0.65 * step(0.255, q.y));
  if (plate < 0.0) {
    rgb = c1 * 0.43;
    if (q.y > 0.052 && q.y < 0.15) rgb = mix(c1 * 0.52, c2, step(0.51, fract(5.6 * (q.x - q.y * 0.68))));
    if (q.y > 0.155 || q.y < 0.029) rgb = c0;
  }
  return vec4(inked(rgb, 2.8 * d), fillw(d, 0.1));
}`,
});
