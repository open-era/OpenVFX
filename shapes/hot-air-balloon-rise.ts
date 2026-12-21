import { defineShape } from '../core/define.ts';

export const flightSilk = defineShape({
  name: 'flight-silk',
  about: 'Bulging fabric gores gathered into a narrow, reinforced throat.',
  params: { panels: 7, turn: 0, heat: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float y = (uv.y - 0.13) / 0.75;
  float lower = smoothstep(0.0, 1.34, -y);
  float w = 0.79 * sqrt(max(0.0, 1.0 - pow(max(y, 0.0), 2.0))) * (1.0 - 0.84 * lower);
  float meridian = asin(clamp(uv.x / max(w, 0.012), -1.0, 1.0));
  float panel = (meridian + p_turn) * p_panels / 3.14159 + 0.5;
  float bulge = sin(fract(panel) * 3.14159);
  float crown = length(vec2(uv.x / 0.79, max(0.0, y))) - 1.0;
  float d = max(-uv.y - 0.86, max(crown * 0.75, abs(uv.x) - 0.79 * (1.0 - 0.84 * lower)));
  d += 0.017 * (1.0 - bulge) * (1.0 - lower);
  float hem = uv.y + 0.09 * meridian * meridian;
  vec3 fabric = mix(c0, c1, mod(floor(panel), 2.0));
  float sash = abs(hem + 0.21 + 0.055 * bulge);
  fabric = mix(fabric, c2, fillw(sash - 0.092, 0.12));
  fabric = mix(fabric, c1, 1.0 - smoothstep(-0.77, -0.74, uv.y));
  float light = 0.79 + 0.18 * bulge - 0.2 * uv.x + 0.09 * y;
  fabric *= EDGE > 0.2 ? light : (light < 0.81 ? 0.74 : 1.0);
  float heat = max(0.0, 1.0 - length(vec2(uv.x * 2.5, (uv.y + 0.76) * 2.0)));
  fabric = mix(fabric, c2, heat * p_heat);
  return vec4(inked(fabric, d), fillw(d, 0.24));
}`,
});

export const flightBasket = defineShape({
  name: 'flight-basket',
  about: 'Suspension cables, rolled wicker rim, tapered basket and a flicker over the burner.',
  params: { burn: 0, swing: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * 1.25;
  float x = q.x - p_swing * (0.8 - q.y);
  float a = abs(x);
  float cables = max(abs(a - (0.37 + 0.04 * q.y)) - max(0.071, PIXEL * 0.69), abs(q.y - 0.30) - 0.67);
  float tub = max(a - 0.48 - 0.13 * q.y, abs(q.y + 0.55) - 0.34);
  float lip = max(a - 0.54, abs(q.y + 0.25) - 0.095);
  float fire = length(vec2(x * 1.8, (q.y - 0.16) / (0.42 + p_burn))) - 0.36;
  float d = min(min(tub, lip), min(cables, fire)) / 1.25;
  vec3 rgb = mix(c0, c1, step(0.0, sin(q.y * 24.0 + 0.7 * sin(x * 20.0))) * 0.32);
  if (lip < tub || cables < tub) rgb = c1;
  if (fire < min(cables, lip)) rgb = c2;
  return vec4(inked(rgb, 1.7 * d), fillw(d, 0.16));
}`,
});

export const flightCast = defineShape({
  name: 'flight-cast',
  about: 'Foreshortened silhouette from basket to crown, with a widening penumbra.',
  params: { haze: 0.08 },
  glsl: `vec4 shape(vec2 uv) {
  float a = abs(uv.y);
  float x = uv.x - 0.23;
  float dome = length(vec2(max(x, 0.0), a * 0.82)) - 0.61;
  float neck = max(-uv.x - 0.52, a * 0.82 - 0.61 + 0.5 * smoothstep(0.0, 0.77, -x));
  float basket = max(abs(uv.x + 0.755) - 0.105, a - 0.186);
  float cord = max(abs(uv.x + 0.58) - 0.12, abs(a - 0.117) - 0.04);
  float d = min(max(dome, neck), min(basket, cord));
  float blur = p_haze * (0.35 + 0.65 * smoothstep(-0.7, 0.2, uv.x));
  float rim = smoothstep(-2.0 * blur, 0.04, d);
  vec3 shade = mix(c0, c1, 0.23 + 0.48 * rim);
  float cover = EDGE > 0.2 ? 1.0 - smoothstep(-blur, blur, d) : fill(d);
  return vec4(shade, cover);
}`,
});
