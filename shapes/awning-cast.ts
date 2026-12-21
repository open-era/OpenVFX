import { defineShape } from '../core/define.ts';

export const awningCast = defineShape({
  name: 'awning-cast',
  about: 'Striped canvas shade with a fixed wall edge and a scalloped valance stirred by the breeze.',
  params: {
    layer: 0, bays: 7, depth: 0.8, skew: 0.24, drop: 0.13, sway: 0.08,
    flutter: 0.06, phase: 0, tint: 0.3, flat: 0, density: 0.78,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x, uv.y - 0.11 * uv.x);
  // The stones are stationary. Keep their joints visible through opaque, flat-style shade too.
  vec2 tile = vec2(0.32, 0.19);
  float row = floor(q.y / tile.y);
  vec2 grid = q / tile + vec2(0.5 * mod(row, 2.0), 0.0);
  vec2 cell = floor(grid);
  vec2 brick = (abs(fract(grid) - 0.5) - 0.5) * tile;
  vec2 corner = brick + 0.028;
  float joint = length(max(corner, vec2(0.0))) + min(max(corner.x, corner.y), 0.0) - 0.022;
  float stone = hash21(cell + 11.0);
  vec2 centre = q - (fract(grid) - 0.5) * tile;
  float edge = length(centre * vec2(1.0, 1.09)) - 0.795 - 0.08 * stone;
  if (p_layer < 0.5) {
    vec3 paving = mix(c0, c1, 0.28 + 0.27 * stone) * (0.68 + 0.18 * stone);
    paving = mix(paving, c2, 0.21 * step(-0.024, brick.y) * step(0.5, fract(grid.y)));
    return vec4(paving, fillw(joint, 0.08) * (1.0 - step(0.0, edge)) * mix(0.68, 1.0, p_flat));
  }
  float back = 0.48 * p_depth;
  float t = clamp((back - q.y) / p_depth, 0.0, 1.0);
  float lean = p_skew * (t - 0.5) + p_sway * t;
  float x = q.x - lean;
  float a = p_phase - 4.6 * x;
  float breeze = p_flutter * (sin(a) + 0.36 * sin(2.0 * a + 1.7));
  float panel = (x / 1.22 + 0.5) * p_bays;
  float local = abs(fract(panel) * 2.0 - 1.0);
  float arc = sqrt(max(0.0, 1.0 - local * local));
  float scallop = p_drop * (0.18 + 0.82 * arc) * (1.0 + 0.14 * sin(a + 0.8)) * min(1.0, 7.5 / p_bays);
  float front = back - p_depth + breeze;
  float along = front - q.y;
  float sides = max(abs(x) - 0.61, q.y - back);
  float field = max(sides, along - scallop);
  float d = field;
  if (p_layer > 1.5 && p_layer < 2.5) {
    float stripe = (abs(mod(panel, 2.0) - 1.5) - 0.48) * 1.22 / p_bays;
    d = max(field, stripe);
  }
  if (p_layer > 2.5) {
    float hem = -along - 0.046;
    float rib = (1.0 - local) * 0.61 / p_bays - 0.012;
    d = max(field, min(hem, rib));
  }
  if (p_layer > 3.5) {
    float grout = (1.0 - fillw(joint, 0.06)) * (1.0 - step(0.0, edge));
    return vec4(c0 * 0.46, grout * fillw(field, 0.17) * mix(0.32, 1.0, p_flat));
  }
  float weight = p_tint * (0.82 + 0.18 * t);
  vec3 shade = mix(c1, c0, clamp(weight, 0.0, 1.0));
  float soft = mix(0.15, 0.42, t);
  float coverage = fillw(d, p_layer > 2.5 ? 0.12 : soft);
  return vec4(shade, coverage * mix(p_density, 1.0, p_flat));
}`,
});
