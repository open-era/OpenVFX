import { defineShape } from '../core/define.ts';

/** The scorched shell carries two sweeping seams around its flight axis. */
export const cinderShell = defineShape({
  name: 'cinder-shell',
  about: 'A fired clay ball rolling around the flight axis, with a pale cut through its darker crust.',
  params: { turn: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float d = length(uv) - 0.86;
  vec2 p = uv / 0.86;
  float z = sqrt(max(0.0, 1.0 - dot(p,p)));
  vec2 v = vec2(p.y, z);
  vec2 shell = vec2(dot(v, vec2(cos(p_turn), sin(p_turn))), dot(v, vec2(-sin(p_turn), cos(p_turn))));
  float seam = abs(shell.x + 0.38 * (2.0*p.x*p.x - 0.82) + 0.17 * p.x);
  float key = clamp(0.5*z + 0.58*p.y - 0.31*p.x + 0.19, 0.0, 1.0);
  float grain = vnoise(vec2(p.x, shell.x) * 6.0 + shell.y * 3.0);
  vec3 clay = mix(c1 * 0.41, c0, smoothstep(0.16, 0.9, key + (grain-0.5)*0.22));
  clay = mix(clay, c1 * 0.38, fillw(seam - 0.23, 0.18));
  clay = mix(clay, c2, fillw(seam - 0.125, 0.12));
  clay = mix(clay, c0, 0.76 * smoothstep(0.68, 0.96, length(p)));
  float dotLight = length((p - vec2(-0.32, 0.48)) * vec2(0.8,1.4));
  return vec4(inked(mix(clay, c2, fillw(dotLight - 0.13, 0.1)), d), fill(d));
}`,
});
