// Hidden depth dot stereogram shapes: a framed 1990s autostereogram poster filled with repeating
// jittered coloured dots and twin top alignment marks, plus a stereoscopic floating depth relief.
// All shapes are WGSL-portable GLSL ES 3.00 and use only role colours c0, c1, c2.
import { defineShape } from '../core/define.ts';

/** Framed autostereogram poster filled edge-to-edge with repeating jittered multi-tint dots and top gaze marks. */
export const stereogramDotPoster = defineShape({
  name: 'stereogram-dot-poster',
  about:
    'Framed 1990s hidden-depth stereogram poster with repeating jittered coloured dot carpet and twin top gaze marks: c0 primary dots, c1 secondary backing and dots, c2 accent dots and mat border.',
  params: {
    /** Dot grid fineness multiplier (0.45..1.85). */
    density: 1,
    /** Cell position jitter (0..2); 0 is a strict halftone grid. */
    jitter: 1,
    /** Colour variation across neighbouring dots (0.25..2). */
    tint: 1,
    /** Hidden 3D relief horizontal parallax disparity strength (0.25..2). */
    relief: 1,
    /** Gentle horizontal gaze sway amplitude (0..2.2). */
    sway: 1,
    /** Coated-paper gloss sheen sweeps per period (0..3, integer). */
    sheen: 1,
    /** Per-play seed. */
    phase: 0,
  },
  thin: '',
  glsl: `
float sdPosterBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
// Hidden 3D depth map inside the stereogram: a floating ring-and-diamond crystal suspended over the background.
float stereoDepth(vec2 p) {
  float r = length(p);
  float ring = (1.0 - smoothstep(0.0, 0.085, abs(r - 0.24) - 0.04));
  float diam = (1.0 - smoothstep(0.0, 0.06, (abs(p.x) + abs(p.y)) - 0.14));
  return clamp(max(ring, diam), 0.0, 1.0);
}
vec4 shape(vec2 uv) {
  // Gallery poster sheet well inside quad border margins.
  float dSheet = sdPosterBox(uv, vec2(0.74, 0.54), 0.045);
  float sheetA = fill(dSheet);

  // Inner printed dot-carpet canvas with clean top margin for the twin gaze alignment dots.
  vec2 fieldP = uv - vec2(0.0, -0.025);
  float dField = sdPosterBox(fieldP, vec2(0.66, 0.43), 0.02);
  float inField = fillw(dField, 0.14) * sheetA;
  float borderLine = fillw(abs(dField) - 0.014, 0.10) * sheetA;

  // Classic twin autostereogram focus-alignment dots centred in the top poster margin.
  float dDotL = length(uv - vec2(-0.19, 0.468)) - 0.036;
  float dDotR = length(uv - vec2( 0.19, 0.468)) - 0.036;
  float gazeDots = fillw(min(dDotL, dDotR), 0.10) * sheetA;

  // Seamless gaze-lock breathing cycle over U in 0..1.
  float ph = fract(p_phase);
  float gazeLock = 0.5 - 0.5 * cos(U * 6.2831853);
  float swayX = sin(U * 6.2831853 + ph * 6.2831853) * 0.028 * clamp(p_sway, 0.0, 2.2);

  // Autostereogram horizontal repeat tile + smooth depth-modulated phase shift without edge dot smearing.
  float depth = stereoDepth(fieldP - vec2(swayX, 0.0));
  float disp = depth * (0.028 + 0.026 * clamp(p_relief, 0.25, 2.0)) * (0.35 + 0.65 * gazeLock);
  float tileW = 0.28;
  vec2 sp = vec2(mod(fieldP.x - disp + 2.0, tileW), fieldP.y + 0.5);

  // Repeating random-dot carpet grid scaled by dotDensity and perturbed by cellJitter;
  // in art-pixel themes cap frequency slightly so each dot lands cleanly without Moire banding.
  float rawFreq = mix(11.0, 26.0, clamp((p_density - 0.45) / 1.4, 0.0, 1.0));
  float freq = PIXEL > 0.001 ? min(rawFreq, 11.5) : rawFreq;
  vec2 g = sp * freq;
  vec2 cell = floor(g);
  vec2 local = fract(g) - 0.5;
  float jAmp = clamp(p_jitter * 0.19, 0.0, 0.36);
  vec2 jVec = vec2(
    hash21(mod(cell + vec2(3.1, ph * 17.0), 31.0)) - 0.5,
    hash21(mod(cell + vec2(11.7, ph * 23.0), 37.0)) - 0.5
  ) * jAmp;
  float dotR = mix(0.36, 0.28, clamp((p_density - 0.45) / 1.4, 0.0, 1.0));
  float dDot = length(local - jVec) - dotR;
  float inDot = 1.0 - smoothstep(-0.08, 0.10, dDot);

  // Per-dot tint spread across c0 (primary), c1 (secondary), and c2 (accent).
  float hTint = hash21(mod(cell + vec2(7.3, ph * 29.0), 41.0));
  float hLum = hash21(mod(cell + vec2(19.1, ph * 13.0), 43.0));
  float spread = clamp(p_tint, 0.25, 2.0);
  float mixA = clamp(0.5 + (hTint - 0.5) * spread * 1.4, 0.0, 1.0);
  vec3 dotCol = mixA < 0.5
    ? mix(c1, c0, mixA * 2.0)
    : mix(c0, c2, (mixA - 0.5) * 2.0);
  dotCol *= mix(0.74, 1.18, clamp(0.5 + (hLum - 0.5) * spread, 0.0, 1.0));

  // Subtle coated-paper diagonal gloss sweep (whole cycles per period for exact seamless loop).
  float cycles = floor(p_sheen + 0.5);
  float sheenPos = -1.2 + 2.4 * fract(U * cycles + ph);
  float diag = (uv.x * 0.72 + uv.y * 0.55) - sheenPos;
  float gloss = cycles > 0.5 ? (1.0 - smoothstep(0.03, mix(0.09, 0.22, EDGE), abs(diag))) * 0.24 : 0.0;

  // Poster mat border in deeper c1, recessed dot canvas backing in c1, vibrant dots in c0/c1/c2.
  vec3 matCol = mix(c1 * 0.42, c1 * 0.68, clamp((uv.y + 0.54) / 1.08, 0.0, 1.0));
  vec3 fieldBg = mix(c1 * 0.28, c0 * 0.36, 0.45);
  vec3 fieldCol = mix(fieldBg, dotCol, inDot);
  // Subtle depth-reveal brightness lift on the hidden floating form when gaze locks.
  fieldCol = mix(fieldCol, mix(c0, c2, 0.55) * 1.12, depth * gazeLock * clamp(p_relief * 0.22, 0.05, 0.42));

  vec3 col = mix(matCol, fieldCol, inField);
  col = mix(col, c2, clamp(borderLine * 0.78 + gazeDots * 0.95, 0.0, 0.96));
  col = mix(col, mix(c0, c2, 0.5) * 1.25, gloss * sheetA);

  float quadFade = (1.0 - smoothstep(0.76, 0.95, abs(uv.x))) * (1.0 - smoothstep(0.68, 0.94, abs(uv.y)));
  float bloom = EDGE * 0.24 * halo(max(dSheet, 0.0), 0.08) * quadFade;
  float a = max(sheetA, bloom);

  vec3 finalRgb = mix(c0, inked(col, dSheet), clamp(sheetA / max(a, 0.0001), 0.0, 1.0));
  return vec4(finalRgb, a);
}`,
});

/** Hidden stereoscopic 3D relief emblem emerging forward out of the dot carpet as the viewer's gaze locks. */
export const stereogramDepthFloat = defineShape({
  name: 'stereogram-depth-float',
  about:
    'Floating stereoscopic crystal-ring relief lifting forward from the stereogram dot carpet: c0 main floating rim, c1 glowing centre facet, c2 offset binocular parallax echo.',
  params: {
    /** Relief pop scale (0.25..2). */
    relief: 1,
    /** Horizontal parallax sway (0..2.2). */
    sway: 1,
    /** Rim line thickness in uv units. */
    width: 0.06,
    /** Per-play seed. */
    phase: 0,
  },
  glsl: `
float sdCrystal(vec2 p, float s) {
  float ring = abs(length(p) - 0.36 * s) - p_width * 0.55;
  float diam = abs((abs(p.x) + abs(p.y)) - 0.21 * s) - p_width * 0.45;
  return min(ring, diam);
}
vec4 shape(vec2 uv) {
  float ph = fract(p_phase);
  // Seamless emergence cycle: sinks into the dots at U = 0/1, locks clearly forward at U = 0.5.
  float lock = 0.5 - 0.5 * cos(U * 6.2831853);
  float pop = 0.58 + 0.42 * lock;
  float swayX = sin(U * 6.2831853 + ph * 6.2831853) * 0.055 * clamp(p_sway, 0.0, 2.2);
  float rel = clamp(p_relief, 0.25, 2.0);
  float sc = clamp((0.68 + 0.22 * rel) * pop, 0.2, 1.05);

  vec2 pC = uv - vec2(swayX, -0.02);
  // Binocular stereo disparity offset narrows as the viewer locks focus, widens while relaxing.
  float stereoOff = (0.045 + 0.065 * (1.0 - lock)) * clamp(0.65 + 0.35 * rel, 0.5, 1.5);
  float dMain = sdCrystal(pC, sc);
  float dLeft = sdCrystal(pC + vec2(stereoOff, 0.0), sc * 0.96);
  float dRight = sdCrystal(pC - vec2(stereoOff, 0.0), sc * 0.96);
  float dEcho = min(dLeft, dRight);

  float vis = smoothstep(0.0, 0.006, p_width);
  float mainA = fill(dMain) * vis;
  float echoA = EDGE > 0.2
    ? fill(dEcho) * (0.42 + 0.22 * lock) * (1.0 - mainA) * vis
    : fill(dEcho) * step(0.35, lock) * (1.0 - mainA) * vis;

  float quadFade = 1.0 - smoothstep(0.68, 0.94, length(uv));
  float bloom = EDGE * (0.35 + 0.45 * lock) * halo(max(dMain, 0.0), 0.14) * quadFade * vis;
  float a = max(max(mainA, echoA), bloom);

  vec3 mainCol = mix(c0, c1, clamp((1.0 - smoothstep(0.0, 0.24, length(pC))) * 0.72 + lock * 0.28, 0.0, 0.95));
  float inkD = dMain * max(1.0, 0.09 / max(p_width, 0.002));
  vec3 finalRgb = mix(c2, inked(mainCol, inkD), clamp(mainA / max(a, 0.0001), 0.0, 1.0));
  return vec4(finalRgb, a);
}`,
});
