import { defineShape } from '../core/define.ts';

// Change resolution by splitting a parent into four children. The parent origin never
// moves, so a straight edge in the picture stays put while detail comes back.
const grid = `vec2 q = uv * vec2(ASPECT, 1.0);
  vec2 pitch = max(vec2(0.0001), UNIT * p_block * vec2(p_ratio, 1.0));
  vec2 pos = q / pitch + vec2(p_phase, p_phase * 0.73);
  float order = hash21(mod(floor(pos), 87.0) + p_phase);
  float stagger = 4.0 * p_power * (1.0 - p_power) * (order - 0.5) * p_scatter;
  float level = clamp(1.0 - p_power + stagger, 0.0, 1.0);
  float divisions = exp2(floor(level * 4.5));
  vec2 cell = (floor(pos * divisions) + 0.5) / divisions;`;

const params = { block: 0.5, ratio: 1, scatter: 0.4, power: 1, phase: 1 };

export const pixelSample = defineShape({
  name: 'pixelate-sample',
  about: 'Read the scene once at the centre of each block of the current resolution.',
  params, warp: true,
  glsl: `vec2 warp(vec2 uv) {
  ${grid}
  return (cell - pos) * pitch * 0.5;
}`,
});

export const pixelTint = defineShape({
  name: 'pixelate-tint',
  about: 'Three interlocking bands of pixel values on the same lattice as the scene samples.',
  params: { ...params, band: 0, contrast: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  ${grid}
  float parent = hash21(mod(floor(pos), 91.0) + p_phase);
  float detail = hash21(mod(floor(cell * 16.0), 91.0) + p_phase);
  float grain = mix(parent, detail, 0.28);
  float field = vnoise(cell * 0.28 + vec2(p_phase, 0.0));
  float tone = mix(field, grain, p_contrast);
  float index = step(0.41, tone) + step(0.63, tone);
  float mask = 1.0 - step(0.5, abs(index - p_band));
  return vec4(c0, mask * (0.55 + 0.45 * grain));
}`,
});
