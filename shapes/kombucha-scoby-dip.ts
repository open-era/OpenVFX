import { defineShape } from '../core/define.ts';

/** A round brew of kombucha on the floor: deep amber tea, a pale meniscus, slow concentric waves, drifting film and tiny fizz. */
export const brewSurface = defineShape({
  name: 'brew-surface',
  about: 'A round pool of amber brew on the ground with a pale meniscus rim, slow waves, drifting film patches and tiny surface fizz.',
  params: { radius: 0.85, phase: 0, wave: 0.5, fizz: 0.6, sheen: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  // Uneven organic edge of the brew.
  float wob = 1.0 + 0.045 * sin(3.0 * ang + p_phase)
    + 0.03 * sin(5.0 * ang - 1.7 * p_phase + 0.9)
    + 0.016 * sin(8.0 * ang + 2.3 * p_phase + 2.1);
  float edge = p_radius * wob;
  float d = r - edge;
  float k = clamp(r / max(edge, 1e-4), 0.0, 1.0);
  // Deep amber body: primary at the middle, secondary toward the rim.
  vec3 col = mix(c0, c2, smoothstep(0.08, 1.0, k) * 0.8);
  // Drifting yeasty film on the surface.
  float film = smoothstep(0.58, 0.86, vnoise(uv * 3.4 + vec2(p_phase * 0.6, p_phase * 0.45)));
  col = mix(col, c1, film * 0.2 * p_sheen * (1.0 - smoothstep(0.72, 0.98, k)));
  // Slow concentric wave crests rolling outward.
  float crest = sin(3.14159 * (k * 7.0 - p_wave * 3.2));
  float band = smoothstep(0.12, 0.34, k) * (1.0 - smoothstep(0.82, 0.97, k));
  col = mix(col, c1, smoothstep(0.62, 1.0, crest) * 0.42 * p_wave * band);
  // Pale meniscus just inside the rim.
  float rim = smoothstep(0.855, 0.93, k) * (1.0 - smoothstep(0.955, 1.0, k));
  col = mix(col, c1, rim * 0.6);
  // Soft gloss sheen on the upper left.
  vec2 sh = uv - vec2(-0.24, 0.28);
  float sheen = (1.0 - smoothstep(0.05, 0.44, length(sh * vec2(1.0, 1.32))));
  col = mix(col, c1, sheen * 0.22 * p_sheen * (1.0 - smoothstep(0.78, 0.97, k)));
  // Tiny fizz dots, seeded per cell.
  vec2 g = uv * 13.0;
  vec2 cell = floor(g);
  vec2 f = fract(g) - 0.5;
  vec2 off = (vec2(hash21(cell + 7.7), hash21(cell + 12.3)) - 0.5) * 0.62;
  float bub = (1.0 - smoothstep(0.05, 0.16, length(f - off))) * step(0.62, hash21(cell + 3.1)) * p_fizz;
  bub *= smoothstep(0.18, 0.42, k) * (1.0 - smoothstep(0.80, 0.95, k));
  col = mix(col, c1, bub * 0.8);
  float guard = 1.0 - smoothstep(0.95, 1.0, r);
  return vec4(inked(col, d), fill(d) * guard);
}`,
});
