import { defineShape } from '../core/define.ts';

export const pineShade = defineShape({
  name: 'pine-shade',
  about: 'A bank of cloud shade breaks across two ranks of tiered conifers and a sunlit clearing.',
  params: { layer: 0, rank: 0, trees: 5, height: 1, width: 1, depth: 1, drift: 0, breakup: 0, grain: 1, seed: 0, tint: 1 },
  glsl: `
// Each row returns silhouette distance, light on the boughs and the side facing the sun.
vec3 firRow(vec2 q, float count, float back) {
  float stepX = 1.24 / count;
  float cell = clamp(floor((q.x + 0.42) / stepX), 0.0, count - 1.0);
  float r = hash21(vec2(cell + p_seed, back + 3.0));
  float x = (cell + 0.5) * stepX - 0.42;
  float foot = -0.24 + 0.14 * back + 0.08 * sin(8.0 * x + back) + 0.05 * r;
  float h = (0.42 + 0.34 * r) * p_height * (1.0 - 0.19 * back);
  float y = (q.y - foot) / h;
  float dx = (q.x - x) / stepX - 0.055 * (r - 0.5) * y;
  float trunk = max(abs(dx) - max(0.071, min(0.14, 0.54 * PIXEL / stepX)), abs(y - 0.115) - 0.165);
  float crown = 2.0;
  float lit = 0.0;
  for (int i = 0; i < 3; i++) {
    float j = float(i);
    float base = 0.15 + 0.236 * j;
    float w = 0.46 - 0.095 * j;
    float across = abs(dx) / w;
    float tip = base + 0.378;
    float branch = max((tip - y) * -1.0 + 0.378 * across, base - y + 0.055 * (1.0 - across));
    crown = min(crown, branch);
    if (branch < 0.0) lit = 0.2 * j + 0.35 * (y - base) + 0.3 * step(0.17, y - base);
  }
  return vec3(min(trunk, crown) * stepX, lit, step(dx, -0.025 + 0.049 * sin(19.0 * y)));
}
vec4 shape(vec2 uv) {
  vec2 q = uv;
  float grass = vnoise(q * vec2(6.0, 31.0) + p_seed);
  float ground = (length(vec2(q.x / 0.91, (q.y + 0.235 - 0.065 * q.x) / 0.296)) - 1.0) * 0.34;
  ground += (grass - 0.5) * 0.054;
  if (p_layer < 0.5) {
    float band = smoothstep(0.33, 0.72, grass + 0.25 * q.x);
    vec3 field = mix(c1, c0, 0.45 + 0.49 * band);
    field = mix(field, c2, 0.72 * smoothstep(0.61, 0.8, grass - 0.24 * q.x));
    return vec4(inked(field, ground * 4.0), fillw(ground, 0.18));
  }
  vec3 farRow = firRow(q + vec2(0.09, 0.0), p_trees + 1.0, 1.0);
  vec3 nearRow = firRow(q, p_trees, 0.0);
  bool isFar = p_rank > 0.5 && p_rank < 1.5;
  bool isNear = p_rank > 1.5 && p_rank < 2.5;
  bool isGround = p_rank > 2.5;
  float trees = isFar ? farRow.x : isNear ? nearRow.x : isGround ? 1.0 : min(farRow.x, nearRow.x);
  vec3 pine = isFar ? farRow : (isNear || nearRow.x < 0.0) ? nearRow : farRow;
  float pineDim = isFar ? 0.64 : (isNear || nearRow.x < 0.0) ? 0.88 : 0.64;
  if (p_layer < 1.5) {
    vec3 bough = mix(c1, c0, 0.15 + 0.62 * pine.y);
    bough = mix(bough, c2, pine.z * (0.37 + 0.51 * pine.y));
    bough *= pineDim;
    return vec4(inked(bough, trees * 6.0), fillw(trees, 0.055));
  }
  // The broad shadow climbs the crowns before holes open along the trailing edge.
  vec2 z = vec2((q.x - p_drift) / p_width, (q.y + 0.16 - 0.28 * p_drift - 0.11 * q.x) / p_depth);
  float cloud = length(z * vec2(0.5, 1.0)) - 0.202;
  cloud = min(cloud, length((z - vec2(-0.25, 0.105)) * vec2(0.9, 1.0)) - 0.17);
  cloud = min(cloud, length((z - vec2(0.08, 0.172)) * vec2(0.9, 1.0)) - 0.244);
  cloud = min(cloud, length(z - vec2(0.365, 0.056)) - 0.159);
  cloud = min(cloud, length(z + vec2(0.115, 0.1)) - 0.184);
  float ragged = vnoise(z * 8.0 + p_seed);
  float lace = vnoise(q * vec2(14.0, 20.0) * p_grain + p_seed);
  float holes = (p_breakup - 0.415 - 0.51 * (lace - 0.5) - 0.29 * q.x - 0.14 * q.y - 0.32 * (ragged - 0.5)) * 0.42;
  float d = max(cloud + (ragged - 0.5) * 0.084, holes);
  float surface = (isFar || isNear) ? trees : isGround ? ground : min(ground, trees);
  if (p_layer < 2.5) {
    vec3 shade = mix(c1, c0, 0.15 + 0.35 * ragged);
    shade = mix(shade, c2, 0.52 * smoothstep(-0.105, 0.0, d));
    if (trees < 0.0) shade = mix(c1, c2, 0.13 + 0.5 * pine.z) * (0.44 + 0.74 * pine.y);
    else shade *= 0.87 + 0.4 * grass;
    shade *= p_tint;
    return vec4(shade, fillw(surface, 0.065) * fillw(d, 0.55) * (EDGE > 0.2 ? 0.78 : 1.0));
  }
  float flecks = max(abs(d - 0.032) - 0.027, (0.53 - grass) * 0.16);
  return vec4(mix(c0, c1, lace), fillw(max(surface, flecks), 0.06));
}`,
});
