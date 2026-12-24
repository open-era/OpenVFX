import { defineShape } from '../core/define.ts';

/** A soft billowing puff of vapour that thins and tears apart as age rises from 0 to 1. */
export const vaporPuff = defineShape({
  name: 'vapor-puff',
  about: 'A soft billowing puff of vapour that thins and tears apart as age rises from 0 to 1.',
  params: { age: 0.1, light: 1, relief: 1 },
  glsl: `float puffField(vec2 q) {
  vec2 p = q * 2.35 + vec2(19.0 * SEED, -p_age * 1.5);
  return 0.6 * fbm(p) + 0.4 * vnoise(rot2(0.75) * p + 6.3);
}
vec4 shape(vec2 uv) {
  float a = clamp(p_age, 0.0, 1.0);
  vec2 q = uv * (1.12 - 0.34 * a);
  float n = puffField(q);
  float body = 0.7 - length(q) + (n - 0.46) * 0.86;
  float tear = a * 1.75 - 0.36 - n * 0.82;
  float d = max(-body, tear);
  vec2 l = vec2(cos(p_light), sin(p_light));
  float shade = clamp(0.45 + (n - 0.46) * 1.45 + dot(q, l) * 0.34 * p_relief, 0.0, 1.0);
  float s = 0.07 + EDGE * 0.22;
  vec3 rgb = mix(c0, c1, smoothstep(0.2 - s, 0.2 + s, shade));
  rgb = mix(rgb, c2, smoothstep(0.64 - s, 0.64 + s, shade));
  return vec4(rgb, max(fill(d), EDGE * 0.55 * halo(max(d, 0.0), 0.42)));
}`,
});

/** A rising wispy column of vapour that bends and breaks up as age rises from 0 to 1. */
export const vaporCurl = defineShape({
  name: 'vapor-curl',
  about: 'A rising wispy column of vapour that bends, widens at its foot and tears apart as age rises.',
  params: { age: 0.1, sway: 0.8, width: 0.72 },
  glsl: `vec4 shape(vec2 uv) {
  float a = clamp(p_age, 0.0, 1.0);
  float y = uv.y * 0.5 + 0.5;
  float bend = (fbm(vec2(y * 1.9 + SEED * 29.0, a * 1.7 + SEED * 7.0)) - 0.47) * 0.95 * p_sway;
  float cx = uv.x - bend * (0.3 + 0.7 * y);
  float taper = 0.3 + 0.7 * smoothstep(0.0, 0.32, y) * (1.0 - 0.5 * smoothstep(0.6, 1.0, y));
  float n = fbm(vec2(cx * 2.5 + SEED * 17.0, y * 3.1 - a * 2.4));
  float n2 = vnoise(vec2(cx * 5.0 - SEED * 11.0, y * 6.4 - a * 3.8));
  float w = p_width * taper;
  float body = w * (0.7 + 0.55 * n) - abs(cx) - y * y * 0.16 + (n - 0.47) * 0.42;
  float tear = a * 1.65 - 0.38 - n * 0.82 - n2 * 0.3;
  float d = max(-body, tear);
  float shade = clamp(0.46 + (0.55 - abs(cx) / max(0.02, w)) * 0.5 + (n - 0.47) * 1.35 + (y - 0.5) * 0.3, 0.0, 1.0);
  float s = 0.07 + EDGE * 0.22;
  vec3 rgb = mix(c0, c1, smoothstep(0.2 - s, 0.2 + s, shade));
  rgb = mix(rgb, c2, smoothstep(0.64 - s, 0.64 + s, shade));
  float ends = smoothstep(0.02, 0.12, y) * (1.0 - smoothstep(0.86, 0.99, y));
  return vec4(rgb, max(fillw(d, 0.7) * ends, EDGE * 0.5 * halo(max(d, 0.0), 0.35) * ends));
}`,
});
