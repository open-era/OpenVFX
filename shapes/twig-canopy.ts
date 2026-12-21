import { defineShape } from '../core/define.ts';

export const canopyEgg = defineShape({
  name: 'canopy-egg',
  about: 'Narrow crown, rounded foot and an uneven scatter of freckles on a curved shell.',
  params: { turn: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x / (0.83 - 0.13 * uv.y), uv.y / 0.94);
  float d = length(q) - 1.0;
  float z = sqrt(max(0.0, 1.0 - dot(q,q)));
  float key = dot(vec3(q,z), vec3(-0.48,0.61,0.63));
  float lightSide = smoothstep(-0.55,0.66,key);
  vec3 shell = mix(c1, c0, 0.25 + 0.75 * lightSide);
  vec2 grid = (q + vec2(p_turn,0.0)) * vec2(3.3,4.2);
  vec2 cell = floor(grid);
  float h = hash21(cell + 3.7);
  vec2 spot = fract(grid) - 0.31 - 0.37 * vec2(hash21(cell + 8.3), hash21(cell + 1.7));
  float fleck = fillw((length(spot) - 0.12 - h * 0.13) * 0.24,0.07) * step(0.73,h);
  shell = mix(shell, c2, 0.87 * fleck);
  float shine = length((q - vec2(-0.32,0.48)) * vec2(1.4,0.78)) - 0.15;
  shell = mix(shell, c0, fillw(shine,0.12));
  return vec4(inked(shell,d),fillw(d,0.28));
}`,
});
