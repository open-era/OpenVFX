import { defineShape } from '../core/define.ts';

// Keep the joints and the chipped paint in the same local coordinates across all coats.
export const paintedWall = defineShape({
  name: 'painted-wall-pulse',
  about: 'Staggered brick courses, dry brush stripes and a rayed sun sharing the relief of the wall.',
  params: { layer: 0, rows: 7, stroke: 0.23, bend: 0.16, sun: 0.32, rays: 11, seed: 1, tilt: 0, phase: 0, depth: 0.85 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 pt = uv * vec2(1.0, 0.68);
  float grit = vnoise(pt * 58.0 + p_seed);
  float wear = vnoise(pt * 17.0 - p_seed);
  float chip = (grit - 0.5) * 0.016 + (wear - 0.5) * 0.024;
  float course = 1.24 / p_rows;
  vec2 grid = (pt + vec2(0.95, 0.62)) / vec2(course * 2.3, course);
  grid.x += 0.5 * mod(floor(grid.y), 2.0);
  float clay = hash21(floor(grid) + p_seed);
  vec2 cell = (abs(fract(grid) - 0.5) - 0.5) * vec2(2.3, 1.0) * course;
  vec2 corner = cell + 0.021;
  float mortar = max(0.008, min(0.14 * course, PIXEL * 0.58));
  float joint = length(max(corner, 0.0)) + min(max(corner.x, corner.y), 0.0) - 0.021 + mortar + chip * (PIXEL > 0.0 ? 0.12 : 0.45);
  float relief = 0.56 + 0.44 * fillw(joint, 0.08);
  float grain = 0.79 + 0.12 * clay + 0.16 * grit + 0.07 * wear;
  float edge = max(abs(pt.x) - 0.95, abs(pt.y) - 0.62) + chip;
  if (p_layer < 0.5) {
    vec3 clayColor = mix(c0, c1, 0.09 + 0.18 * clay);
    vec3 wall = mix(clayColor, c2, wear * 0.08) * grain * relief * 0.57;
    return vec4(inked(wall, edge * 2.2), fillw(edge, 0.15));
  }
  float tau = 6.2831853;
  // Keep the outer dry-brush line inside the top and bottom courses on wide strokes.
  float sweep = p_bend * sin(pt.x * 5.4 + p_tilt) + pt.x * 0.13;
  float room = 0.56 - 1.31 * p_stroke;
  float wave = pt.y - sweep * min(1.0, room / (p_bend + 0.06));
  if (p_layer < 1.5) {
    float bristle = vnoise(vec2(pt.x * 4.0, wave * 94.0) + p_seed);
    float band = wave / p_stroke + chip * 4.0 + (bristle - 0.5) * 0.12;
    float end = abs(pt.x) - 0.81 + (bristle - 0.5) * 0.2;
    float paint = min(abs(band) - 1.0, abs(abs(band) - 1.22) - 0.085) * p_stroke;
    float d = max(max(paint, end), edge + 0.024);
    float beat = 0.5 + 0.5 * cos(tau * (p_phase - abs(pt.x) * 0.62 + band * 0.08));
    float heat = beat * beat * p_depth;
    vec3 coat = mix(c0, c1, smoothstep(-0.2, -0.14, band));
    coat = mix(coat, c2, smoothstep(0.42, 0.49, band));
    coat = mix(coat, c0, smoothstep(0.82, 0.86, abs(band)));
    coat = mix(coat, mix(c1, c0, step(-0.18, band)), heat * 0.78);
    return vec4(inked(coat * (0.62 + 0.56 * heat) * grain * relief, d * 5.0), fillw(d, 0.09));
  }
  vec2 sun = (pt - vec2(-0.08, 0.06)) / p_sun;
  float r = length(sun) + chip * 1.6;
  float a = atan(sun.y, sun.x) / tau + p_tilt;
  float spoke = abs(fract(a * p_rays + 0.5) - 0.5);
  float ray = max((spoke - 0.28 + (r - 0.62) * 0.54) * tau / p_rays, abs(r - 0.81) - 0.19);
  float disk = min(r - 0.455, abs(r - 0.53) - 0.043);
  float d = min(disk, ray) * p_sun;
  float rim = smoothstep(0.345, 0.385, r) * (1.0 - smoothstep(0.45, 0.47, r));
  float beat = 0.5 + 0.5 * cos(tau * (p_phase - 0.27 * r));
  float heat = p_depth * beat * beat;
  vec3 tint = mix(c0, c2, smoothstep(0.28, 0.42, r));
  tint = mix(tint, c1, min(1.0, heat + 0.32 * step(0.46, r)));
  tint = mix(tint, c2 * 0.32, rim);
  return vec4(inked(tint * grain * (0.77 + 0.23 * relief) * (0.78 + 0.38 * heat), d * 6.0), fillw(d, 0.075));
}`,
});
