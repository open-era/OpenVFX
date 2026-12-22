import { defineShape } from '../core/define.ts';

/** A rounded tabletop in plan: a plate with a bevelled rim and faint wood grain, laid on the ground. */
export const tickerDesk = defineShape({
  name: 'ticker-desk',
  about: 'A rounded rectangular desktop surface with a bevelled rim and faint wood grain.',
  params: { corner: 0.16, rim: 0.07, grain: 0.34 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv) - (1.0 - p_corner);
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - p_corner;
  float body = fill(d);
  float rimBand = smoothstep(-p_rim - 0.035, -p_rim, d) * (1.0 - smoothstep(-0.045, -0.004, d));
  float wav = sin(uv.x * 4.4 + sin(uv.y * 2.7 + PLAY * 6.283) * 0.85) * 0.5 + 0.5;
  float fine = sin(uv.y * 34.0 + wav * 5.0 + uv.x * 3.0) * 0.5 + 0.5;
  float grain = mix(wav, fine, 0.42);
  vec3 col = mix(c1, c0, 0.32 + p_grain * grain);
  col = mix(col, c2, 0.40 * rimBand);
  return vec4(inked(col, d), body);
}`,
});
