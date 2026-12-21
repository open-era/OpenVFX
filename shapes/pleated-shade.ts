import { defineShape } from '../core/define.ts';

/** A pleated shade seen just above its lower binding. Heat spreads up the lining. */
export const pleatedShade = defineShape({
  name: 'pleated-shade',
  about: 'Tapered fabric lamp shade with folded panels, piping and a rolled top rim.',
  params: { heat: 0, neck: 0.48, folds: 12 },
  glsl: `vec4 shape(vec2 uv) {
  float t = clamp((uv.y + 0.75) / 1.5, 0.0, 1.0);
  float w = mix(0.91, p_neck, t);
  float x = clamp(uv.x / w, -1.0, 1.0);
  float arc = sqrt(max(0.0, 1.0 - x*x));
  float top = uv.y - 0.75 - 0.095 * arc;
  float hem = -0.75 - 0.13 * arc - uv.y;
  float d = max(abs(uv.x) - w, max(top, hem));
  float fold = fract((asin(x) / 3.141593 + 0.5) * p_folds);
  float pleat = 1.0 - abs(2.0 * fold - 1.0);
  float lit = p_heat * (0.4 + 0.6 * arc) * (1.0 - 0.42 * t);
  vec3 fabric = mix(c1, c0, 0.14 + 0.25 * pleat + 0.58 * lit);
  vec3 lining = mix(fabric, c2, smoothstep(0.14, 0.87, lit) * (0.57 + 0.43 * pleat));
  float roll = uv.y - 0.72 + 0.095 * arc;
  vec3 trim = mix(c1, c0, 0.16 + 0.48 * arc);
  trim = mix(trim, c2, p_heat * smoothstep(0.015, 0.069, roll) * arc);
  float edge = max(hem + 0.105, roll);
  vec3 cloth = mix(lining, trim, smoothstep(-0.018, 0.018, edge));
  return vec4(inked(cloth, d), fill(d));
}`,
});
