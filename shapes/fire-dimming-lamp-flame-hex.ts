// Shapes for fire.dimming-lamp-flame-hex: a vintage curved brass oil lamp with creeping inward tarnish rings
// across its curved belly and a glass chimney housing a cursed dimming teardrop flame.
import { defineShape } from '../core/define.ts';

const LAMP_GLSL = `
float lmRBoxSd(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
float lmEllSd(vec2 p, vec2 r) {
  vec2 e = max(r, vec2(1e-4));
  float k0 = length(p / e);
  float k1 = length(p / (e * e));
  return k0 > 1e-3 ? k0 * (k0 - 1.0) / max(k1, 1e-4) : -min(e.x, e.y);
}
float lmSmin(float a, float b, float k) {
  float h = max(k - abs(a - b), 0.0) / max(k, 1e-4);
  return min(a, b) - h * h * k * 0.25;
}
float lmSegSd(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}
vec4 lmOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}`;

/**
 * Vintage polished brass oil lamp with stepped base, curved oil-reservoir belly, brass finger-loop handle,
 * wick collar, and curved hurricane glass chimney. A warm reflection gleams on the curved brass belly while
 * concentric rings of dark tarnish creep steadily inward from the edges.
 * c0: tarnished oxidized brass & base shadow (secondary), c1: polished brass sheen & glass chimney highlight (primary), c2: warm flame reflection glint & creeping tarnish ring crest (accent).
 */
export const hexedBrassLamp = defineShape({
  name: 'hexed-brass-lamp',
  about: 'A curved brass oil lamp with glass chimney, warm belly reflection and creeping inward tarnish rings.',
  params: {
    /** How far inward the concentric tarnish rings creep across the curved brass belly (0.25..1.85). */
    tarnish: 1,
    /** Seamless loop phase for the inward-creeping tarnish rings and sweeping brass sheen (0..1). */
    phase: 0,
    /** Strength of edge greying and cold patina drift across the curved reflection (0.2..1.85). */
    tint: 1,
    /** 1 for flat themes (fx.look.solid > 0); 0 for soft themes. */
    solid: 0,
  },
  glsl: `${LAMP_GLSL}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float edgeFade = 1.0 - smoothstep(0.84, 0.98, max(abs(uv.x), abs(uv.y)));
  float minW = max(0.016, 0.85 * PIXEL);

  // Stepped brass foot, turned pedestal neck, curved bulbous oil reservoir belly, finger handle & wick burner collar.
  float dFoot = lmRBoxSd(uv - vec2(0.0, -0.66), vec2(0.32, 0.055), 0.025);
  float dPed = lmRBoxSd(uv - vec2(0.0, -0.58), vec2(0.18, 0.045), 0.022);
  float dBelly = lmEllSd(uv - vec2(0.0, -0.35), vec2(0.42, 0.22));
  float dCollar = lmRBoxSd(uv - vec2(0.0, -0.105), vec2(0.175, 0.052), 0.02);
  float dWickCup = lmRBoxSd(uv - vec2(0.0, -0.045), vec2(0.085, 0.028), 0.012);
  // Curved brass finger-loop handle attached to the right side of the reservoir belly.
  float dHandleOuter = lmEllSd(uv - vec2(0.43, -0.32), vec2(0.15, 0.145));
  float dHandle = abs(dHandleOuter) - max(0.028, 1.0 * PIXEL);
  dHandle = max(dHandle, -(uv.x - 0.34));

  float dMetal = min(min(lmSmin(min(dFoot, dPed), dBelly, 0.045), min(dCollar, dWickCup)), dHandle);

  // Tall curved hurricane glass chimney resting on the burner collar (pinched gently near the top rim).
  float chY = clamp((uv.y + 0.06) / 0.64, 0.0, 1.0);
  float chHalfW = 0.165 + 0.095 * sin(chY * 3.14159) - 0.045 * smoothstep(0.55, 1.0, chY);
  float dChimBody = max(abs(uv.x) - chHalfW, max(-0.06 - uv.y, uv.y - 0.58));
  float dChimRim = abs(dChimBody) - max(0.020, 0.9 * PIXEL);
  float dTopLip = lmRBoxSd(uv - vec2(0.0, 0.58), vec2(0.145, 0.018), 0.01);
  float dGlassOutline = min(dChimRim, dTopLip);

  float dAll = min(dMetal, dGlassOutline);
  float inMetal = mix(fillw(dMetal, 0.28), fill(dMetal), S) * edgeFade;
  float inGlass = mix(fillw(dGlassOutline, 0.28), fill(dGlassOutline), S) * edgeFade;
  float inChimneyPane = fill(dChimBody) * (1.0 - inMetal) * edgeFade;
  if (inMetal <= 0.001 && inGlass <= 0.001 && S > 0.5) return vec4(0.0);

  // ---- Curved brass belly: warm central flame reflection + inward-creeping concentric tarnish rings!
  vec2 bp = (uv - vec2(0.0, -0.35)) / vec2(0.42, 0.22);
  float bellyR = length(bp);
  float tarnAmt = clamp(p_tarnish, 0.2, 1.9);
  float tintAmt = clamp(p_tint, 0.2, 1.9);

  // Creeping concentric tarnish waves marching INWARD (positive +p_phase*TAU moves rings from rim toward center!).
  float ringWave = 0.5 + 0.5 * sin(bellyR * 19.0 + p_phase * 6.2831853 * 2.0);
  // Outer tarnish creep front advances further inward as p_tarnish rises.
  float creepFront = clamp(0.84 - 0.34 * tarnAmt, 0.18, 0.80);
  float tarnishZone = smoothstep(creepFront - 0.16, creepFront + 0.14, bellyR);
  float tarnishBand = smoothstep(0.54, 0.84, ringWave) * smoothstep(creepFront - 0.26, creepFront + 0.20, bellyR);

  // Warm oval flame reflection shimmering gently across the polished upper-center belly.
  float sheenShift = sin(p_phase * 6.2831853) * 0.15;
  float reflDist = length((bp - vec2(sheenShift, 0.14)) * vec2(1.08, 1.38));
  float warmRefl = (1.0 - smoothstep(0.10, 0.68, reflDist)) * (1.0 - 0.48 * tarnishZone);

  // Desaturated cooled patina edge derived strictly from theme roles (luminance greying, never fixed colour!).
  float luma0 = (c0.r * 0.299 + c0.g * 0.587 + c0.b * 0.114) * 0.72;
  float greyMix = clamp(0.30 + 0.34 * tintAmt, 0.15, 0.74);
  vec3 coldPatina = c0 * (1.0 - greyMix) + luma0 * greyMix;

  // Soft-theme richly shaded brass reservoir, creeping patina rings, and subtle glass chimney reflections.
  float lightCurve = clamp(0.35 + 0.55 * (1.0 - abs(bp.x)) + 0.25 * bp.y, 0.0, 1.0);
  vec3 brassRgb = mix(c0, c1, 0.24 + 0.66 * lightCurve);
  // Warm curved flame reflection gleaming in the heart of the brass belly.
  brassRgb = mix(brassRgb, mix(c1, c2, 0.72), warmRefl * 0.95);
  // Creeping concentric tarnish rings greying and darkening inward from the edges.
  brassRgb = mix(brassRgb, coldPatina, clamp(tarnishZone * (0.66 + 0.22 * tintAmt), 0.0, 0.90));
  brassRgb = mix(brassRgb, mix(coldPatina, c2, 0.56), tarnishBand * 0.82);
  // Distinct foot, collar & finger-loop rim shading.
  brassRgb = mix(brassRgb, mix(c0, c2, 0.35), fillw(dCollar, 0.32) * 0.75);
  brassRgb = mix(brassRgb, mix(c0, c1, 0.38), fillw(dFoot, 0.32) * 0.72);
  brassRgb = mix(brassRgb, mix(c1, c2, 0.55), fillw(dHandle, 0.30) * 0.85);

  // Soft glass chimney wall sheen (vertical specular highlight streaks on the curved glass).
  float glassStreak = (1.0 - smoothstep(0.008, 0.055, abs(abs(uv.x) - (chHalfW - 0.045)))) * inChimneyPane;
  float chimPaneA = inChimneyPane * (0.14 + 0.26 * glassStreak) * edgeFade;
  vec3 glassRgb = mix(c1, c2, 0.35 + 0.35 * glassStreak);

  float rimHalo = (1.0 - S) * EDGE * 0.28 * halo(max(dAll, 0.0), 0.085) * edgeFade;
  vec4 softCol = vec4(mix(c1, c2, 0.5), rimHalo);
  softCol = lmOver(vec4(glassRgb, chimPaneA), softCol);
  softCol = lmOver(vec4(glassRgb, inGlass * 0.82), softCol);
  softCol = lmOver(vec4(brassRgb, inMetal * 0.98), softCol);

  // Flat-theme crisp cel-shaded vintage brass lamp (strictly opaque alpha = 1, zero flat-fades!).
  vec3 flatMetal = mix(c0, c1, step(0.45, lightCurve));
  flatMetal = mix(flatMetal, c2, step(0.38, warmRefl));
  // Crisp concentric tarnish ring steps creeping inward on the curved belly.
  float flatTarn = max(step(creepFront + 0.04, bellyR), step(0.68, ringWave) * step(creepFront - 0.14, bellyR));
  flatMetal = mix(flatMetal, coldPatina, flatTarn * fill(dBelly) * 0.92);
  flatMetal = mix(flatMetal, c2, fill(dHandle) * 0.9);
  flatMetal = mix(flatMetal, c2, fill(dCollar) * step(-0.10, uv.y));

  vec4 flatCol = vec4(inked(c1, dGlassOutline), inGlass);
  flatCol = lmOver(vec4(inked(flatMetal, dMetal), inMetal), flatCol);

  return mix(softCol, flatCol, S);
}`,
});

/**
 * Cursed dimming teardrop flame burning inside the hurricane glass chimney, pinching gently toward a small
 * bright wick bead while concentric hex-dimming rings contract softly inward around the chimney.
 * c0: outer teardrop flame body (primary), c1: bright inner wick bead core (core), c2: hex-dimming ring & cooled flame rim (accent).
 */
export const dimmingLampFlame = defineShape({
  name: 'dimming-lamp-flame',
  about: 'A dimming teardrop lamp flame pinching toward a glowing bead inside contracting hex rings.',
  params: {
    /** Height & fullness scale of the teardrop flame (0.5..1.65). */
    height: 1,
    /** Seamless loop phase for subtle flame sway and inward-contracting hex rings (0..1). */
    phase: 0,
    /** Curse dimming depth pinching the flame inward (0..1). */
    dim: 0.4,
    /** Cool tint drift along the outer flame margin (0.2..1.85). */
    tint: 1,
    /** 1 for flat themes; 0 for soft themes. */
    solid: 0,
  },
  glsl: `${LAMP_GLSL}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float edgeFade = 1.0 - smoothstep(0.84, 0.98, max(abs(uv.x), abs(uv.y)));

  float hScale = clamp(p_height, 0.45, 1.75) * (1.0 - 0.22 * clamp(p_dim, 0.0, 1.0));
  float sway = sin(p_phase * 6.2831853 * 2.0) * 0.025;

  // Teardrop flame silhouette seated directly above the wick collar at (0, -0.02).
  vec2 fp = uv - vec2(0.0, 0.13 * hScale);
  float tipT = clamp((fp.y + 0.15 * hScale) / max(0.32 * hScale, 0.05), 0.0, 1.0);
  // Gentle sway near the pointed flame tip; wider rounded base near the wick cradle.
  fp.x -= sway * tipT * tipT;
  float flameW = (0.105 * hScale) * mix(1.0, 0.14, pow(tipT, 0.85));
  float dFlame = lmEllSd(vec2(fp.x / max(flameW / 0.105, 0.12), fp.y), vec2(0.105, 0.165 * hScale));

  // Tight inner glowing bead resting at the heart of the wick.
  float dBead = length(uv - vec2(sway * 0.2, 0.065 * hScale)) - (0.048 * (0.75 + 0.25 * hScale));

  // Two slow concentric hex-dimming rings contracting smoothly INWARD around the chimney flame.
  vec2 ringP = uv - vec2(0.0, 0.17);
  float rDist = length(ringP * vec2(1.0, 0.84));
  float r1 = mix(0.54, 0.14, fract(p_phase));
  float r2 = mix(0.54, 0.14, fract(p_phase + 0.5));
  float ringW = max(0.014, 0.85 * PIXEL);
  float dRing1 = abs(rDist - r1) - ringW;
  float dRing2 = abs(rDist - r2) - ringW;
  float fade1 = (1.0 - smoothstep(0.42, 0.54, r1)) * smoothstep(0.14, 0.22, r1);
  float fade2 = (1.0 - smoothstep(0.42, 0.54, r2)) * smoothstep(0.14, 0.22, r2);

  // Soft-theme luminous flame pinching into its bright core bead + contracting hex rings.
  float inFlame = fillw(dFlame, 0.28) * edgeFade;
  float inBead = fillw(dBead, 0.26);
  float outerRim = smoothstep(-0.045, 0.015, dFlame) * clamp(0.42 + 0.36 * p_tint, 0.28, 0.94);
  vec3 flameRgb = mix(c0, c2, outerRim);
  flameRgb = mix(flameRgb, c1, inBead);

  float flameHalo = (1.0 - S) * EDGE * 0.55 * halo(max(dFlame, 0.0), 0.15) * (1.0 - 0.32 * p_dim) * edgeFade;
  float ringSoftA = clamp((fillw(dRing1, 0.35) * fade1 + fillw(dRing2, 0.35) * fade2) * 0.76, 0.0, 0.82) * edgeFade;

  vec4 softCol = vec4(mix(c0, c2, 0.48), flameHalo);
  softCol = lmOver(vec4(c2, ringSoftA), softCol);
  softCol = lmOver(vec4(flameRgb, inFlame * 0.98), softCol);

  // Flat-theme crisp inked teardrop flame, bright inner core bead, and one clean contracting hex ring (keeps pixel chimney airy!).
  float flatFlameA = fill(dFlame) * edgeFade;
  vec3 flatFlameRgb = mix(c0, c2, step(-0.025, dFlame) * step(0.45, p_tint));
  flatFlameRgb = mix(flatFlameRgb, c1, fill(dBead));
  float flatRingA = fill(dRing1) * step(0.24, r1) * step(r1, 0.48) * edgeFade;

  vec4 flatCol = vec4(c2, flatRingA);
  flatCol = lmOver(vec4(inked(flatFlameRgb, dFlame), flatFlameA), flatCol);

  return mix(softCol, flatCol, S);
}`,
});
