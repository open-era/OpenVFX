// Shapes for weather.coastal-city-haze: the wispy sea-haze bank that also backs the volume boxes, and the wide
// shore glow that banks the city's light along the waterline.
import { defineShape } from '../core/define.ts';

export const hazeBank = defineShape({
  name: 'haze-bank',
  about: 'A wide, wispy coastal mist bank that rolls across the bay and closes seamlessly over its loop.',
  params: {
    /** Horizontal scroll in whole tile cycles per loop, so U = 0 matches U = 1. */
    scroll: 1,
    /** Mist thickness: higher fills more of the bank. */
    density: 1,
    /** How loosely the wisps tear into the top and sides. */
    billow: 1,
    /** Per-bank scroll phase offset (0..1). */
    phase: 0,
    /** Per-bank noise offset so stacked banks do not share their wisps. */
    seed: 0,
  },
  glsl: `float hzHash(vec2 c, float per) {
  return hash21(vec2(mod(c.x, per), mod(c.y, 64.0)) + 13.7);
}
float hzNoise(vec2 p, float per) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hzHash(i, per);
  float b = hzHash(i + vec2(1.0, 0.0), per);
  float c = hzHash(i + vec2(0.0, 1.0), per);
  float d = hzHash(i + vec2(1.0, 1.0), per);
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
vec4 shape(vec2 uv) {
  float ny = uv.y * 0.5 + 0.5;
  float cells = 4.0;
  float sc = floor(p_scroll + 0.5);
  float sx = (uv.x * 0.5 + 0.5) * cells - sc * cells * U + p_phase * cells;
  float n1 = hzNoise(vec2(sx, ny * 2.2 + p_seed * 4.7), cells);
  float n2 = hzNoise(vec2(sx * 2.0 + 1.7 - sc * 2.0 * cells * U, ny * 3.9 + 2.3 + p_seed * 7.1), cells * 2.0);
  float n3 = hzNoise(vec2(sx * 3.0 + 4.1 - sc * 3.0 * cells * U, ny * 5.3 + 5.9 + p_seed * 2.9), cells * 3.0);
  float billow = n1 * 0.55 + n2 * 0.28 + n3 * 0.17;
  float yb = ny + 0.08 * (n1 - 0.5);
  float bottom = smoothstep(0.015, 0.34, yb);
  float top = 1.0 - smoothstep(0.16, 0.96, ny + (0.52 - billow) * 0.36 * p_billow);
  float ends = 1.0 - smoothstep(0.66, 0.96, abs(uv.x) + 0.12 * (n2 - 0.5));
  float fence = (1.0 - smoothstep(0.9, 1.0, abs(uv.x))) * (1.0 - smoothstep(0.86, 1.0, ny)) * smoothstep(0.0, 0.05, ny);
  float field = bottom * top * ends * fence * (0.4 + 0.85 * billow);
  float dens = max(p_density, 0.0);
  if (EDGE < 0.2) {
    // Flat themes: opaque stylised wisps with ink edges, no see-through patches or dithered ghost trails.
    float th = mix(0.86, 0.34, clamp(dens * 0.55, 0.0, 1.0));
    float d = (th - field) * 2.2;
    float k = clamp((field - th) * 3.2, 0.0, 1.0);
    vec3 col = mix(c0, c1, smoothstep(0.74, 0.98, k) * 0.85);
    col = mix(col, c2, smoothstep(0.92, 1.0, k) * 0.78);
    return vec4(inked(col, d), fill(d));
  }
  // Soft themes: feathered mist, densest low in the bank, with lit wisps on the crests.
  float a = smoothstep(0.0, 0.58, field * dens * 1.35 - 0.05);
  float body = clamp(field * dens * 1.15, 0.0, 1.0);
  vec3 col = mix(c0, c1, smoothstep(0.66, 0.96, body) * 0.85);
  col = mix(col, c2, smoothstep(0.88, 1.0, body) * 0.78);
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});

export const shoreGlow = defineShape({
  name: 'shore-glow',
  about: 'A wide bank of light glowing along the waterline: city glow diffusing through the sea haze.',
  params: {
    /** Breathing rate, in cycles per loop. */
    pulse: 1,
    /** Per-bank phase offset (0..1). */
    phase: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float t = 6.2831853 * (floor(p_pulse + 0.5) * U + p_phase);
  float breathe = 0.86 + 0.14 * sin(t);
  if (EDGE < 0.2) {
    // Flat themes: a crisp lenticular cel band tapering to points at both ends.
    float win = max(1.0 - uv.x * uv.x, 0.0);
    float dOuter = abs(uv.y) - 0.40 * pow(win, 0.7);
    float dInner = abs(uv.y) - 0.16 * pow(win, 0.8);
    vec3 col = mix(c0, c1, fill(dInner));
    return vec4(inked(col, dOuter), fill(dOuter));
  }
  float x = clamp(1.0 - length(uv), 0.0, 1.0);
  vec3 col = mix(c0, c1, x * x);
  return vec4(col, pow(x, 2.1) * breathe);
}`,
});
