import { defineShape } from '../core/define.ts';

/** One small quad holds the trailing pore, scalloped membrane and luminous nucleus together. */
export const sporeCoat = defineShape({
  name: 'spore-coat',
  about: 'A ribbed spore with a fine trailing filament and a bright off-centre nucleus.',
  params: { filament: 1.7, nucleus: 0.52, bloom: 0.7, ribs: 7 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(3.6, 3.0);
  vec2 shell = vec2(q.x, q.y * (0.96 - 0.15 * q.x));
  float r = length(shell);
  float ridges = cos(p_ribs * atan(shell.y, shell.x + 0.0001) + 0.45);
  float wall = r - 0.93 - 0.058 * ridges;
  float s = clamp((q.x + p_filament) / (p_filament - 0.53), 0.0, 1.0);
  vec2 thread = vec2(mix(-p_filament, -0.53, s), 0.11 * sin(6.28 * s));
  float d = min(wall, length(q - thread) - 0.16 * s - 0.025) * 0.46;
  float mask = fillw(d, 0.42);
  float inner = length(q - vec2(0.14, -0.08));
  float heart = fillw((inner - p_nucleus) * 0.46, 0.19);
  vec3 coat = mix(c0, c1, 0.36 * smoothstep(0.54, 0.92, r) * (1.0 - 0.45 * ridges));
  vec3 seed = mix(coat, mix(c2, c0, 0.36 * smoothstep(0.0, p_nucleus, inner)), heart);
  float fleck = length(q - vec2(-0.26, 0.51));
  seed = mix(seed, c2, fillw((fleck - 0.145) * 0.46, 0.07));
  float haze = EDGE * p_bloom * halo(max(wall, 0.0) * 0.46, 0.34);
  float margin = 1.0 - smoothstep(0.86, 0.98, max(abs(uv.x), abs(uv.y)));
  return vec4(mix(c0, inked(seed, d), mask), max(mask, haze) * margin);
}`,
});
