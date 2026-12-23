// Fire wall shapes: a standing multi-tongued curtain of fire and a glowing scorch line on the floor.
// U drives periodic motion. T drives only the one-off centre-out ignition, which pauses on release.
import { defineShape } from '../core/define.ts';

export const wallAura = defineShape({
  name: 'wall-aura',
  about: 'The warm glow that spreads out from the ignition point along the wall.',
  params: { opening: 0.4, cooling: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float u = clamp((T + 1.0 - p_cooling) / p_opening, 0.0, 1.0);
  vec2 reach = mix(vec2(0.25, 0.44), vec2(1.0), 1.0 - pow(1.0 - u, 3.0));
  float heat = max(0.0, 1.0 - length(uv / reach));
  return vec4(mix(c0, c1, heat * heat), heat * heat * u * (2.0 - u));
}`,
});

/**
 * A tall, dense curtain of flickering flames along x: c2 outer tips, c0 roaring body, c1 incandescent base hearts.
 * `reveal` grows from 0 to 1.16 to burst open from centre to ends, and drops back to 0 on stop from ends inward.
 * `opening` is the time to full width. `cooling` supplies the elapsed release time plus one.
 */
export const fireCurtain = defineShape({
  name: 'fire-curtain',
  about: 'A tall wall of flickering flames along x: c2 tips, c0 body, c1 hot base hearts. Animate reveal for centre-out ignition and ends-in collapse.',
  params: {
    reveal: 1.16,
    tongues: 7,
    flicker: 1,
    arch: 0.42,
    opening: 0.4,
    cooling: 1,
    calm: 0,
    bloom: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float TAU = 6.2831853;
  float ph = U;
  float age = max(0.0, T + 1.0 - p_cooling);
  float spread = 1.0 - 0.88 * pow(1.0 - clamp(age / p_opening, 0.0, 1.0), 3.0);
  float h = (uv.y + 1.0) * 0.5;
  float ax = abs(uv.x);

  // Horizontal envelope: tallest in the middle (p_arch), tapering cleanly toward both ends.
  float env = (1.0 - p_arch * pow(ax, 1.55)) * (1.0 - smoothstep(0.7, 0.95, ax));
  // Centre-out reveal (0..1.16) and ends-in collapse (1.16..0).
  float openMask = smoothstep(0.0, 0.28, p_reveal * spread - ax * 0.88);
  if (openMask <= 0.001) return vec4(0.0);

  // Sideways flame curl increases with height; reduced motion keeps it gentle.
  float motion = 1.0 - 0.72 * p_calm;
  float whip = 0.07 * motion * h * h * sin(h * 6.5 - TAU * 2.0 * ph + uv.x * 4.4 + PLAY * 19.0);
  float wx = uv.x + whip;

  // Out-of-step primary and secondary flame tongues along the wall, strictly periodic in ph.
  float freq = max(2.0, p_tongues);
  float w1 = 0.5 + 0.5 * sin(wx * freq * 3.14159 + 0.65 * motion * sin(TAU * 2.0 * ph + wx * 3.7 + PLAY * 11.0));
  float w2 = 0.5 + 0.5 * sin(wx * freq * 5.2 + 1.9 + 0.75 * motion * cos(TAU * 3.0 * ph - wx * 5.1 + PLAY * 23.0));
  float lick = 0.6 * pow(w1, 1.45) + 0.4 * pow(w2, 1.8);

  // Independent per-section vertical flicker so neighbouring tongues dance out of step.
  float flick = motion * p_flicker * (
    0.15 * sin(TAU * 2.0 * ph + wx * 4.7 + PLAY * 7.0) +
    0.1 * sin(TAU * 3.0 * ph - wx * 7.3 + PLAY * 13.0) +
    0.05 * cos(TAU * 5.0 * ph + wx * 11.1 + PLAY * 5.0)
  );

  // Seamless rising turbulence via 2-phase flow-map crossfade (zero jump at U = 0/1).
  float t0 = fract(ph * 2.0);
  float t1 = fract(ph * 2.0 + 0.5);
  float blend0 = 1.0 - abs(2.0 * t0 - 1.0);
  vec2 seedOff = vec2(fract(PLAY * 7.13) * 19.0, fract(PLAY * 11.37) * 17.0);
  float n0 = fbm(vec2(wx * freq * 0.52, h * 2.5 - t0 * 3.0 * motion) + seedOff);
  float n1 = fbm(vec2(wx * freq * 0.52, h * 2.5 - t1 * 3.0 * motion) + seedOff + vec2(17.3, 9.7));
  float turb = mix(n1, n0, blend0);

  // Tall roaring wall with deeply carved dancing tongues; smooth asymptotic ceiling keeps peaks pointed even at max flicker.
  float rawH = max(0.0, env * openMask * (0.42 + 0.44 * lick + 0.28 * (turb - 0.36) + flick));
  float peakH = 0.93 * (1.0 - exp(-rawH * 1.55));

  // Organic grounded base seated directly inside the scorch line at h = 0.055 (uv.y = -0.89).
  float baseWave = 0.012 * sin(uv.x * freq * 2.4 + TAU * 2.0 * ph + PLAY * 9.0) * motion;
  float baseY = 0.055 + baseWave;
  float dTop = (h - peakH) * 2.0;
  float dBot = (baseY - h) * 2.0;
  float d = max(dTop, dBot);

  // Fade outer glow before quad boundaries so it never clips into a box.
  float edgeFade = (1.0 - smoothstep(0.84, 1.0, ax)) * (1.0 - smoothstep(0.84, 1.0, abs(uv.y)));
  float body = fillw(d, 0.42);
  float glowA = EDGE * 0.52 * p_bloom * halo(max(d, 0.0), 0.18) * edgeFade * openMask;
  float a = max(body, glowA);

  // Three temperature bands: c2 (outer tips) -> c0 (roaring body) -> c1 (sculpted flame hearts rising into each tongue).
  float relH = clamp((h - baseY) / max(peakH - baseY, 0.08), 0.0, 1.0);
  float heat = (1.0 - relH) + 0.28 * (turb - 0.44) + 0.22 * (lick - 0.45);
  float sharp = mix(0.03, 0.22, EDGE);
  float midBand = smoothstep(0.28 - sharp, 0.28 + sharp, heat);
  float coreBand = smoothstep(0.68 - sharp, 0.68 + sharp, heat) * (1.0 - smoothstep(0.48, 0.9, ax));

  vec3 flameRgb = mix(c2, c0, midBand);
  flameRgb = mix(flameRgb, c1, coreBand * mix(0.86, 0.92, EDGE));

  vec3 col = mix(c0, inked(flameRgb, d), clamp(body / max(a, 0.0001), 0.0, 1.0));
  return vec4(col, a);
}`,
});

/**
 * A glowing scorch fissure on the floor along x: c2 outer ember edge, c0 molten strip, c1 white-hot centre crack.
 * Uses space: 'ground' and follows the same `reveal` ripple as `fireCurtain`.
 */
export const scorchLine = defineShape({
  name: 'scorch-line',
  about: 'A glowing scorched floor line along x: c2 hot outer bed, c0 glowing seam, c1 bright core. Use with space: ground.',
  params: {
    reveal: 1.16,
    width: 0.45,
    opening: 0.4,
    cooling: 1,
    bloom: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float TAU = 6.2831853;
  float ph = U;
  float age = max(0.0, T + 1.0 - p_cooling);
  float spread = 1.0 - 0.88 * pow(1.0 - clamp(age / p_opening, 0.0, 1.0), 3.0);
  float ax = abs(uv.x);
  float openMask = smoothstep(0.0, 0.24, p_reveal * spread - ax * 0.88);
  if (openMask <= 0.001) return vec4(0.0);

  // Organic ragged scorch width along the line, tapering neatly at both ends.
  float taper = (1.0 - smoothstep(0.6, 0.94, ax));
  float rag = 0.76 + 0.3 * vnoise(vec2(uv.x * 5.8 + fract(PLAY * 9.7) * 20.0, 3.1));
  float pulse = 0.92 + 0.08 * sin(TAU * 2.0 * ph + uv.x * 4.0);
  float halfW = p_width * taper * openMask * rag * pulse;

  float d = abs(uv.y) - halfW;
  float edgeFade = (1.0 - smoothstep(0.85, 1.0, ax)) * (1.0 - smoothstep(0.85, 1.0, abs(uv.y)));
  float body = fillw(d, 0.35);
  float glowA = EDGE * 0.48 * p_bloom * halo(max(d, 0.0), 0.26) * edgeFade * openMask;
  float a = max(body, glowA);

  // Molten gradient from c2 outer scorch rim to c0 glowing bed to c1 hot centre fissure.
  float center = 1.0 - clamp(abs(uv.y) / max(halfW, 0.001), 0.0, 1.0);
  float crack = smoothstep(0.58, 0.92, center + 0.14 * (rag - 0.85));
  vec3 rgb = mix(c2, c0, smoothstep(0.14, 0.64, center));
  rgb = mix(rgb, c1, crack * 0.82);

  float inkD = d * max(1.0, 0.16 / max(halfW, 0.001));
  vec3 col = mix(c0, inked(rgb, inkD), clamp(body / max(a, 0.0001), 0.0, 1.0));
  return vec4(col, a);
}`,
});
