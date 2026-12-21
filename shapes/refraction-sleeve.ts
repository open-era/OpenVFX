import { defineShape } from '../core/define.ts';

// Project horizontal circular sections of a swaying tube. At the lips, clamp
// the sample height so the front and back halves meet the same side walls.
const section = `
  float t = p_phase + 6.2831853 * U * p_motion;
  float h = clamp(q.y, -1.0, 1.0);
  float wave = h * p_waves - t;
  float sway = p_wobble * (0.7 * sin(wave) + 0.26 * sin(1.7 * h + 2.0 * t));
  float radius = 1.0 + p_wobble * (0.52 * cos(wave + 0.8) + 0.31 * sin(7.0 * h + t));
  float x = (q.x - sway) / radius;
  float z = sqrt(max(0.0, 1.0 - x * x));
  float y = q.y - p_wobble * 0.33 * sin(3.8 * x + t + 1.6 * h);
  float cap = (abs(y) - 1.0) / p_depth;
  float edge = length(vec2(x, max(cap, 0.0))) - 1.0;
`;
const water = { phase: 0, motion: 1, wobble: 0.12, waves: 4, depth: 0.14 };

export const sleeveLens = defineShape({
  name: 'sleeve-lens', about: 'Cylindrical refraction strongest just inside the two rippling sides.',
  params: { ...water, radius: 0.84, height: 1.3, bend: 0.12 }, warp: true,
  glsl: `vec2 warp(vec2 uv) {
  vec2 q = (uv - ANCHOR) * vec2(ASPECT, 1.0) / max(UNIT, 0.00001) / vec2(p_radius, p_height);
  ${section}
  float mask = 1.0 - smoothstep(-0.19, 0.0, edge);
  vec2 slope = vec2(-x * (1.6 - z) + 0.36 * sin(wave * 2.0 + z),
                    0.39 * cos(wave + z * 3.0) - 0.23 * sin(8.0 * y + t));
  return slope * (mask * p_bend * UNIT * 0.5);
}`,
});

export const sleeveWater = defineShape({
  name: 'sleeve-water', about: 'An open water film with rolled elliptical menisci and glancing highlights.',
  params: { ...water, thickness: 0.16, reflection: 0, bend: 0.12 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(1.54, 1.38);
  ${section}
  float lip = (length(vec2(x, cap)) - 1.0) * p_depth;
  float side = 1.0 - abs(x);
  float ripple = sin(8.0 * y + 3.0 * z - 2.0 * t + x);
  float thickness = p_thickness * (1.0 + 0.28 * ripple);
  float face = 1.0 - smoothstep(-0.08, 0.04, cap + z);
  float inside = fillw(edge, 0.16);
  if (p_reflection > 0.5) {
    float slant = x + 0.68 + p_bend * sin(wave + z * 2.0) + 0.09 * y;
    float gleam = abs(slant) - 0.065 * max(0.0, sin(wave - 0.6) + 0.34);
    float fleck = abs(x - 0.79 + 0.06 * ripple) - 0.042 * max(0.0, cos(wave + 1.7));
    float strand = min(max(gleam, -sin(wave - 0.6) - 0.29), max(fleck, -cos(wave + 1.7) + 0.1));
    float shine = fillw(strand, 0.07) * face;
    float roll = stroke(lip, max(0.026, p_thickness * 0.21));
    float spec = smoothstep(-0.4, 0.65, sin(x * 5.0 + t + y * 2.0));
    return vec4(mix(c0, c1, max(shine, spec)), inside * max(shine, roll));
  }
  float wall = fillw(side - thickness, 0.16);
  float cuff = stroke(lip, min(p_thickness * 0.52, p_depth * 0.66));
  float waterline = max(wall, cuff);
  float band = sin(5.0 * y - 2.0 * t + z * 4.0 + p_bend * 6.0 * ripple);
  float film = EDGE > 0.2 ? 0.1 + 0.24 * (1.0 - z) + 0.08 * band : 0.0;
  float shade = smoothstep(0.0, thickness, side) * (0.68 + 0.31 * band);
  vec3 rgb = mix(c1, c0, shade);
  rgb = mix(rgb, c2, max(cuff * 0.83, smoothstep(0.65, 1.0, ripple) * 0.79));
  return vec4(rgb, inside * max(waterline, film));
}`,
});
