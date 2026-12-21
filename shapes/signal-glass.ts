import { defineShape } from '../core/define.ts';

export const signalGlass = defineShape({
  name: 'signal-glass',
  about: 'A spherical lamp with a shaded shell, a reflected window and an illuminated diffuser.',
  params: { power: 1, glint: 0.15, flat: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv / 0.88;
  float r = length(q);
  float d = length(uv) - 0.88;
  vec3 n = vec3(q, sqrt(max(0.0, 1.0 - dot(q, q))));
  float key = max(0.0, dot(n, vec3(-0.48, 0.64, 0.6)));
  float rim = smoothstep(0.76, 0.96, r);
  float focus = max(0.0, 1.0 - length(q - vec2(0.12, -0.14)));
  float warm = 0.18 + 0.52 * key + p_power * 0.14;
  float shade = (0.28 + 0.36 * key + 0.43 * p_power) * (1.0 - 0.38 * rim);
  shade = mix(shade, floor(shade * 5.0 + 0.5) / 5.0, p_flat);
  vec3 shell = mix(c1, c0, clamp(warm, 0.0, 1.0)) * shade;
  float lit = smoothstep(0.21, 0.88, focus) * p_power;
  shell = mix(shell, c2, lit * 0.92);
  float edge = stroke(r - 0.89, 0.048) * smoothstep(0.0, 0.65, q.x - q.y);
  shell = mix(shell, c0, edge * 0.85);
  vec2 h = q - vec2(-0.37, 0.47);
  vec2 local = vec2(h.x - h.y, h.x + h.y) * vec2(0.82, 0.43);
  float spec = fillw(length(local) - p_glint, p_glint);
  shell = mix(shell, c2, spec * 0.96);
  return vec4(inked(shell, d), fill(d));
}`,
});
