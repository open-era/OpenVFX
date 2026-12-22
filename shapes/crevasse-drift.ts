import { defineShape } from '../core/define.ts';

/** A low ragged drift of blown snow lying on the floor, weathered into wind-combed ridges. */
export const snowDrift = defineShape({
  name: 'snow-drift',
  about: 'A low ragged drift of blown snow on the floor with wind-combed ridges; c0 shaded snow, c1 lit snow, c2 ridge crest.',
  params: { cover: 0.42, ridge: 0.5, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv * vec2(1.05, 0.9));
  float oval = (r - 0.78) * 1.6;
  float n = fbm(uv * vec2(4.6, 3.1) + vec2(p_phase * 3.1, SEED * 4.3));
  float comb = fbm(vec2(uv.x * 1.7 + p_phase * 2.2, uv.y * 5.4 - p_phase * 1.4) + 5.3);
  float h = n * 0.72 + comb * (0.34 + 0.3 * p_ridge);
  float thr = 0.78 - p_cover * 0.55;
  float bank = (thr - h) * 3.2;
  float d = max(oval, bank);
  float edge = (1.0 - smoothstep(0.74, 0.94, abs(uv.x))) * (1.0 - smoothstep(0.74, 0.94, abs(uv.y)));
  float cov = fillw(d, 0.24) * edge;
  float glowA = EDGE * 0.42 * halo(max(d, 0.0), 0.17) * edge;
  float lit = clamp((h - thr) * 2.2 + 0.25, 0.0, 1.0);
  float crest = smoothstep(0.68, 0.94, lit);
  vec3 rgb = mix(c0, c1, lit);
  rgb = mix(rgb, c2, crest * 0.32);
  rgb = inked(rgb, d);
  float a = max(cov, glowA);
  return vec4(mix(c1, rgb, clamp(cov / max(a, 0.0001), 0.0, 1.0)), a);
}`,
});
