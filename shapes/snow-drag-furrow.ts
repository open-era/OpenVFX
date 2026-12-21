import { defineShape } from '../core/define.ts';

// A small heap of pushed snow riding the leading edge of the drag: fuller at the nose (+x),
// lumpy along its outline and lit across its crest.
export const furrowMound = defineShape({
  name: 'snow-drag-furrow-mound',
  about: 'A lumpy heap of pushed snow lit across its crest, riding the leading edge of a drag.',
  params: { turn: 0, crest: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  float grain = vnoise(7.5 * q + PLAY * 13.0 + p_turn) - 0.5;
  float bend = 0.05 * sin(q.y * 5.5 + p_turn * 2.0);
  vec2 c = q - vec2(0.08 + bend, 0.0);
  float d = length(c * vec2(0.86, 1.12)) - 0.52 + grain * 0.07;
  float lit = smoothstep(-0.5, 0.42, q.x * 0.82 - q.y * 0.38 + grain * 0.6);
  vec3 snow = mix(c1, c0, lit);
  float crest = fillw(abs(d + 0.15) - 0.055, 0.08) * p_crest;
  snow = mix(snow, c2, crest);
  return vec4(inked(snow, d), fill(d));
}`,
});
