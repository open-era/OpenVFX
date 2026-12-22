import { defineShape } from '../core/define.ts';

export const turntable = defineShape({
  name: 'clove-turntable',
  about: 'A footed round shelf with a moving inlaid bevel and a polished top.',
  params: { angle: 0, depth: 0.38, rim: 0.13, count: 6, jarRadius: 0.16 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv + vec2(0.0, 0.29);
  float r = 0.81;
  float y = q.y / p_depth;
  float top = (length(vec2(q.x, y)) - r) * p_depth;
  float side = (length(vec2(q.x, (q.y + clamp(-q.y, 0.0, p_rim)) / p_depth)) - r) * p_depth;
  float foot = (length(vec2(q.x, (q.y + p_rim + 0.19) / p_depth)) - 0.53) * p_depth;
  float d = min(side, foot);
  float a = asin(clamp(q.x / r, -1.0, 1.0)) - p_angle;
  float h = (q.y + p_depth * sqrt(max(0.0, r*r - q.x*q.x))) / p_rim;
  float shine = 0.5 + 0.5 * cos(3.0*a);
  vec3 edge = mix(c1 * 0.44, c1, 0.22 + 0.72 * shine);
  edge = mix(edge, c2, fillw(abs(h + 0.28) - 0.085, 0.1));
  float stud = abs(fract(12.0*a/6.2831853 + 0.5) - 0.5);
  edge = mix(edge, c0, fillw(stud + abs(h + 0.64)*0.65 - 0.13, 0.08));
  vec3 wood = mix(c1 * 0.55, c0, 0.54 - q.x * 0.29 + y * 0.16);
  float pitch = 6.2831853 / p_count;
  float bearing = atan(q.x + 0.00001, -y) - p_angle;
  float nearest = mod(bearing + pitch * 0.5, pitch) - pitch * 0.5;
  float socket = length(vec2(0.60 * sin(nearest), length(vec2(q.x, y)) - 0.60));
  wood *= 0.53 + 0.47 * smoothstep(p_jarRadius * 0.76, p_jarRadius * 1.19, socket);
  wood = mix(wood, c2, fillw(abs(top + 0.019) - 0.007, 0.05));
  vec3 rgb = mix(c1 * (0.36 + 0.18 * cos(8.0*q.x)), edge, fillw(side, 0.08));
  rgb = mix(rgb, wood, fillw(top, 0.09));
  return vec4(inked(rgb, d * 2.2), fillw(d, 0.14));
}`,
});

export const spiceJars = defineShape({
  name: 'clove-spice-jars',
  about: 'Depth-sorted spice jars with ribbed caps, curved labels and nail-shaped clove buds.',
  params: { angle: 0, depth: 0.38, count: 6, height: 0.67, jarRadius: 0.16, seed: 0, only: -1 },
  glsl: `float jarBox(vec2 v, vec2 b, float r) {
  vec2 e = abs(v) - b + r;
  return length(max(e, vec2(0.0))) + min(max(e.x, e.y), 0.0) - r;
}
float bud(vec2 v) {
  float stem = max(abs(v.x) - 0.058 - 0.065*v.y, abs(v.y + 0.04) - 0.29);
  float crown = max(abs(v.x) - 0.12 - 0.52*(v.y - 0.17), abs(v.y - 0.185) - 0.088);
  return min(min(stem, crown), length(v - vec2(0.0, 0.305)) - 0.128);
}
vec4 shape(vec2 uv) {
  float front = -2.0;
  float closest = 1.0;
  vec2 v = vec2(0.0);
  float tint = 0.0;
  for (int i = 0; i < 8; i++) {
    float idx = float(i);
    if (idx < p_count && (p_only < -0.5 || abs(idx - p_only) < 0.25)) {
      float a = p_angle + 6.2831853 * idx / p_count;
      float z = cos(a);
      vec2 p = p_only < -0.5 ? uv : vec2(uv.x * 0.28, uv.y * 0.92);
      vec2 base = p_only < -0.5 ? vec2(0.60 * sin(a), -0.29 - 0.60 * z * p_depth) : vec2(0.0);
      float variety = fract(idx * 0.618 + p_seed);
      float w = p_jarRadius * (1.0 + 0.085*z);
      float height = p_height * (0.91 + 0.15*variety + 0.055*z);
      vec2 t = (p - base) / vec2(w, height * 0.5) - vec2(0.0, 1.0);
      t.y += 0.067 * t.x * t.x;
      float body = jarBox(t + vec2(0.0, 0.21), vec2(0.98, 0.79), 0.23);
      float neck = jarBox(t - vec2(0.0, 0.57), vec2(0.66, 0.17), 0.055);
      float cap = jarBox(t - vec2(0.0, 0.83), vec2(0.84, 0.19), 0.095);
      float lid = (length(vec2(t.x, (t.y - 0.97)*5.0)) - 0.83) * 0.45;
      float d = min(min(body, neck), min(cap, lid)) * w;
      if (d < 0.009 && z > front) {
        front = z;
        closest = d;
        v = t;
        tint = variety;
      }
    }
  }
  float x = v.x;
  float y = v.y;
  float light = 0.74 + 0.20 * front - 0.22*x - 0.24*x*x;
  vec3 glass = mix(c0, c1, tint * 0.8) * light;
  vec3 spice = mix(c1, c0, tint) * (0.36 + 0.30*light);
  float grain = sin(23.0*x + tint*12.0) * sin(42.0*y + x*11.0);
  vec3 rgb = mix(glass, spice * (1.0 + grain*0.24), fillw(y - 0.27 + grain*0.025, 0.12));
  float label = jarBox(v + vec2(0.0, 0.21), vec2(0.78, 0.47), 0.14);
  rgb = mix(rgb, c2 * (1.0 - 0.25*x*x), fillw(label, 0.17));
  vec2 mark = vec2(x * 0.53, y + 0.21);
  float clove = bud(vec2(mark.x*0.88 - mark.y*0.47, mark.y*0.88 + mark.x*0.47));
  rgb = mix(rgb, c1 * 0.28, fillw(clove, 0.09));
  float shine = jarBox(v - vec2(-0.79, 0.08), vec2(0.056, 0.31), 0.05);
  rgb = mix(rgb, c2, fillw(shine, 0.12));
  vec3 lid = mix(c0, c1, step(0.56, tint)) * (0.76 + 0.13 * cos(26.0*x) - 0.23*x);
  lid = mix(lid, c2, fillw(abs(y - 0.70) - 0.035, 0.10));
  float top = length(vec2(x, (y - 0.97)*5.0)) - 0.80;
  lid = mix(lid, mix(c0, c2, 0.52), fillw(top, 0.15));
  rgb = mix(rgb, lid, fillw(0.635 - y, 0.12));
  rgb = mix(rgb, c1 * 0.22, smoothstep(-0.023, -0.006, closest));
  return vec4(inked(rgb, closest * 3.0), fillw(closest, 0.11));
}`,
});

export const turnSweep = defineShape({
  name: 'clove-turn-sweep',
  about: 'Two tapered orbit strokes tracing the direction of the shelf.',
  params: { angle: 0, depth: 0.38, sweep: 1.4 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x, (uv.y + 0.29) / p_depth);
  float a = atan(q.x, -q.y);
  float t = mod(p_angle - a, 3.14159265) / p_sweep;
  float d = abs(length(q) - 0.92) - 0.027 * (1.0 - clamp(t, 0.0, 1.0));
  float end = length(vec2(length(q) - 0.92, sin(p_angle - a))) - 0.041;
  d = min(max(d, (t - 1.0) * 0.18), end);
  return vec4(mix(c0, c1, clamp(t, 0.0, 1.0)), fillw(d, 0.09));
}`,
});
