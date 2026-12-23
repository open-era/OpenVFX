// Shapes for water.abyssal-city-dome-lights: an architectural sea-floor glass dome with curved ribs,
// warm interior promenade lamplight, a pale rim halo that traces the glass silhouette and pulses evenly,
// and an expanding dome-arched caustic wave.
//
// Every animated term reads U (0..1 per period) with periodic functions and never reads T or SEED,
// so looping layers close seamlessly without jumps.
import { defineShape } from '../core/define.ts';

const DOME_COMMON = {
  /** Dome vault radius in quad uv units; leave margin outside for halo bloom and pulse. */
  radius: 0.62,
  /** Vertical offset of the dome base plane in uv units. */
  baseY: -0.18,
  /** Foreshortening ratio of the elliptical sea-floor base collar (ry / rx). */
  tilt: 0.3,
  /** Pulse depth multiplier, 0..2. */
  pulse: 1,
  /** 1 for flat themes (fx.look.solid > 0) with no see-through paint; 0 for soft themes. */
  solid: 0,
};

const DOME_GLSL = `
float domeEllSd(vec2 p, float rx, float ry) {
  float a = max(rx, 1e-4);
  float b = max(ry, 1e-4);
  vec2 ap = abs(p);
  float t = atan(ap.y * a, max(ap.x * b, 1e-5));
  for (int i = 0; i < 3; i++) {
    vec2 e = vec2(a * cos(t), b * sin(t));
    vec2 r = e - ap;
    vec2 d1 = vec2(-a * sin(t), b * cos(t));
    float f = dot(r, d1);
    float df = dot(d1, d1) - dot(r, e);
    t = clamp(t - f / max(df, 0.08 * a * b), 0.0, 1.5707963);
  }
  vec2 closest = vec2(a * cos(t), b * sin(t));
  float dist = length(ap - closest);
  vec2 norm = ap / vec2(a, b);
  return dot(norm, norm) < 1.0 ? -dist : dist;
}
float domeSd(vec2 q, float R, float ry) {
  float dCirc = length(q) - R;
  float dEll = domeEllSd(q, R, ry);
  return mix(dEll, dCirc, smoothstep(-0.025, 0.025, q.y));
}
vec4 domeOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}`;

/**
 * The tinted glass shell and warm interior city-lamplight haze of the sea-floor dome.
 * c0: tinted glass shell, c1: warm interior floor lamplight, c2: curved specular pane reflection.
 */
export const abyssalDomeGlass = defineShape({
  name: 'abyssal-dome-glass',
  about: 'A sea-floor glass dome shell: c0 tinted curved glass, c1 warm interior promenade glow, c2 specular crescent.',
  params: {
    ...DOME_COMMON,
    /** Strength of the glass tint and specular sheen. */
    tint: 0.85,
    /** Brightness and height of the warm interior promenade lamplight. */
    lamp: 1,
    /** Reveal factor 0..1 for opening and closing transitions. */
    reveal: 1,
    /** Per-play phase offset for caustic shimmer, in turns. */
    phase: 0,
  },
  glsl: `${DOME_GLSL}
vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float rev = clamp(p_reveal, 0.0, 1.0);
  if (rev <= 0.001) return vec4(0.0);

  float R = p_radius;
  float ry = R * p_tilt;
  vec2 q = uv - vec2(0.0, p_baseY);
  float d = domeSd(q, R, ry);
  float inside = fill(d);
  if (inside <= 0.001) return vec4(0.0);

  float breath = 0.5 - 0.5 * cos(TURN * U);
  float breathe = 1.0 + 0.14 * p_pulse * breath;

  // Normalised dome coordinates: sx in -1..1, sy from -tilt (base front) to 1 (crown).
  vec2 s = q / max(R, 1e-4);
  float rNorm = clamp(length(vec2(s.x, max(s.y, s.y / max(p_tilt, 0.1)))), 0.0, 1.0);
  float fresnel = pow(rNorm, 1.7);

  // Interior warm city lamplight rising from the dome floor terrace + subtle illuminated city-window bays
  // nestled inside the lower dome so the upper curved glass vault stays deep and architectural.
  float lampH = 0.17 + 0.21 * clamp(p_lamp, 0.0, 2.0) * breathe;
  vec2 lp = vec2(s.x * 0.92, (s.y + p_tilt * 0.45) / max(lampH, 0.12));
  float lampR = length(lp);
  float lampSoft = exp(-lampR * lampR * 2.6) * clamp(0.24 + 0.42 * p_lamp, 0.0, 0.88) * (0.85 + 0.15 * breath * min(p_pulse, 1.5));

  // Illuminated promenade window bays glowing softly inside the lower dome terrace.
  float winX = fract(s.x * 3.5 + 0.5) - 0.5;
  float winH = 0.12 + 0.1 * clamp(p_lamp, 0.0, 2.0);
  float winBox = max(abs(winX) - 0.22, abs(s.y - winH * 0.38) - winH * 0.45);
  float winMask = (1.0 - smoothstep(0.72, 0.84, abs(s.x))) * smoothstep(-0.06, 0.02, s.y);
  float winGlow = (1.0 - smoothstep(-0.03, 0.05, winBox)) * winMask * clamp(0.28 + 0.32 * p_lamp, 0.0, 0.82) * (0.82 + 0.18 * breath);

  // Subtle periodic underwater caustic shimmer across upper glass panes.
  float caust = 0.5 + 0.5 * sin(s.x * 7.0 + s.y * 4.0 + TURN * (U + p_phase)) * cos(s.x * 4.5 - s.y * 6.5 - TURN * U);

  // Curved specular glass reflection arc hugging the upper-left vault pane.
  float spR = length(s);
  float spAng = atan(s.y, s.x);
  float arcDist = abs(spR - 0.82) - (0.026 + 0.024 * clamp(p_tint, 0.0, 2.0));
  float arcSpan = smoothstep(1.62, 1.85, spAng) * (1.0 - smoothstep(2.48, 2.72, spAng));
  float specSoft = fill(arcDist) * arcSpan * clamp(0.42 + 0.38 * p_tint, 0.0, 1.0);

  // Soft-theme composite: deep translucent sea-tinted dome glass + warm floor terrace & city bays + curved pane sheen.
  float glassA = clamp((0.22 + 0.36 * fresnel + 0.08 * caust) * clamp(p_tint, 0.15, 2.0), 0.0, 0.88);
  vec4 softCol = vec4(c0, glassA * inside);
  softCol = domeOver(vec4(c1, clamp(max(lampSoft, winGlow) * inside, 0.0, 0.85)), softCol);
  softCol = domeOver(vec4(c2, clamp(specSoft * 0.78 * inside, 0.0, 0.88)), softCol);
  softCol.a *= rev;

  // Flat-theme composite: opaque stylized cel/pixel dome — two-tone tinted glass vault, warm lower promenade glow, crisp curved highlight.
  float tintEdge = 0.24 + 0.24 * clamp(p_tint, 0.0, 2.0);
  float glassBand = smoothstep(1.0 - tintEdge - 0.03, 1.0 - tintEdge + 0.03, rNorm);
  vec3 flatRgb = mix(mix(c0, c2, 0.26), c0, glassBand);

  float lampCut = 0.44 + 0.26 * clamp(p_lamp, 0.0, 2.0) * (1.0 + 0.08 * min(p_pulse, 2.0) * breath);
  float flatLamp = fill((lampR - lampCut) * R * 0.45);
  float flatWin = step(winBox, 0.0) * step(abs(s.x), 0.76) * step(-0.02, s.y) * step(0.45, p_lamp);
  flatRgb = mix(flatRgb, c1, max(flatLamp, flatWin * 0.9));

  float flatSpec = fill(arcDist) * step(1.75, spAng) * step(spAng, 2.6) * step(0.15, p_tint);
  flatRgb = mix(flatRgb, c2, flatSpec * 0.92);

  float flatA = inside * step(0.05, rev);
  vec4 flatCol = vec4(inked(flatRgb, d), flatA);

  return mix(softCol, flatCol, S);
}`,
});

/**
 * Architectural steel ribs, horizontal girder, crown oculus and illuminated sea-floor base collar.
 * c0: lit rib seams & promenade collar lamps, c1: crown oculus & collar highlight, c2: structural frame body.
 */
export const abyssalDomeFrame = defineShape({
  name: 'abyssal-dome-frame',
  about: 'Curved meridian ribs, latitude ring, crown oculus and sea-floor base collar for a glass dome.',
  params: {
    ...DOME_COMMON,
    /** Number of meridian ribs arcing across the front face of the dome. Rounded to a whole number. */
    ribs: 5,
    /** Brightness of the promenade lamp pips along the base collar. */
    lamp: 1,
    /** Line thickness multiplier (pass fx.look.chunk). */
    line: 1,
    /** Reveal factor 0..1 for opening and closing transitions. */
    reveal: 1,
  },
  thin: 'line',
  glsl: `${DOME_GLSL}
vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  const float PI = 3.14159265;
  float S = clamp(p_solid, 0.0, 1.0);
  float rev = clamp(p_reveal, 0.0, 1.0);
  if (rev <= 0.001) return vec4(0.0);

  float R = p_radius;
  float ry = R * p_tilt;
  vec2 q = uv - vec2(0.0, p_baseY);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float breath = 0.5 - 0.5 * cos(TURN * U);

  float dDome = domeSd(q, R, ry);
  float inDome = fill(dDome);

  // 3D hemisphere normal for curved meridian ribs and latitude girder (upper vault q.y >= -0.02 * R).
  vec2 s = q / max(R, 1e-4);
  float r2 = min(dot(s, s), 0.999);
  float z = sqrt(max(0.0, 1.0 - r2));
  // Slight forward tilt so the crown oculus sits gracefully near the top of the dome.
  vec3 n = vec3(s.x, s.y, z);
  n.yz = rot2(-0.22) * n.yz;

  float ribCount = max(2.0, floor(p_ribs + 0.5));
  float lon = atan(n.x, max(n.z, 0.001));
  float stepA = PI / ribCount;
  float horizR = sqrt(max(0.0, 1.0 - n.y * n.y));
  float ribDist = abs(fract(lon / stepA + 0.5) - 0.5) * stepA * horizR * R;

  // Mask ribs to the front dome vault between the base collar and the crown oculus.
  float inVault = smoothstep(-0.02, 0.04, s.y) * (1.0 - smoothstep(0.92, 0.98, sqrt(r2))) * smoothstep(0.18, 0.25, horizR);
  float ribW = max(0.015 * p_line, mix(0.01, 0.75 * px, S));
  float ribA = max(stroke(ribDist, ribW), (1.0 - S) * EDGE * 0.55 * halo(ribDist, ribW * 2.2)) * inVault * inDome;

  // Horizontal latitude girder halfway up the vault.
  float latDist = abs(n.y - 0.42) * R;
  float latA = max(stroke(latDist, ribW * 0.9), (1.0 - S) * EDGE * 0.5 * halo(latDist, ribW * 2.0)) * smoothstep(0.0, 0.05, s.y) * inDome;

  // Crown oculus ring where the ribs converge near the apex.
  vec2 oc = vec2(s.x, (s.y - 0.87) / 0.42);
  float ocR = length(oc) * R;
  float ocW = max(0.016 * p_line, mix(0.01, 0.75 * px, S));
  float ocRing = stroke(ocR - 0.14 * R, ocW) * inDome;
  float ocCore = fill(ocR - 0.08 * R) * inDome;

  // Sea-floor elliptical base collar (front arc strong, back arc faint through the glass).
  float dEll = domeEllSd(q, R, ry);
  float colW = max(0.024 * p_line, mix(0.016, 0.85 * px, S));
  float frontCollar = stroke(dEll, colW) * (1.0 - smoothstep(-0.02, 0.03, q.y));
  float backCollar = stroke(dEll, colW * 0.65) * smoothstep(-0.01, 0.04, q.y) * mix(0.45, 0.0, S);

  // Promenade lamp nodes spaced evenly along the front elliptical base collar.
  float baseAng = atan(q.y / max(ry, 1e-4), q.x / max(R, 1e-4));
  float lampCount = ribCount + 3.0;
  float lampCell = PI / lampCount;
  float lampIdx = floor((baseAng + PI) / lampCell);
  float lampCenterAng = -PI + (lampIdx + 0.5) * lampCell;
  vec2 lampPos = vec2(cos(lampCenterAng) * R * 0.94, sin(lampCenterAng) * ry * 0.94);
  float dLamp = length(q - lampPos) - max(0.022 * (0.65 + 0.35 * clamp(p_lamp, 0.0, 2.0)) * sqrt(p_line), 0.75 * PIXEL);
  float lampMask = step(q.y, 0.01) * step(-0.96 * R, q.x) * step(q.x, 0.96 * R);
  float lampFill = max(fillw(dLamp, 0.06), (1.0 - S) * EDGE * 0.65 * halo(max(dLamp, 0.0), 0.055)) * lampMask;

  // Combine structural steel ribs in crisp c1 (primary, avoiding complementary grey mud in flat themes),
  // sea-floor collar in c1/c2, crown oculus in c1/c0, and lit promenade lamps in c0 (accent).
  float vaultRibs = clamp(max(ribA, latA), 0.0, 1.0);
  float collarA = clamp(max(frontCollar, backCollar), 0.0, 1.0);
  vec3 ribCol = mix(c1, c0, clamp(0.18 * (1.0 - S) + 0.2 * breath * min(p_pulse, 1.5) * (1.0 - S), 0.0, 0.45));
  vec4 col = vec4(ribCol, vaultRibs * mix(0.88, 1.0, S));
  col = domeOver(vec4(mix(c1, c2, 0.35 * (1.0 - S)), collarA * mix(0.9, 1.0, S)), col);

  col = domeOver(vec4(c1, clamp(ocRing, 0.0, 1.0)), col);
  col = domeOver(vec4(mix(c0, c1, 0.35 + 0.3 * breath), clamp(ocCore * (0.78 + 0.22 * breath), 0.0, 1.0)), col);

  float lampGain = clamp(0.5 + 0.45 * p_lamp, 0.35, 1.0);
  col = domeOver(vec4(mix(c0, c1, 0.25 * breath), clamp(lampFill * lampGain, 0.0, 1.0)), col);

  float finalA = col.a * mix(rev, step(0.05, rev), S);
  // Keep crisp color on thin frame lines; ink only the thicker base collar in toon.
  vec3 finalRgb = mix(col.rgb, inked(col.rgb, (abs(dEll) - colW) * 1.4), frontCollar * S);
  return vec4(finalRgb, finalA);
}`,
});

/**
 * The pale luminous rim halo tracing the sea-floor glass dome silhouette.
 * c0: main luminous halo band, c1: hot inner trace filament, c2: outer pulsing corona shimmer.
 */
export const abyssalDomeHalo = defineShape({
  name: 'abyssal-dome-halo',
  about: 'A pale pulsing halo tracing the rim of a sea-floor glass dome: c0 halo band, c1 inner trace filament, c2 outer shimmer.',
  params: {
    ...DOME_COMMON,
    /** Rim halo thickness multiplier, 0.4..2.0. */
    width: 1,
    /** Opening trace progress 0..1 from the sea-floor base collar up to the dome crown. */
    trace: 1,
    /** Shimmer glint sweeping around the rim per period (0 for reduced motion). */
    sweep: 1,
    /** Per-play angle phase for the rim shimmer, in turns. */
    phase: 0,
  },
  thin: 'width',
  glsl: `${DOME_GLSL}
vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float R = p_radius;
  float ry = R * p_tilt;
  vec2 q = uv - vec2(0.0, p_baseY);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  float d = domeSd(q, R, ry);
  float breath = 0.5 - 0.5 * cos(TURN * U);
  float pulseW = 1.0 + 0.34 * p_pulse * breath;

  // Trace mask from base bottom (0) symmetrically up both flanks to dome crown (1).
  float tracePos = clamp((q.y + ry) / max(R + ry, 1e-4), 0.0, 1.0);
  float traced = p_trace >= 0.999 ? 1.0 : mix(smoothstep(p_trace + 0.05, p_trace - 0.08, tracePos), step(tracePos, p_trace), S);
  float tip = p_trace < 0.99 ? exp(-pow(abs((tracePos - p_trace) / 0.075), 2.0)) * smoothstep(0.0, 0.08, p_trace) * (1.0 - smoothstep(0.85, 1.0, p_trace)) : 0.0;

  // Rim band width in uv units; collapses cleanly to 0 when width is thinned away on close.
  float rimW = 0.036 * p_width * pulseW;
  float rimOn = step(mix(1e-4, 0.75 * px, S), rimW) * traced;
  if (rimOn <= 0.001) return vec4(0.0);

  // Slow shimmer glint gliding smoothly once around the dome perimeter per period.
  float ang = atan(q.y, q.x);
  float glint = p_sweep > 0.01 ? pow(0.5 + 0.5 * cos(ang - TURN * (U + p_phase)), 10.0) : 0.0;

  // Soft fade near the quad edge so wide halos never clip into square edges.
  float edgeFade = 1.0 - smoothstep(0.84, 0.99, length(uv));

  // Main pale rim band sitting right along the glass edge, biased slightly outward into the dark water.
  float dBand = abs(d - rimW * 0.25) - rimW * 0.6;
  float bandFill = fill(dBand);
  float outerBloom = (1.0 - S) * EDGE * halo(max(dBand, 0.0), rimW * 2.8 + 0.065) * (0.48 + 0.32 * min(p_pulse, 2.0) * breath) * edgeFade;
  float corona = (1.0 - S) * EDGE * halo(max(d - rimW * 0.9, 0.0), rimW * 3.8 + 0.09) * (0.28 + 0.26 * breath) * edgeFade;

  // Hot inner filament tracing the exact glass rim edge.
  float filW = max(rimW * 0.34, mix(0.008, 0.75 * PIXEL, S));
  float filA = max(stroke(d, filW), (1.0 - S) * EDGE * 0.75 * halo(abs(d), filW * 2.4));

  // Compose outer corona (c2), main pale halo band (c0), and inner bright filament (c1).
  vec4 col = vec4(c2, clamp(corona * rimOn, 0.0, 0.9));
  float mainA = max(bandFill, outerBloom) * rimOn;
  vec3 bandRgb = mix(c0, c2, clamp(0.28 * breath + 0.32 * glint, 0.0, 0.7));
  col = domeOver(vec4(bandRgb, clamp(mainA, 0.0, 1.0)), col);

  float hotStrength = clamp(filA * rimOn * (0.78 + 0.22 * breath + 0.45 * glint + 0.7 * tip), 0.0, 1.0);
  col = domeOver(vec4(c1, hotStrength), col);

  // Flat themes: crisp solid stepped halo (c2 outer pulse fringe + c0 main halo band + c1 bright inner filament).
  float flatOuterW = rimW * (1.1 + 0.25 * min(p_pulse, 2.0) * breath);
  float flatOuter = stroke(d - rimW * 0.45, max(flatOuterW * 0.45, 0.75 * PIXEL)) * step(0.75 * px, flatOuterW * 0.45) * rimOn;
  float flatCore = stroke(d, max(rimW * 0.32, 0.75 * PIXEL)) * step(0.75 * px, rimW * 0.32) * rimOn;
  float flatBand = stroke(d - rimW * 0.15, max(rimW * 0.55, 0.75 * PIXEL)) * rimOn;
  float flatA = max(flatOuter, max(flatBand, flatCore));
  vec3 flatRgb = mix(c2, c0, clamp(flatBand, 0.0, 1.0));
  flatRgb = mix(flatRgb, c1, clamp(flatCore + 0.5 * tip, 0.0, 1.0));
  float inkD = dBand * max(1.0, 0.09 / max(rimW, 1e-4));
  vec4 flatCol = vec4(inked(flatRgb, inkD), flatA);

  return mix(col, flatCol, S);
}`,
});

/**
 * A dome-arched caustic ripple wave that radiates outward from the dome rim into the dark water once per pulse.
 * c0: primary wave band, c1: bright inner accent.
 */
export const abyssalPulseWave = defineShape({
  name: 'abyssal-pulse-wave',
  about: 'A dome-shaped halo wave expanding outward from the glass rim into the outer water.',
  params: {
    ...DOME_COMMON,
    /** Outward expansion offset from the dome rim, in uv units. */
    expand: 0.08,
    /** Wave band width in uv units. */
    width: 0.04,
  },
  thin: 'width',
  glsl: `${DOME_GLSL}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float R = p_radius;
  float ry = R * p_tilt;
  vec2 q = uv - vec2(0.0, p_baseY);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  float w = p_width;
  float on = step(mix(1e-4, 0.75 * px, S), w);
  if (on <= 0.001) return vec4(0.0);

  // Distance to the expanded dome silhouette.
  float d = domeSd(q, R, ry) - p_expand;
  float band = abs(d) - w * 0.5;
  float edgeFade = 1.0 - smoothstep(0.86, 0.99, length(uv));

  float softA = max(fill(band), EDGE * 0.65 * halo(max(band, 0.0), w * 2.2 + 0.03)) * edgeFade * on;
  vec3 softRgb = mix(c1, c0, smoothstep(-w * 0.5, w * 0.5, d));

  float flatW = max(w * 0.5, 0.75 * PIXEL);
  float flatA = stroke(d, flatW) * step(0.75 * px, w * 0.5) * on;
  // Thin water-light wave stays pure colour without heavy ink outlines that turn thinning rings grey/brown in toon.
  vec3 flatRgb = mix(c1, c0, step(0.0, d));

  return mix(vec4(softRgb, softA), vec4(flatRgb, flatA), S);
}`,
});
