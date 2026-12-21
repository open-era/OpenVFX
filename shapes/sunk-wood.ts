import { defineShape } from '../core/define.ts';

/** A beveled wooden board with flowing grain, plank seams, a knot and a pressed band where glowing text sinks in. */
export const sunkWood = defineShape({
  name: 'sunk-wood',
  about: 'A beveled wooden board with wavy grain, plank seams, a knot and a pressed band where letters sink into the wood.',
  params: { phase: 0, grain: 1, dent: 0, open: 1 },
  glsl: `vec4 shape(vec2 uv) {
  // Rounded board silhouette inside the quad, leaving room for the ink rim.
  vec2 r = abs(uv) - vec2(0.82, 0.76);
  float d = length(max(r, 0.0)) + min(max(r.x, r.y), 0.0) - 0.08;
  // Vertical shutter: the board opens from a line at its middle and closes back into one.
  d = max(d, abs(uv.y) - p_open);

  // Pressed band where the glowing text lands.
  float press = (1.0 - smoothstep(0.10, 0.64, abs(uv.y - 0.02))) * (1.0 - smoothstep(0.48, 0.95, abs(uv.x)));
  float dent = p_dent * press;

  // Wavy grain lines that bend near a knot and around the pressed band.
  vec2 kn = vec2(0.56 * sin(p_phase * 1.9 + 1.2), 0.38 * sin(p_phase * 2.7 + 0.5));
  float knotD = length((uv - kn) * vec2(0.58, 1.35));
  float around = 1.0 - smoothstep(0.02, 0.30, knotD);
  float warp = 0.050 * sin(3.1 * uv.x + 1.3 * p_phase)
             + 0.026 * sin(7.4 * uv.x - 1.9 * p_phase + 1.7 * uv.y)
             + 0.075 * around * sin(uv.x * 5.0 + 2.2 * p_phase)
             + 0.040 * dent * sin(uv.x * 8.0 + 1.4);
  float gy = uv.y + warp;
  float streaks = 0.5 + 0.5 * sin(gy * 22.0 + 3.2 * vnoise(vec2(uv.x * 2.0 + p_phase, gy * 9.0)));
  float fibres = vnoise(vec2(uv.x * 2.6 + p_phase * 4.0, gy * 20.0));
  float darkGrain = smoothstep(0.56, 0.92, streaks * 0.70 + fibres * 0.38 - 0.02) * p_grain;
  float lightGrain = smoothstep(0.58, 0.94, (1.0 - streaks) * 0.64 + fibres * 0.42 - 0.04) * p_grain;

  // Base timber: primary body, lit top toward accent, shaded bottom toward secondary.
  float lit = smoothstep(-0.82, 0.82, uv.y);
  vec3 wood = mix(c0, c2, 0.30 * lit * (1.0 - 0.30 * abs(uv.x)));
  wood = mix(wood, c1, 0.42 * (1.0 - smoothstep(-0.85, 0.10, uv.y)));
  wood = mix(wood, c1, 0.60 * darkGrain);
  wood = mix(wood, c2, 0.38 * lightGrain * (0.30 + 0.70 * lit));

  // Two plank seams with a lit lip under the upper one.
  float wav = 0.014 * sin(uv.x * 2.6 + p_phase);
  float s1 = abs(uv.y - wav - 0.31) - 0.009;
  float s2 = abs(uv.y + 0.7 * wav + 0.32) - 0.009;
  float seam = max(fillw(s1, 0.06), fillw(s2, 0.06));
  wood = mix(wood, c1, 0.80 * seam);
  float lip = fillw(abs(s1 - 0.020) - 0.007, 0.05);
  wood = mix(wood, c2, 0.42 * lip * (0.35 + 0.65 * lit));

  // Knot with concentric rings.
  float kfall = 1.0 - smoothstep(0.03, 0.19, knotD);
  float kring = 0.5 + 0.5 * sin(knotD * 42.0 + (uv.y - kn.y) * 8.0 + p_phase * 2.5);
  wood = mix(wood, c1, 0.62 * kfall * (0.30 + 0.70 * kring));
  wood = mix(wood, c1, 0.58 * (1.0 - smoothstep(0.0, 0.045, knotD)));

  // The pressed band darkens a little as the glowing text sinks in.
  wood *= 1.0 - 0.20 * dent;

  // Bevel and rim shading.
  float bevel = smoothstep(-0.075, -0.018, d);
  wood = mix(wood, c1, 0.52 * bevel * (0.55 + 0.45 * (1.0 - lit)));
  wood = mix(wood, c2, 0.45 * bevel * max(0.0, uv.y - 0.10) * 0.8);
  float rim = fillw(abs(d + 0.045) - 0.011, 0.05);
  wood = mix(wood, c1, 0.30 * rim * (0.45 + 0.55 * (1.0 - lit)));

  return vec4(inked(wood, d), fillw(d, 0.12));
}`,
});
