import { defineShape } from '../core/define.ts';

// Dorsal view: the soft shield flares out behind a narrow saddle.
export const platypusBill = defineShape({
  name: 'platypus-bill',
  about: 'A flared bill with a scooped shield, twin nostril slots and a rounded lip.',
  params: { trace: 0, rim: 0.13 },
  glsl: `vec4 shape(vec2 uv) {
    float x = uv.x;
    float y = abs(uv.y);
    float shield = 1.0 - smoothstep(-0.82, -0.4, x);
    float w = 0.49 + 0.32 * smoothstep(-0.5, 0.34, x) + 0.38 * shield;
    float front = length(vec2(1.45 * max(0.0, x - 0.35), y)) - w;
    float back = -0.57 - x - 0.32 * smoothstep(0.05, 0.85, y);
    float d = max(front, back) + 0.34 * max(0.0, 0.18 - abs(front - back));
    float lip = fillw(d + p_rim, 0.28);
    vec3 paint = mix(c1, c0, lip);
    float bevel = fillw(d + 0.052, 0.18) - fillw(d + p_rim + 0.045, 0.18);
    paint = mix(paint, c2, bevel * smoothstep(-0.2, 0.48, uv.y + 0.36 * x));
    float ridge = abs(uv.y - 0.31 * w) - 0.065;
    paint = mix(paint, c2, fillw(max(ridge, abs(x + 0.11) - 0.37), 0.16) * 0.68);
    vec2 nose = vec2(x - 0.48, y - 0.31);
    float slot = length(vec2(nose.x * 0.68, nose.y + 0.26 * nose.x)) - 0.093;
    paint = mix(paint, c2, fillw(slot - 0.052, 0.14));
    paint = mix(paint, c1, fillw(slot, 0.12));
    if (p_trace > 0.0) {
      d = max(d, -d - p_trace);
      paint = mix(c0, c1, smoothstep(-0.68, 0.12, x));
    } else {
      d = max(d, -slot - 0.034);
    }
    return vec4(inked(paint, d * 1.55), fillw(d, 0.48));
  }`,
});
