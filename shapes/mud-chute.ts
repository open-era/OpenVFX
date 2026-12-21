import { defineShape } from '../core/index.ts';

/** A lumpy lobe of thick mud sliding down a chute, with rolling folds and a pale froth lip along its upper edge. */
export const mudSnout = defineShape({
  name: 'mud-snout',
  about: 'A lumpy, streaked lobe of thick mud with a pale froth lip along its upper rim.',
  params: { radius: 0.76, wave: 0, foam: 0.6, churn: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float ang = atan(uv.y, uv.x);
  float rr = length(uv * vec2(0.91, 1.27));
  float lump = 0.5 + 0.5 * sin(ang * 2.0 + p_wave + 0.8 * vnoise(vec2(ang * 1.7, T * 1.3 + p_wave)));
  float edge = p_radius * (0.80 + 0.15 * lump + 0.05 * sin(ang * 3.0 + T * 5.0 + p_wave));
  float d = rr - edge;
  float fold = vnoise(vec2(uv.x * 1.9 - T * 1.3, uv.y * 3.1 + p_wave));
  float streak = 0.5 + 0.5 * sin((uv.y * 3.6 + fold * 1.8) * 3.2 - T * 6.5 * p_churn);
  vec3 body = mix(c1, c0, clamp(0.30 + 0.70 * streak, 0.0, 1.0));
  float lip = smoothstep(0.34, 0.82, uv.y + 0.18 * sin(uv.x * 5.0 - T * 4.0 + p_wave));
  body = mix(body, c2, p_foam * lip * (0.5 + 0.5 * fold));
  return vec4(inked(body, d), fill(d));
}`,
});
