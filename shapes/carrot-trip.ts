import { defineShape } from '../core/define.ts';

/** A lumpy patch of disturbed soil on the ground, darker in the middle with a few crumb specks. */
export const soilSplat = defineShape({
  name: 'soil-splat',
  about: 'An irregular splat of disturbed soil with a soft rim and small crumb specks.',
  params: { radius: 0.82, rough: 0.22 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x);
  float lobe = 1.0 + 0.16 * sin(a * 3.0 + 1.7) + 0.07 * sin(a * 7.0 - 0.6);
  float edge = r - p_radius * p_rough * 4.4 * lobe;
  float n = vnoise(uv * 4.6 + 3.1);
  float d = edge + 0.07 * (n - 0.5);
  float body = smoothstep(0.0, 0.55, r / max(p_radius, 0.001));
  vec3 col = mix(c1, c0, body);
  col = mix(col, c2, 0.55 * fillw(r - p_radius * 0.34 + 0.1 * n, 0.2));
  float specks = max(fillw(length(uv - vec2(-0.32, 0.18)) - 0.07, 0.06),
                     fillw(length(uv - vec2(0.28, -0.24)) - 0.055, 0.05));
  col = mix(col, c2, 0.75 * specks);
  return vec4(inked(col, 1.6 * d), fillw(d, 0.22));
}`,
});
