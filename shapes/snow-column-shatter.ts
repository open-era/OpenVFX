import { defineShape } from '../core/define.ts';

export const litSnowbank = defineShape({
  name: 'lit-snowbank',
  about: 'A scalloped bank of powder with a shaded lip, wind-cut ridges and points of reflected light.',
  params: { crest: 0.4 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv + vec2(PLAY * 4.0, 0.0);
  float drift = vnoise(q * vec2(6.0, 3.0));
  float d = length(uv) - 0.69 - drift * 0.21;
  float lip = length(uv - vec2(0.0, 0.14)) - 0.61 - drift * 0.2;
  float cut = sin(uv.y * 17.0 + drift * 4.0 + uv.x * 3.0);
  float shade = smoothstep(-0.14, 0.02, lip) * 0.75 + 0.19 * smoothstep(0.51, 1.0, cut);
  vec3 snow = mix(c0, c1, shade);
  vec2 cell = q * vec2(32.0, 13.0);
  float grain = hash21(floor(cell));
  float fleck = fillw(length(fract(cell)-0.5) - 0.23, 0.09) * step(0.8, grain);
  snow = mix(snow, c2, max(fleck, p_crest * (1.0 - smoothstep(0.0, 0.68, abs(uv.y)))));
  return vec4(inked(snow, d), fillw(d, 0.25));
}`,
});

export const snowShaft = defineShape({
  name: 'snow-shaft',
  about: 'A faceted shaft with a bright vertical stripe and split ends for flat hosts.',
  params: { split: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float edge = max(abs(uv.x) - 0.73, abs(uv.y) - 0.94 + abs(uv.x) * 0.1);
  float seam = abs(fract(uv.y * 2.1 + uv.x * 0.27 + PLAY) - 0.5);
  float d = max(edge, p_split * 0.51 - seam);
  vec3 wall = mix(c0, c1, smoothstep(0.2, 0.65, uv.x));
  wall = mix(wall, c2, 1.0 - smoothstep(0.09, 0.25, abs(uv.x + 0.22)));
  return vec4(inked(wall, d), fillw(d, 0.22));
}`,
});
