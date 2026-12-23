// Shapes for tech.capacitor-vent-pop: a bulging cartoon electrolytic capacitor can and its glowing scored cross vent.
import { defineShape } from '../core/define.ts';

/**
 * A cylindrical electrolytic capacitor standing on two springy wire leads.
 * Its metal sleeve bows outward like an overfilled balloon with a traveling cartoon wobble,
 * a vertical polarity stripe with minus ticks, a domed aluminium top cap, and a lamp highlight.
 * Colours: c0 = capacitor sleeve (primary), c1 = polarity stripe & shaded flank (secondary), c2 = aluminium cap & lamp gloss (core).
 */
export const capacitorCan = defineShape({
  name: 'capacitor-can',
  about:
    'A cartoon cylindrical electrolytic capacitor on two wire legs that swells outward and ripples with a traveling bulge wobble.',
  params: {
    /** Outward balloon bulge and wobble amplitude, 0.15..1.4. */
    bulge: 0.78,
    /** Integer bulge-wobble cycles per loop period for seamless looping. */
    cycles: 2,
    /** How high the scored aluminium top cap domes upward, 0.2..1.4. */
    dome: 0.75,
    /** Duty-cycle sharpness of the swell wave, 0.5..1.2. */
    duty: 0.8,
    /** Overall reveal scale 0..1 so flat themes shrink shut cleanly. */
    open: 1,
  },
  glsl: `vec4 capOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  float openS = clamp(p_open, 0.0, 1.0);
  if (openS < (EDGE < 0.2 ? 0.28 : 0.04)) return vec4(0.0);

  // Seamless periodic swell & traveling cartoon wobble across U.
  float cycles = max(1.0, floor(p_cycles + 0.5));
  float ph = 6.2831853 * cycles * U;
  float swell = pow(0.5 - 0.5 * cos(ph), clamp(p_duty, 0.5, 1.4));
  float wobPhase = sin(ph * 2.0 + uv.y * 5.2);

  float yBot = -0.52 * openS;
  float yTop = (0.38 + 0.09 * p_bulge * swell) * openS;
  float bodyH = max(yTop - yBot, 0.12);
  float v = clamp((uv.y - yBot) / bodyH, 0.0, 1.0);

  // Balloon-like barrel bulge in the middle of the can + lively traveling cartoon wobble ripple.
  float barrel = sin(v * 3.14159265);
  float bulgeAmt = p_bulge * (0.22 * swell + 0.082 * wobPhase * (0.35 + 0.65 * swell));
  float halfW = (0.35 + bulgeAmt * barrel) * openS;
  // Playful cartoon sideways jiggle of the bulging body relative to the base.
  float swayX = 0.048 * p_bulge * sin(ph * 2.0 + v * 2.2) * v * openS;
  vec2 p = vec2(uv.x - swayX, uv.y);

  // 1. Two springy wire legs under the bottom rubber bung, wiggling gently.
  float legW = max(0.038 * openS, PIXEL * 0.72);
  float legY0 = -0.88 * openS;
  float legY1 = yBot + 0.04 * openS;
  float legMid = 0.5 * (legY0 + legY1);
  float legH = max(0.04, 0.5 * (legY1 - legY0));
  float legWave = 0.03 * p_bulge * sin(ph + uv.y * 7.5) * smoothstep(legY1, legY0, uv.y);
  float dLegL = sdRoundBox(vec2(uv.x + 0.16 * openS - legWave, uv.y - legMid), vec2(legW, legH), legW * 0.6);
  float dLegR = sdRoundBox(vec2(uv.x - 0.16 * openS + legWave, uv.y - legMid), vec2(legW, legH), legW * 0.6);
  float dLegs = min(dLegL, dLegR);

  // 2. Cylindrical capacitor body with rounded bottom lip and bulging walls.
  float dBodyX = abs(p.x) - halfW;
  float dBodyY = max(yBot - p.y, p.y - yTop);
  float dBody = max(dBodyX, dBodyY) - 0.04 * openS;
  // Smooth bottom ellipse lip so it reads as a 3D cylinder.
  vec2 botQ = vec2(p.x / max(halfW, 0.05), (p.y - yBot) / max(0.11 * openS, 0.02));
  float dBotLip = (length(botQ) - 1.0) * min(halfW, 0.11 * openS);
  dBody = min(dBody, dBotLip);

  // 3. Domed aluminium top cap that lifts up like an overpressured lid during each swell.
  float domeRx = (0.34 + 0.12 * p_bulge * swell) * openS;
  float domeRy = (0.11 + 0.11 * p_dome * (0.3 + 0.7 * swell)) * openS;
  vec2 topQ = vec2(p.x / max(domeRx, 0.05), (p.y - yTop) / max(domeRy, 0.02));
  float dDome = (length(topQ) - 1.0) * min(domeRx, domeRy);

  float inkBody = max(1.0, 0.095 / max(halfW * 0.5, 0.04));
  float inkLeg = max(1.0, 0.085 / max(legW, 1e-4));
  float edgeMask = 1.0 - smoothstep(0.86, 1.0, max(abs(uv.x), abs(uv.y)));

  // Soft outer glow on soft themes only.
  float dAll = min(min(dBody, dDome), dLegs);
  float bloom = EDGE * (0.28 + 0.34 * swell) * halo(max(dAll, 0.0), 0.12) * edgeMask;
  vec4 outCol = vec4(mix(c0, c2, 0.35 * swell), bloom);

  // Draw wire legs behind the can (c2 metallic silver with c1 shading).
  float aLegs = fillw(dLegs, legW * 1.6);
  vec3 colLegs = inked(mix(c1, c2, 0.62), dLegs * inkLeg);
  outCol = capOver(vec4(colLegs, aLegs), outCol);

  // Draw cylindrical sleeve body: c0 main sleeve, c1 negative-polarity stripe & right shade, c2 left lamp gloss.
  float nx = clamp(p.x / max(halfW, 0.05), -1.0, 1.0);
  // Negative-polarity vertical stripe on the right side (nx in 0.24..0.68) with 3 crisp minus ticks.
  float inStripe = smoothstep(0.20, 0.26, nx) * (1.0 - smoothstep(0.64, 0.70, nx));
  float tickCell = fract(v * 3.0 + 0.12);
  float tickMask = smoothstep(0.32, 0.42, nx) * (1.0 - smoothstep(0.54, 0.62, nx))
    * (1.0 - smoothstep(0.12, 0.20, abs(tickCell - 0.5)));
  float rightShade = smoothstep(0.55, 0.95, nx) * 0.6;
  float secAmt = clamp(max(inStripe * 0.92, rightShade), 0.0, 1.0);
  float secBand = mix(smoothstep(0.36, 0.58, secAmt), secAmt, EDGE);
  vec3 sleeveCol = mix(c0, c1, secBand);
  // Minus marks stand out cleanly in bright c2 on the polarity stripe.
  sleeveCol = mix(sleeveCol, c2, tickMask * inStripe * 0.85);

  // Glossy workbench lamp reflection running down the left side of the bulging cylinder.
  float gloss = exp(-pow(abs((nx + 0.44) / 0.24), 2.0)) * smoothstep(0.06, 0.25, v) * (1.0 - smoothstep(0.86, 0.98, v));
  float glossBand = mix(smoothstep(0.45, 0.65, gloss), gloss, EDGE);
  sleeveCol = mix(sleeveCol, c2, glossBand * (0.72 + 0.22 * swell));

  float aBody = fillw(dBody, halfW * 0.7);
  vec3 colBody = inked(sleeveCol, dBody * inkBody);
  outCol = capOver(vec4(colBody, aBody), outCol);

  // Draw domed aluminium top cap with an indented scored cross vent (+).
  vec2 capUv = vec2(p.x / max(domeRx, 0.05), (p.y - yTop) / max(domeRy, 0.02));
  float crossArm = min(abs(capUv.x), abs(capUv.y));
  float inCross = (1.0 - smoothstep(0.11, 0.18, crossArm)) * (1.0 - smoothstep(0.60, 0.76, length(capUv)));
  vec3 capCol = mix(mix(c0, c2, 0.72), c1, inCross * 0.78);
  float aDome = fillw(dDome, max(domeRy * 1.4, 0.05));
  vec3 colDome = inked(capCol, dDome * inkBody);
  outCol = capOver(vec4(colDome, aDome), outCol);

  return outCol;
}`,
});

/**
 * Glowing scored-cross warning crown & pulsing pressure halo seated atop the bulging capacitor lid.
 * Colours: c0 = warning cross & caution ring (accent), c1 = hot cross center (core), c2 = outer pressure ticks (secondary).
 */
export const ventCrown = defineShape({
  name: 'vent-crown',
  about:
    'A pulsing cartoon scored-cross warning flare and pressure rim seated atop the capacitor lid.',
  params: {
    /** Overall radius in uv units. */
    radius: 0.78,
    /** Stroke width of the glowing cross arms and caution rim. */
    width: 0.085,
    /** Integer pulse cycles per loop period for seamless looping. */
    cycles: 2,
    /** Overall reveal scale 0..1. */
    open: 1,
  },
  thin: 'width',
  glsl: `vec4 shape(vec2 uv) {
  float openS = clamp(p_open, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float minW = EDGE < 0.2 ? max(0.024, 0.9 * px) : max(0.008, 0.5 * px);
  if (openS < (EDGE < 0.2 ? 0.28 : 0.04) || p_width < minW) return vec4(0.0);

  float cycles = max(1.0, floor(p_cycles + 0.5));
  float ph = 6.2831853 * cycles * U;
  float pulseV = 0.5 - 0.5 * cos(ph);

  float R = clamp(p_radius, 0.2, 0.92) * (0.78 + 0.22 * pulseV) * openS;
  float w = max(p_width * openS, PIXEL * 0.8);

  // Diagonal X-shaped glowing score vent + outer warning pressure ring with 4 cardinal ticks.
  vec2 p = rot2(0.78539816) * uv;
  vec2 ap = abs(p);
  float dArm1 = max(ap.x - R * 0.62, ap.y - w * 0.78);
  float dArm2 = max(ap.y - R * 0.62, ap.x - w * 0.78);
  float dCross = min(dArm1, dArm2);

  float r = length(uv);
  float dRim = abs(r - R * 0.86) - w * 0.58;
  // 4 cardinal warning notches around the rim.
  vec2 au = abs(uv);
  float dTickH = max(abs(au.x - R * 0.92) - w * 0.85, au.y - w * 0.52);
  float dTickV = max(abs(au.y - R * 0.92) - w * 0.85, au.x - w * 0.52);
  float dTicks = min(dTickH, dTickV);

  float dAll = min(dCross, min(dRim, dTicks));
  float aFill = fillw(dAll, w * 1.45);
  float edgeMask = 1.0 - smoothstep(0.86, 1.0, r);
  float bloom = EDGE * (0.35 + 0.45 * pulseV) * halo(max(dAll, 0.0), w * 1.6 + 0.05) * edgeMask;
  float cover = clamp(max(aFill, bloom), 0.0, 1.0);

  float isCross = 1.0 - smoothstep(-0.015, 0.015, dCross - min(dRim, dTicks));
  float hotCenter = 1.0 - smoothstep(0.05, R * 0.45, r);
  vec3 col = mix(mix(c0, c2, 0.42), c0, isCross);
  col = mix(col, c1, hotCenter * (0.45 + 0.5 * pulseV));

  float inkScale = max(1.0, 0.095 / max(w, 1e-4));
  vec3 fillCol = inked(col, dAll * inkScale);
  vec3 finalRgb = mix(mix(c0, c1, 0.35), fillCol, clamp(aFill / max(cover, 1e-4), 0.0, 1.0));
  return vec4(finalRgb, cover);
}`,
});
