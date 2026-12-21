import { defineShape } from '../core/define.ts';

/** Warm wash on the audience floor, sweeping row by row away from the stage lip. */
export const floodWash = defineShape({
  name: 'flood-wash',
  about: 'A warm stage wash fanning out across the audience floor, lighting rows of seated figures one row at a time.',
  params: { front: 1, rows: 7, phase: 0, power: 1, calm: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float t = 6.2831853 * (U + p_phase);
  float front = clamp(p_front, 0.0, 1.0);
  float ff = front * 0.94;
  float rows = clamp(p_rows, 2.0, 14.0);
  float power = clamp(p_power, 0.0, 1.0);
  float calm = clamp(p_calm, 0.0, 1.0);
  float f = clamp((1.0 - uv.y) * 0.5, 0.0, 1.0);
  float fanW = mix(0.13, 0.82, pow(f, 0.82));
  float ax = abs(uv.x) / max(fanW, 0.001);
  float across = uv.x / max(fanW, 0.001);
  float rf = f * rows;
  float ri = floor(rf);
  float rv = rf - ri;
  float rowCenter = (ri + 0.5) / rows;
  float rowLit = smoothstep(rowCenter - 0.015, rowCenter + 0.08, front);
  float stagger = mod(ri, 2.0) * 0.5;
  float sx = across * 3.4 + stagger;
  float cell = fract(sx) - 0.5;
  float dh = length(vec2(cell / 0.17, (rv - 0.40) / 0.17));
  float ds = length(vec2(cell / 0.34, (rv - 0.84) / 0.34));
  float fig = min(dh, ds);
  if (EDGE < 0.2) {
    float dFan = max(abs(uv.x) - fanW, max((f - ff) * 2.0, (0.014 - f) * 2.0));
    float rowOn = step(rowCenter, front) * step(0.02, front);
    float inFig = step(fig, 1.0) * rowOn;
    float inEdge = smoothstep(0.78, 0.96, ax);
    float inBand = step(ff - 0.10, f) * step(f, ff) * step(abs(uv.x), fanW);
    vec3 col = c0;
    col = mix(col, c1, max(inEdge * 0.9, inFig));
    col = mix(col, c2, inBand);
    float a = fillw(dFan, 0.25);
    return vec4(inked(col, dFan), a);
  }
  float prof = 1.0 - smoothstep(0.60, 1.02, ax);
  float nearSrc = smoothstep(0.0, 0.07, f);
  float lit = (1.0 - smoothstep(ff - 0.05, ff + 0.012, f)) * step(0.001, front);
  float df = (f - ff) / 0.10;
  float head = exp(-df * df) * smoothstep(0.001, 0.02, front);
  float body = lit * prof * nearSrc;
  float shimmer = 0.90 + 0.10 * (1.0 - 0.5 * calm) * sin(t + f * 12.0 - uv.x * 5.0);
  float figMix = (1.0 - smoothstep(0.86, 1.04, fig)) * rowLit;
  vec3 col = mix(c1, c0, clamp(0.15 + 0.72 * prof, 0.0, 1.0));
  col = mix(col, c2, clamp(head * 0.85 + figMix * 0.45 + body * 0.15, 0.0, 1.0));
  col = mix(col, c1, (1.0 - figMix) * rowLit * 0.45 * body);
  float a = clamp(body * (0.30 + 0.70 * head) * (0.75 + 0.25 * figMix) * shimmer, 0.0, 1.0);
  return vec4(col, a * power * 0.88);
}`,
});

/** Warm shafts thrown from the stage flood over the house, lying on the floor plane. */
export const floodBeams = defineShape({
  name: 'flood-beams',
  about: 'A fan of warm stage light shafts projected across the audience floor from the stage lip.',
  params: { front: 1, beams: 5, phase: 0, power: 1, calm: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float t = 6.2831853 * (U + p_phase);
  float front = clamp(p_front, 0.0, 1.0);
  float ff = front * 0.94;
  float count = clamp(p_beams, 1.0, 8.0);
  float power = clamp(p_power, 0.0, 1.0);
  float calm = clamp(p_calm, 0.0, 1.0);
  float f = clamp((1.0 - uv.y) * 0.5, 0.0, 1.0);
  float fanW = mix(0.13, 0.82, pow(f, 0.82));
  float across = uv.x / max(fanW, 0.001);
  float swayAmp = 0.03 * (1.0 - 0.7 * calm);
  float sway = swayAmp * sin(t + f * 5.0);
  if (EDGE < 0.2) {
    float best = 99.0;
    float tone = 0.0;
    for (int i = 0; i < 8; ++i) {
      if (float(i) < count - 0.5) {
        float fi = count > 1.5 ? float(i) / (count - 1.0) : 0.5;
        float s = hash21(vec2(float(i) + 2.0, PLAY * 9.0 + 1.0));
        float axis = (2.0 * fi - 1.0) * 0.72 * pow(f, 0.92) + sway * (0.6 + 0.8 * s);
        float w = (0.026 + 0.088 * f) * (0.72 + 0.5 * s);
        float endF = ff * (0.70 + 0.30 * s);
        float d = max(abs(across - axis) - w, (f - endF) * 2.0 / max(fanW, 0.18));
        if (d < best) { best = d; tone = s; }
      }
    }
    float dOut = max(best * fanW, (0.03 - f) * 2.0);
    vec3 fc = mix(c1, c0, step(0.35, tone));
    float a = fillw(dOut, 0.20);
    return vec4(inked(fc, dOut), a);
  }
  float nearSrc = smoothstep(0.015, 0.09, f);
  float reach = (1.0 - smoothstep(ff - 0.07, ff + 0.01, f)) * step(0.01, front);
  float acc = 0.0;
  for (int i = 0; i < 8; ++i) {
    if (float(i) < count - 0.5) {
      float fi = count > 1.5 ? float(i) / (count - 1.0) : 0.5;
      float s = hash21(vec2(float(i) + 2.0, PLAY * 9.0 + 1.0));
      float axis = (2.0 * fi - 1.0) * 0.72 * pow(f, 0.92) + sway * (0.6 + 0.8 * s);
      float w = (0.05 + 0.15 * f) * (0.72 + 0.5 * s);
      float dx = abs(across - axis) / max(w, 0.001);
      float core = 1.0 - smoothstep(0.0, 1.0, dx);
      float flick = 0.85 + 0.15 * (1.0 - 0.6 * calm) * sin(t * 1.4 + fi * 5.0 + f * 3.0);
      acc += core * core * flick;
    }
  }
  float edge = 1.0 - smoothstep(0.84, 1.02, abs(across));
  float strength = clamp(acc * nearSrc * reach * edge * 0.85, 0.0, 1.4);
  vec3 col = mix(c2, c0, clamp(strength * 1.05, 0.0, 1.0));
  col = mix(col, c1, clamp(strength * 1.2 - 0.65, 0.0, 1.0));
  float a = clamp(strength * 0.40, 0.0, 1.0) * power;
  return vec4(col, a);
}`,
});

/** Ordinary fallback for the warm haze volume: a billowing lit haze bank rolling out over the crowd. */
export const floodHaze = defineShape({
  name: 'flood-haze',
  about: 'A billowing bank of warm lit haze hanging over the audience.',
  params: { front: 1, heavy: 1, phase: 0, power: 1, calm: 0 },
  glsl: `float hazeSd(vec2 p) {
  float d = (length((p - vec2(-0.38, -0.06)) / vec2(0.30, 0.30)) - 1.0) * 0.30;
  d = min(d, (length((p - vec2(0.02, 0.14)) / vec2(0.36, 0.36)) - 1.0) * 0.36);
  d = min(d, (length((p - vec2(0.42, -0.08)) / vec2(0.28, 0.28)) - 1.0) * 0.28);
  return d;
}
vec4 shape(vec2 uv) {
  float t = 6.2831853 * (U + p_phase);
  float front = clamp(p_front, 0.0, 1.0);
  float heavy = clamp(p_heavy, 0.15, 2.0);
  float power = clamp(p_power, 0.0, 1.0);
  float calm = clamp(p_calm, 0.0, 1.0);
  if (EDGE < 0.2) {
    float sc = (0.55 + 0.35 * smoothstep(0.05, 0.55, front)) * smoothstep(0.0, 0.16, power);
    float safe = max(sc, 0.02);
    vec2 qs = uv / safe;
    float d = hazeSd(qs) * safe;
    float dLow = hazeSd(qs - vec2(0.0, -0.14)) * safe;
    float dHigh = hazeSd((qs + vec2(0.04, -0.12)) * 1.45) * safe;
    vec3 col = c1;
    col = mix(col, c2, step(dLow, 0.0));
    col = mix(col, c0, step(dHigh, 0.0));
    float gate = step(0.015, sc);
    float a = fillw(d, 0.30) * gate;
    return vec4(inked(col, d), a);
  }
  float grow = 0.5 + 0.5 * smoothstep(0.0, 0.6, front);
  vec2 np = uv * vec2(2.3, 2.6) / max(grow, 0.35) + vec2(0.22 * sin(t * 0.6 + p_phase * 5.0), -0.32 * U * (1.0 - 0.6 * calm) + p_phase * 4.0);
  float n1 = fbm(np + 1.7);
  float n2 = fbm(np * 1.9 + 4.1);
  vec2 qq = uv / max(grow, 0.35);
  float dc = hazeSd(qq) * grow;
  float body = 1.0 - smoothstep(-0.10, 0.26, dc);
  float dens = clamp(body * (0.55 + 0.6 * n1) * (0.45 + 0.4 * heavy), 0.0, 1.0);
  vec3 col = mix(c2, c1, clamp(0.15 + 0.45 * n1 + 0.25 * body, 0.0, 1.0));
  col = mix(col, c0, clamp(body * body * (0.25 + 0.35 * n2), 0.0, 1.0));
  return vec4(col, clamp(dens * 0.5, 0.0, 0.62) * power);
}`,
});
