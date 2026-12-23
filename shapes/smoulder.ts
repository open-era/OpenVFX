// Smouldering ember bed shapes: an organic jagged floor bed of charred coals (`emberAsh`) and individually breathing
// hot ember chunks and crevices (`emberGlow`). Drawn on `space: 'ground'`. Uses PLAY (fixed per play) and integer
// breath cycles over U so loops close seamlessly with no jump.
import { defineShape } from '../core/define.ts';

/** Shared parameters for both layers of the smouldering coal bed. */
const BED = {
  /** Outer radius of the charred bed in uv units, leaving room for ragged edges and soft glow. */
  radius: 0.78,
  /** Voronoi cell scale across the bed: smaller makes big charred logs, larger makes fine gravel. */
  coals: 3.2,
  /** Current heat of the embers (1 standing, 0 dimmed to dark on stop). */
  heat: 1,
  /** Breathing depth (0 steady glow, 1..2 deep slow brightening and dimming per coal). */
  breath: 1,
  /** Slow breeze wave strength sweeping across the bed (0 in reduced motion). */
  breeze: 1,
};

// Shared GLSL: irregular ragged firepit boundary plus domain-warped 3x3 Voronoi coal chunks, each breathing on its own
// slow cycle over U as if breathed on by a gentle breeze.
const BED_GLSL = `
struct CoalSample {
  float bedD;
  float crev;
  float chunkD;
  float glowH;
  float coalH;
  float peak;
  float warmMask;
};

CoalSample sampleBed(vec2 uv) {
  CoalSample o;
  float seedOff = fract(PLAY * 13.73) * 19.0;
  float r = length(uv);
  float edgeNoise = (fbm(uv * 2.3 + seedOff) - 0.5) * 0.34 + (vnoise(uv * 5.4 + seedOff + 3.1) - 0.5) * 0.14;
  o.bedD = (r + edgeNoise) - p_radius;

  // Mild domain warp breaks geometric Voronoi straight lines into jagged natural charcoal chunks.
  vec2 warp = vec2(fbm(uv * 3.1 + seedOff + 2.3) - 0.5, fbm(uv * 3.1 + seedOff + 9.7) - 0.5) * 0.16;
  vec2 gp = (uv + warp) * p_coals + seedOff * 0.35;
  vec2 cell = floor(gp);
  vec2 f = fract(gp);

  float d1 = 8.0;
  float d2 = 8.0;
  vec2 bestId = vec2(0.0);

  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec2 g = vec2(float(i), float(j));
      vec2 cid = cell + g;
      vec2 wcid = mod(cid, 64.0);
      vec2 rnd = vec2(hash21(wcid + 1.3), hash21(wcid + 17.9));
      vec2 diff = g + 0.14 + 0.72 * rnd - f;
      float dist = length(diff);
      float nearer = step(dist, d1);
      d2 = mix(min(d2, dist), d1, nearer);
      d1 = mix(d1, dist, nearer);
      bestId = mix(bestId, wcid, nearer);
    }
  }

  // Each coal chunk breathes independently at 1 or 2 whole cycles per loop period, plus a gentle breeze wave.
  float ph = hash21(bestId + 31.7);
  float cyc = 1.0 + step(0.58, hash21(bestId + 47.3));
  float coalWave = 0.5 + 0.5 * cos(6.2831853 * (cyc * U + ph));
  float windWave = 0.5 + 0.5 * sin(6.2831853 * U - uv.x * 2.1 + PLAY * 6.2831853);
  float dyn = mix(coalWave, windWave, 0.28 * p_breeze);
  float swing = 1.5 * p_breath / (1.0 + p_breath);
  float breathMix = mix(0.62, 0.08 + 0.92 * dyn, swing);

  // Warmer toward the centre of the pit, cooler charred ash along the jagged outer edge.
  float radial = 1.0 - smoothstep(0.14 * p_radius, 0.96 * p_radius, r + edgeNoise * 0.45);
  o.warmMask = radial;
  o.crev = (1.0 - smoothstep(0.02, 0.28, d2 - d1));
  o.chunkD = d1;
  o.coalH = clamp(breathMix * (0.25 + 0.95 * radial) * p_heat, 0.0, 1.45);
  o.glowH = clamp(o.coalH * (0.52 + 0.68 * o.crev), 0.0, 1.45);
  o.peak = clamp(mix(0.28, pow(coalWave, 2.4), swing) * radial * p_heat, 0.0, 1.0);
  return o;
}`;

/**
 * The charred floor bed of coals and glowing deep crevices: c0 is the warm smouldering crust (secondary), c1 is the
 * cooled charred coal top (dark), c2 is the inner crevice heat (primary). Solid on flat themes for zero ghosts.
 */
export const emberAsh = defineShape({
  name: 'ember-ash',
  about: 'An organic floor bed of charred coals with glowing smouldering crevices that dims to dark ash on stop.',
  params: { ...BED, shade: 1 },
  glsl: `${BED_GLSL}
vec4 shape(vec2 uv) {
  float soft = smoothstep(0.1, 0.5, EDGE);
  CoalSample b = sampleBed(uv);
  float alive = step(0.03, p_radius);

  // Solid irregular coal bed; crisp inked outline on toon, chunky solid on pixel, soft edge on neon.
  float body = fill(b.bedD) * alive;
  float rimGlow = soft * 0.36 * clamp(p_heat, 0.0, 1.0) * halo(max(b.bedD, 0.0), 0.2) * alive * (1.0 - smoothstep(0.88, 1.0, length(uv)));
  float cov = max(body, rimGlow);

  // Coals are charred c1 (dark) on cooled crests, smouldering c0 (secondary) along warm crusts and crevices,
  // warming toward c2 (primary) inside active cracks. As p_heat drops on stop, the whole bed dims to dark ash.
  float h = clamp(b.coalH, 0.0, 1.0);
  float crust = smoothstep(0.18, 0.65, b.crev + 0.36 * b.warmMask) * (0.22 + 0.78 * h);
  float crack = smoothstep(0.42, 0.85, b.crev) * h;

  vec3 col = mix(c1 * p_shade, c0, clamp(crust * 0.94, 0.0, 1.0));
  col = mix(col, c2, clamp(crack * 0.45, 0.0, 0.55));

  vec3 painted = inked(col, b.bedD);
  vec3 finalRgb = mix(c0, painted, clamp(body / max(cov, 0.0001), 0.0, 1.0));
  return vec4(finalRgb, cov);
}`,
});

/**
 * The active incandescent embers breathing across the coal bed: c0 is hot ember glow (primary), c1 is the bright
 * breathing ember highlight (accent), c2 is the tiny incandescent peak (core). On flat themes, glowing pockets grow
 * and shrink crisply as each coal breathes, with zero translucent ghosts.
 */
export const emberGlow = defineShape({
  name: 'ember-glow',
  about: 'Individually breathing hot ember chunks and incandescent cracks across a smouldering coal bed.',
  params: { ...BED },
  glsl: `${BED_GLSL}
vec4 shape(vec2 uv) {
  float soft = smoothstep(0.1, 0.5, EDGE);
  CoalSample b = sampleBed(uv);
  float inside = fill(b.bedD) * step(0.03, p_radius) * step(0.04, p_heat);

  // Strong independent coal breathing: hot chunks light up across both their glowing face and crevices.
  float hotVal = clamp(b.coalH * (0.42 + 0.56 * b.crev + 0.46 * (1.0 - smoothstep(0.0, 0.55, b.chunkD))), 0.0, 1.45);

  // Flat themes: crisp solid ember pockets whose area breathes with hotVal (zero see-through alpha or pixel checker).
  // Soft themes: smooth incandescent glow pooling in crevices and breathing coal hearts.
  float flatMask = fillw(0.48 - hotVal, 0.14) * inside;
  float softMask = smoothstep(0.28, 0.9, hotVal) * inside;
  float softHalo = soft * 0.42 * clamp(b.coalH, 0.0, 1.0) * halo(max(0.45 - hotVal, 0.0), 0.24) * inside;
  float cov = mix(flatMask, max(softMask, softHalo), soft);

  // Colour progression: c0 (primary) warm ember -> c1 (accent) bright breathing ember -> c2 (core) tight peak glint.
  float accentBand = mix(step(0.54, hotVal), smoothstep(0.36, 0.76, hotVal), soft);
  float coreSpot = mix(step(1.18, hotVal + 0.2 * b.peak), smoothstep(1.06, 1.38, hotVal + 0.18 * b.peak), soft);

  vec3 col = mix(c0, c1, accentBand * 0.92);
  col = mix(col, c2, coreSpot * 0.6);

  return vec4(col, cov);
}`,
});
