import { defineShape } from '../core/define.ts';

/**
 * Rhythmic arterial pulse pumping over a character's body in sync with each bleeding spurt.
 * Soft themes draw a faint crimson torso glow with gentle lateral pulse waves; flat themes draw crisp
 * curving heartbeat throb arcs hugging the body that expand and thin away to zero width (no alpha fades).
 */
export const bleedPulse = defineShape({
  name: 'bleed-pulse',
  about: 'Faint rhythmic arterial pulse over the body synced to bleeding spurts: soft torso throb in glowing themes, crisp thinning pain-pulse arcs in flat themes.',
  params: { rate: 1.5, phase: 0.22, strength: 1, solid: 0, calm: 0, open: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float openAmt = clamp(p_open, 0.0, 1.0);
  if (openAmt < 0.005 || p_strength < 0.005) return vec4(c0, 0.0);

  // Continuous cycle driven by T so period boundaries never jump; gentle opening beat at T = 0.
  float elapsed = T - p_phase;
  float beat = elapsed >= 0.0 ? fract(elapsed * p_rate) : clamp(T / max(p_phase, 0.05), 0.0, 1.0);

  // Lub-dub arterial throb: sharp pump right on the spurt, smooth ebb between beats.
  float rise = smoothstep(0.0, 0.09, beat);
  float ebb = pow(1.0 - smoothstep(0.09, 0.68, beat), 1.6);
  float echo = smoothstep(0.18, 0.27, beat) * (1.0 - smoothstep(0.27, 0.48, beat)) * 0.26;
  float wave = clamp(rise * ebb + echo, 0.0, 1.0);
  float calmWave = 0.55 + 0.30 * sin(T * p_rate * 3.14159265);
  float pump = mix(wave, calmWave, p_calm);

  // Sleek vertical torso frame (taller than wide).
  vec2 body = uv * vec2(1.36, 0.94);
  float r = length(body);
  float ang = atan(body.y, body.x);
  // Lateral bracket mask: strong on the left and right flanks of the body, open at top and bottom.
  float flank = smoothstep(0.30, 0.65, abs(cos(ang)));
  float edgeGuard = 1.0 - smoothstep(0.82, 0.97, length(uv));

  if (p_solid > 0.5) {
    // Flat themes (toon/pixel): crisp curving heartbeat pulse arcs hugging the flanks of the body,
    // expanding outward and thinning to zero width — zero alpha fades, zero hollow-egg outline.
    float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
    float expand = mix(smoothstep(0.0, 0.54, beat), 0.35 + 0.16 * calmWave, p_calm);
    float rad = mix(0.28, 0.78, expand) * openAmt;
    float env = mix(smoothstep(0.0, 0.06, beat) * (1.0 - smoothstep(0.09, 0.52, beat)), 0.72 * calmWave, p_calm);
    float arcTaper = pow(flank, 0.75);
    float halfW = 0.064 * env * arcTaper * clamp(p_strength, 0.35, 1.6) * openAmt;
    float outerVis = stroke(r - rad, max(halfW, 0.65 * PIXEL)) * step(0.75 * px, halfW);

    // Tight inner secondary throb arc in c1 for vivid two-tone readability and multi-colour recolours.
    float innerW = halfW * 0.68;
    float innerRad = max(0.14, rad - 0.14 * openAmt);
    float innerVis = stroke(r - innerRad, max(innerW, 0.65 * PIXEL)) * step(0.75 * px, innerW);

    float cov = clamp(max(outerVis, innerVis), 0.0, 1.0) * step(length(uv), 0.96);
    vec3 col = mix(c0, c1, innerVis * 0.90);
    return vec4(col, cov);
  }

  // Soft themes (neon): faint crimson torso glow pumping with each beat + subtle lateral pulse arcs.
  float auraRad = (0.48 + 0.24 * pump) * openAmt;
  float outerGlow = halo(max(r - auraRad * 0.25, 0.0), max(auraRad * 0.85, 0.05));
  float innerPulse = halo(max(r - auraRad * 0.12, 0.0), max(auraRad * 0.46, 0.05)) * pump;

  float waveRad = mix(0.24, 0.78, smoothstep(0.0, 0.58, beat)) * openAmt;
  float waveBand = exp(-pow(abs((r - waveRad) / 0.12), 2.0)) * flank * rise * (1.0 - smoothstep(0.08, 0.58, beat)) * (1.0 - p_calm);

  float alpha = clamp((0.10 + 0.34 * pump) * outerGlow + 0.24 * innerPulse + 0.30 * waveBand, 0.0, 0.58);
  alpha *= clamp(p_strength, 0.2, 1.6) * openAmt * edgeGuard;

  vec3 baseCol = mix(c2, c0, clamp(outerGlow * 1.15, 0.0, 1.0));
  vec3 finalCol = mix(baseCol, c1, clamp(innerPulse * 0.55 + waveBand * 0.75, 0.0, 1.0));
  return vec4(finalCol, alpha);
}`,
});
