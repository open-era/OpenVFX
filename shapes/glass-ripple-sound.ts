// Custom shapes for energy.glass-ripple-sound: an intact pane or stemmed goblet of glass flexing in rhythmic
// sound waves, travelling ripple bands across its face, and concentric sound arcs fanning in from the left.
// Shapes work in "glass units": uv * QU, where QU is the quad half-size (1.3 for the glass quad, 1.72 for the sound
// quad), and every helper takes uv-normalised distances (d / QU) so theme edge softness and art pixels stay exact.
// Every colour comes from c0, c1 and c2 so a game's recolour reaches all of it.
import { defineShape } from '../core/define.ts';

const GRS_COMMON = `
float grsSdSuper(vec2 p, vec2 r, float n) {
  vec2 a = abs(p) / max(r, vec2(1e-3));
  float k = pow(pow(a.x, n) + pow(a.y, n), 1.0 / n);
  return (k - 1.0) * min(r.x, r.y);
}

float grsSdBox(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - b + r;
  return length(max(d, vec2(0.0))) + min(max(d.x, d.y), 0.0) - r;
}

// Flexible sheet warp in glass units: bends the whole intact silhouette in rhythmic standing waves.
vec2 grsWarp(vec2 p, float flex, float waves, float phase) {
  vec2 q = p;
  q.x -= flex * 0.11 * sin(q.y * waves * 1.5 + phase);
  q.y -= flex * 0.042 * sin(q.x * waves * 2.05 - phase * 0.85);
  return q;
}

// Intact glass outline in glass units: an upright pane at vessel 0 morphing into a stemmed wine goblet at vessel 1.
float grsGlass(vec2 q, float vessel) {
  float v = clamp(vessel, 0.0, 1.0);
  float n = mix(9.0, 2.15, v);
  vec2 bodyC = vec2(0.0, mix(0.0, 0.37, v));
  vec2 bodyR = vec2(mix(0.60, 0.41, v), mix(0.76, 0.38, v));
  float dBody = grsSdSuper(q - bodyC, bodyR, n);
  float sv = smoothstep(0.0, 0.55, v);
  float dStem = grsSdBox(q - vec2(0.0, mix(0.0, -0.27, sv)), vec2(0.055 * sv, 0.29 * sv), 0.045 * sv);
  float dFoot = grsSdSuper(q - vec2(0.0, -0.70), vec2(max(0.37 * sv, 0.004), max(0.095 * sv, 0.004)), 2.3);
  return min(dBody, min(dStem, dFoot));
}

vec4 grsOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 rgb = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(rgb, a);
}
`;

/**
 * The intact glass pane or stemmed wine goblet itself: a cel body on flat styles and a translucent glass wash with
 * a bright bevel rim, sliding diagonal reflections and ink outline on soft ones.
 * c0 primary: bright bevel rim and main reflection; c1 secondary: body of the glass; c2 accent: refraction lines.
 */
export const glassForm = defineShape({
  name: 'glass-ripple-form',
  about: 'An intact glass pane that morphs into a stemmed wine goblet, flexing in rhythmic waves with a bright bevel rim.',
  params: {
    vessel: 0,
    flex: 0.6,
    waves: 4,
    phase: 0,
  },
  glsl: `${GRS_COMMON}
vec4 shape(vec2 uv) {
  float QU = 1.3;
  float isSoft = step(0.2, EDGE);
  float soft = clamp(EDGE * 2.0, 0.0, 1.0) * isSoft;
  float ph = p_phase * 6.2831853;
  vec2 q = grsWarp(uv * QU, p_flex, p_waves, ph);
  float du = grsGlass(q, p_vessel) / QU;

  // Outer refraction halo in soft themes only.
  float glow = halo(max(du, 0.0), 0.20) * soft;

  // Glass body: solid cel tint on flat styles, translucent wash on soft ones.
  float inFill = fillw(du, 0.45);
  vec3 bodyCol = mix(c1, c0, 0.15);
  vec4 col = vec4(bodyCol, inFill * mix(1.0, 0.28, soft));

  // Inner accent refraction line parallel to the rim.
  float rim2 = fillw(abs(du + 0.094) - 0.008, 0.08) * inFill;
  col = grsOver(vec4(c2, rim2 * mix(1.0, 0.85, soft)), col);

  // Sliding diagonal reflection streaks that answer the sound phase.
  float shift = 0.023 * sin(ph);
  float diag = (q.x * 0.78 + q.y * 0.62) / QU;
  float s1 = fillw(abs(diag - 0.075 + shift) - 0.040, 0.12) * inFill;
  float s2 = fillw(abs(diag + 0.185 + shift * 0.6) - 0.018, 0.08) * inFill;
  float s3 = fillw(abs(diag - 0.128 + shift * 0.8) - 0.009, 0.06) * inFill;
  col = grsOver(vec4(c0, s1 * mix(1.0, 0.80, soft)), col);
  col = grsOver(vec4(c2, s2 * mix(1.0, 0.75, soft)), col);
  col = grsOver(vec4(c0, s3 * mix(1.0, 0.85, soft)), col);

  // Bright primary bevel rim covering the outer edge inward; the ink outline trims its outer band on toon.
  float rim = fillw(abs(du + 0.036) - 0.036, 0.14) * inFill;
  col = grsOver(vec4(c0, rim), col);

  // Ink outline (toon) on the inner paint, never on the outer halo.
  col.rgb = inked(col.rgb, du);

  vec4 haloCol = vec4(mix(c0, c2, 0.35), glow * 0.26);
  return grsOver(col, haloCol);
}`,
});

/**
 * Travelling ripple bands across the face of the glass, clipped to its silhouette: each ring has a broad primary
 * band and a hot core crest, with a soft secondary refraction wash between them in soft themes.
 * c0 core: hot crest; c1 primary: broad ripple band; c2 secondary: refraction wash between crests.
 */
export const glassRipple = defineShape({
  name: 'glass-ripple-bands',
  about: 'Concentric ripple bands travelling across an intact glass surface clipped to its silhouette.',
  params: {
    vessel: 0,
    flex: 0.6,
    waves: 4,
    phase: 0,
    bands: 4,
    gain: 0.8,
  },
  glsl: `${GRS_COMMON}
vec4 shape(vec2 uv) {
  float QU = 1.3;
  float isSoft = step(0.2, EDGE);
  float soft = clamp(EDGE * 2.0, 0.0, 1.0) * isSoft;
  vec2 q = grsWarp(uv * QU, p_flex, p_waves, p_phase * 6.2831853);
  float du = grsGlass(q, p_vessel) / QU;
  float inside = fillw(du + 0.085, 0.35);

  vec2 src = vec2(-1.15, 0.0);
  float rr = length(q - src) + 1e-4;
  float freq = max(p_bands, 1.0) * 4.8;
  float cyc = (rr - 0.55) * freq / 6.2831853 - p_phase;
  float ph = fract(cyc);
  float db = min(ph, 1.0 - ph) * 6.2831853 / freq / QU;

  float gain = clamp(p_gain, 0.0, 1.0);
  float flatG = mix(gain, 1.0, isSoft);
  float halfW = (0.020 + 0.011 * gain) / QU;
  float crest = stroke(db, halfW * flatG);
  float mid = stroke(db, halfW * 2.3 * flatG);
  float glow = halo(db, 0.13 / QU) * soft;
  float wash = 0.5 - 0.5 * cos(cyc * 6.2831853);

  vec3 rgb = mix(c2, c1, clamp(mid * 0.85 + wash * 0.55 * soft, 0.0, 1.0));
  rgb = mix(rgb, c0, clamp(crest, 0.0, 1.0));
  float a = max(max(crest, mid * mix(1.0, 0.66, soft)), (glow * 0.42 + wash * 0.14 * soft) * gain);
  a = clamp(a, 0.0, 1.0) * inside * flatG;
  return vec4(rgb, a);
}`,
});

/**
 * Concentric sound-wave arcs fanning rightward from a source left of the glass, across its face. Each arc has a
 * broad accent band with a hot core stripe; soft themes add a primary glow.
 * c0 accent: arc band; c1 core: bright stripe inside each arc; c2 primary: soft outer glow.
 */
export const soundArc = defineShape({
  name: 'glass-ripple-sound-arc',
  about: 'Concentric sound-wave arcs fanning toward the glass, each with a broad band and a bright core stripe.',
  params: {
    phase: 0,
    reach: 1,
    count: 4,
    thick: 1,
    gain: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float QU = 1.72;
  float isSoft = step(0.2, EDGE);
  float soft = clamp(EDGE * 2.0, 0.0, 1.0) * isSoft;
  vec2 r = uv * QU - vec2(-1.55, 0.0);
  float rr = length(r) + 1e-4;
  float ang = atan(r.y, r.x);
  float cnt = clamp(p_count, 1.0, 6.0);
  float Rmax = 2.35 * clamp(p_reach, 0.4, 1.4);
  float ph = fract(p_phase);

  // Fan toward the glass only (rightward), narrowing and fading toward its edges.
  float fan = (1.0 - smoothstep(0.30, 0.54, abs(ang))) * smoothstep(-0.30, 0.25, r.x / rr);
  float envR = smoothstep(0.06, 0.42, rr) * (1.0 - smoothstep(Rmax * 0.86, Rmax, rr));
  float fade = fan * envR;
  float thin = smoothstep(0.0, 0.55, fade);
  float alive = step(0.002, p_thick);

  float acc = 0.0;
  float coreAcc = 0.0;
  float glowAcc = 0.0;
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    float vis = step(fi, cnt - 0.5) * alive;
    float ri = ((fi + ph) / cnt) * Rmax;
    float wU = (0.050 + 0.046 * (ri / max(Rmax, 1e-3))) * p_thick / QU;
    float dU = (rr - ri) / QU;
    float lineSoft = stroke(dU, wU) * fade * vis;
    float lineFlat = stroke(dU, wU * thin) * vis;
    acc = max(acc, mix(lineFlat, lineSoft, isSoft));
    float cwU = wU * 0.40;
    float cSoft = stroke(dU, cwU) * fade * vis;
    float cFlat = stroke(dU, cwU * thin) * vis;
    coreAcc = max(coreAcc, mix(cFlat, cSoft, isSoft));
    glowAcc = max(glowAcc, halo(abs(dU), 0.11 / QU) * fade * soft * vis);
  }

  vec3 rgb = mix(c0, c1, clamp(coreAcc, 0.0, 1.0));
  rgb = mix(rgb, c2, clamp(glowAcc * 0.55, 0.0, 1.0));
  float a = clamp(max(max(acc, coreAcc * 0.92), glowAcc * 0.55), 0.0, 1.0) * clamp(p_gain, 0.0, 1.0);
  a *= 1.0 - smoothstep(0.96, 0.995, max(abs(uv.x), abs(uv.y)));
  return vec4(rgb, a);
}`,
});
