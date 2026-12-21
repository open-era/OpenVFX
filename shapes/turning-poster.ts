import { defineShape } from '../core/define.ts';

export const posterWall = defineShape({
  name: 'turning-poster-wall',
  about: 'A softly lit wall behind the print, opaque while the scene changes.',
  params: { lamp: 0, matte: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 v = uv * vec2(ASPECT, 1.0) - vec2(p_lamp, 0.23);
  float spill = 1.0 / (1.0 + 1.8 * dot(v,v));
  float side = smoothstep(-0.66, 0.66, uv.x + 0.32 * uv.y);
  vec3 paint = mix(c1, c0, 0.04 + 0.54 * side);
  return vec4(mix(paint, c2, 0.12 + 0.17 * spill) * (0.45 + 0.33 * spill) * p_matte, 1.0);
}`,
});

export const posterFace = defineShape({
  name: 'turning-poster-face',
  about: 'Two overlapping screen prints on a yawing plane, its shadow and a varnished paper margin.',
  params: { yaw: 0, height: 0.78, breadth: 0.76, dissolve: 0, border: 0.07, sun: 0.27, offset: 0, layer: 1, gleam: 0.3, matte: 1 },
  glsl: `vec4 shape(vec2 uv) {
  // Intersect the camera ray with the turned sheet. The near edge grows while the far edge recedes.
  vec2 ray = uv * vec2(ASPECT, 1.0) / (p_height * min(1.0, ASPECT / 1.04));
  float sn = sin(p_yaw);
  float cs = cos(p_yaw);
  if (p_layer < 0.5) { ray = (ray - vec2(0.066 - 0.07 * sn, -0.062)) * 1.045; }
  float x = ray.x / max(0.12, cs - 0.245 * sn * ray.x);
  vec2 paper = vec2(x / p_breadth, ray.y * (1.0 + 0.245 * sn * x));
  vec2 edge = (abs(paper) - 1.0) * vec2(p_breadth, 1.0);
  float d = max(edge.x, edge.y);
  if (p_layer < 0.5) {
    return vec4(0.09 * c1, halo(max(d, 0.0), 0.085));
  }
  if (p_layer > 1.5) {
    float rim = max(p_border, 1.15 * PIXEL / (p_height * cs));
    float lip = fillw(d, 0.08) * (1.0 - fillw(d + rim, 0.06));
    float gloss = halo(abs(x + sn * 1.25 + paper.y * 0.25), 0.15) * p_gleam;
    vec3 stock = mix(c0, c1, 0.39 + 0.18 * sn * paper.x);
    stock = mix(stock, c2, 0.48 * fillw(d + 0.67 * p_border, 0.025));
    return vec4(mix(stock, c2, gloss) * p_matte, max(lip, gloss * fillw(d, 0.08)));
  }
  vec2 q = paper * vec2(p_breadth, 1.0);
  // First print: low sun and staggered peaks with a broken band of snow.
  vec3 quietSky = mix(c1, c0, 0.36) * 0.58;
  vec3 dawn = mix(mix(mix(c1, c0, 0.55), c2, smoothstep(-0.45, 0.94, q.y) * 0.68), quietSky, 1.0 - p_matte);
  float disc = length(q - vec2(-0.23 + p_offset, 0.37)) - p_sun;
  dawn = mix(dawn, c2, fillw(disc, 0.15));
  float farPeak = 0.09 - 0.85 * abs(q.x + 0.38);
  float peak = 0.31 - 1.07 * abs(q.x - 0.21);
  float ridge = max(farPeak, peak);
  vec3 rock = mix(c1 * 0.31, c1, fillw(0.21 - q.x + 0.23 * (q.y - 0.31), 0.1));
  float snow = peak - 0.16 + 0.04 * sin(q.x * 32.0);
  rock = mix(rock, c2, fillw(max(snow - q.y, 0.08 - q.y), 0.08));
  dawn = mix(dawn, rock, fillw(q.y - ridge, 0.1));
  dawn = mix(dawn, 0.39 * c0, fillw(q.y + 0.49 + 0.19 * sin(q.x * 4.1 + 0.3), 0.1));
  dawn = mix(dawn, 0.2 * c1, fillw(q.y + 0.74 - 0.12 * sin(q.x * 4.3), 0.1));
  // Second print: a crescent above two sails and cut-paper waves.
  vec3 sea = mix(mix(0.19 * c1, c1, smoothstep(0.85, 1.85, 1.0 - q.y)), quietSky, 1.0 - p_matte);
  vec2 moon = q - vec2(0.24 + p_offset, 0.49);
  float crescent = max(length(moon) - p_sun * 0.83, p_sun * 0.75 - length(moon - vec2(0.1, 0.07)));
  sea = mix(sea, c2, fillw(crescent, 0.09));
  vec2 s = q - vec2(-0.12, -0.26);
  float mainSail = max(max(s.x + 0.02, -s.y), s.y - 0.69 - 1.75 * s.x);
  float jib = max(max(0.015 - s.x, -s.y), s.y - 0.54 + 1.65 * s.x);
  sea = mix(sea, c2, fillw(mainSail, 0.1));
  sea = mix(sea, c0, fillw(jib, 0.1));
  float hull = max(abs(s.y + 0.12) - 0.075, abs(s.x + 0.03) - 0.49 - 0.84 * s.y);
  sea = mix(sea, c2, fillw(hull, 0.1));
  float wave = q.y + 0.42 + 0.048 * sin(10.0 * q.x + p_offset);
  sea = mix(sea, c0, fillw(wave, 0.08));
  sea = mix(sea, 0.52 * c1, fillw(q.y + 0.62 - 0.07 * sin(8.0 * q.x), 0.08));
  sea = mix(sea, c0 * 0.62, fillw(q.y + 0.81 + 0.06 * sin(9.0 * q.x), 0.08));
  vec3 printColor = mix(dawn, sea, p_dissolve) * (0.82 + 0.18 * cs - 0.12 * sn * q.x);
  return vec4(inked(printColor, d) * p_matte, fillw(d, 0.08));
}`,
});
