import { defineShape } from '../core/define.ts';

// A shallow rain puddle lying on the floor: an irregular wet pool with a moving sheen and two ripple rings
// spreading from falling drops. `phase` shifts the outline and the rings for each play; `rings` scales their strength.
export const rainHoodPuddle = defineShape({
  name: 'rain-hood-puddle',
  about: 'A shallow rain puddle on the floor with a wet sheen and two expanding ring ripples.',
  params: { phase: 0, rings: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float ang = atan(uv.y, uv.x);
  vec2 q = uv * vec2(1.0, 1.14);
  float rim = 0.72 + 0.065 * sin(ang * 3.0 + p_phase) + 0.045 * sin(ang * 5.0 - 1.7 * p_phase) + 0.03 * sin(ang * 8.0 + 2.0);
  float d = length(q) - rim;
  float inside = clamp(-d * 5.0, 0.0, 1.0);
  float sheen = 0.5 + 0.5 * sin(uv.x * 8.0 + 2.4 * uv.y + p_phase + U * 2.0);
  float band = smoothstep(0.35, 1.0, sheen) * inside;
  vec3 water = mix(c1, c0, inside * 0.82);
  water = mix(water, c2, band * 0.32);
  float t = fract(U * 2.0 + p_phase);
  float ra = 0.1 + 0.5 * fract(t);
  float rb = 0.08 + 0.42 * fract(t + 0.5);
  float da = abs(length((uv - vec2(-0.12, 0.08)) * vec2(1.0, 1.12)) - ra);
  float db = abs(length((uv - vec2(0.24, -0.14)) * vec2(1.0, 1.12)) - rb);
  float wa = 0.026 + 0.05 * fract(t);
  float wb = 0.022 + 0.04 * fract(t + 0.5);
  float rings = max((1.0 - smoothstep(0.0, wa, da)) * (1.0 - fract(t)),
    (1.0 - smoothstep(0.0, wb, db)) * (1.0 - fract(t + 0.5))) * p_rings;
  water = mix(water, c2, clamp(rings * 0.8 * inside, 0.0, 1.0));
  return vec4(inked(water, d), fill(d));
}`,
});
