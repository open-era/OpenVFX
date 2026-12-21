import { defineShape } from '../core/index.ts';

// The same shoulder that rounds off the pebble narrows into a ridgeline.
export const foldedPeak = defineShape({
  name: 'folded-peak',
  about: 'A worn stone stretching into a crag with a broken snow line and slanted facets.',
  params: { fold: 0, lean: 0, snow: 0.24 },
  glsl: `vec4 shape(vec2 uv) {
    float y = uv.y * 0.5 + 0.5;
    float x = uv.x - p_lean * y;
    float grain = vnoise(vec2(x * 11.0, y * 16.0 + 11.0 * SEED)) - 0.5;
    float slope = abs(x) + 0.94 * y + p_fold * (grain * 0.085 + 0.03 * sin(y * 22.0)) - 0.91;
    float stone = length(vec2(x, uv.y) * vec2(1.02, 1.1)) - 0.89 + grain * 0.07;
    float d = max(mix(stone, slope, p_fold), 0.07 - y + 0.025 * x);
    float rib = x + 0.2 * (1.0 - y) + grain * 0.21;
    float plane = step(0.0, rib) * 0.65 + 0.24 * step(0.3, abs(rib) + y * 0.24);
    vec3 rock = mix(c0, c1, plane) * (0.64 + 0.32 * y + grain * 0.17);
    float cap = step(0.93 - p_snow, y + grain * 0.22 - 0.07 * sin(24.0 * x));
    rock = mix(rock, c2, cap * (0.46 + 0.49 * p_fold));
    return vec4(inked(rock, d), fillw(d, 0.24));
  }`,
});
