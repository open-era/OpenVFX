// Shapes for shadow.dark-aura: smoky flame-shaped dark wisps rimmed with an eerie coloured edge, a darkening
// ground pool with a soft pulsing rim, and a clean un-inked pulse wave. All colours come from c0, c1 and c2.
import { defineShape } from '../core/define.ts';

/**
 * Rising smoky flame-shaped dark tongues around a character.
 * Draws a deep smoky shadow interior (c1 subtly tinted by c2 so recolours reach it) rimmed along the rising sides
 * and licking tips with a thin edge of c0 (no horizontal cut-line at the base, so it melts smoothly into the pool).
 * Scaling `rise` from 1 to 0 via `close.p` sinks the tongues back down into the pool cleanly on stop().
 */
export const darkFlames = defineShape({
  name: 'dark-flames',
  about: 'Smoky flame-shaped shadow tongues rising from the base, dark inside and rimmed with a thin coloured edge.',
  params: {
    /** Number of flame tongues across the column (3..8). */
    tongues: 5,
    /** Darkness/opacity of the smoky shadow interior (0.35..1). */
    darkness: 0.85,
    /** Thickness and brightness of the coloured rim along each tongue silhouette (0.35..2.2). */
    rim: 1,
    /** Rising height share (1 while standing; scaled to 0 by close.p on stop so flames sink into the pool). */
    rise: 1,
    /** Strength of the dull periodic pulse throbbing up through the flames (0..2). */
    pulse: 1,
    /** 1 to animate upward flicker, 0 for calm reduced-motion breathing. */
    motion: 1, tint: 0,
  },
  glsl: `float waveNoise(vec2 p, float phase) {
  // Periodic in phase (0..2*pi) so U=0 and U=1 match exactly with zero loop seam.
  float a = sin(p.x * 2.1 + phase) * 0.5 + cos(p.y * 2.6 - phase * 2.0) * 0.5;
  float b = sin(p.x * 4.3 - p.y * 3.1 + phase * 2.0) * 0.5 + cos(p.x * 3.7 + p.y * 4.2 - phase) * 0.5;
  return 0.5 + 0.32 * a + 0.18 * b;
}
vec4 shape(vec2 uv) {
  float hScale = clamp(p_rise, 0.0, 1.0);
  if (hScale <= 0.008) return vec4(0.0);

  // Remap y from quad bottom (-0.88) to top (+0.88), scaled by hScale so closing literally sinks flames downward.
  float yn = (uv.y + 0.88) / max(1.76 * hScale, 0.02);
  float phase = 6.2831853 * U * p_motion;
  float nCount = clamp(floor(p_tongues + 0.5), 3.0, 8.0);

  // Build an organic, asymmetric column of undulating dark flame tongues rising from y=0 to y=1.
  float bestD = 2.0;
  for (int i = 0; i < 8; i++) {
    float on = step(float(i) + 0.5, nCount);
    float fi = float(i);
    float frac = (fi + 0.5) / nCount;
    float r1 = hash21(vec2(fi + 1.1, PLAY * 31.0));
    float r2 = hash21(vec2(fi + 4.7, PLAY * 53.0));
    float baseX = (frac - 0.5) * 1.12 + (r1 - 0.5) * 0.16;
    float centerBoost = 1.0 - abs(frac - 0.5) * 2.0;
    float seedPhase = r2 * 6.2831853;
    // Varied heights: tall sinuous inner tongues, shorter curling side licks, breathing over U.
    float tongueH = (0.46 + 0.44 * pow(max(0.0, centerBoost), 0.7) + 0.12 * r1) * (0.88 + 0.12 * sin(phase + seedPhase));

    // Upward-travelling sinuous curl like rising reversed flame wisps.
    float sway = (0.07 + 0.09 * yn * yn) * sin(yn * 5.2 - phase * 2.0 + seedPhase);
    float dx = uv.x - (baseX + sway);

    // Taper smoothly to a slender licking flame tip at tongueH; round gently into the ground pool at yn=0.
    float yRatio = clamp(yn / max(tongueH, 0.1), 0.0, 1.0);
    float baseW = (0.22 + 0.1 * centerBoost) * (5.0 / max(nCount, 3.0));
    float width = baseW * pow(max(0.0, 1.0 - yRatio), 0.78) * smoothstep(-0.04, 0.16, yn);

    // Rounded capsule-like lower termination so there is never a harsh flat bottom cut.
    float dSide = abs(dx) - width;
    float dTop = (yn - tongueH) * 0.8;
    float dBot = -yn;
    float d = max(max(dSide, dTop), dBot);
    bestD = min(bestD, mix(2.0, d, on));
  }

  // Organic smoky edge billow, periodic in phase so U wraps seamlessly.
  float billow = (waveNoise(vec2(uv.x * 3.2 + PLAY * 7.0, yn * 3.8), phase) - 0.5) * 0.08 * smoothstep(0.04, 0.28, yn);
  float d = bestD + billow;

  // Fade strictly to zero before all quad borders so quad-clipped is always 0%.
  float border = (1.0 - smoothstep(0.78, 0.98, max(abs(uv.x), abs(uv.y))));
  // Melt smoothly into the ground pool at the base (no horizontal seam).
  float baseFade = smoothstep(0.0, 0.2, yn);
  float body = fillw(d, 0.52) * border * smoothstep(-0.02, 0.14, yn);

  // Thin eerie edge of c0 (bad) hugging ONLY the rising sides and licking tips (suppressed at the flat bottom base!).
  float rimMask = border * baseFade;
  float rimW = (0.02 + 0.022 * clamp(p_rim, 0.2, 2.2)) * (EDGE > 0.2 ? 1.0 : 1.12);
  float rimLine = stroke(d + rimW * 0.32, rimW * 0.54) * rimMask;
  float rimGlow = EDGE * 0.84 * clamp(p_rim, 0.2, 2.2) * halo(max(d, 0.0), rimW * 3.6) * rimMask;

  // Dull periodic throb travelling upward from the pool once per 2 s cycle.
  float throbWave = 0.5 - 0.5 * cos(6.2831853 * U);
  float pulseBand = exp(-pow(abs((yn - U * 1.15) * 3.0), 2.0)) * throbWave * clamp(p_pulse, 0.0, 2.0) * 0.52 * baseFade;

  // Deep smoky shadow interior: stays unmistakably dark (c1) in every theme while subtly tinted by c2/c0 for recolours.
  float smokeTex = waveNoise(vec2(uv.x * 4.5, yn * 4.2), phase);
  vec3 shadowBase = mix(c1 * 0.52, c2 * 0.22, 0.34);
  vec3 shadowMid = mix(c1 * 0.78, c0 * 0.3, 0.34);
  vec3 interior = mix(shadowBase, shadowMid, smokeTex * 0.52 + pulseBand * 0.48);
  // In opaque styles, depth comes from reflected light in the smoke.
  interior = mix(interior, c2 * (0.56 + 0.26 * smokeTex), max(0.0, 0.85 - p_darkness));
  interior *= 1.0 - 1.8 * max(0.0, p_darkness - 0.85);
  // Let a custom palette run up the tongues while preserving a dark root.
  vec3 dye = mix(c1, c2, smoothstep(0.32, 0.86, yn + 0.14 * smokeTex));
  interior = mix(interior, dye * (1.0 - 0.47 * p_darkness + 0.16 * smokeTex), p_tint);
  vec3 rimCol = mix(c0, c2, 0.18);

  float rimMix = clamp(rimLine * 0.95 + pulseBand * 0.42 * (1.0 - smoothstep(-0.05, 0.18, d)), 0.0, 1.0);
  vec3 col = mix(interior, rimCol, rimMix);

  float bodyA = body * mix(clamp(p_darkness, 0.35, 1.0), 1.0, step(EDGE, 0.2));
  float outA = clamp(max(max(bodyA, rimLine * 0.95), rimGlow), 0.0, 1.0);
  col = mix(rimCol, col, (1.0 - smoothstep(-0.02, 0.02, d)));
  return vec4(col, outA);
}`,
});

/**
 * Darkening shadow pool on the ground beneath the character (space: 'ground').
 * Darkens the floor with a deep smoky shadow core (c1 + darkened c2) and a subtle pulsing coloured rim (c0).
 */
export const darkPool = defineShape({
  name: 'dark-pool',
  about: 'A darkening smoky pool on the ground with a subtle pulsing coloured edge.',
  params: {
    radius: 0.74,
    darkness: 0.85,
    rim: 1,
    pulse: 1,
    motion: 1, tint: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float phase = 6.2831853 * U * p_motion;
  float throb = (0.5 - 0.5 * cos(6.2831853 * U)) * clamp(p_pulse, 0.0, 2.0);
  // Subtle swirling organic pool perimeter, exact periodic match at U=0 and U=1.
  float edgeWarp = 0.032 * sin(ang * 4.0 - phase) + 0.02 * cos(ang * 7.0 + phase * 2.0);
  float rad = p_radius * (0.96 + 0.04 * throb) + edgeWarp;
  float d = r - rad;

  float border = (1.0 - smoothstep(0.78, 0.98, max(abs(uv.x), abs(uv.y))));
  float softFill = smoothstep(rad + 0.14, rad * 0.22, r) * border;
  float hardFill = fillw(d, 0.5) * border;
  float body = mix(hardFill, softFill, step(0.2, EDGE));

  float rimW = (0.024 + 0.022 * clamp(p_rim, 0.2, 2.2));
  float rimLine = stroke(d, rimW * 0.54) * border;
  float rimGlow = EDGE * 0.68 * clamp(p_rim, 0.2, 2.2) * halo(abs(d), rimW * 3.2) * border;

  // Deep shadowy vortex core: stays genuinely dark in toon/pixel/neon while taking a subtle tint on recolour.
  float swirl = 0.5 + 0.5 * sin(ang * 3.0 - phase + r * 5.0);
  vec3 coreCol = mix(c1 * 0.48, c2 * 0.24, 0.36 + 0.18 * swirl);
  coreCol = mix(coreCol, c2 * (0.5 + 0.24 * swirl), max(0.0, 0.85 - p_darkness));
  coreCol *= 1.0 - 1.8 * max(0.0, p_darkness - 0.85);
  // Separate the swirling floor from the hotter boundary on a light scene.
  vec3 dye = mix(c1, c2, smoothstep(0.4, 1.0, swirl) * 0.56);
  coreCol = mix(coreCol, dye * (1.0 - 0.48 * p_darkness + 0.12 * swirl), p_tint);
  vec3 rimCol = mix(c0, c2, 0.2);

  float rimFactor = clamp(rimLine * 0.82 + throb * 0.22 * smoothstep(rad * 0.3, rad, r), 0.0, 1.0);
  vec3 col = mix(coreCol, rimCol, rimFactor);
  col = mix(rimCol, col, (1.0 - smoothstep(-0.03, 0.03, d)));

  float bodyA = body * mix(clamp(p_darkness, 0.35, 1.0) * 0.94, 0.96, step(EDGE, 0.2));
  float outA = clamp(max(max(bodyA, rimLine * 0.82), rimGlow), 0.0, 1.0);
  return vec4(col, outA);
}`,
});

/**
 * Clean un-inked dull pulse ring on the ground (avoids black-ink hairlines in toon themes).
 */
export const darkPulseRing = defineShape({
  name: 'dark-pulse-ring',
  about: 'A dull un-inked shock pulse expanding across the dark ground pool.',
  params: {
    radius: 0.7,
    width: 0.08,
    bloom: 0.6,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = r - p_radius;
  float border = (1.0 - smoothstep(0.82, 0.98, max(abs(uv.x), abs(uv.y))));
  float line = stroke(d, p_width * 0.5) * border;
  float glowA = EDGE * p_bloom * border * 0.6 * halo(abs(d), p_width * 2.2 + 0.03);
  float a = max(line, glowA);
  vec3 col = mix(c0, c1, smoothstep(p_radius - p_width, p_radius + p_width, r) * 0.5);
  return vec4(col, a);
}`,
});
