import { defineShape } from '../core/define.ts';

export const rakingPool = defineShape({
  name: 'raking-pool',
  about: 'A grazing pool of light with a softer far lip and stationary brushed grain.',
  params: { offset: 0, span: 1, depth: 1, grain: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 floorPoint = vec2(uv.x * p_span + p_offset, uv.y * p_depth);
  float r = length(uv);
  float d = r - 0.80;
  float tooth = vnoise(floorPoint * vec2(14.0, 82.0) + PLAY * 8.0);
  float sheen = 1.0 - smoothstep(0.0, 0.74, length(uv - vec2(0.13, -0.09)));
  float rim = smoothstep(0.56, 0.81, r) * (0.5 - 0.5 * uv.y);
  float grain = p_grain * (tooth - 0.5) * 0.42;
  vec3 base = mix(c1, c0, clamp(0.73 - r * 0.65 + grain * 0.29, 0.0, 1.0));
  vec3 col = mix(base, c2, clamp(0.48 * sheen + 0.68 * rim, 0.0, 1.0));
  float a = fill(d);
  if (EDGE > 0.2) {
    a = (1.0 - smoothstep(0.49, 0.99, r)) * (0.52 + 0.29 * sheen + 0.18 * rim + grain * 0.24);
  }
  return vec4(inked(col, d * 4.0), a);
}`,
});

export const rakingBeam = defineShape({
  name: 'raking-beam',
  about: 'A fan of projected light breaking into narrow rays toward its source.',
  params: { lean: 0, foot: 0.6 },
  glsl: `vec4 shape(vec2 uv) {
  float h = (uv.y + 1.0) * 0.5;
  float x = uv.x - (0.5 - h) * p_lean;
  float w = p_foot * (1.0 - h * 0.91);
  float q = x / max(0.001, w);
  float streak = vnoise(vec2(q * 9.0 + PLAY * 7.0, PLAY));
  float d = abs(x) - w;
  float a = fillw(d, 0.45) * (1.0 - smoothstep(0.02, 0.96, h));
  if (EDGE < 0.2) {
    a = fillw(max(d, h - 0.86 + 0.08 * q), 0.35);
  } else {
    a *= smoothstep(0.0, 0.18, h) * (0.29 + 0.31 * streak + 0.22 * smoothstep(0.78, 1.0, abs(q)));
  }
  return vec4(mix(c0, c1, clamp(streak * 0.43 + h * 0.45, 0.0, 1.0)), a);
}`,
});
