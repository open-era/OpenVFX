import { defineShape } from '../core/define.ts';

export const underglowFloor = defineShape({
  name: 'underglow-floor',
  about: 'Scalloped pools of failing lamp light on the floor under a conveyor, with moving tread shadows.',
  params: { banks: 5, drop: 0.52, flicker: 0.75, phase: 0, power: 1, travel: 6, flat: 0 },
  glsl: `vec4 shape(vec2 uv) {
    float w = 1.60 / p_banks;
    float cell = (uv.x + 0.8) / w;
    float i = clamp(floor(cell), 0.0, p_banks - 1.0);
    float x = (cell - i - 0.5) * 2.0;
    float a = 6.2831853 * (U + p_phase + i * 0.213);
    float sag = smoothstep(0.24, 0.96, sin(2.0*a + 0.65*sin(3.0*a + i)));
    float cut = smoothstep(0.68, 0.98, cos(5.0*a + i));
    float power = max(0.0, (1.0 - p_flicker * max(sag, cut * 0.72)) * p_power);
    float drop = max(p_drop, 0.08);
    // Pool per bank: across the cell (x) and out along the floor toward the viewer (uv.y negative).
    vec2 q = vec2(x / 0.92, (uv.y - 0.05 * drop) / (0.85 * drop));
    float r = length(q);
    float amount = 0.50 + 0.50 * sqrt(power);
    float lit = 0.22 + 0.78 * sqrt(power);
    // Moving tread shadow bands slide along the pool in step with the belt.
    float travel = U * p_travel + p_phase;
    float band = abs(fract((uv.x - 0.45 * uv.y) * 7.0 - travel) - 0.5);
    float stripe = fillw(band - 0.30, 0.10);
    float pool = halo(r / amount, 1.25) * lit;
    float core = halo(r / (0.50 * amount), 1.0) * lit;
    float wash = halo(length(vec2(uv.x * 0.55, uv.y / (1.15 * drop))), 1.25) * 0.20 * lit;
    float opacity = max(max(pool, core * 0.85), wash) * (1.0 - 0.16 * stripe);
    vec3 rgb = mix(c0, c1, smoothstep(0.05, 0.80, r));
    rgb = mix(rgb, c2, core * 0.65);
    if (p_flat > 0.5) {
      float rad = 0.90 * (0.38 + 0.62 * sqrt(power));
      float disc = fillw(r - rad, 0.06);
      float hot = fillw(r - 0.48 * rad, 0.06);
      opacity = disc * fillw(0.02 - power, 0.02);
      rgb = mix(c1, mix(c0, c2, 0.55), hot);
    }
    return vec4(rgb, clamp(opacity, 0.0, 1.0));
  }`,
});
