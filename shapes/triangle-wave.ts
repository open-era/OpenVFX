import { defineShape } from '../core/define.ts';

// A rhombus in lattice coordinates splits into two triangles at x + y = 1.
// The three barycentric weights give both the closest seam and the nearest corner.
export const triangleWave = defineShape({
  name: 'triangle-wave',
  about: 'An outward strain front in an equilateral net, with individually lit facets and junctions.',
  thin: 'wire',
  params: { divisions: 4, front: 0.5, band: 0.2, strain: 0.04, wire: 0.06, plate: 0.68, layer: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float delta = (r - p_front) / p_band;
  float crest = exp(-3.5 * delta * delta);
  vec2 xy = uv * (1.0 - p_strain * crest / max(r, 0.15));
  vec2 grid = vec2(xy.x - xy.y * 0.57735027, xy.y * 1.15470054) * p_divisions;
  vec2 f = fract(grid);
  float down = step(1.0, f.x + f.y);
  vec2 b = mix(f, 1.0 - f, down);
  vec3 weights = vec3(b, 1.0 - b.x - b.y);
  float pitch = 0.8660254 / p_divisions;
  float seam = min(min(weights.x, weights.y), weights.z) * pitch;
  float corner = (1.0 - max(max(weights.x, weights.y), weights.z)) * pitch;
  vec2 cell = floor(grid) + (1.0 + down) / 3.0;
  vec2 center = vec2(cell.x + 0.5 * cell.y, 0.8660254 * cell.y) / p_divisions;
  float lag = (p_front - length(center)) / p_band;
  float hot = 1.0 - smoothstep(0.0, 1.0, abs(lag));
  float wake = 1.0 - smoothstep(0.0, 0.76, abs(lag - 1.58));
  float border = 1.0 - smoothstep(0.88, 0.995, r);
  float reach = (1.0 - smoothstep(0.4, 0.8, r - p_front)) * (1.0 - smoothstep(0.48, 0.82, p_front - r));
  if (p_layer < 0.5) {
    float w = pitch * p_wire * (1.05 + 0.36 * crest) * border * reach;
    float line = fillw(seam - w, pitch * 0.11);
    float a = 1.0 - EDGE * 0.24 * (1.0 - crest);
    return vec4(mix(c0, c1, 0.14 + 0.86 * crest), line * a * smoothstep(0.0, 0.36, border * reach));
  }
  if (p_layer < 1.5) {
    float level = max(hot, 0.68 * wake) * border;
    float inset = pitch * (1.0 - p_plate * level) / 3.0;
    float face = fillw(inset - seam, 0.12 * pitch) * smoothstep(0.0, 0.15, level);
    vec3 colour = mix(c0, c1, 0.72 * down + 0.23 * wake);
    return vec4(mix(colour, c2, 0.38 * hot * hot), face);
  }
  float bead = pitch * (0.08 + p_wire) * crest * border;
  float light = fillw(corner - bead, 0.09 * pitch) + EDGE * 0.55 * halo(corner, 0.34 * pitch);
  return vec4(mix(c0, c1, crest), min(1.0, light) * smoothstep(0.0, 0.35, crest * border));
}`,
});
