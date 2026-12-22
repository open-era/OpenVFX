import { defineShape } from '../core/define.ts';

// A trampled yard of dry dirt. The ragged outline uses the same noise as the cast shadow's clip so the
// shadow stops exactly at the soil's edge.
export const dirtPatch = defineShape({
  name: 'dirt-patch',
  about: 'A ragged patch of compacted dry dirt with clods, pebbles and loose straw.',
  params: { seed: 1, grain: 0.6 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv + vec2(p_seed, 3.17);
  float amp = 0.55 + 0.45 * p_grain;
  float earth = vnoise(p * 4.6) * 0.6 + vnoise(p * 11.0) * 0.4;
  float grit = vnoise(p * 42.0);
  float edge = length(uv) - 0.82 - (earth - 0.5) * 0.24 * amp - (grit - 0.5) * 0.06 * amp;
  float tone = 0.64 + 0.24 * (earth - 0.5) * amp + 0.18 * (grit - 0.5) * amp;
  float clods = smoothstep(0.48, 0.74, earth + 0.10 * (grit - 0.5));
  vec3 soil = mix(c0, c1, 0.32 + 0.34 * clods) * tone;
  vec2 grid = p * 7.0;
  vec2 cell = floor(grid);
  float h = hash21(cell);
  vec2 q = fract(grid) - 0.5 + 0.3 * (vec2(hash21(cell + 1.3), hash21(cell + 2.7)) - 0.5);
  float pebble = fillw((length(q * vec2(1.0, 1.5)) - 0.13) * 0.14, 0.03) * step(0.62, h);
  float a = 6.2831853 * hash21(cell + 5.1);
  vec2 axis = vec2(cos(a), sin(a));
  float line = length(q - axis * clamp(dot(q, axis), -0.26, 0.26));
  float straw = fillw(line * 0.14 - 0.013, 0.025) * step(0.68, h) * step(0.35, p_grain);
  soil = mix(soil, c2, pebble * 0.55);
  soil = mix(soil, c2, straw * 0.85);
  return vec4(inked(soil, edge), fillw(edge, 0.19));
}`,
});

// The shadow of a comb-like picket wall lying on the dirt. The wall foot sits at uv.y = 0.54. A solid base
// band runs out from the foot, then one stripe per picket fans away along the lean; as the lean sweeps the
// stripe tips slide sideways over the soil while their feet stay pinned to the wall.
export const castWallShadow = defineShape({
  name: 'cast-wall-shadow',
  about: 'Long picket shadows sliding and shearing away from a wall foot across dirt.',
  params: { seed: 1, grain: 0.6, lean: 0, length: 0.83, half: 0.56, boards: 6, soft: 0.5, shade: 0.8 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv + vec2(p_seed, 3.17);
  float amp = 0.55 + 0.45 * p_grain;
  float earth = vnoise(p * 4.6) * 0.6 + vnoise(p * 11.0) * 0.4;
  float grit = vnoise(p * 42.0);
  float edge = length(uv) - 0.82 - (earth - 0.5) * 0.24 * amp - (grit - 0.5) * 0.06 * amp;
  float inDirt = fillw(edge, 0.19);

  float below = 0.54 - uv.y;
  float xw = uv.x - p_lean * below;
  float band = 0.120 + (earth - 0.5) * 0.05;
  float dBand = max(max(below - band, abs(xw) - p_half), -below - 0.005);
  float covBand = fillw(dBand, 0.06 + 0.12 * p_soft);

  float stepW = 2.0 * p_half / max(p_boards, 1.0);
  float g = (xw + p_half) / stepW;
  float fr = abs(fract(g) - 0.5);
  float dX = (fr - 0.29) * stepW;
  float t = below - band;
  float depthK = clamp(t / max(p_length, 1e-4), 0.0, 1.0);
  float tip = p_length * (0.92 + 0.14 * (earth - 0.5));
  float dStripe = max(max(dX, t - tip), max(-t, abs(xw) - p_half));
  float covStripe = fillw(dStripe, (0.08 + 0.42 * depthK) * (0.35 + 0.65 * p_soft));
  float cov = max(covBand, covStripe) * inDirt;

  float tone = 1.03 - p_shade + 0.10 * depthK;
  vec3 umbra = mix(c0, c1, 0.30 + 0.22 * depthK) * tone;
  return vec4(umbra, cov * (0.97 - 0.30 * depthK * depthK));
}`,
});
