import { defineShape } from '../core/define.ts';

/** Two tapered valves pivot from a common heel, revealing the seed row. */
export const splitPod = defineShape({
  name: 'split-seed-pod',
  about: 'A ribbed seed case peeling away from three peas on a central spine.',
  params: { open: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = vec2(abs(uv.x), uv.y + 0.68);
  float a = 0.48 * p_open;
  float x = p.x * cos(a) - p.y * sin(a);
  float y = p.y * cos(a) + p.x * sin(a);
  float h = clamp(y / 1.49, 0.0, 1.0);
  float belly = sin(3.14159 * h) * (1.23 - 0.52 * h);
  float rib = 0.035 * belly;
  float shell = max(max(x - 0.48 * belly, rib - x - 0.11 * (1.0 - p_open)), max(-y, y - 1.49));
  float vein = abs(x - 0.25 * belly);
  vec3 skin = mix(c0, c1, smoothstep(0.03, 0.36, x + 0.075 * uv.y));
  skin = mix(skin, c2, 0.62 * (1.0 - smoothstep(0.005, 0.03, vein)) * belly);
  float seed = min(length(uv - vec2(0.0, 0.38)) - 0.125,
               min(length(uv - vec2(0.0, 0.075)) - 0.17, length(uv + vec2(0.0, 0.26)) - 0.14));
  seed = max(seed, 0.12 - 0.5 * p_open);
  float spine = max(p.x - 0.038, abs(uv.y + 0.13) - 0.55);
  float d = min(shell, min(seed, spine));
  vec3 col = mix(c1, c2, 1.0 - smoothstep(-0.045, 0.0, seed));
  col = mix(col, skin, fillw(shell, 0.28));
  return vec4(inked(col, d * 1.6), fillw(d, 0.35));
}`,
});
