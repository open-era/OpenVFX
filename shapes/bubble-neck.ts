import { defineShape } from '../core/define.ts';

/** The two lobes share one film: the inside edges disappear as the neck closes. */
export const bubbleNeck = defineShape({
  name: 'bubble-neck',
  about: 'Two air pockets joined by a rounded neck, with a hollow rim and moving reflections.',
  params: { gap: 1.7, slope: 0.1, waist: 0.62, rim: 0.16, glints: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(3.5, 1.75);
  vec2 offset = vec2(p_gap, p_slope * p_gap);
  vec2 l = q + offset;
  vec2 r = q - offset;
  float a = length(l);
  float b = length(r);
  float join = clamp(0.5 + 0.5 * (b - a) / p_waist, 0.0, 1.0);
  float neck = p_waist * join * (1.0 - join);
  float together = 1.0 - smoothstep(0.0, 1.1, p_gap);
  float radius = 1.0 + together * (0.41 - 0.25 * p_waist);
  float d = mix(b, a, join) - neck - radius;
  vec2 n = mix(r / max(0.001, b), l / max(0.001, a), join);
  float light = dot(n, vec2(-0.6, 0.8));
  float lower = smoothstep(0.1, 0.96, -light);
  float w = max(p_rim * (EDGE > 0.2 ? 1.08 : 1.55) * (0.96 + 0.42 * lower), PIXEL * 2.8);
  if (p_glints > 0.5) {
    float inset = min(0.55, w + 0.19);
    float gleam = max(abs(d + inset) - 0.094, (0.903 - light) * 1.6);
    float pin = length(n - vec2(0.06, 0.998)) - 0.14;
    float speck = max(abs(d + inset) - 0.105, pin);
    float bounce = max(abs(d + w + 0.096) - 0.054, 0.78 + light);
    float shine = min(min(gleam, speck), bounce);
    return vec4(mix(c0, c1, lower), fillw(shine / 2.2, 0.15));
  }
  float edge = max(d, -d - w);
  float band = fillw(edge / 2.2, 0.23);
  float film = EDGE > 0.2 ? fillw(d / 2.2, 0.22) * (0.085 + 0.29 * exp(3.8 * min(d, 0.0))) : 0.0;
  vec3 hue = mix(c1, c0, smoothstep(-0.73, 0.42, n.y + 0.4 * n.x));
  hue = mix(hue, c2, smoothstep(0.48, 0.98, abs(n.x) - 0.32 * n.y));
  return vec4(inked(hue, edge * 0.85), max(band, film));
}`,
});
