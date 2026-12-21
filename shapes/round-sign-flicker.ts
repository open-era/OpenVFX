import { defineShape } from '../core/define.ts';

export const signCase = defineShape({
  name: 'round-sign-case',
  about: 'Bevelled round enclosure with a recessed, lightly ribbed enamel face.',
  params: { rim: 0.14, power: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = r - 0.94;
  float lip = 0.94 - p_rim;
  float key = clamp(0.5 + 0.45 * (uv.y - uv.x), 0.0, 1.0);
  vec3 metal = mix(c2, c1, key) * (0.65 + 0.35 * key);
  metal = mix(metal, c2, fillw(abs(r - 0.915) - 0.011, 0.025));
  float ribs = 0.5 + 0.5 * cos(uv.y * 98.0);
  vec3 face = c0 * (0.45 + 0.18 * key + 0.04 * ribs);
  face += c1 * (0.14 + p_power * 0.09 * max(0.0, 1.0 - r / lip));
  vec3 paint = mix(metal, face, fillw(r - lip, 0.075));
  paint *= 1.0 - 0.65 * fillw(abs(r - lip) - 0.016, 0.04);
  return vec4(inked(paint, d), fillw(d, 0.12));
}`,
});

export const signMarquee = defineShape({
  name: 'round-sign-marquee',
  about: 'Circular row of inset bulbs with a travelling pair of bright banks.',
  params: { rim: 0.14, lamps: 18, phase: 0, power: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x + 0.00001);
  float stepAngle = 6.2831853 / p_lamps;
  float socket = floor(a / stepAngle + 0.5) * stepAngle;
  vec2 center = (0.917 - 0.5 * p_rim) * vec2(cos(socket), sin(socket));
  float d = length(uv - center) - p_rim * 0.265;
  float charge = pow(0.5 + 0.5 * cos(2.0 * socket - p_phase), 3.0) * p_power;
  vec3 lamp = mix(c0, c1, charge);
  lamp = mix(lamp, c2, fillw(d + 0.13 * p_rim, 0.028) * (0.3 + 0.7 * charge));
  float bulb = fillw(d, 0.05);
  float haze = EDGE * 0.5 * charge * halo(max(0.0, d), 0.068);
  return vec4(lamp, max(bulb, haze));
}`,
});

export const signTube = defineShape({
  name: 'round-sign-tube',
  about: 'A bent check tube or crossed pair of tubes with a bright filament and a soft skirt.',
  params: { cross: 0, weight: 0.14, power: 1 },
  glsl: `float tubeDistance(vec2 q, vec2 a, vec2 b) {
  vec2 arm = b - a;
  return length(q - a - arm * clamp(dot(q - a, arm) / dot(arm, arm), 0.0, 1.0));
}
vec4 shape(vec2 uv) {
  vec2 a = mix(vec2(-0.68, 0.04), vec2(-0.5, 0.5), p_cross);
  vec2 b = mix(vec2(-0.19, -0.46), vec2(0.5, -0.5), p_cross);
  vec2 c = mix(vec2(-0.19, -0.46), vec2(-0.5, -0.5), p_cross);
  vec2 e = mix(vec2(0.64, 0.5), vec2(0.5, 0.5), p_cross);
  float line = min(tubeDistance(uv, a, b), tubeDistance(uv, c, e));
  float d = line - p_weight;
  float filament = fillw(line - p_weight * 0.47, 0.065);
  vec3 glass = mix(c0, max(c0, c1), filament * p_power * 0.85);
  vec3 lit = mix(c2 * 0.30, glass, p_power);
  float bloom = EDGE * 0.65 * p_power * halo(max(d, 0.0), p_weight * 1.15);
  return vec4(inked(lit, d * 2.5), max(fillw(d, 0.12), bloom));
}`,
});
