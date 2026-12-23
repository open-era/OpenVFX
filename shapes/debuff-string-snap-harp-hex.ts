// Shapes for debuff.string-snap-harp-hex: a carved spruce cursed harp with taut and snapped strings,
// plus jagged hairline cracks along the spruce soundboard seeping steady hex-light as the wood dries and curls.
import { defineShape } from '../core/define.ts';

const HARP_GLSL = `
float hpSegSd(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}
float hpSmin(float a, float b, float k) {
  float h = max(k - abs(a - b), 0.0) / max(k, 1e-4);
  return min(a, b) - h * h * k * 0.25;
}
float hpRBoxSd(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
// Shared SDF for the sweeping tapered spruce soundbox rising along the right spine of the harp.
float hpSoundboardSd(vec2 uv) {
  vec2 a = vec2(-0.14, -0.58);
  vec2 b = vec2(0.46, 0.44);
  vec2 pa = uv - a;
  vec2 ba = b - a;
  float t = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  float dLine = length(pa - ba * t);
  // Broad spruce resonance body near the base tapering gracefully up toward the shoulder knee.
  float halfW = mix(0.21, 0.095, t) + 0.03 * sin(t * 3.14159);
  return dLine - halfW;
}
vec4 hpOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}`;

/**
 * Carved Gothic-Celtic spruce hex harp silhouette: vertical carved forepillar column on the left,
 * sweeping S-curved harmonic neck across the top, broad diagonal spruce soundboard on the right with
 * carved sound-hole rosette, taut harp strings, and a pair of curled snapped strings.
 * c0: dark carved spruce frame & forepillar (secondary), c1: lit spruce soundboard face & neck scroll (primary), c2: strings, brass tuning pins & snapped wire (accent).
 */
export const hexHarpSoundboard = defineShape({
  name: 'hex-harp-soundboard',
  about: 'A carved spruce harp frame with diagonal soundboard, rosette sound hole, taut strings and curled broken wire.',
  params: {
    /** Subtle tension shimmer / vibration phase over the loop (0..1). */
    phase: 0,
    /** Strength of the warm inner hex-light reflection on the spruce face (0.3..2.0). */
    glow: 1,
    /** 1 for flat themes (fx.look.solid > 0); 0 for soft themes. */
    solid: 0,
  },
  glsl: `${HARP_GLSL}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float edgeFade = 1.0 - smoothstep(0.84, 0.98, max(abs(uv.x), abs(uv.y)));
  float minW = max(0.015, 0.85 * PIXEL);

  // Carved wooden pedestal foot & slender vertical forepillar column on the left.
  float dFoot = hpRBoxSd(uv - vec2(-0.24, -0.64), vec2(0.32, 0.055), 0.025);
  float dPillar = hpSegSd(uv, vec2(-0.46, -0.60), vec2(-0.44, 0.56)) - 0.056;
  float dCrown = length(uv - vec2(-0.45, 0.60)) - 0.092;

  // Sweeping S-curved harmonic neck arching from the pillar crown over to the soundboard knee.
  float dNeck1 = hpSegSd(uv, vec2(-0.44, 0.58), vec2(-0.08, 0.34)) - 0.062;
  float dNeck2 = hpSegSd(uv, vec2(-0.08, 0.34), vec2(0.24, 0.42)) - 0.058;
  float dNeck3 = hpSegSd(uv, vec2(0.24, 0.42), vec2(0.46, 0.46)) - 0.056;
  float dNeck = hpSmin(hpSmin(dNeck1, dNeck2, 0.09), dNeck3, 0.08);

  // Broad diagonal spruce soundboard & inner recessed spruce face panel.
  float dBoard = hpSoundboardSd(uv);
  float dFacePanel = dBoard + 0.042;
  // Carved round sound hole nestled on the lower-middle spruce face.
  float dSoundHole = length(uv - vec2(0.09, -0.18)) - 0.065;
  float dHoleRim = abs(dSoundHole) - max(0.018, 0.85 * PIXEL);

  float dFrame = hpSmin(hpSmin(min(dFoot, dPillar), dCrown, 0.04), hpSmin(dNeck, dBoard, 0.05), 0.045);

  // Six vertical harp strings spanning from the harmonic neck down to the diagonal spruce soundboard;
  // strings 3 and 4 are snapped near the middle, leaving taut upper/lower stubs that tremble gently.
  float dStrings = 9.0;
  float dPins = 9.0;
  float vib = sin(p_phase * 12.56637) * 0.008;
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    float frac = fi / 5.0;
    float sx = mix(-0.33, 0.24, frac);
    // Top point follows the S-curved harmonic neck; bottom point meets the diagonal spruce soundboard.
    float topY = mix(0.48, 0.37, frac) + 0.04 * sin(frac * 4.2);
    float botY = mix(-0.56, 0.14, frac);
    float isBroken = step(2.5, fi) * step(fi, 3.5);
    float midY = mix(botY, topY, 0.56);
    float strW = max(0.011, 0.8 * PIXEL);
    // Intact string runs full length; broken string 3 splits with a visible gap and slight curl.
    float dIntact = hpSegSd(uv, vec2(sx, botY), vec2(sx, topY)) - strW;
    float dStubTop = hpSegSd(uv, vec2(sx, topY), vec2(sx + 0.05 + vib, midY + 0.08)) - strW;
    float dStubBot = hpSegSd(uv, vec2(sx, botY), vec2(sx - 0.04 - vib, midY - 0.10)) - strW;
    float dOne = mix(dIntact, min(dStubTop, dStubBot), isBroken);
    dStrings = min(dStrings, dOne);
    dPins = min(dPins, length(uv - vec2(sx, topY + 0.03)) - max(0.018, 0.85 * PIXEL));
  }

  float dAll = min(dFrame, dStrings);
  float inFrame = mix(fillw(dFrame, 0.30), fill(dFrame), S) * edgeFade;
  float inStrings = mix(fillw(dStrings, 0.26), fill(dStrings), S) * edgeFade;
  if (inFrame <= 0.001 && inStrings <= 0.001 && S > 0.5) return vec4(0.0);

  // Subtle vertical spruce wood grain along the soundboard face.
  float grainCoord = uv.x * 0.86 - uv.y * 0.50;
  float grain = (1.0 - smoothstep(0.004, 0.025, abs(fract(grainCoord * 16.0) - 0.5) * 0.06));

  // Soft-theme carved spruce harp shading.
  float lightBias = clamp(0.42 + 0.48 * uv.x + 0.32 * uv.y, 0.0, 1.0);
  vec3 woodRgb = mix(c0 * 0.68, c0, 0.45 + 0.50 * lightBias);
  // Warm lit spruce face panel on the soundboard.
  vec3 spruceRgb = mix(c0, c1, 0.48 + 0.44 * lightBias);
  spruceRgb = mix(spruceRgb, c0 * 0.62, grain * 0.35);
  woodRgb = mix(woodRgb, spruceRgb, fillw(dFacePanel, 0.35));
  // Carved crown scroll & pillar highlight.
  woodRgb = mix(woodRgb, mix(c1, c2, 0.52), fillw(dCrown, 0.35) * 0.82);
  // Decorative accent moulding along the carved foot base.
  woodRgb = mix(woodRgb, c2, fillw(dFoot, 0.32) * smoothstep(-0.66, -0.60, uv.y) * 0.72);
  // Dark carved sound hole + ornate inlaid rosette rim.
  woodRgb = mix(woodRgb, c2, fillw(dHoleRim, 0.30) * 0.96);
  woodRgb = mix(woodRgb, c0 * 0.24, fillw(dSoundHole, 0.30) * 0.96);
  // Brass tuning pins along the harmonic neck.
  woodRgb = mix(woodRgb, c2, fillw(dPins, 0.28) * 0.98);

  float rimHalo = (1.0 - S) * EDGE * 0.30 * halo(max(dFrame, 0.0), 0.085) * clamp(0.55 + 0.35 * p_glow, 0.35, 1.15) * edgeFade;
  vec4 softCol = vec4(mix(c1, c2, 0.62), rimHalo);
  // Strings sit cleanly behind the carved wooden frame overlap.
  softCol = hpOver(vec4(c2, inStrings * 0.96), softCol);
  softCol = hpOver(vec4(woodRgb, inFrame * 0.98), softCol);

  // Flat-theme crisp inked carved spruce harp (strictly opaque alpha = 1, zero flat-fades!).
  vec3 flatRgb = mix(c0, c1, fill(dFacePanel));
  flatRgb = mix(flatRgb, c2, fill(dCrown));
  flatRgb = mix(flatRgb, c2, fill(dFoot) * step(-0.625, uv.y));
  flatRgb = mix(flatRgb, c2, fill(dHoleRim));
  flatRgb = mix(flatRgb, c0 * 0.42, fill(dSoundHole));
  flatRgb = mix(flatRgb, c2, fill(dPins));
  vec4 flatCol = vec4(inked(c2, dStrings), inStrings);
  flatCol = hpOver(vec4(inked(flatRgb, dFrame), inFrame), flatCol);

  return mix(softCol, flatCol, S);
}`,
});

/**
 * Hairline fractures splitting down the diagonal spruce soundboard face of the hex harp,
 * seeping steady curse-light that widens gently as the drying wood edges curl back.
 * c0: seeping hex-light glow aura (accent), c1: bright incandescent crack core (core), c2: curled dried-spruce lip highlight (primary).
 */
export const hexHairlineCracks = defineShape({
  name: 'hex-hairline-cracks',
  about: 'Glowing hairline fractures splitting down the harp soundboard and seeping steady curse-light.',
  params: {
    /** Number of hairline fractures along the spruce grain (1..5). */
    cracks: 3,
    /** Intensity & halo spread of the seeping hex-light (0.3..2.0). */
    glow: 1,
    /** Width of the opening hairline fissures and curled edges (0.45..1.85). */
    width: 1,
    /** Gentle breathing seepage pulse (0..1, seamless over loop). */
    pulse: 0.5,
    /** Intro growth progress of the cracks running down the face (0..1). */
    open: 1,
    /** 1 for flat themes; 0 for soft themes. */
    solid: 0,
  },
  glsl: `${HARP_GLSL}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float edgeFade = 1.0 - smoothstep(0.84, 0.98, max(abs(uv.x), abs(uv.y)));

  // Mask cracks cleanly inside the diagonal spruce soundboard face.
  float dBoard = hpSoundboardSd(uv) + 0.025;
  float onBoard = mix(fillw(dBoard, 0.25), fill(dBoard), S);
  if (onBoard <= 0.001 && S > 0.5) return vec4(0.0);

  // Transform UV into soundboard-local coordinates: uAlong (0 bottom .. 1 top), uAcross (centered on spine).
  vec2 a = vec2(-0.14, -0.58);
  vec2 b = vec2(0.46, 0.44);
  vec2 dir = normalize(b - a);
  vec2 perp = vec2(-dir.y, dir.x);
  float boardLen = length(b - a);
  vec2 rel = uv - a;
  float along = dot(rel, dir) / boardLen;
  float across = dot(rel, perp);

  float cnt = clamp(floor(p_cracks + 0.5), 1.0, 5.0);
  float openSpan = clamp(p_open, 0.05, 1.0);
  float widen = clamp(p_width, 0.4, 2.0) * (0.88 + 0.24 * clamp(p_pulse, 0.0, 1.0));
  float glowAmt = clamp(p_glow, 0.25, 2.0);

  float dMinCrack = 9.0;
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    float isOn = step(fi + 0.5, cnt);
    // Offset each hairline split cleanly across the spruce grain without overlapping into a braid.
    float lane = (fi - 0.5 * (cnt - 1.0)) * 0.056;
    float tStart = 0.05 + 0.08 * mod(fi * 1.7, 2.0);
    float tEnd = mix(tStart + 0.08, 0.94 - 0.09 * mod(fi * 1.3, 2.0), openSpan);
    // Sharp angular wood-grain fracture kinks (triangle wave + slow organic grain drift).
    float kink1 = (abs(fract(along * (4.2 + fi * 0.85) + fi * 0.37) - 0.5) - 0.25) * 0.042;
    float kink2 = (abs(fract(along * (9.5 - fi * 0.9) + fi * 0.61) - 0.5) - 0.25) * 0.018;
    float drift = sin(along * 5.2 + fi * 2.4) * 0.014;
    float dAcross = abs(across - (lane + kink1 + kink2 + drift));
    float dEnds = max(tStart - along, along - tEnd) * boardLen;
    float dOne = length(vec2(max(dAcross, 0.0), max(dEnds, 0.0)));
    dOne = mix(9.0, dOne, isOn);
    dMinCrack = min(dMinCrack, dOne);
  }

  // Soft-theme glowing hairline fissure + rich seeping hex aura bleeding slightly past the drying wood edges.
  float coreW = max(0.011, 0.016 * widen);
  float seepW = (0.085 + 0.068 * glowAmt) * widen;
  float coreMask = smoothstep(coreW * 1.8, coreW * 0.25, dMinCrack) * onBoard;
  float seepAura = smoothstep(seepW, 0.0, dMinCrack) * (1.0 - smoothstep(-0.02, 0.14, dBoard)) * clamp(0.55 + 0.42 * glowAmt, 0.35, 1.0);
  float curlLip = smoothstep(coreW * 3.8, coreW * 1.4, dMinCrack) * (1.0 - coreMask) * onBoard;

  vec3 softRgb = mix(c0, c2, curlLip * 0.42);
  softRgb = mix(softRgb, c1, coreMask);
  float softA = clamp(max(coreMask * 0.98, seepAura * (0.78 + 0.20 * p_pulse)), 0.0, 1.0) * edgeFade;
  vec4 softCol = vec4(softRgb, softA);

  // Flat-theme crisp jagged fracture vein with bold opaque seeping accent band & bright core seam (zero alpha fade!).
  float flatSeepD = dMinCrack - max(0.028 * widen * (0.74 + 0.26 * glowAmt), 1.25 * PIXEL);
  float flatCoreD = dMinCrack - max(0.012 * widen, 0.8 * PIXEL);
  float flatSeepA = fill(flatSeepD) * onBoard * edgeFade;
  float flatCoreA = fill(flatCoreD) * onBoard;
  vec3 flatRgb = mix(c0, c1, flatCoreA);
  // Subtle curled wood highlight edge along the outer seam rim.
  float flatRim = fill(flatSeepD - max(0.012, 0.7 * PIXEL)) * (1.0 - fill(flatSeepD)) * onBoard * edgeFade;
  vec4 flatCol = vec4(c2, flatRim);
  flatCol = hpOver(vec4(flatRgb, flatSeepA), flatCol);

  return mix(softCol, flatCol, S);
}`,
});
