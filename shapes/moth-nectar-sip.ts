import { defineShape } from '../core/define.ts';

/** A swept forewing with a scalloped hem, a pair of crosslines and a ringed eyespot. */
export const sipWing = defineShape({
  name: 'nectar-sip-wing',
  about: 'Patterned moth wing running from the lower right root to the upper left apex.',
  params: { spot: 0.22 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 wing = uv * 1.24;
  float t = (wing.y - wing.x) * 0.58;
  float h = (wing.y + wing.x) * 0.5;
  float arch = max(0.0, 1.0 - t*t);
  float rib = h - 0.098 * arch;
  float w = 0.37 * pow(arch, 0.69) * (1.0 + 0.47*t);
  float hem = 0.026 * (1.0 + cos(27.0*t)) * smoothstep(0.0, 0.2, -rib);
  float d = max(abs(rib) - w + hem, abs(t) - 1.0);
  float band = t - 0.24*sin(5.0*h + 0.7) - 0.10*sin(12.0*h);
  vec3 col = mix(c1, c0, smoothstep(-0.78, 0.38, t));
  col = mix(col, c1, fillw(abs(band - 0.36) - 0.084, 0.14));
  col = mix(col, c2, fillw(abs(band - 0.20) - 0.027, 0.08));
  col = mix(col, c1, smoothstep(-0.11, -0.08, d));
  float eye = length(vec2(t - p_spot, 1.32*(rib - 0.07)));
  col = mix(col, c1, fillw(eye - 0.196, 0.3));
  col = mix(col, c2, fillw(abs(eye - 0.126) - 0.042, 0.1));
  col = mix(col, c2, fillw(length(vec2(t - p_spot - 0.03, rib - 0.09)) - 0.038, 0.1));
  return vec4(inked(col, d * 1.6), fillw(d, 0.35));
}`,
});

/** Polar folds share a single centre, so changing the petal count never opens seams. */
export const sipBloom = defineShape({
  name: 'nectar-sip-bloom',
  about: 'A notched corolla with nectar guides and a deep throat.',
  params: { petals: 6 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x + 0.00001) * p_petals + 0.45*r;
  float fold = cos(a);
  float edge = 0.56 + 0.39*pow(max(0.0, 0.5 + 0.5*fold), 0.33) - 0.055*pow(max(0.0, fold), 12.0);
  float d = r - edge;
  vec3 col = mix(c1, c0, smoothstep(0.2, 0.9, r + 0.08 * fold));
  col = mix(col, c2, 0.6 * smoothstep(0.82, 1.0, fold) * (1.0 - smoothstep(0.42, 0.72, r)));
  col = mix(col, c2, 0.52 * smoothstep(-0.085, -0.025, d));
  col = mix(col, c2, fillw(r - 0.29 - 0.035*cos(a*2.0), 0.18));
  col = mix(col, c1, fillw(r - 0.205, 0.2));
  return vec4(inked(col, d), fillw(d, 0.45));
}`,
});
