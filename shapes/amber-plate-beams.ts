// Shapes for amber light beams over plates: perspective circular plates, surface light pools,
// slanting volumetric amber shafts with internal striations, and twinkling rim glints.
import { defineShape } from '../core/define.ts';

/**
 * Soft elliptical pools of light cast across the surface beneath and around a row of plates.
 */
export const platePools = defineShape({
  name: 'plate-pools',
  about: 'Warm elliptical pools of projected light gathered around a row of plates on a surface.',
  params: {
    /** Number of plates in the row (2 to 6). */
    count: 4,
    /** Total horizontal distance between the outer plate centres, in effect units. */
    span: 2.5,
    /** Horizontal radius of each plate, in effect units. */
    radius: 0.4,
    /** Unshrunk quad half-width in effect units (keeps whole row scaling cleanly on flat close). */
    quadW: 2.2,
    /** Unshrunk quad half-height in effect units. */
    quadH: 0.6,
    /** Horizontal centre of the quad in effect units. */
    cx: 0,
    /** Vertical centre of the quad in effect units. */
    cy: 0,
    /** Breathing shimmer amount synchronized with the overhead beams. */
    sway: 0.6,
    /** Opening unfurl duration in seconds (uses non-wrapping T so loops are seamless). */
    opening: 0.16,
    /** Closing scale multiplier (1 standing, animated to 0 on stop). */
    open: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 pos = uv * vec2(p_quadW, p_quadH) + vec2(p_cx, p_cy);
  int n = int(clamp(floor(p_count + 0.5), 1.0, 6.0));
  float intro = clamp(T / max(p_opening, 0.001), 0.0, 1.0);
  float introEase = 1.0 - pow(1.0 - intro, 3.0);
  float open = clamp(p_open, 0.0, 1.2) * (0.45 + 0.55 * introEase);
  if (open <= 0.01) return vec4(0.0);

  float rx = max(p_radius * 1.48 * open, 0.03);
  float ry = max(rx * 0.45, 0.02);
  float invY = 1.0 / max(p_quadH, 0.15);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float soft = smoothstep(0.15, 0.5, EDGE);
  float quadGuard = (1.0 - smoothstep(0.86, 0.97, abs(uv.x))) * (1.0 - smoothstep(0.86, 0.97, abs(uv.y)));

  float minR = 10.0;
  float bestPulse = 1.0;
  float softAlpha = 0.0;
  float innerGlow = 0.0;
  float outerWeight = 0.0;

  for (int i = 0; i < 6; i++) {
    float on = step(float(i) + 0.5, float(n));
    float t = (n > 1) ? (float(i) / float(n - 1) - 0.5) : 0.0;
    float plateX = t * p_span;
    float phase = hash21(vec2(float(i) + 1.0, floor(PLAY * 97.0))) * 6.2831853;
    float breathe = 1.0 + 0.14 * clamp(p_sway, 0.0, 1.5) * sin(U * 6.2831853 + phase);

    vec2 q = vec2((pos.x - plateX) / rx, pos.y / ry);
    float r = mix(10.0, length(q), on);
    if (r < minR) {
      minR = r;
      bestPulse = breathe;
    }

    float outer = exp(-r * r * 2.1) * 0.56 * breathe * on;
    float mid = exp(-r * r * 5.0) * 0.50 * breathe * on;
    float hot = exp(-r * r * 11.0) * 0.45 * breathe * on;
    softAlpha = max(softAlpha, clamp(outer + mid * 0.5, 0.0, 0.84));
    innerGlow = max(innerGlow, hot);
    outerWeight = max(outerWeight, outer * smoothstep(0.30, 1.0, r));
  }

  if (EDGE <= 0.2) {
    float d = (minR - 0.92) * ry * invY;
    float body = fillw(d, 0.14) * step(px, ry * invY) * quadGuard;
    float innerBand = 1.0 - step(0.60, minR);
    float rimRing = step(0.80, minR) * (1.0 - step(0.92, minR));
    vec3 col = mix(c1, c0, innerBand);
    col = mix(col, c2, rimRing * 0.55);
    return vec4(col, body);
  }

  float a = clamp(softAlpha, 0.0, 0.82) * quadGuard * mix(0.95, 1.0, soft);
  vec3 col = mix(c0, c1, clamp(outerWeight * 1.15, 0.0, 0.68));
  col = mix(col, c2, clamp(innerGlow * 0.85 * bestPulse, 0.0, 0.58));
  return vec4(col, a);
}`,
});

/**
 * A row of circular plates seen in 3/4 perspective, with a recessed inner well,
 * raised outer rim, base bevel, and directional warm highlight from the overhead beams.
 */
export const plateRow = defineShape({
  name: 'plate-row',
  about: 'A row of 3/4-perspective circular plates catching directional light across their rims and wells.',
  params: {
    /** Number of plates in the row (2 to 6). */
    count: 4,
    /** Total horizontal distance between the outer plate centres, in effect units. */
    span: 2.5,
    /** Horizontal radius of each plate, in effect units. */
    radius: 0.4,
    /** Unshrunk quad half-width in effect units. */
    quadW: 2.2,
    /** Unshrunk quad half-height in effect units. */
    quadH: 0.6,
    /** Horizontal centre of the quad in effect units. */
    cx: 0,
    /** Vertical centre of the quad in effect units. */
    cy: 0,
    /** Beam slant tangent (positive means light comes from upper-left). */
    tanSlant: 0.36,
    /** Breathing shimmer of the reflected beam hotspot on each plate. */
    sway: 0.6,
    /** Opening unfurl duration in seconds (uses non-wrapping T so loops are seamless). */
    opening: 0.16,
    /** Per-plate radius multiplier (1 standing, animated to 0 on stop so each plate stays anchored under its beam). */
    scale: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 pos = uv * vec2(p_quadW, p_quadH) + vec2(p_cx, p_cy);
  int n = int(clamp(floor(p_count + 0.5), 1.0, 6.0));
  float intro = clamp(T / max(p_opening, 0.001), 0.0, 1.0);
  float introEase = 1.0 - pow(1.0 - intro, 3.0);
  float sc = clamp(p_scale, 0.0, 1.2) * (0.55 + 0.45 * introEase);
  if (sc <= 0.01) return vec4(0.0);
  float rx = max(p_radius * sc, 0.015);
  float ry = max(rx * 0.44, 0.008);
  float invY = 1.0 / max(p_quadH, 0.15);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float lightSide = clamp(-p_tanSlant * 1.6, -1.0, 1.0);
  float quadGuard = (1.0 - smoothstep(0.92, 0.99, abs(uv.x))) * (1.0 - smoothstep(0.92, 0.99, abs(uv.y)));

  vec3 outCol = vec3(0.0);
  float outA = 0.0;

  for (int i = 0; i < 6; i++) {
    float on = step(float(i) + 0.5, float(n));
    float t = (n > 1) ? (float(i) / float(n - 1) - 0.5) : 0.0;
    float plateX = t * p_span;
    float phase = hash21(vec2(float(i) + 5.0, floor(PLAY * 97.0))) * 6.2831853;
    float shimmer = 0.90 + 0.10 * clamp(p_sway, 0.0, 1.5) * sin(U * 6.2831853 + phase);

    // Underside base bevel shifted slightly downward for 3D plate thickness.
    vec2 qBase = vec2((pos.x - plateX) / (rx * 0.96), (pos.y + ry * 0.24) / (ry * 0.90));
    float rBase = length(qBase);
    float dBase = (rBase - 1.0) * ry * invY;

    // Top plate surface ellipse.
    vec2 qTop = vec2((pos.x - plateX) / rx, pos.y / ry);
    float rTop = length(qTop);
    float dTop = (rTop - 1.0) * ry * invY;

    float dPlate = min(dBase, dTop);
    float cov = fillw(dPlate, 0.11) * step(px, ry * invY) * on;

    // Recessed inner well slightly offset downward so the upper lip shows crisp depth.
    vec2 qWell = vec2((pos.x - plateX) / (rx * 0.62), (pos.y + ry * 0.06) / (ry * 0.56));
    float rWell = length(qWell);

    // Directional light across the plate surface and bright rim lip.
    float dirLit = clamp(0.5 + 0.45 * qTop.x * lightSide + 0.25 * qTop.y, 0.0, 1.0);
    float beamSpot = exp(-dot(qWell * vec2(1.05, 1.2), qWell * vec2(1.05, 1.2)) * 1.85) * shimmer;
    float outerRim = smoothstep(0.72, 0.89, rTop) * (1.0 - smoothstep(0.95, 1.02, rTop));
    float innerLip = exp(-pow(abs((rWell - 1.0) * 6.5), 2.0)) * (0.48 + 0.52 * dirLit);
    float isBaseOnly = step(1.0, rTop);

    vec3 col;
    if (EDGE <= 0.2) {
      // Crisp cel/pixel shading: c1 (gold) lit rim & inner pool, c0 (secondary) shaded well & underside, c2 (accent) specular edge.
      float onRim = step(0.68, rTop) * (1.0 - isBaseOnly);
      float inHot = (1.0 - step(0.46, rWell)) * (1.0 - isBaseOnly);
      float brightEdge = step(0.84, rTop) * step(0.48, dirLit) * (1.0 - isBaseOnly);
      col = mix(c0, c1, clamp(onRim * 0.78 + inHot * 0.86, 0.0, 1.0));
      col = mix(col, c2, clamp(brightEdge * 0.78 + step(0.93, rWell) * (1.0 - step(1.05, rWell)) * 0.45, 0.0, 1.0));
      col = mix(col, c0 * 0.76, isBaseOnly);
      col = inked(col, dPlate);
    } else {
      // Sculptural glazed ceramic/metal plate shading: crisp recessed well groove, sunlit rim & warm underside bevel.
      float wellMask = 1.0 - smoothstep(0.90, 1.05, rWell);
      float wellGroove = smoothstep(0.64, 0.98, rWell) * wellMask;
      vec3 rimTone = mix(c0, c1, 0.40 + 0.36 * dirLit);
      vec3 wellTone = mix(c0 * 0.86, c1, clamp(0.18 + 0.68 * beamSpot, 0.0, 0.86));
      wellTone = mix(wellTone, c0 * 0.70, wellGroove * 0.76);
      col = mix(rimTone, wellTone, wellMask);
      col = mix(col, c2, clamp(outerRim * (0.42 + 0.48 * dirLit) + innerLip * 0.60, 0.0, 0.86));
      col = mix(col, c0 * 0.68, smoothstep(0.94, 1.04, rTop));
      col = inked(col, dPlate);
    }

    // Front/later plate cleanly covers earlier pixels when plates sit close together.
    outCol = mix(outCol, col, cov);
    outA = max(outA, cov);
  }

  return vec4(outCol, outA * quadGuard);
}`,
});

/**
 * Slanting volumetric amber light beams streaming downward onto each plate in the row,
 * with internal shimmering god-rays and graphic solid shafts for flat styles.
 */
export const amberBeams = defineShape({
  name: 'amber-beams',
  about: 'A row of slanting volumetric amber light shafts falling from above onto each plate.',
  params: {
    /** Number of beams matching the plate row (2 to 6). */
    count: 4,
    /** Total horizontal distance between the outer plate centres, in effect units. */
    span: 2.5,
    /** Horizontal radius of each plate, in effect units. */
    radius: 0.4,
    /** Vertical reach of the beams above the plate plane, in effect units. */
    height: 2.4,
    /** Width of each beam relative to its plate radius. */
    beamWidth: 0.96,
    /** Tangent of the beam slant angle from vertical (positive slants top to the left). */
    tanSlant: 0.36,
    /** Unshrunk quad half-width in effect units. */
    quadW: 2.5,
    /** Unshrunk quad half-height in effect units. */
    quadH: 1.5,
    /** Horizontal centre of the quad in effect units. */
    cx: 0,
    /** Vertical centre of the quad in effect units. */
    cy: 1.05,
    /** Opening unfurl duration in seconds (uses non-wrapping T so loops are seamless). */
    opening: 0.16,
    /** Width multiplier (1 standing, animated to 0 on stop). */
    narrow: 1,
    /** Strength of gentle shaft breathing and internal ray shimmer (0 steady). */
    sway: 0.6,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 pos = uv * vec2(p_quadW, p_quadH) + vec2(p_cx, p_cy);
  int n = int(clamp(floor(p_count + 0.5), 1.0, 6.0));
  float intro = clamp(T / max(p_opening, 0.001), 0.0, 1.0);
  float introEase = 1.0 - pow(1.0 - intro, 3.0);
  float narrow = clamp(p_narrow, 0.0, 1.2) * (0.45 + 0.55 * introEase);
  if (narrow <= 0.01) return vec4(0.0);

  float H = max(p_height, 0.25);
  float v = pos.y / H;
  float vc = clamp(v, 0.0, 1.0);
  float cosSlant = 1.0 / sqrt(1.0 + p_tanSlant * p_tanSlant);
  float invW = 1.0 / max(p_quadW, 0.15);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float soft = smoothstep(0.15, 0.5, EDGE);
  float quadGuard = (1.0 - smoothstep(0.90, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.90, 0.98, abs(uv.y)));

  // Graphic flat-art beams: crisp warm golden shaft with thin luminous rails and subtle stepped depth.
  if (EDGE <= 0.2) {
    float bestCov = 0.0;
    vec3 bestCol = c0;
    for (int i = 0; i < 6; i++) {
      float on = step(float(i) + 0.5, float(n));
      float t = (n > 1) ? (float(i) / float(n - 1) - 0.5) : 0.0;
      float plateX = t * p_span;
      float phase = hash21(vec2(float(i) + 3.0, floor(PLAY * 97.0))) * 6.2831853;
      float swayX = sin(U * 6.2831853 + phase) * 0.08 * clamp(p_sway, 0.0, 1.5) * vc;
      float midX = plateX - pos.y * p_tanSlant + swayX;

      float baseW = p_radius * p_beamWidth * narrow;
      float halfW = mix(baseW, baseW * 0.48, vc);
      float across = abs(pos.x - midX) * cosSlant;
      float hw = halfW * cosSlant;

      float dSide = across - hw;
      float dBot = -pos.y - p_radius * 0.08;
      float dTop = pos.y - H * 0.94;
      float dBeam = max(dSide, max(dBot, dTop));

      // Keep the warm golden central shaft prominent, flanked by crisp narrow highlight rails.
      float rail = max(hw * 0.14, px * p_quadW);
      float shaft = hw * (0.50 + 0.14 * clamp(p_sway, 0.0, 1.5) * (0.5 + 0.5 * sin(U * 6.2831853 + phase)));
      float cuts = min(across - shaft, hw - rail - across);
      float dGraphic = max(dBeam, cuts);

      float cov = fillw(dGraphic * invW, 0.10) * step(px, hw * invW) * on;
      if (cov > bestCov) {
        bestCov = cov;
        float isRail = step(hw - rail, across);
        float isInner = 1.0 - step(shaft * 0.45, across);
        float isLow = 1.0 - step(0.40, vc);
        float isOuterShaft = step(shaft * 0.54, across) * (1.0 - isRail);
        // Dominant c0 (gold) amber shaft, warm c2 (secondary) lower/outer step, crisp c1 (accent) inner core & subtle rail tint.
        vec3 col = mix(c0, c2, clamp(isLow * 0.58 + isOuterShaft * 0.42, 0.0, 0.78) * (1.0 - isInner));
        col = mix(col, c1, isRail * 0.46 + isInner * 0.34);
        bestCol = col;
      }
    }
    return vec4(bestCol, bestCov * quadGuard);
  }

  // Soft volumetric shafts with striated internal rays and warm plate-level gather.
  float ceiling = 1.0 - smoothstep(mix(0.76, 0.48, soft), 0.96, v);
  float botFade = smoothstep(-0.14, 0.08, v);
  if (ceiling * botFade <= 0.001) return vec4(0.0);

  vec3 colSum = vec3(0.0);
  float weightSum = 0.0;
  float alphaAcc = 0.0;

  for (int i = 0; i < 6; i++) {
    float on = step(float(i) + 0.5, float(n));
    float t = (n > 1) ? (float(i) / float(n - 1) - 0.5) : 0.0;
    float plateX = t * p_span;
    float rnd = hash21(vec2(float(i) + 3.0, floor(PLAY * 97.0)));
    float phase = rnd * 6.2831853;
    float swayAmp = clamp(p_sway, 0.0, 1.5);
    float swayX = sin(U * 6.2831853 + phase) * 0.09 * swayAmp * vc;
    float midX = plateX - pos.y * p_tanSlant + swayX;

    float baseW = p_radius * p_beamWidth * narrow * (0.93 + 0.14 * rnd);
    float halfW = mix(baseW, baseW * 0.46, vc);
    float hw = max(halfW * cosSlant, 0.015);
    float across = abs(pos.x - midX) * cosSlant;
    float nx = (pos.x - midX) / max(halfW, 0.015);

    // Curved base wraps smoothly onto the elliptical plate surface.
    float normAcross = clamp(across / hw, 0.0, 1.0);
    float plateCurve = -p_radius * 0.18 * sqrt(max(0.0, 1.0 - normAcross * normAcross));
    float dSide = across - hw;
    float dBot = plateCurve - pos.y;
    float dTop = pos.y - H;
    float dBeam = max(dSide, max(dBot, dTop));

    float bodyCov = fillw(dBeam * invW, 0.16) * step(px * 1.2, hw * invW);
    float edgeSoft = 1.0 - smoothstep(0.56, 1.02, normAcross);
    float haloEdge = halo(max(dSide, 0.0) * invW, 0.07) * step(plateCurve, pos.y) * step(pos.y, H);

    // Shimmering internal god-ray striations running down the shaft.
    float shift1 = 0.18 * swayAmp * sin(U * 6.2831853 + phase);
    float shift2 = 0.15 * swayAmp * cos(U * 6.2831853 + phase * 1.37);
    float ray1 = exp(-pow(abs((nx + 0.28 - shift1) * 3.6), 2.0));
    float ray2 = exp(-pow(abs((nx - 0.26 + shift2) * 4.0), 2.0));
    float rayStrength = (0.34 + 0.56 * swayAmp) * (ray1 + 0.85 * ray2);

    // Crisp warm rim highlight along both walls of the shaft.
    float wallDist = max(0.0, -dSide);
    float rim = exp(-wallDist / max(hw * 0.22, 0.02)) * bodyCov;

    float gather = 0.54 + 0.46 * (1.0 - vc * 0.66);
    float hum = 0.94 + 0.06 * swayAmp * sin(U * 6.2831853 + phase);
    float bAlpha = clamp((bodyCov * (0.30 + 0.34 * edgeSoft) + rayStrength * 0.24 * bodyCov + rim * 0.20 + haloEdge * 0.18) * gather * hum, 0.0, 0.86);
    bAlpha *= ceiling * botFade * on;

    // Colour balance: rich c0 (gold) amber volume, warm c2 (secondary) outer haze & lower depth, bright c1 (accent) inner rays & rim.
    float edgeMix = smoothstep(0.32, 0.96, normAcross) * 0.72 + (1.0 - vc) * 0.28;
    vec3 bCol = mix(c0, c2, clamp(edgeMix * 0.64, 0.0, 0.58));
    bCol = mix(bCol, c1, clamp(rayStrength * 0.46 + rim * 0.36, 0.0, 0.70));

    colSum += bCol * bAlpha;
    weightSum += bAlpha;
    alphaAcc = clamp(alphaAcc + bAlpha * (1.0 - alphaAcc * 0.48), 0.0, 0.88);
  }

  if (weightSum <= 0.001) return vec4(0.0);
  return vec4(colSum / weightSum, alphaAcc * quadGuard);
}`,
});

/**
 * Crisp 4-point star glints twinkling along the sunlit rims of each plate.
 */
export const plateGlints = defineShape({
  name: 'plate-glints',
  about: 'Twinkling four-point specular star glints dancing across the sunlit rims of the plates.',
  params: {
    /** Number of plates in the row (2 to 6). */
    count: 4,
    /** Total horizontal distance between the outer plate centres, in effect units. */
    span: 2.5,
    /** Horizontal radius of each plate, in effect units. */
    radius: 0.4,
    /** Unshrunk quad half-width in effect units. */
    quadW: 2.2,
    /** Unshrunk quad half-height in effect units. */
    quadH: 0.6,
    /** Horizontal centre of the quad in effect units. */
    cx: 0,
    /** Vertical centre of the quad in effect units. */
    cy: 0.06,
    /** Beam slant tangent so glints sit on the sunlit side of each rim. */
    tanSlant: 0.36,
    /** Opening unfurl duration in seconds (uses non-wrapping T so loops are seamless). */
    opening: 0.16,
    /** Glint size and brightness scale. */
    size: 1,
    /** Integer twinkle cycles per period (2 normal, 1 calm). */
    beat: 2,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 pos = uv * vec2(p_quadW, p_quadH) + vec2(p_cx, p_cy);
  int n = int(clamp(floor(p_count + 0.5), 1.0, 6.0));
  float intro = clamp(T / max(p_opening, 0.001), 0.0, 1.0);
  float introEase = 1.0 - pow(1.0 - intro, 3.0);
  float gScale = clamp(p_size, 0.0, 2.5) * introEase;
  if (gScale <= 0.01) return vec4(0.0);

  float invY = 1.0 / max(p_quadH, 0.15);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float lightSide = (p_tanSlant >= 0.0) ? -1.0 : 1.0;
  float quadGuard = (1.0 - smoothstep(0.90, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.90, 0.98, abs(uv.y)));

  vec3 outCol = vec3(0.0);
  float outA = 0.0;

  for (int i = 0; i < 6; i++) {
    float on = step(float(i) + 0.5, float(n));
    float t = (n > 1) ? (float(i) / float(n - 1) - 0.5) : 0.0;
    float plateX = t * p_span;
    float phase = hash21(vec2(float(i) + 11.0, floor(PLAY * 83.0))) * 6.2831853;
    float tw = 0.5 + 0.5 * sin(U * 6.2831853 * p_beat + phase);
    float peak = 0.35 + 0.65 * pow(tw, 1.8);

    float rStar = (0.105 + 0.145 * peak) * gScale * (0.72 + 0.28 * p_radius / 0.4);
    float gx = plateX + lightSide * p_radius * 0.56 + p_radius * 0.14 * sin(U * 6.2831853 + phase);
    float gy = p_radius * 0.18;

    vec2 q = (pos - vec2(gx, gy)) / max(rStar, 0.006);
    float dSpike = min(abs(q.x) + abs(q.y) * 2.9, abs(q.y) + abs(q.x) * 2.9) - 1.0;
    float dCore = length(q) - 0.36;
    float dStar = min(dSpike, dCore) * rStar * invY;

    float cov = fillw(dStar, 0.10) * step(px * 0.8, rStar * invY);
    float glowA = (EDGE > 0.2) ? halo(max(dStar, 0.0), 0.12) * 0.52 * peak : 0.0;
    float a = clamp(max(cov, glowA), 0.0, 1.0) * on;

    float coreMix = 1.0 - smoothstep(0.15, 0.48, length(q));
    vec3 col = mix(c0, c1, coreMix * 0.85);
    col = mix(c2, col, clamp(cov / max(a, 0.001), 0.35, 1.0));
    if (a > outA) {
      outCol = col;
      outA = a;
    }
  }

  return vec4(outCol, outA * quadGuard);
}`,
});
