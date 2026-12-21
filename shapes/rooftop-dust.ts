import { defineShape } from '../core/define.ts';

/** A run of overlapping barrel tiles, viewed along the slope towards the ridge. */
export const sunTiles = defineShape({
  name: 'sun-tiles',
  about: 'Scalloped tile ends with a segmented ridge cap and a diagonal wash of sun.',
  params: { courses: 4, slope: 0.12, sun: 1, beam: 0.4, reveal: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x - p_slope * uv.y, uv.y);
  float along = (p.x + 0.82) / 1.64;
  float col = along * p_courses * 2.5;
  float across = fract(col);
  float arch = sin(across * 3.141593);
  float row = (p.y + 0.79 + arch * 0.065) * p_courses / 1.42;
  float lip = fract(row);
  float tile = hash21(vec2(floor(col), floor(row)) + PLAY * 7.0);
  float band = 1.0 - smoothstep(0.35 * p_beam, p_beam, abs(p.x + 0.28 * p.y + 0.10));
  float light = (0.36 + 0.64 * band) * p_sun;
  float join = smoothstep(0.0, 0.12, lip) * (1.0 - smoothstep(0.85, 1.0, lip));
  float form = 0.14 + 0.36 * arch + 0.22 * join + tile * 0.18;
  float shine = smoothstep(0.68, 1.0, sin(across * 3.141593 + 0.59));
  vec3 clay = mix(c1, c0, form * form * 0.83) * (0.30 + 0.46 * form);
  clay = mix(clay, c2, light * (0.14 + 0.44 * shine) * join);
  clay *= 0.61 + 0.39 * smoothstep(0.0, 0.11, lip);
  float edge = max(abs(p.x) - 0.82, max(-p.y - 0.79 - arch * 0.065, p.y - 0.68));
  float cap = max(abs(p.x) - 0.85, abs(p.y - 0.715) - 0.12);
  float groove = smoothstep(0.0, 0.09, fract(along * p_courses * 1.6));
  float roundTop = 1.0 - smoothstep(0.0, 0.15, abs(p.y - 0.75));
  vec3 ridge = mix(c1, c2, roundTop * (0.42 + light * 0.53)) * (0.55 + groove * 0.45);
  vec3 paint = mix(clay, ridge, fillw(cap, 0.08));
  float opening = length(vec2(p.x + 0.1 * p.y, 0.72 * p.y)) - (1.21 * p_reveal - 0.025);
  float d = max(min(edge, cap), opening);
  return vec4(inked(paint, d * 2.5), fillw(d, 0.08));
}`,
});
