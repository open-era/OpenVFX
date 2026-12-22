import { defineShape } from '../core/define.ts';

/** A rising column of billowing steam, top-lit by the flashes above it. */
export const steamPlume = defineShape({
  name: 'griddle-steam-plume',
  about: 'A rising plume of billowing griddle steam, lit from above. Sweep light toward the flash, then raise age from 0 to 1 to tear it apart.',
  params: { age: 0.12, light: 1.57, turbulence: 1, sway: 1 },
  glsl: `float steamLobe(vec2 q, vec2 c, float r, float k) {
  return length((q - c) * vec2(0.88, 1.0)) - r * (0.84 + 0.3 * k);
}
vec4 shape(vec2 uv) {
  float a = clamp(p_age, 0.0, 1.0);
  float drift = sin(T * 1.9 + uv.y * 2.6 + SEED * 21.0) * 0.13 * p_sway * (0.4 + 0.6 * (uv.y + 1.0) * 0.5);
  vec2 q = uv * (1.0 + 0.06 * a);
  q.x -= drift;
  float n = fbm(q * 2.5 + vec2(SEED * 31.0, -a * 1.4));
  float grain = fbm(q * 5.1 + vec2(-SEED * 13.0, -a * 2.3 + T * 0.1));
  float d = steamLobe(q, vec2(0.0, -0.62), 0.34, n);
  d = min(d, steamLobe(q, vec2(-0.3, -0.4), 0.34, grain));
  d = min(d, steamLobe(q, vec2(0.31, -0.38), 0.32, n));
  d = min(d, steamLobe(q, vec2(-0.1, -0.08), 0.4, grain));
  d = min(d, steamLobe(q, vec2(0.27, -0.05), 0.36, n));
  d = min(d, steamLobe(q, vec2(-0.36, 0.04), 0.28, grain));
  d = min(d, steamLobe(q, vec2(0.03, 0.26), 0.36, n));
  d = min(d, steamLobe(q, vec2(-0.26, 0.4), 0.26, grain));
  d = min(d, steamLobe(q, vec2(0.3, 0.42), 0.27, n));
  d = min(d, steamLobe(q, vec2(0.0, 0.56), 0.26, grain));
  d = min(d, steamLobe(q, vec2(-0.2, 0.68), 0.17, n));
  d = min(d, steamLobe(q, vec2(0.19, 0.68), 0.16, grain));
  d += (n - 0.47) * 0.42 * p_turbulence;
  // As age rises the plume tears apart from the crown down.
  float tear = smoothstep(0.32, 1.0, a) * 0.86 - n - 0.26 * max(-d, 0.0);
  d = max(d, tear);
  vec2 l = vec2(cos(p_light), sin(p_light));
  float slope = (n - fbm(q * 2.5 + vec2(SEED * 31.0, -a * 1.4) + l * 0.09)) * 2.6;
  float lit = clamp(0.52 + dot(q, l) * 0.34 + q.y * 0.22 + slope * 0.5 * p_turbulence + (grain - 0.47) * 0.34, 0.0, 1.0);
  float s = 0.06 + EDGE * 0.26;
  // Painted in material order: c0 is the dense shade, c1 the body, c2 the top-lit highlight.
  vec3 rgb = mix(c0, mix(c1, c2, 0.24), smoothstep(0.28 - s, 0.28 + s, lit));
  rgb = mix(rgb, c2, smoothstep(0.72 - s, 0.72 + s, lit));
  float alpha = max(fillw(d, 0.95), EDGE * 0.3 * halo(max(d, 0.0), 0.16));
  return vec4(inked(rgb, d), alpha);
}`,
});
