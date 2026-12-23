import { defineShape } from '../core/define.ts';

export const floodWater = defineShape({
  name: 'flood-water',
  about: 'A spreading sheet of floodwater with a ragged foamy shoreline, travelling ripples and sliding sheen.',
  params: { front: 0.35, ragged: 0.6, phase: 0.4, seed: 0.25, sheen: 0.75 },
  glsl: `vec4 shape(vec2 uv) {
  float a = atan(uv.y, uv.x);
  float r = length(uv);
  float s = p_seed * 6.2831853;
  float wob = 0.105 * sin(3.0 * a + s + 0.6 * p_phase)
    + 0.06 * sin(5.0 * a - 1.7 * s - 0.9 * p_phase)
    + 0.028 * sin(8.0 * a + 2.3 * s + 1.4 * p_phase);
  float shore = clamp(p_front * 0.86 + p_ragged * wob, 0.0, 0.96);
  float d = r - shore;
  // Ripple rings travelling outward from the centre of the flood.
  float rings = sin(r * 24.0 - p_phase * 6.5 + 1.8 * sin(a * 3.0 + s));
  float bands = smoothstep(0.58, 0.98, rings) * smoothstep(0.04, 0.30, shore - r);
  // Broad sheen patches sliding over the water surface.
  float sheen = smoothstep(0.15, 0.9, sin(r * 9.5 + a * 3.0 - p_phase * 2.2) * cos(a * 2.0 + 0.6 * p_phase + s));
  float depthMix = clamp(r / max(shore, 0.02), 0.0, 1.0);
  float inner = smoothstep(0.12, 0.90, depthMix);
  vec3 body = mix(c0 * 0.82, c1, 0.10 + 0.72 * inner);
  body = mix(body, c2, 0.40 * bands + 0.20 * bands * depthMix + 0.30 * sheen * p_sheen);
  // Bright foamy rim riding the advancing edge, with pale froth just inside it.
  float rim = (1.0 - smoothstep(0.012, 0.095, abs(-d - 0.032))) * (0.72 + 0.28 * sin(a * 15.0 - p_phase * 4.0 + s));
  float foam = (1.0 - smoothstep(0.075, 0.30, shore - r)) * (0.55 + 0.45 * sin(a * 21.0 + p_phase * 3.0 + s));
  body = mix(body, c2, clamp(0.55 * foam + 0.72 * rim, 0.0, 1.0));
  return vec4(inked(body, d * 1.6), fillw(d, 0.22));
}`,
});
