// Shapes for light.dying-battery-blink: the soft glow halo around a blinking battery lamp (`batteryHalo`),
// the bright lamp orb itself (`batteryLamp`) and the round pool of its light on the floor (`batteryPool`).
// Every shape takes a single `level` (0..1) so one blink envelope drives all three, and switches between
// smooth light on soft styles and solid inked discs on flat styles (EDGE < 0.2) so no ghost or checker appears.
import { defineShape } from '../core/define.ts';

/** Radial glow halo behind the lamp: c0 outer halo, c1 mid glow, c2 hot inner band. */
export const batteryHalo = defineShape({
  name: 'battery-halo',
  about: 'Radial glow halo around a blinking lamp: c0 outer halo, c1 mid glow, c2 hot inner band; shrinks and dims with level.',
  params: { level: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float lv = clamp(p_level, 0.0, 1.0);
  if (lv <= 0.012) return vec4(0.0);
  float r = length(uv);
  if (EDGE < 0.2) {
    float rOuter = 0.9 * (0.15 + 0.70 * lv);
    float minR = max(0.05, PIXEL * 1.5);
    if (rOuter < minR) return vec4(0.0);
    float d = r - rOuter;
    float a = fill(d);
    if (a <= 0.001) return vec4(0.0);
    vec3 col = mix(c0, c1, step(r, rOuter * (0.44 + 0.24 * lv)));
    col = mix(col, c2, step(r, rOuter * (0.22 + 0.16 * lv)));
    return vec4(inked(col, d * 1.3), a);
  }
  float reach = 0.95 * (0.46 + 0.48 * lv);
  float x = clamp(1.0 - r / reach, 0.0, 1.0);
  if (x <= 0.001) return vec4(0.0);
  vec3 col = mix(c0, c1, smoothstep(0.05, 0.55, x));
  col = mix(col, c2, smoothstep(0.50, 0.94, x) * 0.78);
  float a = pow(x, 1.8) * (0.50 + 0.42 * lv);
  return vec4(col, clamp(a, 0.0, 0.92));
}`,
});

/** Bright blinking lamp orb: c0 hot centre, c2 mid body, c1 rays and rim. */
export const batteryLamp = defineShape({
  name: 'battery-lamp',
  about: 'Bright orb on a blinking battery lamp: c0 hot centre, c2 mid body, c1 short rays and rim; grows and brightens with level.',
  params: { level: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float lv = clamp(p_level, 0.0, 1.0);
  if (lv <= 0.02) return vec4(0.0);
  float r = length(uv);
  vec2 q = abs(uv);
  if (EDGE < 0.2) {
    float rad = 0.46 * (0.26 + 0.74 * lv);
    float minR = max(0.04, PIXEL * 1.4);
    if (rad < minR) return vec4(0.0);
    float d = r - rad;
    float a = fill(d);
    if (a <= 0.001) return vec4(0.0);
    vec3 col = mix(c1, c0, step(r, rad * (0.40 + 0.30 * lv)));
    return vec4(inked(col, d * 1.2), a);
  }
  float rad = 0.40 * (0.55 + 0.45 * lv);
  float soft = 1.0 - smoothstep(rad * 0.35, rad + 0.20, r);
  float rayH = (1.0 - smoothstep(0.0, 0.055, q.y)) * (1.0 - smoothstep(0.24, 0.94, q.x)) * lv;
  float rayV = (1.0 - smoothstep(0.0, 0.055, q.x)) * (1.0 - smoothstep(0.24, 0.94, q.y)) * lv;
  float raysA = max(rayH, rayV) * 0.85;
  float a = clamp(max(soft * (0.72 + 0.28 * lv), raysA), 0.0, 0.96);
  if (a <= 0.001) return vec4(0.0);
  vec3 col = mix(c2, c0, 1.0 - smoothstep(0.0, rad, r));
  col = mix(col, c1, clamp(raysA * 1.15 - soft * 0.5, 0.0, 1.0));
  return vec4(col, a);
}`,
});

/** Round pool of lamp light on the floor: c0 outer falloff, c1 main pool, c2 bright centre. */
export const batteryPool = defineShape({
  name: 'battery-pool',
  about: 'Round pool of lamp light on the ground: c0 outer falloff, c1 main pool, c2 bright centre; spreads and brightens with level.',
  params: { level: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float lv = clamp(p_level, 0.0, 1.0);
  if (lv <= 0.012) return vec4(0.0);
  float r = length(uv);
  if (EDGE < 0.2) {
    float rOuter = 0.9 * (0.24 + 0.68 * lv);
    float minR = max(0.05, PIXEL * 1.5);
    if (rOuter < minR) return vec4(0.0);
    float d = r - rOuter;
    float a = fill(d);
    if (a <= 0.001) return vec4(0.0);
    vec3 col = mix(c0, c1, step(r, rOuter * (0.50 + 0.22 * lv)));
    col = mix(col, c2, step(r, rOuter * (0.24 + 0.14 * lv)));
    return vec4(inked(col, d * 1.25), a);
  }
  float reach = 0.95 * (0.56 + 0.38 * lv);
  float x = clamp(1.0 - r / reach, 0.0, 1.0);
  if (x <= 0.001) return vec4(0.0);
  vec3 col = mix(c0, c1, smoothstep(0.0, 0.55, x));
  col = mix(col, c2, smoothstep(0.55, 0.96, x) * 0.65);
  float a = pow(x, 1.6) * (0.56 + 0.28 * lv);
  return vec4(col, clamp(a, 0.0, 0.88));
}`,
});
