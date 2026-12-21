import { defineShape } from '../core/define.ts';

export const rockGritMouth = defineShape({
  name: 'rock-grit-mouth',
  about: 'A ragged hot opening of a glowing crack, with a soft bloom outside it in soft themes.',
  params: { width: 0.62, phase: 0, brim: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float ang = atan(uv.y, uv.x);
  float r = length(uv * vec2(1.0, 1.12));
  float ragged = p_width * (0.66 + 0.16 * sin(ang * 3.0 + p_phase * 5.0) + 0.1 * sin(ang * 5.0 - p_phase * 3.0));
  float d = r - ragged;
  vec3 col = mix(c1, c0, smoothstep(ragged, 0.0, r));
  float bloom = smoothstep(0.12, 0.5, EDGE) * p_brim;
  float a = max(fill(d), bloom * halo(max(d, 0.0), 0.34));
  return vec4(inked(col, d), a);
}`,
});

export const rockGritSpill = defineShape({
  name: 'rock-grit-spill',
  about: 'A glowing mound of spilled grit with loose bright grains scattered around it on the ground.',
  params: { width: 0.64, phase: 0, grains: 9 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(1.0, 1.14);
  float ang = atan(q.y, q.x);
  float r = length(q);
  float lobe = p_width * (0.64 + 0.14 * sin(ang * 2.0 + p_phase * 4.0) + 0.08 * sin(ang * 5.0 - p_phase * 3.0));
  float d = r - lobe;
  float mound = smoothstep(lobe, lobe * 0.1, r);
  vec3 col = mix(c0, c1, mound);
  vec2 g = q * p_grains + vec2(p_phase * 4.0, p_phase * 2.0);
  vec2 id = floor(g);
  vec2 f = fract(g) - 0.5;
  float h = hash21(id + 17.0);
  vec2 off = (vec2(hash21(id + 3.0), hash21(id + 11.0)) - 0.5) * 0.62;
  float speckR = mix(0.13, 0.27, h);
  float speck = fillw(length(f - off) - speckR, 0.06) * step(0.42, h) * (1.0 - smoothstep(lobe * 0.86, lobe * 1.14, r));
  col = mix(col, c2, speck);
  float bloom = smoothstep(0.12, 0.5, EDGE) * 0.7;
  float a = max(max(fill(d), speck), bloom * halo(max(d, 0.0), 0.3));
  return vec4(inked(col, d), a);
}`,
});
