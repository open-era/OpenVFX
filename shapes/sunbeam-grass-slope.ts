import { defineShape } from '../core/define.ts';

// A pool of sunlight lying on the grass, broken up by wavering grass-blade shadows.
export const dapple = defineShape({
  name: 'sun-dapple',
  about: 'A sunlit patch on the ground with wavering grass-blade shadow across it.',
  params: { shadow: 0.75, scale: 2.6, drift: 0.85 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float n0 = fbm(uv * 1.65 + vec2(PLAY * 9.0, PLAY * 4.0));
  float n1 = vnoise(uv * 3.7 + vec2(4.3, PLAY * 12.0));
  float edge = 0.68 + 0.16 * (n0 - 0.5) + 0.06 * (n1 - 0.5);
  float d = r - edge;
  float cover = fill(d);
  float glow = EDGE * 0.42 * halo(max(d, 0.0), 0.2);
  vec2 q = rot2(0.62) * uv;
  float sway = vnoise(vec2(q.x * 0.9 + 0.42 * p_drift * T + PLAY * 6.0, q.y * 0.75 - 0.28 * p_drift * T));
  float band = 0.5 + 0.5 * sin(q.x * p_scale * 2.1 + q.y * p_scale * 0.8 + sway * 4.4 + p_drift * 2.1 * T);
  float leaf = fbm(q * p_scale * 0.58 + vec2(-0.35 * p_drift * T, 0.24 * p_drift * T + PLAY * 5.0));
  float lit = mix(0.6, clamp(0.78 * band + 0.6 * leaf - 0.12, 0.0, 1.0), p_shadow);
  float pool = 1.0 - smoothstep(0.15, 0.96, r);
  float light = clamp(lit * (0.5 + 0.5 * pool) + 0.18 * pool, 0.0, 1.0);
  float hot = smoothstep(0.45, 0.92, light);
  vec3 shade = mix(c2, c0, 0.22 + 0.55 * light);
  vec3 col = mix(shade, mix(c0, c1, hot), smoothstep(0.22, 0.55, light));
  return vec4(col, max(cover, glow));
}`,
});
