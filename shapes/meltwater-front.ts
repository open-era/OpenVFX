import { defineShape } from '../core/define.ts';

// Both passes share a shoreline. Sampling noise on the unit circle keeps the seam closed.
export const meltwaterFront = defineShape({
  name: 'meltwater-front',
  about: 'A sloping sheet of water with a torn inner wake and a curling lip of foam.',
  params: { radius: 0.7, width: 0.18, chop: 1, lip: 0, phase: 0, drain: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  vec2 n = uv / max(0.001, r);
  vec2 q = n * 4.2 + vec2(p_phase, 1.4 * U);
  float swell = vnoise(q);
  float curl = vnoise(3.2 * q + 2.3 * U);
  float spray = vnoise(7.7 * q - 3.0 * U);
  float w = max(0.001, p_width);
  float edge = p_radius + p_chop * (0.082 * (swell - 0.5) + 0.035 * (curl - 0.5) + 0.014 * (spray - 0.5));
  float inset = edge - r;
  float slope = inset / w;
  float rough = 0.52 * swell + 0.30 * curl + 0.18 * spray;
  float cut = p_drain * 1.2 - rough;
  float back = w * (0.46 + 0.74 * rough + 0.30 * curl * curl);
  float d = max(-inset, inset - back);
  vec3 paint = mix(c1, c0, smoothstep(0.0, 0.34, slope));
  float ribs = vnoise(q * 2.6 + n * (slope * 3.0 - U * 5.0));
  paint = mix(paint, c2, smoothstep(0.38, 0.98, slope + 0.48 * (ribs - 0.5)));
  if (p_lip > 0.5) {
    float lace = 0.38 * spray + 0.62 * curl;
    float tip = 0.035 + 0.45 * lace * lace;
    float toe = -0.055 - 0.28 * spray * spray;
    d = max(w * toe - inset, inset - w * tip);
    float holes = vnoise(q * 6.6 + n * (slope * 5.0 + 3.0 * U));
    d = max(d, w * (holes - 0.80 + 0.30 * slope));
    float eddy = abs(inset - w * (0.28 + 0.42 * curl)) - w * (0.03 + 0.05 * ribs);
    d = min(d, max(eddy, w * (0.50 - ribs + 0.16 * spray)));
    paint = mix(c0, c1, smoothstep(0.04, 0.38, slope + 0.12 * (holes - 0.5)) * 0.48);
    cut += 0.08 * (0.5 - spray);
  }
  d = max(d, cut * 0.22);
  float a = fillw(d, 0.09);
  return vec4(inked(paint, d * 4.0), a);
}`,
});
