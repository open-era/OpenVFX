import { defineShape } from '../core/define.ts';

export const scaleReflection = defineShape({
  name: 'scale-reflection',
  about: 'A coloured reflection pool on a wet floor: wavering ripple bands and a bright bent spine.',
  params: { wobble: 0.12, phase: 0, gain: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float t = T;
  float w = p_wobble;
  // Travelling wavelets bend the reflected image sideways across the depth of the pool.
  float sx = uv.x + w * (0.6 * sin(uv.y * 5.2 + t * 1.1 + p_phase) + 0.34 * sin(uv.y * 8.8 - t * 0.8 + p_phase * 1.7));
  float sy = uv.y + w * 0.3 * sin(uv.x * 4.6 - t * 0.9 + p_phase * 0.6);
  // A teardrop pool: wider toward the viewer, narrowing back under the pan, kept clear of the quad edge.
  float widen = 0.86 - 0.3 * clamp(sy * 0.5 + 0.5, 0.0, 1.0);
  vec2 p = vec2(sx / widen, sy) * 1.22;
  float d = (length(p) - 1.0) * 0.58;
  float inner = clamp(-d * 2.6, 0.0, 1.0);
  // Wavy ripple rows running across the pool, broken by slow water noise.
  float row = sy * 9.0 + w * 9.0 * sin(sx * 3.2 + t * 1.15 + p_phase) + t * 0.85;
  float ridge = 0.5 + 0.5 * sin(row * 2.6);
  float grain = vnoise(vec2(sx * 3.4 + t * 0.2, row * 0.85 + p_phase));
  float bands = smoothstep(0.28, 0.86, ridge * 0.74 + grain * 0.5);
  vec3 col = mix(c1, c0, bands * (0.35 + 0.65 * p_gain));
  // The bright spine of the reflection under the light, wavering with the wavelets.
  float spine = abs(sx + 0.13 * sin(sy * 5.8 + t * 1.3 + p_phase));
  float hot = (1.0 - smoothstep(0.02, 0.3, spine)) * (0.32 + 0.68 * bands) * (1.0 - smoothstep(0.2, 1.0, abs(sy)));
  col = mix(col, c2, clamp(hot * p_gain, 0.0, 1.0));
  col = mix(mix(c1, c0, 0.12), col, 0.4 + 0.6 * inner);
  float body = fillw(d, 0.06);
  float softA = (1.0 - smoothstep(-0.14, 0.008, d));
  float a = EDGE > 0.2 ? softA : body;
  float halo = EDGE * 0.3 * halo(max(d, 0.0), 0.17);
  return vec4(col, max(a, halo * (0.35 + 0.65 * bands)));
}`,
});
