import { defineShape } from '../core/define.ts';

// Each leaf samples a fixed slice of one landscape, even while it turns away.
export const alpineLeaf = defineShape({
  name: 'alpine-leaf',
  about: 'A slice of a cut-paper alpine panorama, with a rising sky panel behind it.',
  params: { lane: 0, count: 5, drift: 0, snow: 0.32, open: 0, layer: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float localX = uv.x * 1.32;
  float x = (localX + p_lane) / p_count;
  float y = uv.y * 1.16;
  float edge = abs(localX) - 1.0;
  float base = -0.71;
  float top = base + 1.61 * p_open;
  float panel = max(edge, max(y - top, base - y));
  float border = min(-edge * 2.5 / p_count, min(top - y, y - base));
  vec3 sky = mix(c1, c2, 0.12 + 0.39 * (0.9 - y)) * 0.55;
  sky = mix(sky, c0, 1.0 - smoothstep(0.028, 0.048, border));
  float star = abs(localX + 0.65) * 1.9 / p_count + abs(y - top + 0.115);
  sky = mix(sky, c0, fillw(star - 0.063, 0.07));
  float cut = max(edge - 0.074 * (1.0 - smoothstep(0.0, 0.12, p_open)), base - y);
  float middle = x - p_drift;
  float west = x + 0.58 + 0.4 * p_drift;
  float east = x - 0.54 + 0.6 * p_drift;
  float a = 0.80 - abs(middle) * 2.56;
  float b = 0.42 - abs(west) * 2.39;
  float c = 0.51 - abs(east) * 2.31;
  float summit = max(a, max(b, c));
  float dx = summit == a ? middle : (summit == b ? west : east);
  float peak = summit == a ? 0.80 : (summit == b ? 0.42 : 0.51);
  float rough = 0.035 * abs(fract(11.0 * x + p_drift) - 0.5);
  float roof = summit - rough;
  float foot = -0.36 + 0.33 * abs(x + 0.12) - 0.22 * abs(fract(3.6 * x + p_drift) - 0.5);
  float bank = min(foot, roof);
  if (p_layer < 1.5) {
    float depth = peak - y;
    float spine = dx + depth * 0.086 - 0.034 * abs(fract(depth * 3.2) - 0.5);
    float shade = smoothstep(-0.009, 0.009, spine);
    float spur = abs(dx + depth * 0.245) - 0.04 * depth;
    vec3 stone = mix(c0, c1, 0.1 + 0.85 * shade);
    stone = mix(stone, c1, 0.5 * fillw(spur, 0.08));
    float scallop = abs(fract(dx * 12.0 + 0.17) - 0.5);
    float cap = depth - p_snow * (0.78 + 0.63 * scallop) + 0.32 * abs(dx);
    stone = mix(stone, mix(c2, c0, shade * 0.42), fillw(cap, 0.08));
    float rock = max(max(cut, bank - y), (y - roof) * 0.65);
    return vec4(inked(stone, max((y - roof) * 1.3, (base - y) * 2.0)), fillw(rock, 0.12));
  }
  float nearBank = -0.58 + 0.24 * abs(x - 0.3) + 0.04 * sin(15.0 * x);
  vec3 hills = mix(c0, c1, fillw(y - nearBank, 0.09));
  hills = mix(hills, c2, 0.88 * fillw(y - base - 0.045, 0.05));
  float hillMask = fillw(max(cut, y - min(roof, bank + 0.032)), 0.12);
  float skyMask = fillw(panel, 0.12) * step(0.001, p_open);
  vec3 printColor = mix(inked(sky, panel * 3.0), inked(hills, (y - bank) * 2.4), hillMask);
  return vec4(printColor, max(hillMask, skyMask));
}`,
});
