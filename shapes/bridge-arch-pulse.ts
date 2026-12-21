// Shapes for light.bridge-arch-pulse: the pool of green light spilled on the floor beneath the
// arch, and the flat stand-ins for the stone piers, voussoir stones and pulse glow.
import { defineShape } from '../core/define.ts';

/**
 * The pool of green light spilled on the ground beneath the bridge arch. Up to three bright patches
 * ride along it under the arch feet as pulses pass. c0 light body, c1 outer rim, c2 hot centre.
 */
export const archPool = defineShape({
  name: 'bridge-arch-pool',
  about: 'An elliptical pool of light lying on the ground, with up to three bright patches where pulses cross the arch feet. c0 body, c1 rim, c2 hot centre.',
  params: { lead0: 0, lead1: 0, lead2: 0, count: 1, gain: 1, flat: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float hot = 0.0;
  for (int i = 0; i < 3; i++) {
    float w = step(float(i) + 0.5, p_count);
    float lx = i == 0 ? p_lead0 : (i == 1 ? p_lead1 : p_lead2);
    vec2 q = vec2((uv.x - lx) * 1.05, uv.y * 1.55);
    hot += w * exp(-dot(q, q) * 5.5);
  }
  hot = clamp(hot, 0.0, 1.0) * p_gain;
  float body = clamp(1.0 - r, 0.0, 1.0);
  if (p_flat > 0.5) {
    float band = smoothstep(0.5, 0.9, body);
    vec3 col = mix(c1 * 0.68, c0, clamp(0.22 + 0.78 * band, 0.0, 1.0));
    col = mix(col, c0, clamp(hot * 0.55, 0.0, 1.0));
    col = mix(col, c2, clamp(hot * 0.85, 0.0, 1.0));
    return vec4(col, fill((r - 0.92) * 1.8));
  }
  float soft = pow(body, 1.7);
  vec3 col = mix(c1 * 0.8, c0, clamp(0.35 + 0.65 * hot, 0.0, 1.0));
  col = mix(col, c2, clamp(hot * 0.75, 0.0, 1.0));
  float ripple = 0.5 + 0.5 * sin((r - 0.3) * 14.0 - p_gain * 2.0);
  return vec4(col, clamp(soft * (0.4 + 0.5 * hot) * (0.9 + 0.1 * ripple), 0.0, 0.95));
}`,
});

/**
 * One stone pier standing under the spring of the arch: a tapered shaft with plinth and cap.
 * c0 lit stone, c1 shaded stone, c2 rim highlight.
 */
export const archPier = defineShape({
  name: 'bridge-arch-pier',
  about: 'A tapered stone pier with plinth and cap, shaded on one side and rim-lit. c0 lit stone, c1 shaded stone, c2 highlight.',
  params: { side: 1, lit: 1, taper: 0.05 },
  glsl: `vec4 shape(vec2 uv) {
  float y = uv.y;
  float hw = 0.68 + p_taper * (-y);
  float shaft = max(abs(uv.x) - hw, abs(y) - 0.92);
  float plinth = max(abs(uv.x) - (hw + 0.16), abs(y + 0.86) - 0.1);
  float cap = max(abs(uv.x) - (hw + 0.13), abs(y - 0.86) - 0.09);
  float d = min(min(shaft, plinth), cap);
  float lit = clamp(0.42 + 0.28 * p_side * uv.x + 0.22 * p_lit, 0.0, 1.0);
  float course = abs(fract((y * 0.5 + 0.5) * 3.0) - 0.5);
  float seam = smoothstep(0.44, 0.5, course);
  vec3 stone = mix(c1 * 0.62, c0, lit);
  stone = mix(stone, c2, 0.32 * smoothstep(0.7, 1.0, lit));
  stone = mix(stone, c1 * 0.42, seam * 0.55);
  return vec4(inked(stone, d), fill(d));
}`,
});

/**
 * One cut voussoir stone of the arch ring, long along x (the arch tangent), with chamfered corners.
 * c0 lit stone, c1 shaded stone, c2 highlight.
 */
export const archStone = defineShape({
  name: 'bridge-arch-stone',
  about: 'A cut stone block, long along x, with rounded corners, a lit face and an edge shade. c0 lit stone, c1 shaded stone, c2 highlight.',
  params: { lit: 1, bias: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv) - vec2(0.84, 0.58) + 0.14;
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.14;
  float lit = clamp(0.32 + 0.42 * p_lit * p_bias + 0.34 * (0.5 - 0.5 * uv.y), 0.0, 1.0);
  vec3 stone = mix(c1 * 0.6, c0, lit);
  stone = mix(stone, c2, 0.3 * smoothstep(0.72, 1.0, lit));
  float rim = smoothstep(-0.14, 0.0, d);
  stone = mix(stone, c1 * 0.46, rim * 0.42);
  return vec4(inked(stone, d), fill(d));
}`,
});

/**
 * A soft green glow along a lit stone, standing in for the pulse overlay on Canvas 2D hosts.
 * c0 glow body, c1 shading, c2 hot core.
 */
export const archGlow = defineShape({
  name: 'bridge-arch-glow',
  about: 'A rounded glow along a stone that is lit by a passing pulse, hot in the middle. c0 body, c1 shade, c2 hot core.',
  params: { flat: 0, power: 1.6 },
  glsl: `vec4 shape(vec2 uv) {
  float d = length(vec2(uv.x * 0.88, uv.y * 1.32));
  float x = clamp(1.0 - d, 0.0, 1.0);
  vec3 col = mix(c1, c0, smoothstep(0.0, 0.55, x));
  col = mix(col, c2, smoothstep(0.58, 1.0, x) * 0.85);
  if (p_flat > 0.5) return vec4(col, fill((d - 0.82) * 1.4));
  return vec4(col, pow(x, p_power));
}`,
});
