// Custom shapes for ambient.vibrato-heat-wobble: struck drumskin resonance disc and concentric wobbling heat bands.
import { defineShape } from '../core/define.ts';

/**
 * Struck hide drumskin centre resonance: vibrating concentric Chladni-like acoustic nodes trembling in c0 (primary),
 * c1 (secondary rim & troughs) and c2 (accent bright vibrato crests).
 */
export const drumskinPulse = defineShape({
  name: 'drumskin-pulse',
  about:
    'A resonating drumskin disc with vibrating standing waves: c0 warm hide centre, c1 rim and troughs, c2 trembling vibrato crests.',
  params: {
    /** Disc radius inside the quad (-1..1). */
    radius: 0.72,
    /** Vibrato tremor depth (0.25..2). */
    wobble: 1,
    /** Phase of the drumskin acoustic vibration in radians. */
    phase: 0,
    /** Soft outer glow on soft themes (0..1). */
    bloom: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float wob = clamp(p_wobble, 0.2, 2.2);
  float R = clamp(p_radius, 0.1, 0.86);

  // Subtle acoustic radial tremor around the drum rim.
  float rimTremor = (sin(ang * 6.0 + p_phase) * 0.6 + cos(ang * 10.0 - p_phase * 1.4) * 0.4) * 0.032 * wob;
  float edgeR = R + rimTremor;
  float dDisc = r - edgeR;
  float dRim = abs(dDisc) - max(0.062, PIXEL * 1.1);

  float coverDisc = fillw(dDisc, max(0.22, PIXEL * 1.4));
  float coverRim = fillw(dRim, max(0.14, PIXEL * 1.3));
  float cover = max(coverDisc, coverRim);

  // Standing acoustic Chladni-like rings vibrating across the struck drumskin.
  float rn = r / max(R, 0.1);
  float wave = 0.5 + 0.5 * cos(rn * 12.5 - p_phase * 1.2 + sin(ang * 5.0 + p_phase) * 0.45 * wob);
  float crest = smoothstep(0.55, 0.88, wave);
  float trough = (1.0 - smoothstep(0.12, 0.45, wave));

  vec3 skinCol = mix(c0, c1, trough * 0.72);
  skinCol = mix(skinCol, c2, crest * 0.82);
  vec3 col = mix(skinCol, c1 * 0.95, coverRim * 0.88);

  vec3 inkedCol = inked(col, dDisc);
  float haloA = EDGE * p_bloom * 0.36 * halo(max(dDisc, 0.0), 0.18) * (1.0 - smoothstep(0.84, 1.0, r));
  float a = max(cover, haloA);
  vec3 outRgb = mix(mix(c2, c0, 0.45), inkedCol, clamp(cover / max(a, 1e-4), 0.0, 1.0));
  return vec4(outRgb, a);
}`,
});

/**
 * Concentric shimmering vibrato heat-wobble bands rolling outward across the courtyard flagstones.
 * Each band thins cleanly to zero width as it fades out so flat themes show zero grey ghosts or pixel checkers.
 */
export const vibratoHeatBands = defineShape({
  name: 'vibrato-heat-bands',
  about:
    'Concentric shimmering heat-wobble bands rolling outward: c0 heated crests, c1 mirage troughs, c2 refracted vibrato edge shimmer.',
  params: {
    /** Number of concentric heat bands (2..6). */
    bands: 4,
    /** Amplitude of angular/radial vibrato wobble (0.25..2). */
    wobble: 1,
    /** Outward travel progress 0..1. */
    progress: 0.5,
    /** Tremor phase in radians. */
    phase: 0,
    /** Soft glow strength on soft themes (0..1). */
    bloom: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float count = clamp(floor(p_bands + 0.5), 2.0, 6.0);
  float wob = clamp(p_wobble, 0.2, 2.2);
  float prog = clamp(p_progress, 0.0, 1.0);
  float seedAng = fract(PLAY * 11.7) * 6.2831853;

  // Multi-harmonic acoustic vibrato + rising mirage noise perturbation.
  float h1 = sin(ang * 7.0 + p_phase + seedAng);
  float h2 = cos(ang * 13.0 - p_phase * 1.45 + seedAng * 1.7);
  float nWob = (vnoise(uv * 5.2 + vec2(0.0, -p_phase * 0.45)) - 0.5) * 1.4;
  float perturb = (h1 * 0.5 + h2 * 0.3 + nWob * 0.35) * 0.055 * wob;

  float totalCover = 0.0;
  float totalHalo = 0.0;
  vec3 accCol = vec3(0.0);
  float accW = 0.0;

  // Bounded 6-step loop (WGSL-portable & within <=8 step rule).
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    if (fi < count) {
      float stagger = fi / max(count, 1.0) * 0.38;
      float localP = clamp((prog - stagger) / max(1.0 - stagger, 0.25), 0.0, 1.0);
      // Smooth ease-out outward travel, thinning cleanly to 0 width at the outer rim.
      float travel = 1.0 - pow(1.0 - localP, 2.4);
      float bandR = 0.14 + 0.72 * travel + perturb * (0.45 + 0.55 * travel);
      float lifeEnv = smoothstep(0.0, 0.14, localP) * (1.0 - smoothstep(0.52, 0.92, localP));
      float baseW = (EDGE < 0.2 ? 0.058 : 0.048) - 0.003 * fi;
      float halfW = baseW * lifeEnv;

      // On flat/pixel themes cut each band cleanly while still solid so no dotted slivers or hairlines linger.
      float vis = EDGE < 0.2 ? step(0.30, lifeEnv) : step(0.004, halfW);
      float drawW = max(halfW, PIXEL * 0.72);
      float dBand = abs(r - bandR) - drawW;
      float cov = fillw(dBand, max(0.12, PIXEL * 1.4)) * vis;
      float h = EDGE * p_bloom * 0.44 * halo(max(dBand, 0.0), 0.08 + 0.04 * wob) * lifeEnv * (1.0 - smoothstep(0.86, 1.0, r));

      // Alternate role emphasis cleanly across bands + chromatic mirage edge shift across each band's cross-section.
      float edgeShift = clamp((r - bandR) / max(halfW, 0.01) * 0.5 + 0.5, 0.0, 1.0);
      float mod3 = fract(fi / 3.0);
      vec3 bCol = mod3 < 0.2 ? mix(c0, c2, edgeShift * 0.55)
                : (mod3 < 0.55 ? mix(c1, c0, edgeShift * 0.45) : mix(c2, c1, edgeShift * 0.45));

      float inkD = dBand * max(1.0, 0.09 / max(halfW, 0.005));
      vec3 inkedBand = inked(bCol, inkD);
      float w = max(cov, h * 0.6);
      accCol += mix(bCol, inkedBand, clamp(cov / max(w, 1e-4), 0.0, 1.0)) * w;
      accW += w;
      totalCover = max(totalCover, cov);
      totalHalo = max(totalHalo, h);
    }
  }

  float a = max(totalCover, totalHalo);
  vec3 finalRgb = accW > 1e-4 ? (accCol / accW) : c0;
  return vec4(finalRgb, a);
}`,
});
