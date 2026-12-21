import { defineShape } from '../core/define.ts';

/**
 * Two combs of vertical spectral lines, one per star, laid across a band. Their spacing, line widths and
 * heights vary with the play seed. As `sep` closes, a line of the first set and a line of the second set
 * slide together, overlap and blend toward the third colour, while `merge` brings up the bright core.
 */
export const spectrumComb = defineShape({
  name: 'binary-spectrum-comb',
  about: 'Two combs of vertical spectral lines that drift together, overlap and merge into one brighter comb.',
  params: {
    lines: 6,
    width: 0.06,
    field: 1.9,
    sep: 0.19,
    shift: 0,
    merge: 0,
    grow: 1,
    tall: 0.82,
    seed: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float softMul = smoothstep(0.2, 0.55, EDGE);
  float n = clamp(floor(p_lines + 0.5), 4.0, 8.0);
  float w = max(p_width, 0.008);
  float spacing = 2.0 * p_field / n;
  float growGate = smoothstep(0.0, 0.04, p_grow);
  float covA = 0.0;
  float covB = 0.0;
  float glowA = 0.0;
  float glowB = 0.0;
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float on = step(fi + 0.5, n);
    float r1 = hash21(vec2(fi + 1.3, 7.1 + p_seed));
    float r2 = hash21(vec2(fi + 4.7, 13.9 + p_seed));
    float r3 = hash21(vec2(fi + 9.1, 23.7 + p_seed));
    float xc = -p_field + spacing * (fi + 0.5) + (r1 - 0.5) * spacing * 0.28;
    float xA = xc - p_sep + p_shift;
    float xB = xc + p_sep + p_shift;
    float wiA = w * (0.58 + 0.72 * r2);
    float wiB = w * (0.58 + 0.72 * r3);
    float hiA = p_tall * p_grow * (0.6 + 0.4 * r1);
    float hiB = p_tall * p_grow * (0.6 + 0.4 * r2);
    float dA = max(abs(q.x - xA) - wiA, abs(q.y) - hiA);
    float dB = max(abs(q.x - xB) - wiB, abs(q.y) - hiB);
    covA = max(covA, fillw(dA, 0.14) * on * growGate);
    covB = max(covB, fillw(dB, 0.14) * on * growGate);
    glowA = max(glowA, halo(max(dA, 0.0), 0.1 + 2.2 * wiA) * on * growGate);
    glowB = max(glowB, halo(max(dB, 0.0), 0.1 + 2.2 * wiB) * on * growGate);
  }
  float cov = max(covA, covB);
  float both = min(covA, covB);
  vec3 lineCol = (c0 * covA + c1 * covB) / max(covA + covB, 0.0001);
  lineCol = mix(lineCol, c2, both * p_merge);
  vec3 glowCol = (c0 * glowA + c1 * glowB) / max(glowA + glowB, 0.0001);
  glowCol = mix(glowCol, c2, p_merge * 0.85);
  float glowAlpha = max(glowA, glowB) * softMul * 0.55;
  float weight = cov + glowAlpha * (1.0 - cov);
  vec3 rgb = (lineCol * cov + glowCol * glowAlpha * (1.0 - cov)) / max(weight, 0.0001);
  return vec4(rgb, max(cov, glowAlpha));
}`,
});

/**
 * The wash of light behind a spectrum band: a soft pool in soft styles, a crisp oval outline frame in flat styles.
 * Carries a `width` input so a flat theme thins the outline on fade instead of leaving a ghost.
 */
export const spectrumWash = defineShape({
  name: 'binary-spectrum-wash',
  about: 'Soft elliptical wash of light behind a band; an outlined oval frame in flat styles.',
  params: { radius: 0.88, power: 2.2, width: 0.055 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  if (EDGE <= 0.2) {
    float d = abs(r - p_radius) - p_width * 0.5;
    return vec4(c0, fillw(d, 0.1));
  }
  float x = clamp(1.0 - r / p_radius, 0.0, 1.0);
  return vec4(mix(c0, c1, x * x), pow(x, p_power));
}`,
});

/**
 * The brief flash when the two line sets lock together: a soft elliptical glow in soft styles, a crisp horizontal
 * bar across the band in flat styles (its thickness is the `width` input, so it narrows and vanishes cleanly).
 */
export const spectrumFlash = defineShape({
  name: 'binary-spectrum-flash',
  about: 'Close light flash behind a band; a crisp horizontal bar in flat styles.',
  params: { radius: 0.86, power: 2, width: 0.2 },
  glsl: `vec4 shape(vec2 uv) {
  if (EDGE <= 0.2) {
    float d = max(abs(uv.y) - p_width, abs(uv.x) - 0.82);
    float heat = 1.0 - smoothstep(0.0, 0.82, abs(uv.x));
    return vec4(mix(c0, c1, heat), fillw(d, 0.1));
  }
  float r = length(uv);
  float x = clamp(1.0 - r / p_radius, 0.0, 1.0);
  return vec4(mix(c0, c1, x * x), pow(x, p_power));
}`,
});
