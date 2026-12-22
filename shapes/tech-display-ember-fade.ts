import { defineShape } from '../core/define.ts';

export const displayCase = defineShape({
  name: 'ember-display-case',
  about: 'Recessed monitor glass with a bevel, a row of vents and a small power lamp.',
  params: { heat: 1, curve: 0.17, shell: 0, shade: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv + vec2(0.0, 0.04)) - vec2(0.94, 0.91) + p_curve;
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - p_curve;
  if (p_shell > 0.5) {
    vec3 casing = mix(c0, c1, 0.14 + 0.18 * (0.5 + 0.5 * uv.y)) * p_shade;
    return vec4(inked(casing, d), fillw(d, 0.12));
  }
  vec2 g = abs(uv - vec2(0.0, 0.035)) - vec2(0.863, 0.732) + p_curve;
  float well = length(max(g, 0.0)) + min(max(g.x, g.y), 0.0) - p_curve;
  float bevel = smoothstep(-0.075, -0.035, d) * (0.5 + 0.5 * uv.y);
  vec3 metal = mix(c0, c1, 0.16 + 0.74 * bevel) * (0.64 + 0.25 * bevel + 0.11 * uv.y);
  metal += c1 * (0.14 + 0.28 * p_heat) * stroke(well - 0.015, 0.031);
  vec3 glass = c0 * (0.23 + 0.16 * smoothstep(-0.15, 0.45, uv.y - 0.42 * uv.x));
  vec3 col = mix(metal, glass, fillw(well, 0.09));
  vec2 slot = vec2(mod(uv.x + 0.04, 0.08) - 0.04, uv.y + 0.82);
  float vents = fillw(max(abs(slot.x) - 0.016, abs(slot.y) - 0.045), 0.025);
  col *= 1.0 - 0.86 * vents * fillw(abs(uv.x + 0.56) - 0.21, 0.04);
  float lamp = length((uv - vec2(0.74, -0.82)) * vec2(0.59, 1.0));
  col += c2 * (0.23 + 0.77 * p_heat) * fillw(lamp - 0.038, 0.04);
  return vec4(inked(col, d), fillw(d, 0.12));
}`,
});

export const coolingRaster = defineShape({
  name: 'ember-display-raster',
  about: 'A bowed raster that loses charge faster at its corners than in the centre.',
  params: { heat: 1, rows: 12, curve: 0.17, phase: 0, focus: 0.48, palette: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv - vec2(0.0, 0.035);
  p *= 1.0 + 0.055 * p.yx * p.yx;
  vec2 g = abs(p) - vec2(0.835, 0.70) + p_curve;
  float d = length(max(g, 0.0)) + min(max(g.x, g.y), 0.0) - p_curve;
  vec2 r = p * vec2(1.12, 1.43);
  float corners = dot(r, r);
  float line = (p.y / 1.4 + 0.5) * p_rows + p_phase;
  float bands = 0.5 + 0.5 * cos(6.2831853 * line);
  float scan = (1.0 - smoothstep(0.25, 0.65, PIXEL * p_rows)) * bands;
  float reserve = exp(-dot(r * vec2(1.0, 1.45), r * vec2(1.0, 1.45)) / (0.28 * p_focus * p_focus));
  float heat = clamp(p_heat * (1.22 - 0.24 * corners) - 0.048 * scan, 0.0, 1.0);
  float energy = pow(max(0.0, heat), 1.35) * (1.0 - 0.13 * scan);
  energy += 0.23 * reserve * smoothstep(0.0, 0.22, p_heat) * (1.0 - heat);
  float centre = exp(-corners / (p_focus * p_focus + 0.85 * p_heat));
  // With a custom phosphor palette, expose its whole ramp on the live glass:
  // cooler corners and the gaps between rows reach the tail colour first.
  float charge = heat - p_palette * (0.57 * corners + 0.11 * scan);
  vec3 phosphor = mix(c2, c1, smoothstep(0.31, 0.58, charge));
  phosphor = mix(phosphor, c0, smoothstep(0.66, 0.98, charge));
  float emission = energy * mix(centre, 1.0, p_heat);
  // A dyed tube retains its tint even after its phosphor has stopped emitting.
  float reflection = smoothstep(0.25, 0.42, p.y - 0.38 * p.x);
  vec3 smoked = mix(c2, c0, 0.33 + 0.24 * reflection) * (0.48 + 0.16 * reflection);
  phosphor = mix(smoked * p_palette, phosphor, clamp(emission, 0.0, 1.0));
  return vec4(inked(phosphor, d), fillw(d, 0.17));
}`,
});

export const tubeRemanence = defineShape({
  name: 'ember-display-remanence',
  about: 'A soft oval of remaining charge that contracts into the last hot line.',
  params: { heat: 1, spread: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float d = length(uv);
  float line = length(uv * vec2(1.0, 3.5));
  float body = exp(-3.9 * d * d) + 0.36 * exp(-7.0 * line * line);
  vec3 tint = mix(c0, c1, smoothstep(0.09, 0.76, d));
  tint = mix(tint, c2, p_heat * exp(-6.0 * line * line));
  if (EDGE < 0.2) {
    float level = floor(body * 5.0 + 0.5) / 5.0;
    return vec4(tint * (0.28 + 0.72 * level) * p_spread, fillw(d - 0.65, 0.08));
  }
  return vec4(tint * p_spread, min(1.0, body) * fillw(d - 0.93, 0.15));
}`,
});
