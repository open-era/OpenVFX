import { defineShape } from '../core/define.ts';

// Work in fractions of screen height on both axes. Keeping the origin fixed across
// octaves makes each group of four pixels merge into one without sliding sideways.
export const pixelSample = defineShape({
  name: 'pixelation-sample',
  about: 'Read the scene at the centre of each rectangular cell.',
  warp: true,
  params: { pitch: 0.06, aspect: 1, phase: 0 },
  glsl: `vec2 warp(vec2 uv) {
  vec2 cell = vec2(p_aspect, 1.0) * p_pitch;
  vec2 q = 0.5 * uv * vec2(ASPECT, 1.0) + vec2(p_phase, -p_phase);
  return (0.5 - fract(q / cell)) * cell;
}`,
});

export const pixelTones = defineShape({
  name: 'pixelation-tones',
  about: 'Block colours sampled from curved bands, with independently drawn low tones and highlights.',
  params: { pitch: 0.06, aspect: 1, phase: 0, grain: 0.3, band: 0, density: 0.15 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 cell = vec2(p_aspect, 1.0) * p_pitch;
  vec2 offset = vec2(p_phase, -p_phase);
  vec2 index = floor((0.5 * uv * vec2(ASPECT, 1.0) + offset) / cell);
  vec2 q = (index + 0.5) * cell - offset;
  float detail = hash21(mod(index, 119.0) + p_phase * 7.0);
  float wave = q.y - 0.32 * q.x + 0.11 * sin(q.x * 8.0 + 5.0 * p_phase);
  float field = 0.5 + 0.38 * sin(11.0 * wave + p_phase * 3.0) + p_grain * (detail - 0.5);
  vec3 tone = mix(c1, c0, smoothstep(0.19, 0.44, field));
  tone = mix(tone, c2, smoothstep(0.62, 0.87, field));
  float strength = 0.24 + 0.6 * abs(field - 0.45) + 0.28 * detail;
  if (p_band > 1.5) {
    strength = step(1.0 - p_density, detail) * (0.5 + 0.5 * field);
  } else {
    float low = 1.0 - smoothstep(0.26, 0.46, field);
    strength *= p_band > 0.5 ? low : 1.0 - low;
  }
  return vec4(tone, clamp(strength, 0.0, 1.0));
}`,
});
