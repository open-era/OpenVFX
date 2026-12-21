import { defineShape } from '../core/define.ts';

// Fold into five sectors. A straight root joins a circular hook of constant length;
// the changing bend angle rolls the tip out without stretching its markings.
const spine = `
vec4 seaArm(vec2 uv) {
  float sector = 1.25663706;
  float bias = 0.24 * p_bend / 3.6;
  float angle = atan(uv.y, uv.x + 0.000001);
  float cell = floor((angle - bias) / sector + 0.5);
  float axis = cell * sector;
  vec2 dir = vec2(cos(axis), sin(axis));
  vec2 q = vec2(dot(uv, dir), dot(uv, vec2(-dir.y, dir.x)));
  float bend = max(0.035, p_bend * (1.0 + 0.06 * sin(2.0 * axis + p_phase)));
  float run = 0.445 + 0.018 * cos(axis + p_phase);
  float radius = run / bend;
  vec2 v = q - vec2(0.417, 0.0);
  float t = atan(v.x, radius - v.y + 0.000001);
  if (t < -1.55) t += 6.2831853;
  t = clamp(t, 0.0, bend);
  vec2 normal = vec2(-sin(t), cos(t));
  vec2 diff = v - radius * (vec2(0.0, 1.0) - normal);
  float s = 0.417 + t * radius;
  float side = dot(diff, normal);
  float dst = length(diff);
  if (v.x < 0.0 && abs(q.y) < dst) {
    dst = abs(q.y);
    side = q.y;
    s = q.x;
  }
  float along = s / (0.417 + run);
  float w = p_girth * (0.032 + 0.19 * pow(max(0.0, 1.0 - along), 1.12));
  return vec4(dst - w, along, abs(side), w);
}`;

export const seaStar = defineShape({
  name: 'uncurl-sea-star',
  about: 'Five soft tapered rays with scalloped edges and paired rows of raised plates.',
  params: { bend: 3.6, phase: 0, girth: 1, spots: 7 },
  glsl: spine + `
vec4 shape(vec2 uv) {
  vec4 arm = seaArm(uv);
  float r = length(uv);
  float ridge = arm.z / arm.w;
  float plates = arm.y * p_spots;
  float d = min(r - 0.206 * p_girth, arm.x + 0.004 * sin(6.2831853 * plates));
  float f = smoothstep(0.08, 0.27, r);
  float shade = 1.0 - smoothstep(0.19, 0.85, ridge);
  vec3 skin = mix(c1, c0, mix(0.84, shade, f));
  vec2 point = vec2((fract(plates + 0.5) - 0.5) * 0.85 / p_spots, arm.z - arm.w * 0.62);
  float flecks = fillw(length(point) - arm.w * 0.175, 0.018);
  float ridgeBand = 1.0 - smoothstep(0.07, 0.22, abs(ridge - 0.49));
  float collar = 1.0 - smoothstep(0.012, 0.029, abs(r - 0.113 * p_girth));
  skin = mix(skin, c2, max(0.87 * collar, f * max(flecks, 0.72 * ridgeBand)));
  float haze = EDGE * 0.58 * halo(max(d, 0.0), 0.123);
  return vec4(inked(skin, d * 2.7), max(fillw(d, 0.13), haze));
}`,
});

export const seaLanterns = defineShape({
  name: 'uncurl-sea-lanterns',
  about: 'A travelling pulse kindles a line of pearl-like lights down each ray.',
  params: { bend: 3.6, phase: 0, girth: 1, spots: 7, front: 0.5, pearl: 1 },
  glsl: spine + `
vec4 shape(vec2 uv) {
  vec4 arm = seaArm(uv);
  float r = length(uv);
  float pulse = exp(-40.0 * (arm.y - p_front) * (arm.y - p_front));
  float cycle = (arm.y - 0.19) * p_spots / 0.81;
  float delta = (cycle - clamp(floor(cycle + 0.5), 0.0, p_spots)) * 0.69 / p_spots;
  float bead = min(0.285 / p_spots, p_pearl * (0.013 + 0.025 * (1.0 - arm.y)) * (1.0 + 0.34 * pulse));
  float d = min(length(vec2(delta, arm.z)) - bead, r - 0.068 * p_pearl);
  d = max(d, arm.x + 0.004);
  float glow = halo(max(d, 0.0), 0.032 + 0.044 * pulse);
  vec3 light = mix(c0, c1, smoothstep(-0.02, 0.005, d) * (1.0 - 0.7 * pulse));
  return vec4(light, max(fillw(d, 0.028), EDGE * glow * 0.57));
}`,
});
