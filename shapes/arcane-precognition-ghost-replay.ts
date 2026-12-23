// Shapes for arcane.precognition-ghost-replay: a seated hooded seer outline, her translucent precognitive
// future double stepping ahead to repeat her coming gesture before melting back, and the guttering chapel candle.
//
// All animation reads U (0..1) with integer cycle counts (never T or SEED), so the loop wraps with zero seam.
import { defineShape } from '../core/define.ts';

/** Shared world-to-uv frame and timing inputs across the seer outline, future double and candle. */
const STAGE = {
  /** Quad half-width in world units. */
  hx: 2.3,
  /** Quad half-height in world units. */
  hy: 1.5,
  /** Overall scale of the seer figure. */
  scale: 1.0,
  /** Horizontal lead distance (in world units) the future double steps ahead of the seer. */
  lead: 1.32,
  /** Reach multiplier of the gesturing hand (0.45..1.6). */
  reach: 1.0,
  /** 1 for flat themes (fx.look.solid > 0); 0 for soft-light themes. */
  solid: 0,
  /** 1 in calm reduced-motion mode; 0 for full motion. */
  calm: 0,
  /** Per-play random phase in 0..1. */
  phase: 0,
};

// Shared SDF helpers: polynomial smooth union, capsule segment, and a graceful seated hooded seer silhouette.
const SEER_GLSL = `
float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
float sdSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}
// Graceful seated hooded seer facing +x in local figure units (height ~1.42).
// Distinct hooded head + tucked neck + draped shoulder mantle + seated lap/knees + gesturing sleeved arm.
float sdSeer(vec2 q, float gest, float reach) {
  // 1. Torso & draped back cloak leaning gently forward (+x).
  float dTorso = sdSeg(q, vec2(-0.08, -0.52), vec2(0.0, 0.22)) - mix(0.24, 0.16, clamp((q.y + 0.52) / 0.74, 0.0, 1.0));
  // 2. Seated lap, draped knees and hem extending forward (+x) to read unmistakably as a seated figure.
  float dLap = sdSeg(q, vec2(-0.14, -0.44), vec2(0.24, -0.34)) - 0.17;
  float dSkirt = sdSeg(q, vec2(0.18, -0.38), vec2(0.22, -0.58)) - 0.13;
  float dBackHem = sdSeg(q, vec2(-0.24, -0.56), vec2(0.24, -0.58)) - 0.09;
  float dLower = smin(smin(dLap, dSkirt, 0.1), dBackHem, 0.1);
  // 3. Draped shoulder cape / mantle.
  float dMantle = sdSeg(q, vec2(-0.18, 0.16), vec2(0.12, 0.22)) - 0.13;
  float dBody = smin(smin(dTorso, dLower, 0.12), dMantle, 0.1);

  // 4. Hooded head with clear neck tuck and pointed vesper cowl curving gently behind.
  float dHead = length(q - vec2(0.03, 0.50)) - 0.165;
  float dCowl = sdSeg(q, vec2(-0.15, 0.36), vec2(-0.05, 0.68)) - 0.105;
  float dHood = smin(dHead, dCowl, 0.09);
  float dNeck = sdSeg(q, vec2(-0.02, 0.28), vec2(0.02, 0.42)) - 0.085;
  float dFig = smin(dBody, smin(dHood, dNeck, 0.07), 0.08);

  // 5. Outstretched sleeved forearm & gesturing seer hand lifting gracefully forward (+x).
  float r = clamp(reach, 0.4, 1.7);
  vec2 sh = vec2(0.08, 0.22);
  vec2 el = vec2(0.25 + 0.06 * gest, -0.02 + 0.18 * gest);
  vec2 hd = vec2(0.32 + (0.28 + 0.20 * gest) * r, 0.02 + 0.42 * gest);
  float dUpper = sdSeg(q, sh, el) - 0.078;
  float dFore = sdSeg(q, el, hd) - 0.054;
  float dSleeve = sdSeg(q, el, el + vec2(0.04, -0.14)) - 0.055;
  float dHand = length(q - hd) - 0.058;
  float dArm = smin(smin(smin(dUpper, dFore, 0.06), dSleeve, 0.08), dHand, 0.05);

  return smin(dFig, dArm, 0.07);
}
// Cycle profile of the future double over U (0..1), shifted by +0.42 so the iconic projected gesture
// is already visible on frame-cycle peaks (such as t = 4s) and melts back cleanly on stop().
// At uc = 0.06..0.28 the double steps out after the candle gutters; 0.28..0.66 it gestures ahead; 0.66..0.94 it melts back.
float precogPhase(float u) {
  return fract(u + 0.42);
}
float precogAdvance(float u, float calm) {
  if (calm > 0.5) return 0.82;
  float uc = precogPhase(u);
  float outStep = smoothstep(0.06, 0.28, uc);
  float meltBack = 1.0 - smoothstep(0.66, 0.94, uc);
  return outStep * meltBack;
}
float precogGesture(float u, float calm) {
  if (calm > 0.5) return 0.62;
  float uc = precogPhase(u);
  return smoothstep(0.18, 0.46, uc) * (1.0 - smoothstep(0.62, 0.88, uc));
}`;

export const precogSeerOutline = defineShape({
  name: 'precog-seer-outline',
  about:
    'The seated seer silhouette and chapel vigil ring at the anchor: c0 deep shadowed robe, c1 luminous arcane contour, ' +
    'c2 draped shoulder mantle and floor sigil.',
  params: {
    ...STAGE,
    /** Line width of the glowing contour, in figure units. */
    rim: 0.052,
  },
  thin: 'rim',
  glsl: `${SEER_GLSL}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  vec2 w = uv * vec2(p_hx, p_hy);
  float sc = max(p_scale, 0.25);
  // Seated seer anchors on the left (-x) so her future double stands clearly ahead of her on the right.
  vec2 anchor = vec2(-0.52 * p_lead, 0.04);
  vec2 q = (w - anchor) / sc;

  // The real seer subtly echoes the gesture a beat AFTER her future copy starts melting back.
  float uc = precogPhase(U);
  float realGest = p_calm > 0.5 ? 0.14 : 0.38 * smoothstep(0.56, 0.82, uc) * (1.0 - smoothstep(0.84, 0.98, uc));
  float dFig = sdSeer(q, realGest, p_reach * 0.78);
  float dUv = dFig * sc / max(p_hy, 0.1);

  // Subtle floor vigil ring beneath the seated robe.
  vec2 fp = (q - vec2(0.02, -0.68)) / vec2(0.56, 0.12);
  float dRing = (abs(length(fp) - 1.0) - 0.16) * 0.12 * sc / max(p_hy, 0.1);
  float ringW = max(0.024 * sc / max(p_hy, 0.1), 0.75 * PIXEL * S);
  float ringA = max(stroke(dRing, ringW), (1.0 - S) * EDGE * 0.45 * halo(abs(dRing), ringW * 2.5));

  // Silhouette fill + luminous contour rim.
  float bodyA = fillw(dUv, 0.42);
  float rimW = max(p_rim * sc / max(p_hy, 0.1), 0.8 * PIXEL * S);
  float rimA = max(stroke(dUv, rimW), (1.0 - S) * EDGE * 0.65 * halo(abs(dUv), rimW * 2.4));

  // Draped shoulder mantle & hood trim in c2, plus vertical cloak fold shading so secondary (c0), primary (c1),
  // and accent (c2) all carry rich, natural visual shares.
  float mantle = smoothstep(0.04, 0.26, q.y) * (1.0 - smoothstep(0.36, 0.54, q.y));
  float verticalFold = smoothstep(0.4, 0.85, 0.5 + 0.5 * cos((q.x + 0.04) * 14.0 - q.y * 2.0)) * step(q.y, 0.15);
  float accentMask = clamp(mantle * 0.85 + verticalFold * 0.45, 0.0, 1.0);
  float accentS = mix(accentMask, step(0.48, accentMask) * 0.9, S * 0.82);

  vec3 bodyCol = mix(c0, c2, accentS * mix(0.75, 0.45, S));
  vec3 figCol = mix(bodyCol, c1, clamp(rimA * 0.92, 0.0, 1.0));
  // Soft inner flash as the future double melts back into her outline.
  float mergeFlash = p_calm > 0.5 ? 0.0 : smoothstep(0.74, 0.9, uc) * (1.0 - smoothstep(0.9, 0.99, uc));
  figCol = mix(figCol, c1, mergeFlash * 0.4 * bodyA);

  float figA = clamp(max(bodyA * mix(0.88, 1.0, S), rimA), 0.0, 1.0);
  float a = clamp(max(figA, ringA * mix(0.7, 1.0, S)), 0.0, 1.0);
  vec3 col = figA >= ringA * 0.7 ? figCol : mix(c2, c1, 0.35);

  float inkD = dUv * max(1.0, 0.15 / max(rimW, 1e-4));
  float on = step(mix(1e-4, 0.55 * px, S), rimW);
  // Keep the thin floor vigil ring coloured (pass -1.0 so inked() outlines only the seer silhouette).
  return vec4(inked(col, figA >= ringA * 0.7 ? inkD : -1.0), a * on);
}`,
});

export const precogGhostDouble = defineShape({
  name: 'precog-ghost-double',
  about:
    'The translucent future double stepping ahead of the seer, gesturing, shimmering with astral refractions, ' +
    'and melting back with trailing echoes: c0 spectral body, c1 hot astral edge, c2 phase-shimmer accent.',
  params: {
    ...STAGE,
    /** Translucent opacity and presence of the future double (0.3..1). */
    opacity: 0.72,
    /** Integer astral shimmer waves per loop period (1..6). */
    shimmer: 3,
    /** Number of trailing echo silhouettes (1..3). */
    echoes: 2,
    /** Rim thickness in figure units (for thin scaling). */
    width: 0.048,
  },
  thin: 'width',
  glsl: `${SEER_GLSL}
vec4 precogOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  vec2 w = uv * vec2(p_hx, p_hy);
  float sc = max(p_scale, 0.25);
  vec2 anchor = vec2(-0.52 * p_lead, 0.04);

  float adv = precogAdvance(U, p_calm);
  float gest = precogGesture(U, p_calm);
  float shimSpd = floor(p_shimmer + 0.5);
  float shimAnim = p_calm > 0.5 ? 0.0 : TURN * shimSpd * U;
  float echoes = clamp(floor(p_echoes + 0.5), 1.0, 3.0);

  vec4 outCol = vec4(0.0);

  // 1. Trailing translucent echo silhouettes bridging the seer outline and the lead double (1..3 steps).
  for (int i = 1; i <= 3; i++) {
    float fi = float(i);
    float eOn = step(fi, echoes);
    float frac = fi / (echoes + 1.0);
    float eAdv = adv * frac;
    float eGest = gest * (0.42 + 0.58 * frac);
    vec2 ePos = anchor + vec2(p_lead * eAdv, 0.05 * sin(frac * 3.14159) * adv);
    vec2 eq = (w - ePos) / sc;
    float ed = sdSeer(eq, eGest, p_reach) * sc / max(p_hy, 0.1);
    float eW = max(p_width * (0.52 + 0.24 * frac) * sc / max(p_hy, 0.1), 0.75 * PIXEL * S);
    float eRim = max(stroke(ed, eW), (1.0 - S) * EDGE * 0.45 * halo(abs(ed), eW * 2.2));
    // Soft themes show airy ghost fills; flat themes draw clean hollow echo outlines (zero muddy fill).
    float eFill = (1.0 - S) * fillw(ed, 0.5) * 0.22 * p_opacity * frac;
    float eAlpha = clamp(max(eRim * mix(0.52 * p_opacity, 1.0, S), eFill) * smoothstep(0.08, 0.26, adv), 0.0, 1.0) * eOn;
    float eVis = S > 0.5 ? step(0.22, adv) * step(0.25, p_opacity) : 1.0;
    vec3 eCol = mix(c2, c0, 0.35 + 0.45 * frac);
    outCol = precogOver(vec4(eCol, eAlpha * eVis * (0.45 + 0.4 * frac)), outCol);
  }

  // 2. Primary future double stepping clearly ahead of the seer and repeating her coming gesture.
  vec2 ghostPos = anchor + vec2(p_lead * adv, 0.06 * adv);
  vec2 gq = (w - ghostPos) / sc;
  // Gentle spectral refraction shimmer along x driven by shimmerRate.
  float wave = sin(gq.y * (6.5 + 2.0 * shimSpd) - shimAnim + p_phase * TURN);
  float wobbleX = (p_calm > 0.5 ? 0.008 : 0.024) * wave * adv;
  vec2 gqW = gq + vec2(wobbleX, 0.0);

  float gd = sdSeer(gqW, gest, p_reach) * sc / max(p_hy, 0.1);
  // Crisp spectral rim scales gently with ghostOpacity so flat themes stay clearly hollow-ghostly!
  float gW = max(p_width * (0.78 + 0.42 * p_opacity) * sc / max(p_hy, 0.1), 0.85 * PIXEL * S);
  float gRim = max(stroke(gd, gW), (1.0 - S) * EDGE * 0.88 * halo(abs(gd), gW * 2.8));
  float gFill = fillw(gd, 0.42);

  // Astral shimmer wave travelling upward through the translucent double.
  float scanWave = 0.5 + 0.5 * cos(gq.y * (8.0 + 2.4 * shimSpd) - shimAnim + p_phase * TURN);
  float scanSoft = smoothstep(0.38, 0.88, scanWave);

  // Soft themes: glowing translucent copy modulated smoothly by ghostOpacity & upward shimmer bands.
  float fillSoft = gFill * p_opacity * (0.30 + 0.46 * scanSoft);
  // Flat themes (toon/pixel): clean hollow-spectral look! No zebra stripes — instead, a crisp solid inner
  // highlight fold along the forward (+x) edge + a single thin travelling shimmer glint bar, scaled by ghostOpacity.
  float innerRim = fillw(gd, 0.3) * step(-gW * (1.8 + 2.2 * p_opacity), gd) * step(0.0, gqW.x + 0.08);
  float singleBar = fillw(gd, 0.3) * stroke(sin((gq.y * 2.2 - shimAnim * 0.35 + p_phase * TURN)), 0.08 + 0.1 * p_opacity);
  float fillSolid = max(innerRim, singleBar * 0.9) * step(0.28, p_opacity);
  float bodyA = mix(fillSoft, fillSolid, S);

  // Bright foresight flare on the gesturing outstretched hand tip!
  vec2 handPt = vec2(0.32 + (0.28 + 0.20 * gest) * clamp(p_reach, 0.4, 1.7), 0.02 + 0.42 * gest);
  float handD = length(gq - handPt) * sc / max(p_hy, 0.1);
  float handGlow = max(fillw(handD - 0.052 * sc / max(p_hy, 0.1), 0.38), (1.0 - S) * EDGE * 0.92 * halo(handD, 0.18 * sc / max(p_hy, 0.1))) * smoothstep(0.1, 0.32, gest);

  // When melted completely back into the seer's outline (adv ~ 0), tuck the ghost cleanly into a subtle rim glow
  // rather than stamping over her body.
  float sep = smoothstep(0.02, 0.22, adv);
  float ghostAlpha = clamp(max(max(bodyA * sep, gRim * mix(0.25 + 0.75 * sep, sep, S) * mix(0.65 + 0.35 * p_opacity, 1.0, S)), handGlow), 0.0, 1.0);
  vec3 ghostCol = mix(c0, c2, clamp(scanSoft * 0.72 * (1.0 - S) + singleBar * 0.85 * S, 0.0, 1.0));
  ghostCol = mix(ghostCol, c1, clamp(gRim * 0.82 + handGlow * 0.95, 0.0, 1.0));

  outCol = precogOver(vec4(ghostCol, ghostAlpha), outCol);

  float on = step(mix(1e-4, 0.55 * px, S), gW);
  return vec4(outCol.rgb, clamp(outCol.a * on, 0.0, 1.0));
}`,
});

export const precogCandleFlame = defineShape({
  name: 'precog-candle-flame',
  about:
    'The dim chapel tallow candle whose flame gutters each cycle to trigger the precognitive replay: ' +
    'c0 flame body, c1 hot wick core, c2 melted tallow pillar and dish.',
  params: {
    ...STAGE,
    /** How deeply the flame gutters and flares each cycle (0.2..1). */
    gutter: 0.75,
    /** Flame size scale (for thin closing). */
    width: 0.14,
  },
  thin: 'width',
  glsl: `${SEER_GLSL}
vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  vec2 w = uv * vec2(p_hx, p_hy);
  float sc = max(p_scale, 0.25);

  // Place the tallow candle low in the open chapel space between the seated seer and her future copy.
  vec2 base = vec2(0.06 * p_lead, -0.56 * sc);
  vec2 q = (w - base) / sc;

  // Tapered chapel tallow pillar + dish saucer.
  vec2 pBox = abs(q - vec2(0.0, -0.16)) - vec2(0.072, 0.17);
  float dStub = length(max(pBox, 0.0)) + min(max(pBox.x, pBox.y), 0.0) - 0.015;
  vec2 dBox = abs(q - vec2(0.0, -0.34)) - vec2(0.16, 0.028);
  float dDish = length(max(dBox, 0.0)) + min(max(dBox.x, dBox.y), 0.0) - 0.01;
  float dWax = min(dStub, dDish);

  // Guttering flame: dips sharply at uc ~ 0.08 (triggering the vision), flares brightly at uc ~ 0.32,
  // then shivers gently before the next gutter.
  float uc = precogPhase(U);
  float dip = exp(-pow(abs((uc - 0.08) / 0.06), 2.0)) + exp(-pow(abs((uc - 1.08) / 0.06), 2.0));
  float flare = exp(-pow(abs((uc - 0.32) / 0.16), 2.0));
  float shiver = p_calm > 0.5 ? 0.0 : 0.08 * sin(TURN * 4.0 * U + p_phase * TURN);
  float flameH = p_width * 2.25 * clamp(1.0 - 0.58 * p_gutter * dip + 0.45 * p_gutter * flare + shiver, 0.34, 1.6);
  float sway = p_calm > 0.5 ? 0.0 : (0.05 * sin(TURN * 2.0 * U + p_phase * TURN) + 0.08 * p_gutter * dip);

  // Teardrop flame SDF above the wick at (0, 0.04).
  vec2 fq = q - vec2(0.0, 0.04);
  float fy = clamp(fq.y / max(flameH, 0.05), 0.0, 1.0);
  fq.x -= sway * fy * fy;
  float flameW = flameH * 0.46 * sin(clamp(fy, 0.0, 1.0) * 3.14159265) * (1.15 - 0.35 * fy);
  float dFlame = (abs(fq.x) - max(flameW, 0.005));
  float dFlameY = max(-fq.y, fq.y - flameH);
  float dDrop = (dFlame > 0.0 || dFlameY > 0.0) ? length(vec2(max(dFlame, 0.0), max(dFlameY, 0.0))) : max(dFlame, dFlameY);

  float dWaxUv = dWax * sc / max(p_hy, 0.1);
  float dFlameUv = dDrop * sc / max(p_hy, 0.1);

  float waxA = fillw(dWaxUv, 0.3);
  float flameA = fillw(dFlameUv, 0.35);
  float flameGlow = (1.0 - S) * EDGE * (0.76 + 0.38 * flare) * halo(max(dFlameUv, 0.0), flameH * 1.5 * sc / max(p_hy, 0.1));

  // Hot white-core heart inside the lower flame.
  float heartD = length((fq - vec2(sway * 0.15, flameH * 0.34)) / vec2(0.55, 1.0)) - flameH * 0.25;
  float heartA = fillw(heartD * sc / max(p_hy, 0.1), 0.3);

  vec3 flameCol = mix(c0, c1, clamp(heartA * 0.92 + (1.0 - fy) * 0.25, 0.0, 1.0));
  vec3 waxCol = mix(c2, c0, smoothstep(-0.26, 0.02, q.y) * 0.45);

  float topA = clamp(max(flameA, flameGlow), 0.0, 1.0);
  float a = clamp(max(topA, waxA), 0.0, 1.0);
  vec3 col = topA >= waxA ? flameCol : waxCol;
  if (waxA > 0.5 && flameA < 0.5) col = inked(waxCol, dWaxUv);
  else if (flameA > 0.5) col = inked(flameCol, dFlameUv * 1.3);

  float on = step(mix(1e-4, 0.4 * px, S), p_width);
  return vec4(col, a * on);
}`,
});
