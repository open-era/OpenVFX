// Upright steam column: narrow at the source, billowing wider as it climbs toward a ceiling.
import { defineShape } from '../core/define.ts';

/**
 * A rising column of vapour that leans and curls as `flow` advances.
 * c0 is the pale heart, c1 the steaming body, c2 the shaded edges and upper haze.
 * Softens to zero at both ends of `h` so it meets the source and the ceiling without a hard cut.
 */
export const ceilingPlume = defineShape({
  name: 'steam-ceiling-plume',
  about: 'An upright column of steam climbing from its source and widening as it reaches a ceiling.',
  params: { flow: 0, billow: 1, density: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float flow = p_flow;
  float billow = p_billow;
  float h = clamp(uv.y * 0.5 + 0.5, 0.0, 1.0);
  float width = mix(0.34, 0.74, pow(h, 0.62)) * (0.88 + 0.12 * billow);
  vec2 q = vec2(uv.x / max(width, 0.06), h * 2.1 - flow * 1.6);
  float n = fbm(q * 1.9 + vec2(SEED * 11.0, 0.0));
  float n2 = vnoise(rot2(0.7) * q * 3.6 + vec2(SEED * 5.0, flow * 1.1));
  float side = 1.0 - abs(uv.x) / max(width, 0.06);
  float d = 0.42 - side * 1.05 - (n - 0.5) * (0.7 + 0.45 * billow) - (n2 - 0.5) * 0.28;
  d *= smoothstep(0.0, 0.12, h) * (1.0 - smoothstep(0.84, 1.0, h)) * p_density;
  float light = clamp(0.44 + side * 0.34 + (n - 0.5) * 0.95 + (1.0 - h) * 0.22, 0.0, 1.0);
  vec3 rgb = mix(c2, mix(c1, c0, 0.22), smoothstep(0.26, 0.62, light));
  rgb = mix(rgb, c0, smoothstep(0.72, 0.96, light));
  return vec4(inked(rgb, d), fillw(d, 0.94));
}`,
});

/**
 * A broad ragged bank of vapour hanging under a ceiling and billowing outward along it.
 * `flow` shifts the rolling lumps periodically; `billow` deepens the hanging underside.
 */
export const ceilingSpread = defineShape({
  name: 'steam-ceiling-spread',
  about: 'A wide ragged cloud of vapour spreading along a ceiling and hanging in uneven billows.',
  params: { flow: 0, billow: 1, density: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float flow = p_flow;
  float billow = p_billow;
  vec2 q = vec2(uv.x * 2.0, uv.y * 2.6 - flow * 1.4);
  float n = fbm(q * 1.4 + vec2(SEED * 9.0, 0.0));
  float n2 = vnoise(rot2(0.6) * q * 2.8 + vec2(SEED * 4.0, flow * 1.2));
  float xr = abs(uv.x);
  float span = 0.94 - xr;
  float bottom = -0.28 + (n - 0.5) * (0.75 + 0.45 * billow) - 0.16 * xr * xr;
  float depth = uv.y - bottom;
  float ceiling = 0.9 - uv.y;
  float d = 0.2 - min(min(span * 1.6, depth * 1.2), ceiling * 1.4)
    - (n - 0.5) * 0.3 - (n2 - 0.5) * 0.16;
  d += (1.0 - p_density) * 0.35;
  float light = clamp(0.5 + dot(uv, vec2(-0.35, 0.65)) * 0.5 + (n - 0.5) * 0.9 + (1.0 - uv.y) * 0.1, 0.0, 1.0);
  vec3 rgb = mix(c2, mix(c1, c0, 0.25), smoothstep(0.28, 0.64, light));
  rgb = mix(rgb, c0, smoothstep(0.74, 0.96, light));
  return vec4(inked(rgb, d), fillw(d, 0.94));
}`,
});
