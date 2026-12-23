// Shapes for smoke.canopy-defog-swipe: arched taildragger bubble canopy frame with morning
// runway horizon, two-stage frame-to-center breath fog bloom, and curved acrylic specular sheen.
import { defineShape } from '../core/define.ts';

const CANOPY_SDF = `
float sdBox(vec2 p, vec2 b) {
  vec2 d = abs(p) - b;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}
float sdEll(vec2 p, vec2 r) {
  vec2 rr = max(r, vec2(1e-4));
  float k0 = length(p / rr);
  float k1 = length(p / (rr * rr));
  return k0 * (k0 - 1.0) / max(k1, 1e-4);
}
// Arched taildragger bubble canopy silhouette: domed upper acrylic cut cleanly along the lower sill.
float sdCanopy(vec2 p, float halfW) {
  float dDome = sdEll(p - vec2(0.0, -0.34), vec2(halfW, 1.06));
  float dSill = -0.46 - p.y;
  return max(dDome, dSill);
}
`;

/**
 * Arched taildragger bubble canopy housing & sill framing the cold morning grass strip and runway glow ahead.
 * c0: cockpit sill & grass strip (secondary), c1: canopy bow frame & dawn sky (primary),
 * c2: runway horizon glow & airstrip markers (accent).
 */
export const canopyBubbleFrame = defineShape({
  name: 'canopy-bubble-frame',
  about: 'An arched taildragger bubble canopy frame looking out onto a cold morning grass strip and glowing runway horizon.',
  thin: '',
  params: {
    archW: 1.06,
    rimW: 0.085,
    fogCover: 0,
    runwayGlow: 0.85,
  },
  glsl: `${CANOPY_SDF}
vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x * ASPECT, uv.y);
  float px = max(PIXEL, 0.004);
  float halfW = min(p_archW, ASPECT * 0.86);
  float rim = clamp(p_rimW, 0.045, 0.14);

  float dOut = sdCanopy(p, halfW);
  float dGlass = sdCanopy(p, halfW - rim) + rim * 0.15;
  // Slightly raise inner sill line to form a thick instrument coaming at the bottom.
  dGlass = max(dGlass, -0.36 - p.y);

  float a = fillw(dOut, 0.28);
  float inGlass = fillw(dGlass, 0.20) * a;

  // Outside view seen through the curved acrylic: dawn sky above, grass strip below, converging runway in the middle.
  float horizonY = -0.04;
  float aboveHor = smoothstep(horizonY - 0.06, horizonY + 0.18, p.y);
  vec3 skyCol = c1 * mix(0.62, 0.38, clamp((p.y - horizonY) / 0.72, 0.0, 1.0));
  vec3 stripCol = c0 * mix(0.46, 0.28, clamp((horizonY - p.y) / 0.42, 0.0, 1.0));
  vec3 viewRgb = mix(stripCol, skyCol, aboveHor);

  // Converging morning runway ahead & soft dawn horizon glow in c2 (accent).
  float belowH = clamp((horizonY - p.y) / 0.36, 0.0, 1.0);
  float runwayHalf = mix(0.045, 0.26, belowH);
  float onRunway = fillw(abs(p.x) - runwayHalf, 0.14) * step(p.y, horizonY + 0.01);
  float centerDash = fillw(abs(p.x) - max(0.012, px * 0.75), 0.1) * step(0.15, fract(belowH * 4.5)) * onRunway;

  float glowR = max(0.28, 0.38 * p_runwayGlow);
  float horGlow = halo(length(vec2(p.x * 0.65, p.y - horizonY)), glowR) * clamp(p_runwayGlow, 0.2, 1.45);
  float horBand = halo(abs(p.y - horizonY), 0.14) * (1.0 - smoothstep(halfW * 0.45, halfW * 0.92, abs(p.x)));

  // As breath fog fills the glass, sharp runway details soften into a warm diffused horizon glow.
  float clarity = clamp(1.0 - p_fogCover * 0.85, 0.15, 1.0);
  viewRgb = mix(viewRgb, c2 * 0.68, onRunway * 0.52 * clarity);
  viewRgb = mix(viewRgb, c2, centerDash * 0.85 * clarity);
  viewRgb = mix(viewRgb, c2 * 0.96, clamp((horGlow * 0.68 + horBand * 0.38) * (0.65 + 0.35 * clarity), 0.0, 0.92));

  // Center compass post & curved canopy bow frame in c1 (primary) and c0 (secondary) lower sill.
  float postHalf = max(rim * 0.20, px * 0.85);
  float dPost = sdBox(p - vec2(0.0, 0.14), vec2(postHalf, 0.56));
  float inPost = fillw(dPost, 0.12) * inGlass;

  float isSill = fillw(p.y + 0.36, 0.10);
  float bowLit = clamp(0.64 + 0.36 * clamp((p.y + 0.45) / 1.15, 0.0, 1.0), 0.5, 1.0);
  vec3 frameRgb = mix(c1 * bowLit, c0 * 0.44, isSill);
  // Crisp inner metal trim lip along the acrylic seam.
  float seamLip = fillw(abs(dGlass) - max(0.014, px * 0.75), 0.12) * a;
  frameRgb = mix(frameRgb, c1 * 0.96, seamLip * 0.8);

  vec3 rgb = mix(frameRgb, viewRgb, inGlass);
  rgb = mix(rgb, c1 * 0.72, inPost * 0.88);
  // Instrument indicator pips along the lower coaming sill in c2 (accent).
  float sillPip = fillw(sdBox(vec2(abs(p.x) - halfW * 0.32, p.y + 0.415), vec2(max(0.065, px * 1.4), max(0.018, px * 0.85))), 0.12) * a;
  rgb = mix(rgb, c2 * 0.92, sillPip * 0.9);

  return vec4(inked(rgb, dOut), a);
}`,
});

/**
 * Two-stage condensation breath fog bloom inside the curved bubble canopy:
 * thickens along the cold canopy frame first, then creeps inward to fill the middle,
 * softening the runway ahead into a gentle diffused glow.
 * c0: pale condensation mist (core), c1: cool frame condensation depth (secondary),
 * c2: diffused warm runway glow bleeding through the fogged center (accent).
 */
export const canopyBreathBloom = defineShape({
  name: 'canopy-breath-bloom',
  about: 'A condensation breath bloom that thickens along the cold canopy frame first and then fills the middle of the acrylic.',
  thin: '',
  params: {
    archW: 1.06,
    rimW: 0.085,
    phase: 0,
    density: 0.82,
    spread: 0.85,
    runwayGlow: 0.85,
  },
  glsl: `${CANOPY_SDF}
vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x * ASPECT, uv.y);
  float flatMode = step(EDGE, 0.2);
  float halfW = min(p_archW, ASPECT * 0.86);
  float rim = clamp(p_rimW, 0.045, 0.14);

  // Inner acrylic clip region.
  float dGlass = max(sdCanopy(p, halfW - rim) + rim * 0.15, -0.36 - p.y);
  float inGlass = fillw(dGlass, 0.20);

  // Distance inward from the cold canopy frame (0 at frame edge, ~0.55 at center of acrylic).
  float fromFrame = max(-dGlass, 0.0);

  // Subtle organic condensation variation using wrapped vnoise (precision-safe on all GPUs).
  vec2 nUv = p * 3.2 + vec2(fract(PLAY * 7.3) * 11.0, fract(PLAY * 13.1) * 9.0);
  float n1 = vnoise(nUv);
  float n2 = vnoise(nUv * 2.1 + vec2(3.7, 1.9));
  float cloud = (n1 * 0.65 + n2 * 0.35 - 0.5) * 0.16;

  // Stage 1 (0..0.48): thickens cleanly along the cold canopy frame first while the runway stays clear.
  // Stage 2 (0.42..1.0): creeps inward and fills the middle until the runway is only a soft glow.
  float prog = clamp(p_phase, 0.0, 1.0);
  float frameProg = smoothstep(0.0, 0.56, prog);
  float midProg = smoothstep(0.38, 1.0, prog);

  float reach = frameProg * (0.14 + 0.16 * p_spread) + midProg * (0.24 + 0.34 * p_spread);
  float dCenter = length((p - vec2(0.0, 0.01)) * vec2(0.84, 1.12));
  float centerReach = midProg * (0.18 + 0.34 * p_spread);

  float frameDist = fromFrame - (reach + cloud);
  float centerDist = dCenter - (centerReach + cloud * 0.8);
  float dFog = min(frameDist, centerDist);

  // Diffused warm runway glow shining softly behind the middle of the fogged acrylic.
  float runwayBleed = halo(length(vec2(p.x * 0.62, p.y + 0.05)), 0.44) * clamp(p_runwayGlow, 0.25, 1.4);

  if (flatMode > 0.5) {
    // Flat themes (toon & pixel): two crisp cel-shaded condensation tiers (cooler secondary rim near frame,
    // pale core inner bloom, and clear warm accent diffused runway glow through the fogged center).
    float aFog = fillw(dFog, 0.20) * inGlass * step(0.04, prog);
    float outerBand = fillw(fromFrame - (0.09 + 0.10 * frameProg + cloud * 0.5), 0.16);
    float centerGlowBand = fillw(length(vec2(p.x * 0.68, p.y + 0.05)) - (0.22 + 0.10 * clamp(p_runwayGlow, 0.3, 1.3)), 0.18);
    vec3 rgb = mix(c0, mix(c0, c1, 0.55), outerBand * 0.85);
    rgb = mix(rgb, c2, centerGlowBand * clamp(0.45 + 0.35 * midProg * p_runwayGlow, 0.3, 0.82));
    return vec4(rgb, aFog);
  }

  // Soft themes: velvety pale breath condensation thickening along the frame first and then filling the middle.
  float softEdge = mix(0.22, 0.10, clamp(p_density * 0.75, 0.0, 1.0));
  float fogCov = smoothstep(softEdge, -0.05, dFog);
  float frameRimThick = (1.0 - smoothstep(0.0, 0.24, fromFrame)) * frameProg;
  float dens = clamp((fogCov * 0.84 + frameRimThick * 0.34) * clamp(p_density, 0.3, 1.25), 0.0, 0.94);
  float a = dens * inGlass;

  // Cool condensation rim in c1 (secondary) near frame, pale mist in c0 (core), warm diffused c2 (accent) runway glow.
  float depthShade = (1.0 - smoothstep(0.0, 0.28, fromFrame));
  vec3 fogRgb = mix(c0, mix(c0, c1, 0.62), depthShade * 0.82);
  fogRgb = mix(fogRgb, mix(c0, c2, 0.82), clamp(runwayBleed * 0.84, 0.0, 0.86));
  return vec4(fogRgb, a);
}`,
});

/**
 * Curved acrylic dome specular highlight streak sliding gently across the canopy bubble.
 * c0: bright glass glint (core), c1: grazing rim colour (accent), c2: acrylic sheen tint (primary).
 */
export const canopyAcrylicSheen = defineShape({
  name: 'canopy-acrylic-sheen',
  about: 'A curved specular reflection arc hugging the domed acrylic surface of a bubble canopy.',
  thin: '',
  params: {
    archW: 1.06,
    rimW: 0.085,
    slide: 0,
    fogSoft: 0,
  },
  glsl: `${CANOPY_SDF}
vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x * ASPECT, uv.y);
  float px = max(PIXEL, 0.004);
  float flatMode = step(EDGE, 0.2);
  float halfW = min(p_archW, ASPECT * 0.86);
  float rim = clamp(p_rimW, 0.045, 0.14);

  float dGlass = max(sdCanopy(p, halfW - rim * 1.15) + rim * 0.15, -0.35 - p.y);
  float inGlass = fillw(dGlass, 0.16);

  // Curved upper-left specular reflection arc hugging the inner bubble curvature.
  float dCurve = abs(sdEll(p - vec2(0.0, -0.34), vec2(halfW - rim - 0.13, 0.90))) - max(0.024, px * 1.1);
  float ang = atan(p.y + 0.34, p.x);
  float arcCenter = 2.08 - 0.22 * p_slide;
  float arcHalf = 0.44;
  float inArc = smoothstep(arcHalf, arcHalf - 0.14, abs(ang - arcCenter));

  // Secondary smaller glint on the opposite upper-right curve.
  float dCurve2 = abs(sdEll(p - vec2(0.0, -0.34), vec2(halfW - rim - 0.13, 0.90))) - max(0.018, px * 0.9);
  float inArc2 = (1.0 - smoothstep(0.12, 0.24, abs(ang - (0.98 - 0.16 * p_slide))));

  float dAll = min(dCurve, dCurve2);
  float arcMask = max(inArc, inArc2 * 0.85);

  if (flatMode > 0.5) {
    float a = fillw(dAll, 0.14) * step(0.45, arcMask) * inGlass;
    vec3 rgb = mix(c1, c0, step(0.5, inArc));
    return vec4(rgb, a);
  }

  float a = (fillw(dAll, 0.22) * 0.72 + EDGE * 0.30 * halo(max(dAll, 0.0), 0.08)) * arcMask * inGlass;
  a *= mix(0.85, 0.45, clamp(p_fogSoft, 0.0, 1.0));
  vec3 rgb = mix(c2, mix(c0, c1, 0.35), clamp(inArc, 0.0, 1.0));
  return vec4(rgb, a);
}`,
});
