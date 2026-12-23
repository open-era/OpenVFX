// Shapes for light.sunbeam-warms-butter: the golden floor patch the sunbeam throws and the glossy pool of
// melted butter spreading in the dish.
import { defineShape } from '../core/define.ts';

/** The warm halo around the butter: a soft radial glow in light themes, a crisp warm disc in flat ones. */
export const warmHalo = defineShape({
  name: 'sunbeam-warm-halo',
  about: 'A warm halo of light, soft-edged in light themes and a crisp disc in flat ones.',
  params: { radius: 1, power: 2 },
  glsl: `vec4 shape(vec2 uv) {
  float soft = step(0.2, EDGE);
  float r = length(uv);
  float x = clamp(1.0 - r / max(p_radius, 0.05), 0.0, 1.0);
  float glowA = pow(x, p_power);
  vec3 col = mix(c0, c1, x * x);
  float disc = fillw(r - p_radius * 0.86, 0.5);
  vec3 flatCol = mix(c0, c1, (1.0 - smoothstep(0.1, 0.95, r)));
  return vec4(mix(flatCol, col, soft), mix(disc, glowA, soft));
}`,
});

/** The sunlit patch the shaft throws on the floor around the dish: soft in light themes, a crisp lit disc in flat ones. */
export const warmPatch = defineShape({
  name: 'sunbeam-warm-patch',
  about: 'A warm pool of sunlight on the floor with a soft dappled edge and a brighter ring around the dish.',
  params: { reach: 0.9, dapple: 0.55 },
  glsl: `vec4 shape(vec2 uv) {
  float soft = step(0.2, EDGE);
  float r = length(uv);
  float a = atan(uv.y, uv.x + 0.0001);
  float wob = mix(0.03, 0.09, soft) * p_dapple;
  float edge = p_reach * (0.93 + wob * sin(5.0 * a + PLAY * 6.2831853) + 0.04 * sin(9.0 * a - 1.1));
  float d = r - edge;
  float m = clamp(1.0 - r / max(edge, 0.02), 0.0, 1.0);
  float grain = 0.78 + 0.22 * vnoise(uv * 2.6 + PLAY * 5.0);
  float disc = fillw(d, 0.5);
  float body = pow(m, 1.25) * grain;
  float ring = exp(-pow(abs((r - 0.58 * edge) / 0.3), 2.0));
  float centre = exp(-pow(abs(r / (0.36 * edge)), 2.0));
  vec3 col = mix(c0, c1, clamp(0.5 + 0.5 * smoothstep(0.0, 0.55, m) + 0.2 * ring, 0.0, 1.0));
  col = mix(col, c2, clamp(0.62 * centre + 0.18 * ring, 0.0, 1.0));
  float alpha = mix(disc, disc * clamp(0.62 * body + 0.5 * centre, 0.0, 1.0), soft);
  return vec4(col, clamp(alpha, 0.0, 1.0));
}`,
});

/** The melted butter: a wavy glossy pool spreading out in the dish, with a moving wet rim and bright reflections. */
export const goldPool = defineShape({
  name: 'butter-gold-pool',
  about: 'A wavy pool of melted golden butter with a wet rim and sliding glossy highlights.',
  params: { reach: 0.86, ripple: 0.1, gloss: 0.7, melt: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  float a = atan(q.y, q.x + 0.0001);
  float wave = 0.5 * sin(5.0 * a + PLAY * 6.2831853) + 0.32 * sin(8.0 * a - 1.3 * p_melt) + 0.24 * cos(3.0 * a + 0.9);
  float d = length(q) - p_reach * (1.0 + wave * p_ripple);
  float rim = smoothstep(-0.08, -0.005, d);
  float glint = smoothstep(0.45, 0.95, sin(3.0 * a + 2.4 * p_melt + PLAY * 5.0) + 0.32 * cos(9.0 * a));
  float shine = glint * stroke(d + 0.09, 0.045) + 0.62 * stroke(d + 0.17, 0.03) * smoothstep(0.42, 0.86, cos(a * 4.0 - 1.1));
  vec3 wet = mix(c0, c1, clamp(0.06 + 0.5 * rim + 0.1 * smoothstep(-0.8, -0.1, q.y), 0.0, 1.0));
  wet = mix(wet, c2, clamp(p_gloss * shine, 0.0, 1.0) * 0.85);
  return vec4(inked(wet, d * 1.8), fillw(d, 0.2));
}`,
});
