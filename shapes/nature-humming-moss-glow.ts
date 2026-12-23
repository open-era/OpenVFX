// Shape for nature.humming-moss-glow: a lush asymmetric cluster of organic sphagnum moss hummock cushions
// that brighten sequentially as a rolling low hum wave passes from the far side toward the viewer.
import { defineShape } from '../core/define.ts';

/**
 * Sphagnum moss hummock cluster (`space: 'ground'`): six organic mossy mounds (`c2`), brightened sequentially
 * (`c0`) with crisp hummock contour crowns as the rolling hum wave crosses from back (+y) to front (-y),
 * plus luminous acoustic ridge highlights and glowing dew-tuft buds (`c1`). Padded inside -1..1 with edgeFade.
 */
export const mossHummocks = defineShape({
  name: 'moss-hummocks',
  about:
    'A lush cluster of organic sphagnum moss hummocks on the ground: c0 brightened moss crests under the hum wave, ' +
    'c1 glowing acoustic ridge and dew tufts, c2 shaded deep moss cushions. Pass solid: 1 on flat themes.',
  params: {
    /** Wave front position along y: 0 at far back (+0.85), 1 at near front (-0.85). */
    wave: 0.5,
    /** Width of the brightening hum ridge in quad units (0.18..0.78). */
    ridge: 0.42,
    /** Luminous gain of the brightened moss crests and dew tufts (0.25..1.5). */
    gain: 0.9,
    /** Per-play angle rotation offset in turns. */
    phase: 0,
    /** 1 draws crisp opaque flat-style cushions; 0 draws soft glowing woodland moss. */
    solid: 0,
  },
  glsl: `
float mhSmin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
vec4 mhOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
float mhCushion(vec2 p, vec2 c, vec2 rad) {
  vec2 q = (p - c) / rad;
  float ang = atan(q.y, q.x);
  float bumpy = 1.0 + 0.055 * sin(ang * 5.0 + c.x * 8.0) + 0.03 * cos(ang * 3.0 - c.y * 7.0);
  return (length(q) - bumpy) * min(rad.x, rad.y);
}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float G = clamp(p_gain, 0.2, 1.6);
  float RW = clamp(p_ridge, 0.14, 0.85);
  float edgeFade = 1.0 - smoothstep(0.82, 0.98, length(uv));

  // Pad slightly inward so outer mossy glow never clips at the +-1.0 border.
  vec2 p = rot2((p_phase - 0.5) * 0.28) * (uv * 1.15);

  // Six asymmetric overlapping sphagnum moss hummocks forming a natural wide woodland bog meadow.
  vec2 c1p = vec2(-0.36, 0.28);
  vec2 c2p = vec2(0.10, 0.38);
  vec2 c3p = vec2(0.44, 0.06);
  vec2 c4p = vec2(-0.04, 0.00);
  vec2 c5p = vec2(-0.42, -0.18);
  vec2 c6p = vec2(0.16, -0.34);
  float d1 = mhCushion(p, c1p, vec2(0.36, 0.27));
  float d2 = mhCushion(p, c2p, vec2(0.40, 0.27));
  float d3 = mhCushion(p, c3p, vec2(0.35, 0.29));
  float d4 = mhCushion(p, c4p, vec2(0.44, 0.32));
  float d5 = mhCushion(p, c5p, vec2(0.35, 0.28));
  float d6 = mhCushion(p, c6p, vec2(0.42, 0.27));
  float dA = mhSmin(mhSmin(d1, d2, 0.10), d3, 0.10);
  float dB = mhSmin(mhSmin(d4, d5, 0.10), d6, 0.10);
  float dCluster = mhSmin(dA, dB, 0.11);
  float inMoss = fill(dCluster);

  // Rolling hum front sweeping smoothly from far back (+0.92) toward viewer (-0.92).
  float waveY = mix(0.92, -0.92, clamp(p_wave, 0.0, 1.0));
  float waveCurve = waveY + 0.07 * sin(p.x * 4.2 + p_wave * 6.2831853);
  float distWave = abs(p.y - waveCurve);
  float sigma = max(RW * 0.72, 0.10);
  float humMask = exp(-pow(distWave / sigma, 2.0));

  // Per-hummock brightening so each individual cushion lights up as the hum wave crosses it
  // and slides back into deep bog shade behind the wave.
  float h1 = exp(-pow(abs((c1p.y - waveY) / sigma), 2.0));
  float h2 = exp(-pow(abs((c2p.y - waveY) / sigma), 2.0));
  float h3 = exp(-pow(abs((c3p.y - waveY) / sigma), 2.0));
  float h4 = exp(-pow(abs((c4p.y - waveY) / sigma), 2.0));
  float h5 = exp(-pow(abs((c5p.y - waveY) / sigma), 2.0));
  float h6 = exp(-pow(abs((c6p.y - waveY) / sigma), 2.0));
  float lit1 = fill(d1 + 0.055) * mix(h1, smoothstep(0.18, 0.52, h1 * (0.68 + 0.45 * G)), S);
  float lit2 = fill(d2 + 0.055) * mix(h2, smoothstep(0.18, 0.52, h2 * (0.68 + 0.45 * G)), S);
  float lit3 = fill(d3 + 0.055) * mix(h3, smoothstep(0.18, 0.52, h3 * (0.68 + 0.45 * G)), S);
  float lit4 = fill(d4 + 0.055) * mix(h4, smoothstep(0.18, 0.52, h4 * (0.68 + 0.45 * G)), S);
  float lit5 = fill(d5 + 0.055) * mix(h5, smoothstep(0.18, 0.52, h5 * (0.68 + 0.45 * G)), S);
  float lit6 = fill(d6 + 0.055) * mix(h6, smoothstep(0.18, 0.52, h6 * (0.68 + 0.45 * G)), S);
  float moundGlow = max(max(lit1, lit2), max(max(lit3, lit4), max(lit5, lit6)));

  // 1. Deep shaded bog moss cluster base in c2.
  float baseA = max(inMoss * mix(0.66 + 0.28 * max(humMask, moundGlow), 1.0, S), (1.0 - S) * EDGE * 0.62 * halo(max(dCluster, 0.0), 0.14 * G) * edgeFade);
  vec4 col = vec4(c2, clamp(baseA, 0.0, 1.0));

  // 2. Individual hummock cushions brightening in pure c0 as the hum wave rolls over each mound.
  float crownSoft = clamp((0.18 + 0.82 * moundGlow) * (0.55 + 0.48 * G), 0.0, 1.0) * fill(min(min(d1, d2), min(min(d3, d4), min(d5, d6))) + 0.055);
  float crownFlat = step(0.32, moundGlow);
  col = mhOver(vec4(c0, clamp(inMoss * mix(crownSoft, crownFlat, S), 0.0, 1.0)), col);

  // 3. Crisp leading acoustic hum crest highlight in pure c1 along the rolling wave front.
  float crestSoft = inMoss * pow(humMask, 1.65) * clamp(0.40 + 0.46 * G, 0.0, 1.0);
  float crestFlat = inMoss * fillw(distWave - max(0.05 + 0.045 * RW, 0.9 * PIXEL), 0.12) * step(0.22, G);
  col = mhOver(vec4(c1, clamp(mix(crestSoft, crestFlat, S), 0.0, 1.0)), col);

  // 4. Glowing moss spore-tuft buds atop the six hummocks in c1 (swell & gleam as the hum wave passes each mound).
  float tuftBase = 0.044 + 0.036 * G;
  float dTufts = min(
    min(length(p - (c1p + vec2(0.02, 0.02))) - tuftBase * (0.65 + 0.65 * h1),
        length(p - (c2p + vec2(0.00, 0.02))) - tuftBase * (0.65 + 0.65 * h2)),
    min(
      min(length(p - (c3p + vec2(-0.02, 0.02))) - tuftBase * (0.65 + 0.65 * h3),
          length(p - (c4p + vec2(0.00, 0.02))) - tuftBase * (0.78 + 0.72 * h4)),
      min(length(p - (c5p + vec2(0.02, 0.02))) - tuftBase * (0.65 + 0.65 * h5),
          length(p - (c6p + vec2(0.00, 0.02))) - tuftBase * (0.65 + 0.65 * h6))
    )
  );
  float tuftA = inMoss * max(fillw(dTufts, tuftBase * 1.45), (1.0 - S) * EDGE * 0.85 * halo(max(dTufts, 0.0), 0.12 * G) * edgeFade);
  col = mhOver(vec4(c1, clamp(tuftA, 0.0, 1.0)), col);

  // Subtle contour rim along the moss bog edge brightened in c0 near the wave.
  float rimW = max(0.034, 0.85 * PIXEL);
  float dRim = abs(dCluster + rimW * 0.5) - rimW * 0.5;
  col = mhOver(vec4(c0, clamp(fillw(dRim, 0.08) * mix(0.35 + 0.65 * humMask, 0.55 + 0.45 * humMask, S), 0.0, 1.0)), col);

  return vec4(inked(col.rgb, dCluster * 1.75), clamp(col.a, 0.0, 1.0));
}`,
});
