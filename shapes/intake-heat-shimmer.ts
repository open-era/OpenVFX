import { defineShape } from '../core/define.ts';

export const intakeFace = defineShape({
  name: 'intake-face',
  about: 'A bevelled inlet with swept impeller vanes and a recessed hub.',
  params: { turn: 0, blades: 9 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x + 0.00001);
  float blade = fract((a + p_turn + 0.96 * r) * p_blades / 6.2831853);
  float vane = smoothstep(0.15, 0.21, blade) * (1.0 - smoothstep(0.62, 0.72, blade));
  vec3 interior = mix(c1 * 0.28, c0, vane * (1.08 - 0.64 * r));
  interior = mix(interior, c2, vane * smoothstep(0.4, 0.62, blade) * 0.94);
  interior = mix(interior, c1 * 0.36, smoothstep(0.61, 0.73, r));
  vec3 lip = mix(c0, c2, 0.5 + 0.5 * sin(a * 2.0 + 0.8));
  vec3 col = mix(interior, lip, fillw(0.76 - r, 0.12));
  col = mix(col, c1, fillw(0.86 - r, 0.06));
  col = mix(col, c0, fillw(r - 0.23, 0.18));
  col = mix(col, c2, fillw(length(uv - vec2(-0.045, 0.055)) - 0.123, 0.1));
  return vec4(inked(col, r - 0.92), fillw(r - 0.92, 0.12));
}`,
});

export const intakeRefraction = defineShape({
  name: 'intake-refraction',
  about: 'A train of irregular refractive fronts accelerates toward the inlet.',
  warp: true, taps: 3,
  params: { reach: 2, mouth: 0.5, phase: 0, heat: 0.1, waves: 4 },
  glsl: `vec2 warp(vec2 uv) {
  vec2 q = (uv - ANCHOR) * vec2(ASPECT, 1.0) / max(UNIT, 0.00001);
  float r = length(q);
  vec2 n = q / max(r, 0.0001);
  float t = (r - p_mouth) / max(p_reach - p_mouth, 0.001);
  float mask = smoothstep(-0.1, 0.12, t) * (1.0 - smoothstep(0.68, 1.0, t));
  float air = vnoise(q * 5.0 + n * p_phase * 2.4 + PLAY * 17.0) - 0.5;
  float front = (sqrt(0.36 + 1.6 * max(0.0, 1.0 - t)) - 0.6) / 0.8;
  float wave = sin(6.2831853 * (p_phase - front * p_waves) + air * 2.8);
  return (n * wave + vec2(-n.y, n.x) * air) * mask * p_heat * UNIT * 0.5;
}`,
});
