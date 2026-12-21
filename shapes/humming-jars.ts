import { defineShape } from '../core/index.ts';

export const hummingJar = defineShape({
  name: 'humming-jar',
  about: 'A rounded glass jar whose liquid churns with cream swirls and settles into pale layers at its base.',
  params: { layer: 0, level: 0.1, agitate: 1, settle: 0, strata: 4, hum: 0.8, phase: 0, pulse: 0, gleam: 0.07 },
  glsl: `float jarRound(vec2 q, vec2 halfSize, float r) {
  vec2 v = abs(q) - halfSize + r;
  return length(max(v, vec2(0.0))) + min(max(v.x, v.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  vec2 q = uv;
  float body = jarRound(q + vec2(0.0, 0.10), vec2(0.56, 0.72), 0.20);
  float neck = jarRound(q - vec2(0.0, 0.67), vec2(0.39, 0.13), 0.05);
  if (p_layer < 0.5) {
    float outer = min(body, neck);
    float line = stroke(outer + 0.012, 0.034);
    float foot = stroke(body + 0.085, 0.065) * (1.0 - smoothstep(-0.72, -0.50, q.y));
    float lip = fillw(jarRound(q - vec2(0.0, 0.785), vec2(0.44, 0.032), 0.028), 0.08);
    float ridge = stroke(jarRound(q - vec2(0.0, 0.575), vec2(0.43, 0.022), 0.02) + 0.012, 0.020);
    float gleam = fillw(jarRound(q - vec2(-0.40, 0.14), vec2(p_gleam, 0.26), p_gleam), 0.07);
    float dot = fillw(length(q - vec2(-0.40, -0.26)) - 0.038, 0.07);
    float inside = fillw(outer, 0.12);
    vec3 glass = mix(c1, c0, 0.30 + 0.34 * smoothstep(-0.45, 0.55, q.y));
    glass = mix(glass, c2, 0.55 * line + 0.40 * foot);
    glass = mix(glass, c0, 0.60 * lip);
    glass = mix(glass, c2, 0.80 * max(gleam, dot));
    float alpha = max(max(line, foot), max(max(lip, ridge), max(gleam, dot)));
    if (EDGE > 0.2) alpha = max(alpha, 0.10 * inside);
    glass = inked(glass, outer * 2.2);
    return vec4(glass, alpha);
  }
  if (p_layer < 1.5) {
    float cavity = jarRound(q + vec2(0.0, 0.06), vec2(0.49, 0.63), 0.15);
    float xn = clamp(q.x / 0.49, -1.0, 1.0);
    float arc = sqrt(max(0.0, 1.0 - xn * xn));
    float amp = p_hum * (0.012 + 0.045 * p_agitate);
    float ripple = amp * sin(p_pulse * 2.0 + xn * 5.2 + p_phase)
      + p_hum * 0.016 * sin(p_pulse * 3.0 - xn * 7.4 + p_phase * 1.6);
    float top = p_level - 0.075 * arc + ripple;
    float bath = max(cavity, q.y - top);
    float cover = fillw(bath, 0.1);
    float liquidH = max(0.3, top + 0.69);
    float depth = clamp((top - q.y) / liquidH, 0.0, 1.0);
    vec3 col = mix(c0, c1, smoothstep(0.05, 0.95, depth));
    col = mix(col, c2, 0.12 * (1.0 - smoothstep(0.0, 0.2, depth)));
    float t = p_pulse;
    float wob = sin(6.5 * depth + 2.4 * xn + 0.7 * t + p_phase);
    float curl = sin(9.0 * depth - 3.1 * xn + 2.0 * wob + 1.1 * t + p_phase * 1.3);
    float swirl = sin(4.2 * xn + 5.0 * depth + 1.4 * wob + 1.2 * curl + 0.7 * t + p_phase);
    float cream = smoothstep(0.05, 0.55, swirl) * p_agitate;
    vec3 creamCol = mix(c2, c0, 0.08 + 0.15 * depth);
    col = mix(col, creamCol, cream * 0.95);
    float zb = clamp((q.y + 0.69) / liquidH, 0.0, 1.0);
    float bed = p_settle * 0.72;
    float inBed = smoothstep(bed + 0.02, bed - 0.02, zb) * smoothstep(0.0, 0.08, p_settle);
    float nStrata = max(2.0, floor(p_strata + 0.5));
    float bandPos = zb / max(bed, 0.001) * nStrata;
    float bandWave = 0.055 * sin(xn * 4.2 + p_phase + 0.7 * t) * (1.0 - 0.55 * p_settle);
    float banded = bandPos + bandWave;
    float band = fract(banded);
    float bandIndex = mod(floor(banded), 2.0);
    vec3 bedCol = mix(mix(c1, c0, 0.15) * 0.78, mix(c2, c0, 0.12), bandIndex);
    col = mix(col, bedCol, inBed * 0.96);
    float bandUv = max(0.001, bed * liquidH / nStrata);
    float seam = min(band, 1.0 - band) * bandUv;
    float seamLine = stroke(seam, 0.010) * inBed;
    col = mix(col, mix(c1, c0, 0.25) * 0.7, seamLine * 0.6);
    float bedEdge = stroke(abs(zb - bed) * liquidH, 0.011) * smoothstep(0.04, 0.14, p_settle);
    col = mix(col, mix(c2, c0, 0.20), bedEdge);
    float surfaceLine = stroke(q.y - top, 0.013) * (1.0 - smoothstep(0.92, 1.0, abs(xn)));
    col = mix(col, mix(c2, c0, 0.20), surfaceLine * 0.9);
    col = inked(col, bath * 2.4);
    return vec4(col, cover);
  }
  return vec4(0.0);
}`,
});

export const humPulse = defineShape({
  name: 'hum-pulse',
  about: 'Paired breathing arcs at the sides of a jar, like the hum of vibrating glass.',
  params: { phase: 0, pulse: 0, strength: 0.8 },
  glsl: `vec4 shape(vec2 uv) {
  float ax = abs(uv.x);
  vec2 p = vec2(ax, uv.y + 0.03);
  float r = length(p);
  float amp = 0.13 * p_strength;
  float r1 = 0.74 + amp * sin(p_pulse + p_phase);
  float r2 = 0.60 + amp * 0.72 * sin(p_pulse - 0.9 + p_phase * 1.3 + 1.2);
  float w1 = 0.016 + 0.006 * p_strength + 0.006 * cos(p_pulse + p_phase);
  float w2 = 0.012 + 0.005 * p_strength + 0.004 * cos(p_pulse - 0.9 + p_phase * 1.3 + 1.2);
  float fan = smoothstep(0.40, 0.48, ax) * (1.0 - smoothstep(0.48 * r, 0.68 * r, abs(p.y)));
  float ring1 = stroke(r - r1, w1);
  float ring2 = stroke(r - r2, w2);
  float coverage = max(ring1, ring2) * fan;
  float heat = clamp((r - 0.50) / 0.36, 0.0, 1.0);
  vec3 col = mix(c2, c0, smoothstep(0.0, 0.35, heat));
  col = mix(col, c1, smoothstep(0.45, 1.0, heat) * 0.72);
  col = mix(col, c2, 0.30 * ring2 * (0.45 + 0.25 * p_strength));
  return vec4(col, coverage);
}`,
});
