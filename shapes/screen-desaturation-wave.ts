// Screen shapes for screen.desaturation-wave: a sweeping arched wave front that washes across the scene
// (directionally along any angle or radially from the origin), laying down a desaturated wash, sculpted multi-band
// wave crest, directional current wake, and soft perimeter vignette before washing cleanly away.
// uv spans -1..1 across the screen; (uv - ANCHOR) * vec2(ASPECT, 1.0) gives round, effect-centred coordinates.
import { defineShape } from '../core/define.ts';

// Shared GLSL helpers: luminance desaturation without literal colour constructors, plus unified linear/radial
// wave coordinate with a graceful sweeping arch and smooth organic undulation.
const WAVE_COMMON = `
float waveLum(vec3 c) {
  return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
}
vec3 waveTone(vec3 c, float sat) {
  float l = waveLum(c);
  return mix(vec3(l), c, sat);
}
vec3 waveCoords(vec2 uv, float ang, float radial, float drift, float rip) {
  vec2 dir = vec2(cos(ang), sin(ang));
  vec2 perp = vec2(-dir.y, dir.x);
  vec2 sc = uv * vec2(ASPECT, 1.0);
  float maxProj = max(abs(dir.x) * ASPECT + abs(dir.y), 0.01);
  float maxPerp = max(abs(perp.x) * ASPECT + abs(perp.y), 0.01);
  float linCoord = (dot(sc, dir) / maxProj) * 0.5 + 0.5;
  float across = dot(sc, perp) / maxPerp;

  float s1 = fract(SEED * 17.31 + PLAY * 9.47);
  float s2 = fract(SEED * 29.73 + PLAY * 5.83);
  // Smooth low-frequency flow noise + graceful forward arch so the front reads as a sweeping wave, not a vertical wipe.
  float linN = fbm(vec2(across * 1.35 + s1 * 5.3, linCoord * 1.4 - drift * 0.55 + s2 * 3.7));
  float bow = across * across * 0.18;
  float swell = sin(across * 2.8 + drift * 1.9 + s1 * 6.2831853) * 0.032 + (linN - 0.5) * 0.11;
  float linW = linCoord + (bow + swell) * rip;

  vec2 q = (uv - ANCHOR) * vec2(ASPECT, 1.0);
  float reach = max(length(vec2(ASPECT, 1.0) * (1.0 + abs(ANCHOR))), 0.01);
  float r = length(q) / reach;
  vec2 rDir = q / max(length(q), 0.0001);
  float radN = fbm(rDir * 1.5 + vec2(r * 1.4 - drift * 0.48 + s1 * 4.1, s2 * 6.3));
  float radW = r + (radN - 0.5) * 0.10 * rip;

  float w = mix(linW, radW, radial);
  float n = mix(linN, radN, radial);
  return vec3(w, across, n);
}
float waveMask(float w, float lead, float clr, float feather) {
  float isFlat = step(EDGE, 0.2);
  float f = max(0.025, feather * mix(0.36, 0.16, isFlat));
  float margin = 0.14 + f * 1.15;
  float leadPos = mix(-margin, 1.18 + margin, lead);
  float clrPos = mix(-margin, 1.18 + margin, clr);
  float maskIn = lead >= 0.999 ? 1.0 : (lead <= 0.001 ? 0.0 : 1.0 - smoothstep(leadPos - f, leadPos + f, w));
  float maskOut = clr <= 0.001 ? 1.0 : (clr >= 0.999 ? 0.0 : smoothstep(clrPos - f, clrPos + f, w));
  return maskIn * maskOut;
}
`;

/**
 * The sweeping desaturation wash: advances across the screen behind the arched wave front (`lead` 0 -> 1),
 * holds softly so the scene remains legible underneath, then washes cleanly away (`clr` 0 -> 1).
 */
export const desatWash = defineShape({
  name: 'desat-wash',
  about: 'A sweeping desaturating screen wash advancing along lead (0 to 1) and clearing along clr (0 to 1).',
  params: {
    /** Advancing wave progress 0..1. */
    lead: 0,
    /** Clearing wave progress 0..1. */
    clr: 0,
    /** Sweep angle in radians. */
    angle: 0,
    /** 0 = directional sweep across screen, 1 = radial expansion from anchor. */
    radial: 0,
    /** Edge feather softness 0.08..0.65. */
    feather: 0.28,
    /** Colour retention on plain play (0 = stark grey, 1 = vivid role colour). */
    sat: 0.32,
    /** 1 when recoloured by the game or a variant, keeping full colour fidelity. */
    recol: 0,
    /** Wave front undulation and bow amount 0..1. */
    rip: 0.85,
    /** Animation drift phase. */
    drift: 0,
  },
  glsl: `${WAVE_COMMON}
vec4 shape(vec2 uv) {
  vec3 wc = waveCoords(uv, p_angle, p_radial, p_drift, p_rip);
  float w = wc.x;
  float n = wc.z;
  float cov = waveMask(w, p_lead, p_clr, p_feather);
  if (cov <= 0.001) return vec4(c0, 0.0);

  // Balanced three-role blend across the wash body so primary, secondary and accent all carry a real share.
  float band = clamp(w, 0.0, 1.0);
  vec3 raw = mix(c0, c1, smoothstep(0.14, 0.86, band));
  raw = mix(raw, c2, 0.36 * smoothstep(0.26, 0.76, n));

  float sat = mix(p_sat, 1.0, p_recol);
  vec3 col = waveTone(raw, sat);

  // Gentle organic density variation across the tide while keeping the scene clearly readable beneath.
  float alpha = cov * (0.86 + 0.14 * n);
  return vec4(col, clamp(alpha, 0.0, 1.0));
}`,
});

/**
 * The sculpted moving wave crest riding the advancing wash frontier, with a crisp leading ridge, trailing
 * luminous apron and secondary ripple arc, plus a softer receding sheen on the clearing pass.
 */
export const desatCrest = defineShape({
  name: 'desat-crest',
  about: 'A luminous sculpted wave crest riding the moving desaturation front in c0 (core), c1 (accent) and c2 (primary).',
  params: {
    lead: 0,
    clr: 0,
    angle: 0,
    radial: 0,
    feather: 0.28,
    thick: 1,
    sat: 0.44,
    recol: 0,
    rip: 0.85,
    drift: 0,
    calm: 0,
  },
  glsl: `${WAVE_COMMON}
vec4 shape(vec2 uv) {
  vec3 wc = waveCoords(uv, p_angle, p_radial, p_drift, p_rip);
  float w = wc.x;
  float across = wc.y;
  float n = wc.z;
  float isFlat = step(EDGE, 0.2);

  if (p_calm > 0.5) {
    // Reduced motion: soft even atmospheric sheen with no dark hole or hard ring.
    float softWave = 0.48 + 0.28 * n;
    vec3 rawCalm = mix(c1, mix(c0, c2, 0.5), 0.45 + 0.25 * n);
    vec3 colCalm = waveTone(rawCalm, mix(p_sat, 1.0, p_recol));
    return vec4(colCalm, clamp(softWave * 0.55, 0.0, 1.0));
  }

  float f = max(0.025, p_feather * mix(0.36, 0.16, isFlat));
  float margin = 0.14 + f * 1.15;
  float leadPos = mix(-margin, 1.18 + margin, p_lead);
  float clrPos = mix(-margin, 1.18 + margin, p_clr);

  float bw = max(0.036, (0.075 + 0.095 * p_feather) * p_thick);
  // Advancing asymmetric wave crest: steep crisp leading edge (d > 0) and wide graceful trailing apron (d < 0).
  float dLead = w - leadPos;
  float leadFront = exp(-pow(max(dLead, 0.0) / (bw * 0.34), 2.0));
  float leadTrail = exp(-pow(max(-dLead, 0.0) / (bw * 1.75), 1.6));
  float leadActive = smoothstep(0.005, 0.06, p_lead) * (1.0 - smoothstep(0.94, 0.998, p_lead));
  float leadBand = leadFront * leadTrail * leadActive;

  // Crisp luminous leading ridge right along the front edge.
  float spine = exp(-pow(abs(dLead / (bw * mix(0.22, 0.14, isFlat))), 2.0)) * leadActive;
  // Two graceful trailing wave ripple contours following behind the crest.
  float echo1 = exp(-pow(abs((dLead + bw * 1.05) / (bw * 0.34)), 2.0)) * leadActive * 0.48;
  float echo2 = exp(-pow(abs((dLead + bw * 2.15) / (bw * 0.42)), 2.0)) * leadActive * 0.24;

  // Softer receding crest riding along the clearing wave edge.
  float dClr = w - clrPos;
  float clrActive = smoothstep(0.005, 0.06, p_clr) * (1.0 - smoothstep(0.94, 0.998, p_clr));
  float clrFront = exp(-pow(max(-dClr, 0.0) / (bw * 0.45), 2.0));
  float clrTrail = exp(-pow(max(dClr, 0.0) / (bw * 1.35), 1.6));
  float clrBand = clrFront * clrTrail * clrActive * 0.62;
  float clrSpine = exp(-pow(abs(dClr / (bw * 0.20)), 2.0)) * clrActive * 0.42;

  // Gentle caustic shimmer running along the wave arc.
  float shimmer = 0.78 + 0.22 * sin(across * 7.5 + p_drift * 3.4 + n * 4.0);
  float softAlpha = clamp((leadBand * 0.78 + echo1 + echo2 + clrBand) * shimmer + spine * 0.58 + clrSpine, 0.0, 1.0);

  // Flat themes (toon/pixel): two crisp graphic wave ribbons instead of one thick solid wall.
  float flatLead = smoothstep(0.42, 0.62, spine + leadBand * 0.38) * 0.85;
  float flatApron = smoothstep(0.24, 0.44, leadBand * 0.72 + echo1 * 0.95 + clrBand * 0.85) * 0.50;
  float band = mix(softAlpha, max(flatLead, flatApron), isFlat);
  if (band <= 0.002) return vec4(c0, 0.0);

  vec3 raw = mix(c2, c1, clamp(leadBand * 0.78 + echo1 * 0.8 + clrBand * 0.75, 0.0, 1.0));
  raw = mix(raw, c0, clamp(spine * 0.88 + clrSpine * 0.7 + echo2 * 0.5, 0.0, 1.0));
  vec3 col = waveTone(raw, mix(p_sat, 1.0, p_recol));
  return vec4(col, clamp(band, 0.0, 1.0));
}`,
});

/**
 * Flowing directional wash current streaks and subtle atmospheric film grain trailing behind the advancing
 * wave front inside the washed region.
 */
export const desatWake = defineShape({
  name: 'desat-wake',
  about: 'Trailing directional wash streaks and fine atmospheric grain inside the washed region in c0 (accent), c1 (secondary) and c2 (core).',
  params: {
    lead: 0,
    clr: 0,
    angle: 0,
    radial: 0,
    feather: 0.28,
    sat: 0.38,
    recol: 0,
    rip: 0.85,
    drift: 0,
    calm: 0,
  },
  glsl: `${WAVE_COMMON}
vec4 shape(vec2 uv) {
  vec3 wc = waveCoords(uv, p_angle, p_radial, p_drift, p_rip);
  float w = wc.x;
  float across = wc.y;
  float n = wc.z;
  float cov = waveMask(w, p_lead, p_clr, p_feather);
  if (cov <= 0.001) return vec4(c0, 0.0);

  // Elongated wash streaks flowing along the sweep axis (or radiating outward in radial mode).
  float s1 = fract(SEED * 23.17 + PLAY * 13.71);
  vec2 q = (uv - ANCHOR) * vec2(ASPECT, 1.0);
  vec2 rDir = q / max(length(q), 0.0001);
  float linStreakN = fbm(vec2(across * 7.2 + s1 * 6.1, w * 1.45 - p_drift * 1.35));
  float radStreakN = fbm(rDir * 3.8 + vec2(w * 2.2 - p_drift * 1.25 + s1 * 5.7, s1 * 3.3));
  float streakN = mix(linStreakN, radStreakN, p_radial);
  float flow = smoothstep(0.42, 0.80, streakN);
  float waveBand = 0.5 + 0.5 * sin(w * 15.0 - p_drift * 3.8 + n * 2.6);
  float streaks = flow * (0.58 + 0.42 * waveBand);

  // Fine film grain flecks dusted gently across the drained view (prime mod avoids any tiling pattern).
  vec2 cell = mod(floor(uv * vec2(ASPECT, 1.0) * 62.0), 97.0);
  float stepT = mod(floor(p_drift * 8.0), 53.0);
  float grain = step(0.90, hash21(cell + vec2(stepT * 7.3, s1 * 41.0))) * (1.0 - p_calm) * 0.24;

  float a = cov * clamp(streaks * 0.74 + grain, 0.0, 1.0);
  if (a <= 0.002) return vec4(c0, 0.0);

  vec3 raw = mix(c1, c0, clamp(streaks * 0.82, 0.0, 1.0));
  raw = mix(raw, c2, clamp(grain * 1.5 + flow * waveBand * 0.30, 0.0, 1.0));
  vec3 col = waveTone(raw, mix(p_sat, 1.0, p_recol));
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});

/**
 * Soft perimeter vignette framing the washed view, swelling gently as the wave sweeps across and lifting
 * cleanly as colour returns.
 */
export const desatVignette = defineShape({
  name: 'desat-vignette',
  about: 'A soft perimeter framing wash following the sweeping wave coverage in c0 (secondary), c1 (primary) and c2 (accent).',
  params: {
    lead: 0,
    clr: 0,
    angle: 0,
    radial: 0,
    feather: 0.28,
    inner: 0.36,
    outer: 1.08,
    sat: 0.32,
    recol: 0,
    rip: 0.85,
    drift: 0,
  },
  glsl: `${WAVE_COMMON}
vec4 shape(vec2 uv) {
  vec3 wc = waveCoords(uv, p_angle, p_radial, p_drift, p_rip);
  float w = wc.x;
  float n = wc.z;
  float cov = waveMask(w, p_lead, p_clr, p_feather);
  if (cov <= 0.001) return vec4(c0, 0.0);

  float r = length(uv * vec2(0.92, 1.0));
  float vig = smoothstep(p_inner, p_outer, r + (n - 0.5) * 0.14);
  vig = vig * (0.62 + 0.38 * vig);
  float a = cov * vig;
  if (a <= 0.002) return vec4(c0, 0.0);

  vec3 raw = mix(c0, c1, 0.28 * (1.0 - vig));
  raw = mix(raw, c2, 0.22 * smoothstep(0.35, 0.8, n));
  vec3 col = waveTone(raw, mix(p_sat, 1.0, p_recol));
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});
