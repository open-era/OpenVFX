import { defineShape } from '../core/index.ts';

export const jarSheen = defineShape({
  name: 'rustling-bills-jar-sheen',
  about: 'Glass reflections: a tall curved highlight, a thin companion streak, a low bounce gleam and a slow diagonal sheen clipped to the jar.',
  params: { shine: 0.8, sweep: 0 },
  glsl: `float jarHalf(float z) {
  float r = 0.43;
  r = mix(r, 0.305, smoothstep(0.63, 0.92, z));
  r = mix(r, 0.352, smoothstep(0.955, 0.994, z));
  r = mix(0.31, r, smoothstep(0.0, 0.095, z));
  return r;
}
vec4 shape(vec2 uv) {
  float z = uv.y * 0.56 + 0.52;
  float ax = abs(uv.x) * 0.46;
  float dEdge = ax - jarHalf(z);
  float mask = fillw(dEdge + 0.002, 0.16) * step(-0.02, z) * (1.0 - step(0.992, z));
  float sw = clamp(p_shine, 0.0, 1.6);
  float wf = 0.45 + 0.65 * sw;
  float xc1 = -0.60 + 0.055 * sin(z * 2.6 + 0.4);
  float w1 = 0.052 * wf * smoothstep(0.04, 0.16, z) * (1.0 - smoothstep(0.74, 0.90, z));
  float d1 = abs(uv.x - xc1) - w1;
  float xc2 = 0.44 - 0.045 * sin(z * 2.2);
  float w2 = 0.024 * wf * smoothstep(0.10, 0.22, z) * (1.0 - smoothstep(0.66, 0.84, z));
  float d2 = abs(uv.x - xc2) - w2;
  float d3 = length(vec2((uv.x - 0.60) * 0.48, z - 0.14)) - 0.15 * wf * smoothstep(0.02, 0.09, z);
  float f = fract(uv.x * 0.55 + z * 0.85 - p_sweep);
  float band = smoothstep(0.02, 0.18, f) * (1.0 - smoothstep(0.18, 0.44, f));
  float k1 = fillw(d1, 0.14);
  float k2 = fillw(d2, 0.12);
  float k3 = fillw(d3, 0.16);
  float softTheme = step(0.2, EDGE);
  float flatCov = clamp(max(max(k1, k2), k3 * (0.7 + 0.3 * step(0.45, sw))), 0.0, 1.0);
  float softCov = clamp((k1 * 0.9 + k2 * 0.55 + k3 * 0.5 + band * 0.32) * sw, 0.0, 1.0);
  float a = mask * mix(flatCov, softCov, softTheme);
  vec3 col = mix(mix(c2, c0, clamp(k1 + k2, 0.0, 1.0)), c1, clamp(k3 + band * (0.45 + 0.25 * softTheme), 0.0, 1.0));
  return vec4(col, a);
}`,
});
