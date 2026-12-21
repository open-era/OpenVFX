import { defineShape } from '../core/define.ts';

export const frescoWall = defineShape({
  name: 'fresco-wall',
  about: 'Weathered courses of masonry with chipped ends and a painted double rule.',
  params: { courses: 6, grain: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(2.6, 1.0) * (p_courses / 1.48);
  float row = floor(q.y + 0.5);
  vec2 grid = vec2(q.x / 5.2 + 0.5 * mod(row, 2.0), q.y + 0.5);
  float stone = hash21(floor(grid) + 19.0 * p_grain);
  vec2 tile = (fract(grid) - 0.5) * vec2(2.0, 1.0);
  vec2 edge = abs(tile) - vec2(1.0, 0.5);
  float seam = max(edge.x, edge.y);
  float grit = vnoise(uv * 47.0 + p_grain * 16.0);
  float wear = vnoise(uv * 14.0 + p_grain * 11.0);
  vec2 bounds = abs(uv) - vec2(0.92 - 0.065 * stone, 0.74);
  float d = max(max(bounds.x, bounds.y), bounds.x + bounds.y + 0.08) + 0.04 * (grit - 0.5) + 0.04 * (wear - 0.5);
  vec3 rock = mix(c0, c1, 0.16 + 0.16 * stone + 0.14 * wear);
  rock *= (0.52 + 0.19 * grit + 0.12 * stone) * (0.52 + 0.48 * smoothstep(0.0, 0.038, -seam));
  rock += c1 * 0.10 * fillw(abs(tile.y - 0.446) - 0.014, 0.12);
  float bar = abs(abs(uv.y) - 0.626);
  float lozenge = abs(fract(4.8 * uv.x + 0.5) - 0.5) * 0.22 + bar;
  float paint = min(abs(bar - 0.04) - 0.008, lozenge - 0.028);
  rock = mix(rock, c2, (0.45 + 0.3 * grit) * fillw(paint, 0.065));
  return vec4(inked(rock, d * 2.6), fillw(d, 0.13));
}`,
});

export const frescoRelief = defineShape({
  name: 'fresco-relief',
  about: 'A sun, alpine ridges and a scalloped sea pulled out of their painted footprints into bevelled stone.',
  params: { piece: 0, height: 0, cast: 0, reach: 1, rays: 12, sun: 0.3, snow: 0.18, phase: 0, crest: 0.05, gleam: 0 },
  glsl: `float summit(vec2 p) {
  float ridge = min(abs(p.x + 0.245) * 1.37 - 0.33, abs(p.x - 0.265) * 1.19 - 0.105);
  return min(ridge, abs(p.x + 0.54) * 1.11 - 0.025) + p.y;
}
float swell(vec2 p) {
  return p.y + 0.305 - p_crest * cos(p.x * 13.0 + p_phase);
}
float silhouette(vec2 p) {
  if (p_piece < 0.5) {
    vec2 v = p - vec2(0.245, 0.205);
    float r = length(v) / p_sun;
    float theta = atan(v.y, v.x) + p_phase * 0.075;
    float ray = abs(fract(theta * p_rays / 6.2831853 + 0.5) - 0.5);
    float tips = max(0.69 - r, 0.62 * (r - 1.045) + 0.6 * ray);
    return min(r - 0.59, tips) * p_sun;
  }
  if (p_piece < 1.5) return max(max(summit(p) * 0.64, -0.37 - p.y), abs(p.x) - 0.685);
  float rim = abs(p.x) + 0.62 * abs(p.y + 0.375) - 0.702;
  return max(max(swell(p) * 0.82, -0.512 - p.y), rim);
}
vec3 pigment(vec2 p) {
  if (p_piece < 0.5) {
    float r = length(p - vec2(0.245, 0.205)) / p_sun;
    vec3 sun = mix(c0, c1, 0.22 + 0.34 * r);
    sun = mix(sun, c2, fillw(abs(r - 0.485) - 0.043, 0.12));
    return mix(sun, c0, step(0.68, r));
  }
  if (p_piece < 1.5) {
    float x = p.x + 0.245;
    if (p.y + abs(x) * 1.37 > 0.33) x = p.x < -0.38 ? p.x + 0.54 : p.x - 0.265;
    float slope = x + 0.13 * summit(p) + 0.018 * sin(38.0 * p.y);
    float lightSide = fillw(slope, 0.1);
    vec3 paint = mix(c1 * 0.73, c0, lightSide);
    float cap = -summit(p) + 0.045 * cos(56.0 * p.x) - p_snow;
    paint = mix(paint, c2 * (0.7 + 0.3 * lightSide), fillw(cap, 0.09));
    return paint;
  }
  float bands = abs(fract(8.5 * swell(p) + 0.31) - 0.5);
  vec3 sea = mix(c1 * 0.62, c0, 0.45 + 0.55 * smoothstep(-0.22, 0.0, swell(p)));
  return mix(sea, c2, fillw(bands * 0.118 - 0.016, 0.06));
}
vec4 shape(vec2 uv) {
  float h = p_height;
  vec2 shift = vec2(-0.63, 0.75) * h;
  if (p_cast > 0.5) {
    vec2 shade = uv - h * p_reach * vec2(0.53, -0.74);
    float shadow = silhouette(shade);
    vec3 umbra = c0 * (0.22 + 0.11 * vnoise(uv * 47.0 + p_phase));
    return vec4(umbra, fillw(shadow, 0.12 + h) * smoothstep(0.0, 0.035, h));
  }
  vec2 face = (uv - shift) / (1.0 + 0.42 * h);
  float front = silhouette(face);
  float shell = front;
  for (int i = 0; i < 6; i++) {
    shell = min(shell, silhouette(mix(uv, face, float(i) / 6.0)));
  }
  float raised = smoothstep(0.0, 0.06, h);
  float grain = vnoise(face * 65.0 + p_phase);
  vec3 paint = pigment(face) * (0.88 + 0.16 * grain);
  float bevel = silhouette(face + vec2(-0.012, 0.016)) - front;
  float lip = raised * smoothstep(-0.026, -0.005, front);
  paint = mix(paint, c2, lip * smoothstep(0.0, 0.015, bevel));
  paint *= 1.0 - 0.46 * lip * smoothstep(0.0, 0.015, -bevel);
  paint += c2 * p_gleam * (0.17 + 0.43 * lip);
  vec3 cut = mix(c1, c0, 0.24) * (0.23 + 0.36 * clamp(front / max(h, 0.001), 0.0, 1.0));
  vec3 rgb = mix(cut, paint, fillw(front, 0.07));
  return vec4(inked(rgb, shell * 4.0), fillw(shell, 0.095));
}`,
});
