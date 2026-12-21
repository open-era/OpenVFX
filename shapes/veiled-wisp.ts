import { defineShape } from '../core/define.ts';

// The same lens pushes the visible weave and the scene beyond it out of line.
export const silkLens = defineShape({
  name: 'silk-lens',
  about: 'A small lens travelling with the light under the cloth.',
  warp: true, channels: [1.12, 1, 0.88],
  params: { x: 0, y: 0, radius: 1, bend: 0.3 },
  glsl: `vec2 warp(vec2 uv) {
  vec2 q = (uv - ANCHOR) * vec2(ASPECT, 1.0) / max(UNIT, 0.00001);
  vec2 v = q - vec2(p_x, p_y);
  float f = 1.0 - smoothstep(0.0, max(0.001, p_radius), length(v));
  return -v * (f * p_bend * UNIT * 0.5);
}`,
});

export const pleatedSilk = defineShape({
  name: 'pleated-silk',
  about: 'A billowing swatch with scalloped hems, backlit ridges and a refracted weave.',
  params: { x: 0, y: 0, lens: 0.5, bend: 0.6, phase: 0, folds: 5, front: 0, shine: 1, sway: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 v = uv - vec2(p_x, p_y);
  float r = length(v * vec2(1.0, 0.78)) / max(p_lens, 0.001);
  float power = 1.0 - smoothstep(0.0, 1.0, r);
  vec2 q = uv - v * p_bend * power;
  float lean = 0.067 * sin(3.3 * uv.y + p_sway) - 0.045 * uv.y;
  float across = (q.x + lean) / (0.78 - 0.12 * q.y);
  float gather = across + 0.056 * sin(6.0 * across + p_phase + 1.3 * q.y);
  float pleat = gather * 3.141593 * p_folds + p_phase + 0.56 * sin(3.5 * q.y + p_phase + 3.0 * across);
  float ridge = sin(pleat + 0.36 * sin(pleat));
  float side = abs(uv.x + lean) - (0.78 - 0.12 * uv.y);
  float hem = abs(uv.y - 0.052 * ridge + 0.136 * (1.0 - 1.85 * across * across) - 0.06 * across) - 0.74;
  float edge = max(side, hem);
  float seam = stroke(hem + 0.061, 0.015);
  float band = smoothstep(-0.76, 0.96, ridge);
  float shine = power * p_shine;
  if (p_front > 0.5) {
    float crease = abs(ridge + 1.0) - (0.068 - 0.055 * power);
    float thread = stroke(sin(pleat * 2.0) * 0.07, 0.009) * smoothstep(0.2, 0.6, power);
    float coverage = max(max(fillw(crease, 0.045), seam), thread);
    vec3 threadColor = mix(c0, c1, 0.23 + 0.49 * shine);
    return vec4(mix(threadColor, c2, max(shine * shine, max(seam, thread))), coverage * fillw(edge, 0.1));
  }
  float weave = sin(92.0 * q.y + 2.1 * ridge) * cos(76.0 * q.x + pleat);
  float satin = 0.15 + 0.56 * band + 0.055 * weave;
  vec3 silk = mix(c0, c1, satin) * (0.43 + 0.34 * band + 0.23 * shine);
  silk = mix(silk, c2, shine * (0.42 + 0.51 * band));
  return vec4(inked(silk, edge), fillw(edge, 0.19));
}`,
});
