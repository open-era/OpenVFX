import { defineShape } from '../core/define.ts';

// One distance field keeps the grazing light, contact shade and travelling umbra registered.
export const creviceShade = defineShape({
  name: 'crevice-shade',
  about: 'Staggered stone joints with chipped lips and shadows collecting in the deepest corners.',
  params: { layer: 0, courses: 4, joint: 0.045, pool: 0.12, chip: 0.024, phase: 0, tide: 0.5, lean: 0.05, tint: 0, floorSide: 0 },
  glsl: `vec4 shape(vec2 uv) {
    float seam = mix(-uv.y, uv.y, p_floorSide);
    uv.y = uv.y * 1.15 - 0.14;
    vec2 p = uv;
    p.x += p_lean * p.y;
    vec2 grain = vec2(vnoise(uv * 15.0 + p_phase), vnoise(uv * 22.0 - p_phase));
    p += (grain - 0.5) * p_chip;
    float h = 1.78 / p_courses;
    float w = 1.85 * h;
    float row = floor(p.y / h + 0.51);
    float stagger = 0.48 * mod(row, 2.0) + 0.16 * hash21(vec2(row, p_phase));
    vec2 grid = vec2(p.x / w + stagger + 0.08, p.y / h + 0.51);
    vec2 cell = floor(grid);
    vec2 q = (fract(grid) - 0.5) * vec2(w, h);
    float rock = hash21(cell + p_phase);
    vec2 edge = vec2(w, h) * 0.5 - abs(q);
    float bevel = 0.035 + rock * 0.047;
    float d = min(min(edge.x, edge.y), (edge.x + edge.y - bevel) * 0.707);
    float grit = vnoise(uv * 56.0 + p_phase);
    d += (grit - 0.5) * p_chip * 0.55;
    float corner = 1.0 - smoothstep(0.02, 0.28, length(edge));
    float rough = vnoise(p * 4.7 + p_phase);
    float reach = length(vec2(uv.x, uv.y + 0.08)) + 0.14 * (rough - 0.5);
    float weight = 1.0 - smoothstep(0.54, 0.94, reach);
    float outer = max(max(reach - 0.94, abs(uv.x) - 0.96), seam - 0.006);
    float tide = clamp(p_tide + 0.32 * (rough - 0.5) - 0.32 * p.x, 0.0, 1.0);
    float seep = weight * (p_joint * 0.55 + p_pool * tide * (0.3 + corner + 0.42 * rough));
    float groove = d - min(seep, h * (0.19 + corner * 0.16));
    if (p_layer < 0.5) {
      float face = min(weight * 2.0, 1.0);
      float slope = edge.x < edge.y ? sign(q.x) : -sign(q.y);
      float lip = 1.0 - smoothstep(0.017, 0.084, abs(groove - 0.049));
      float light = (0.55 + 0.24 * rock + 0.13 * grain.y + 0.08 * grit) * (1.0 - 0.36 * tide);
      vec3 stone = mix(c1, c0, rock * 0.58 + 0.34) * mix(light, 0.95, p_tint * 0.56);
      stone = mix(stone, c2, lip * (0.43 + 0.32 * slope));
      float cut = max(outer, d - (0.04 + 0.21 * weight + 0.06 * rough) * face);
      return vec4(stone, fillw(cut, 0.24));
    }
    if (p_layer < 1.5) {
      float shade = smoothstep(-0.01, 0.07, groove);
      vec3 penumbra = mix(c1, mix(c0, c2, rough), shade) * (0.15 + 0.32 * shade + 0.35 * p_tint);
      return vec4(penumbra, fillw(max(outer, groove - 0.06 * weight), 0.24));
    }
    vec3 umbra = mix(c1, mix(c0, c2, grain.x), 0.28 + 0.5 * rough) * (0.04 + 0.08 * (1.0 - tide) + 0.24 * p_tint);
    return vec4(umbra, fillw(max(outer, groove), 0.11));
  }`,
});

// At the foot of the wall, the dark joints turn out onto the receiving floor.
export const footShade = defineShape({
  name: 'crevice-foot',
  about: 'Broken apron of contact shade extending from the bottom row of joints.',
  params: { courses: 4, pool: 0.12, phase: 0, tide: 0.5, lean: 0.05, tint: 0 },
  glsl: `vec4 shape(vec2 uv) {
    float h = 1.78 / p_courses;
    float row = floor(-0.14 / h + 0.51);
    float stagger = 0.48 * mod(row, 2.0) + 0.16 * hash21(vec2(row, p_phase));
    float along = (uv.x - p_lean * 0.14) / (1.85 * h) + stagger + 0.08;
    float gap = abs(fract(along + 0.5) - 0.5);
    float grit = vnoise(uv * vec2(8.0, 2.0) + p_phase);
    float flare = 1.0 - smoothstep(0.04, 0.42, gap);
    float wet = 0.12 + (0.32 + 2.5 * p_pool) * p_tide;
    float edge = (1.0 - smoothstep(0.36, 0.94, abs(uv.x))) * (0.18 + wet * (0.32 + 0.27 * flare + 0.19 * grit));
    float d = max(abs(uv.x) - 0.92, max(uv.y - 0.11, -uv.y - edge));
    float band = smoothstep(-0.19, 0.0, d);
    vec3 dark = mix(c1, mix(c0, c2, grit), band) * (0.06 + 0.23 * band + 0.31 * p_tint);
    return vec4(dark, fillw(d, 0.27));
  }`,
});
