import { defineShape } from '../core/define.ts';

// The throat follows the head until it seals. Only the upstream end recoils.
export const gasThroat = defineShape({
  name: 'gas-throat',
  about: 'A rippling jet with a collapsing waist and a rounded retreating lip.',
  params: { seal: 0, retreat: 0, phase: 0, curl: 0.25, flow: 0, thickness: 1 },
  glsl: `vec4 shape(vec2 uv) {
  uv.y *= 1.25;
  float x = uv.x * 0.64 + 0.5;
  float z = clamp(x, 0.0, 1.0);
  float a = 9.0 * z - p_flow + p_phase;
  float bend = sin(3.14159 * z) * p_curl * (0.72 * sin(a) + 0.28 * sin(a * 1.94));
  vec2 cloud = vec2(6.0 * z - p_flow * 0.42, uv.y * 2.8 + p_phase);
  float n = fbm(cloud) - 0.5;
  float y = uv.y - bend + n * 0.18 * z;
  float waist = 1.0 - smoothstep(0.0, 0.26, abs(x - 0.75));
  float r = (0.21 + 0.27 * z + 0.054 * sin(a * 1.64) + 0.22 * n * z) * p_thickness;
  r *= 1.0 - p_seal * waist;
  float lip = 1.0 - 0.44 * p_retreat - 0.54 * smoothstep(0.55, 1.0, p_retreat) * (1.0 - p_thickness);
  float endD = max(-x, x - lip) * 3.3;
  float cap = min(0.13, r);
  float d = length(vec2(max(0.0, endD + cap), max(0.0, abs(y) - r + cap))) - cap;
  d += min(0.0, max(endD, abs(y) - r) + cap);
  float band = abs(y / max(0.05, r) - 0.22 * sin(a * 1.6) - 0.7 * n);
  vec3 paint = mix(c1, c2, smoothstep(0.38, 0.98, band - 0.24 * y));
  paint = mix(paint, c0, 1.0 - smoothstep(0.08, 0.54, band));
  float body = fillw(d, 0.48);
  float mist = halo(max(d, 0.0), 0.19) * (0.42 + n * 0.3);
  return vec4(inked(paint, d * 1.6), EDGE > 0.2 ? max(body * (0.81 + 0.3 * n), mist) : body);
}`,
});

export const gasBud = defineShape({
  name: 'gas-bud',
  about: 'A billowing packet of gas with a curled bright crest and a thinning wake.',
  params: { phase: 0, roll: 0, fray: 0 },
  glsl: `vec4 shape(vec2 uv) {
  uv *= 1.14;
  vec2 q = rot2(p_roll) * uv;
  float a = atan(q.y, q.x + 0.0001);
  float r = length(q);
  vec2 swirl = rot2(2.5 * r + p_roll) * q;
  float n = fbm(swirl * 3.4 + vec2(p_phase, p_roll)) - 0.5;
  float crest = 0.066 * sin(5.0 * a + p_phase) + 0.046 * cos(3.0 * a - p_phase);
  float d = r - 0.68 - crest - 0.33 * n + p_fray * (0.48 - 0.94 * n);
  float w = 0.5 + 0.37 * swirl.x - 0.52 * uv.y + 1.34 * n;
  vec3 paint = mix(c0, c1, smoothstep(0.12, 0.55, w));
  paint = mix(paint, c2, smoothstep(0.58, 1.0, w));
  float body = fillw(d, 0.67);
  float haze = halo(max(0.0, d), 0.17) * 0.43;
  return vec4(inked(paint, d), EDGE > 0.2 ? max(body * (0.79 + 0.4 * n), haze) : body);
}`,
});

export const gasCollector = defineShape({
  name: 'gas-collector',
  about: 'A fluted receiving pole with a luminous collar at the inlet.',
  params: { charge: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = abs(uv.x);
  float y = abs(uv.y);
  float collar = 1.0 - smoothstep(0.16, 0.2, y);
  float d = max(x - 0.45 - 0.32 * collar, y - 0.93 + 0.13 * x);
  float stripe = 1.0 - smoothstep(0.05, 0.3, abs(uv.x + 0.23));
  vec3 metal = mix(c1, c0, 0.24 + stripe * 0.57);
  vec3 rgb = mix(metal, c2, collar * p_charge);
  return vec4(inked(rgb, d), fillw(d, 0.3));
}`,
});
