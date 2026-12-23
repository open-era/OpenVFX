// Shapes for light.mood-ring-hue-shift: a bevelled silver-and-enamel mood ring whose thermotropic
// inlay sweeps smoothly across all three colour roles from a palm-warmed starting edge, a glossy
// domed oval cabochon stone seated on the crown, and a rolling specular sweep arc.
import { defineShape } from '../core/define.ts';

// Shared ring geometry and thermotropic hue-wave phase helpers.
const MOOD_GLSL = `
float mrhEllipRing(vec2 p, vec2 rad, float halfW) {
  vec2 q = p / max(rad, vec2(1e-4));
  float r = length(q);
  float d = (r - 1.0) * min(rad.x, rad.y);
  return abs(d) - halfW;
}
// Computes a 100% seam-free circular thermotropic temperature wave (0 cool .. 1 hot peak) around the band.
// Warmth blooms smoothly at warmStart, rolls continuously around the ring at sweepTurns, then cools back cleanly.
float mrhHeatWave(float ang, float progress, float warmStart, float sweepTurns) {
  float warmUp = smoothstep(0.0, 0.2, progress);
  float coolOff = 1.0 - smoothstep(0.68, 0.96, progress);
  float headAng = warmStart + progress * sweepTurns * 6.2831853;
  // Continuous 360-degree cosine wave (zero seam jump at warmStart!).
  float primaryCrest = 0.5 + 0.5 * cos(ang - headAng);
  float trailGlow = 0.5 + 0.5 * cos(ang - (headAng - 1.15));
  float wave = clamp(pow(primaryCrest, 1.35) * 0.85 + pow(trailGlow, 1.8) * 0.4, 0.0, 1.0);
  return wave * warmUp * coolOff;
}
vec4 mrhOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}`;

/**
 * The bevelled mood ring band: inner metallic barrel in rich c1 (secondary), outer bevelled silver rim
 * in c0 (primary), and wide thermotropic inlay rolling smoothly through c2 (accent) -> c0 (primary) -> c1 (secondary).
 */
export const moodRingBand = defineShape({
  name: 'mood-ring-band',
  about:
    'An angled bevelled mood ring whose thermotropic inlay band rolls through c2, c0 and c1 as palm warmth sweeps around it.',
  thin: '',
  params: {
    /** Width of the thermotropic colour band (0.12..0.36). */
    bandW: 0.24,
    /** Normalized animation progress 0..1. */
    prog: 0.5,
    /** Angle where palm warmth starts, in radians. */
    warmStart: -1.1,
    /** Sweep turns multiplier (0.45..2.0). */
    sweep: 1.0,
    /** Specular sheen brightness (0.2..1.5). */
    sheen: 0.85,
    /** Tilt angle in radians. */
    tilt: -0.24,
  },
  glsl: `${MOOD_GLSL}
vec4 shape(vec2 uv) {
  float flatMode = 1.0 - smoothstep(0.15, 0.3, EDGE);
  vec2 p = rot2(p_tilt) * uv;
  // Slightly elliptical 3/4 view so the ring feels sculptural and dimensional!
  vec2 rad = vec2(0.58, 0.50);
  float halfW = p_bandW * 0.5;

  // Back/inner barrel thickness shifted slightly downward-left for 3D jewellery depth.
  float dBarrel = mrhEllipRing(p - vec2(-0.025, -0.055), rad, halfW * 1.02);
  float barrelA = fillw(dBarrel, 0.1);

  // Main front face of the ring band.
  float dRing = mrhEllipRing(p, rad, halfW);
  float ringA = fillw(dRing, 0.1);

  // Narrow metallic silver-bezel rails framing the inner and outer edges of the thermotropic inlay.
  float inlayHalf = max(halfW - 0.032, 0.025);
  float dInlay = mrhEllipRing(p, rad, inlayHalf);
  float inlayMask = fillw(dInlay, 0.09) * ringA;

  float ang = atan(p.y, p.x);
  float heat = mrhHeatWave(ang, p_prog, p_warmStart, 0.85 + 0.55 * p_sweep);
  // Subtle secondary phase around the band so all three roles (c1 cool, c0 mid, c2 warm) show richly together!
  float bandPhase = clamp(heat * 1.15 + 0.22 * (0.5 + 0.5 * cos(ang - p_warmStart - p_prog * 4.5 * p_sweep)), 0.0, 1.0);
  float stepPhase = mix(bandPhase, floor(bandPhase * 2.99 + 0.18) / 2.0, flatMode * 0.82);

  // Smooth 3-stop thermotropic gradient: cool c1 (secondary) -> mid c0 (primary) -> hot palm-warm c2 (accent)!
  vec3 thermo = stepPhase < 0.5
    ? mix(c1, c0, stepPhase * 2.0)
    : mix(c0, c2, (stepPhase - 0.5) * 2.0);

  // Glossy curved jewellery specular highlight running along the band surface.
  float specAng = 0.5 + 0.5 * cos(ang * 2.0 - 1.1 - p_prog * 1.8);
  float radialGloss = 1.0 - smoothstep(0.0, inlayHalf * 0.72, abs(dInlay + inlayHalf));
  float gloss = pow(specAng, 2.2) * radialGloss * clamp(p_sheen * 0.45, 0.08, 0.65);
  thermo *= 0.88 + 0.34 * gloss;

  // Metallic outer/inner bezel frame in crisp bright c0 (primary) with subtle shading.
  vec3 bezelCol = c0 * (0.9 + 0.18 * specAng);
  vec3 frontCol = mix(bezelCol, thermo, inlayMask);

  // Inner 3D barrel wall in rich un-crushed c1 (secondary) so depth & secondary colour both shine cleanly!
  vec3 barrelCol = c1 * (0.76 + 0.18 * (0.5 + 0.5 * sin(ang + 0.8)));

  vec4 outCol = vec4(inked(barrelCol, dBarrel), barrelA);
  outCol = mrhOver(vec4(inked(frontCol, dRing), ringA), outCol);

  // Soft thermotropic aura halo around the warming band on soft themes only.
  float outerGlow = EDGE * (0.28 + 0.32 * heat) * p_sheen * 0.5 * halo(max(dRing, 0.0), 0.14) * smoothstep(-0.02, 0.01, dRing);
  if (outerGlow > 0.005) {
    vec3 glowCol = mix(c0, c2, clamp(heat * 1.2, 0.0, 1.0));
    outCol = mrhOver(outCol, vec4(glowCol, outerGlow));
  }
  return outCol;
}`,
});

/**
 * The glossy oval domed mood-ring cabochon stone & pronged bezel seated atop the ring crown.
 * Catches the same thermotropic colour wave smoothly across its curved dome!
 */
export const moodCabochon = defineShape({
  name: 'mood-cabochon',
  about:
    'A domed oval mood-ring cabochon stone seated on the ring crown, shifting through c1, c0 and c2 with a glossy crescent specular shine.',
  thin: '',
  params: {
    /** Scale of the oval cabochon stone (0.55..1.55). */
    stoneScale: 1.0,
    /** Normalized animation progress 0..1. */
    prog: 0.5,
    /** Sweep turns multiplier. */
    sweep: 1.0,
    /** Specular sheen brightness. */
    sheen: 0.85,
    /** Tilt matching the ring. */
    tilt: -0.24,
  },
  glsl: `${MOOD_GLSL}
vec4 shape(vec2 uv) {
  float flatMode = 1.0 - smoothstep(0.15, 0.3, EDGE);
  vec2 p = rot2(p_tilt) * uv;
  vec2 center = vec2(0.0, 0.50);
  vec2 q = p - center;

  // Oval stone dimensions scaled cleanly by stoneScale (bold, jewel-like crown cabochon inside [-0.9, 0.9]).
  vec2 stoneR = vec2(0.27, 0.195) * p_stoneScale;
  vec2 bezelR = stoneR + vec2(0.044, 0.038);

  vec2 qBezel = q / max(bezelR, vec2(1e-4));
  float dBezel = (length(qBezel) - 1.0) * min(bezelR.x, bezelR.y);
  float bezelA = fillw(dBezel, 0.1);

  vec2 qStone = q / max(stoneR, vec2(1e-4));
  float rStone = length(qStone);
  float dStone = (rStone - 1.0) * min(stoneR.x, stoneR.y);
  float stoneA = fillw(dStone, 0.09);

  // Thermotropic colour roll sweeping diagonally across the domed cabochon surface!
  float sweepPos = sin(p_prog * 3.14159265) * (0.75 + 0.35 * min(p_sweep, 1.5));
  float domeGrad = clamp(0.5 + (qStone.x * 0.45 + qStone.y * 0.35) + (sweepPos - 0.55) * 0.85, 0.0, 1.0);
  float stepDome = mix(domeGrad, floor(domeGrad * 2.99 + 0.15) / 2.0, flatMode * 0.78);

  vec3 stoneCol = stepDome < 0.5
    ? mix(c1, c0, stepDome * 2.0)
    : mix(c0, c2, (stepDome - 0.5) * 2.0);
  // Slight rich depth shading toward the curved dome edge.
  stoneCol *= 1.08 - 0.24 * rStone * rStone;

  // Iconic curved glossy cabochon crescent highlight on the upper-left dome!
  vec2 hP = qStone - vec2(-0.32, 0.34);
  float dSpec = length(hP * vec2(1.0, 1.85)) - (0.22 + 0.08 * min(p_sheen, 1.5));
  float specMask = fillw(dSpec * min(stoneR.x, stoneR.y), 0.09) * stoneA;
  stoneCol = mix(stoneCol, mix(c0, c2, 0.4) * 1.32, specMask * clamp(0.55 + 0.35 * p_sheen, 0.0, 0.95));

  // Bevelled metallic bezel collar in rich c0 with four corner claw prongs.
  float prongAng = abs(fract(atan(qStone.y, qStone.x) / 1.5707963 + 0.25) - 0.5);
  float prongMask = step(prongAng, 0.12) * step(0.82, rStone) * bezelA;
  vec3 bezelCol = mix(c0 * 0.92, c1 * 0.95, prongMask * 0.65);

  vec4 outCol = vec4(inked(bezelCol, dBezel), bezelA);
  outCol = mrhOver(vec4(inked(stoneCol, dStone), stoneA), outCol);

  float gemGlow = EDGE * 0.42 * p_sheen * 0.55 * halo(max(dBezel, 0.0), 0.14) * smoothstep(-0.02, 0.01, dBezel);
  if (gemGlow > 0.005) {
    outCol = mrhOver(outCol, vec4(c2, gemGlow));
  }
  return outCol;
}`,
});

/**
 * Rolling thermotropic shimmer crescent arc hugging the active warming front around the mood ring!
 * Paints with c0 (core), c1 (accent), c2 (primary) and thins cleanly to 0 on flat themes.
 */
export const moodSweepArc = defineShape({
  name: 'mood-sweep-arc',
  about:
    'A bright crescent thermal shimmer arc of c0 and c1 gliding around the mood ring at the active hue-shift wavefront.',
  thin: '',
  params: {
    bandW: 0.24,
    prog: 0.5,
    warmStart: -1.1,
    sweep: 1.0,
    sheen: 0.85,
    tilt: -0.24,
  },
  glsl: `${MOOD_GLSL}
vec4 shape(vec2 uv) {
  float flatMode = 1.0 - smoothstep(0.15, 0.3, EDGE);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  vec2 p = rot2(p_tilt) * uv;
  vec2 rad = vec2(0.58, 0.50);

  // Orbit slightly outside the ring rim so the rolling hue shimmer reads cleanly in every theme!
  float rDist = mrhEllipRing(p, rad + vec2(p_bandW * 0.52 + 0.05), 0.0);
  float ang = atan(p.y, p.x);

  // Active front angle sweeping smoothly around the band from warmStart.
  float headAng = p_warmStart + p_prog * (0.85 + 0.55 * p_sweep) * 6.2831853;
  // Angular distance behind headAng along the ring.
  float behind = mod(headAng - ang + 12.5663706, 6.2831853);
  float arcLen = 1.6 + 0.75 * min(p_sheen, 1.5);
  float arcEnv = (1.0 - smoothstep(0.0, arcLen, behind)) * smoothstep(0.0, 0.22, behind);

  // Fade arc smoothly in at start and thin smoothly to 0 before exit!
  float lifeEnv = smoothstep(0.03, 0.16, p_prog) * (1.0 - smoothstep(0.66, 0.88, p_prog));
  float w = (0.026 + 0.024 * min(p_sheen, 1.5)) * arcEnv * lifeEnv * mix(1.0, 1.25, flatMode);

  float softA = max(stroke(rDist, w), EDGE * 0.65 * halo(max(rDist - w * 0.5, 0.0), w * 2.6 + 0.025)) * arcEnv * lifeEnv;
  float flatA = stroke(rDist, max(w, 0.85 * PIXEL)) * step(0.75 * px, w);
  // Crisp jewel ping highlight on the cabochon crown as the warmth wave sweeps across the top of the ring!
  vec2 crownQ = p - vec2(-0.08, 0.56);
  float crownPass = exp(-pow(abs(mod(headAng - 1.5707963 + 3.14159265, 6.2831853) - 3.14159265), 2.0) * 1.4) * lifeEnv;
  float pingR = (0.045 + 0.04 * min(p_sheen, 1.5)) * crownPass;
  float dPing = length(crownQ) - pingR;
  float dCross = min(
    max(abs(crownQ.x) - pingR * 2.6, abs(crownQ.y) - max(pingR * 0.35, 0.8 * px)),
    max(abs(crownQ.y) - pingR * 2.6, abs(crownQ.x) - max(pingR * 0.35, 0.8 * px))
  );
  float pingSoft = clamp(max(fillw(dPing, 0.1), max(fillw(dCross, 0.1), EDGE * 0.7 * halo(max(dPing, 0.0), 0.1))), 0.0, 1.0) * crownPass;
  float pingFlat = clamp(max(fillw(dPing, 0.1), fillw(dCross, 0.1)), 0.0, 1.0) * step(0.32, crownPass);
  float pingA = mix(pingSoft, pingFlat, flatMode);

  float a = clamp(max(mix(softA, flatA, flatMode), pingA), 0.0, 1.0);

  // Colour: c1 (accent) shimmering tail brightening to hot c0 (core) at the leading warmth crest & crown ping!
  float headHot = 1.0 - smoothstep(0.0, arcLen * 0.45, behind);
  vec3 col = mix(c1, c0, clamp(max(headHot * 0.78, pingA * 0.92), 0.0, 1.0));
  col = mix(col, c2, 0.15 * (1.0 - max(headHot, pingA)));
  return vec4(col, a);
}`,
});
