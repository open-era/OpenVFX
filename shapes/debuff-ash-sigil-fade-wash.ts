// Shapes for debuff.ash-sigil-fade-wash: a granular ash wash dish/ring and a self-tracing interlaced Vell-knot sigil
// with glowing ember veins that cool, lift, and dissolve bottom-up into drifting ash.
import { defineShape } from '../core/define.ts';

/**
 * Granular pale-ash wash beneath the curse knot: on soft themes a smoky dusty wash pool with an outer
 * powder rim; on flat/pixel themes broken outer ash-dust arcs framing the knot so the interlaced strokes
 * inside stay crisp and unoccluded. Dissolves cleanly by bottom-up erosion with zero alpha ghosting.
 * c0: ash wash body (secondary), c1: lit groove rim (primary), c2: warm ember dust (accent).
 */
export const ashWashBed = defineShape({
  name: 'ash-wash-bed',
  about: 'A shallow, granular ash wash and powder rim beneath a traced sigil that spreads outward and erodes cleanly away.',
  params: {
    radius: 0.84,
    spread: 1,
    erode: 0,
    warmth: 0.6,
    phase: 0,
  },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x);
  float ph = fract(p_phase) * 6.2831853;

  // Multi-scale ash powder grain (small inputs keep hash precision steady across GPUs).
  vec2 nUv = rot2(ph * 0.4) * uv * 3.4 + vec2(fract(PLAY * 3.7) * 5.0, fract(PLAY * 7.3) * 5.0);
  float grain = fbm(nUv);
  float fine = vnoise(uv * 10.0 + vec2(fract(PLAY * 5.1) * 6.0, 2.3));
  float edgeRipple = 0.055 * sin(a * 3.0 + ph) + 0.035 * cos(a * 5.0 - ph * 1.3) + (grain - 0.5) * 0.12;
  float rad = p_radius * p_spread + edgeRipple;

  // Bottom-up ash erosion: lower edges break up first as the wash lifts into motes.
  float bottomBias = clamp(0.5 - uv.y * 0.48, 0.0, 1.0);
  float erodeThreshold = p_erode * (1.14 + 0.36 * bottomBias);
  float erodeCut = erodeThreshold - (grain * 0.62 + fine * 0.38);

  float cover = 0.0;
  float inkDist = 0.2;
  float rimMix = 0.0;

  if (EDGE > 0.2) {
    // Soft themes: smoky pale ash pool with a granular powder rim and soft fade before the quad edge.
    float pool = smoothstep(rad + 0.14, rad * 0.16, r) * (0.30 + 0.54 * grain);
    float powderRing = exp(-pow(abs((r - rad * 0.86) / 0.11), 2.0)) * (0.48 + 0.52 * fine);
    float keep = 1.0 - smoothstep(-0.08, 0.20, erodeCut);
    cover = clamp((pool * 0.56 + powderRing * 0.44) * keep, 0.0, 1.0) * (1.0 - smoothstep(0.88, 1.0, r));
    rimMix = clamp(powderRing * 0.65 + grain * 0.30, 0.0, 1.0);
  } else {
    // Flat / pixel themes: an outer carved ash-powder collar broken into organic dust arcs outside the knot,
    // leaving the interior open so the interlaced Vell-knot pops with strong contrast.
    float rimW = max(0.068 * p_spread, PIXEL * 1.25);
    float arcBreak = sin(a * 5.0 + ph + grain * 2.4);
    float dCollar = abs(r - rad * 0.94) - rimW * 0.5 + max(0.0, -0.35 - arcBreak) * 0.12 + max(0.0, erodeCut) * 0.32;
    float dOuterFleck = abs(r - rad * 1.05) - rimW * 0.28 + max(0.0, 0.38 - sin(a * 8.0 - ph * 1.4 + fine * 2.5)) * 0.16 + max(0.0, erodeCut) * 0.36;
    float dFlat = min(dCollar, dOuterFleck);
    cover = fillw(dFlat, 0.26);
    inkDist = dFlat * max(1.0, 0.14 / max(rimW, 0.01));
    rimMix = clamp(smoothstep(rad * 0.86, rad * 0.98, r) * 0.35 + grain * 0.25, 0.0, 0.6);
  }

  cover *= step(0.01, p_spread) * (1.0 - step(0.99, p_erode));

  // Colour mix: secondary ash body carries the wash, primary highlights the ridge, accent warms the inner dust.
  float innerGlow = (1.0 - smoothstep(0.0, rad * 0.95, r)) * p_warmth;
  vec3 col = mix(c0, c1, clamp(rimMix, 0.0, 0.72));
  col = mix(col, c2, clamp(innerGlow * (0.24 + 0.36 * fine), 0.0, 0.55));
  vec3 finalRgb = EDGE > 0.2 ? col : inked(col, inkDist);
  return vec4(finalRgb, cover);
}`,
});

/**
 * Self-tracing interlaced Vell-knot curse sigil: two counter-woven polar rose loops inside a carved binding ring
 * and centre eye, with glowing ember veins along the grooves and crossings that cool and dissolve bottom-up on lift.
 * c0: ash sigil stroke (primary), c1: warm ember veins & crossings (accent), c2: hot trace core & nodes (core).
 */
export const vellKnotSigil = defineShape({
  name: 'vell-knot-sigil',
  about: 'An interlaced curse knot sigil that traces itself round a binding ring with glowing ember veins and dissolves into ash.',
  params: {
    radius: 0.76,
    lobes: 3,
    width: 0.06,
    trace: 1,
    ember: 0.85,
    dissolve: 0,
    rot0: 0,
    bloom: 1,
  },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x);
  float lobes = max(2.0, floor(p_lobes + 0.5));
  float R = p_radius;

  // Two counter-woven polar rose curves forming the interlaced Vell-knot.
  float R0 = R * 0.55;
  float amp = R * 0.29;
  float cs = cos(lobes * a);
  float sn = sin(lobes * a);
  float rA = R0 + amp * cs;
  float rB = R0 - amp * cs;

  // Analytical gradient normalization keeps stroke thickness uniform around every loop and crossing.
  float rSafe = max(r, 0.16 * R);
  float slope = (amp * lobes * sn) / rSafe;
  float invGrad = inversesqrt(1.0 + slope * slope);
  float dA = abs(r - rA) * invGrad;
  float dB = abs(r - rB) * invGrad;
  float dKnot = min(dA, dB);

  // Outer ash binding ring and inner curse eye.
  float dRing = abs(r - R * 0.89);
  float dEye = abs(r - R * 0.20);

  // Sleek diamond rune points where the outer lobes touch the binding ring.
  float lobeTip = abs(sn) * r;
  float dTick = abs(r - R * 0.945) * 1.15 + lobeTip * 0.85 - 0.045;

  float dSigil = min(min(dKnot, dRing), min(dEye, dTick));

  // Progressive self-tracing reveal around the circle from rot0 with a calligraphic tapered tip (no pie-slice cut).
  float tAng = fract((a - p_rot0) / 6.2831853);
  float fullBlend = smoothstep(0.90, 0.995, p_trace);
  float startFade = smoothstep(0.0, 0.055, tAng);
  float tipFade = 1.0 - smoothstep(p_trace - 0.075, p_trace + 0.025, tAng);
  float partialReveal = startFade * tipFade * step(0.008, p_trace);
  float reveal = mix(partialReveal, 1.0, fullBlend);

  // Hot ember tip right at the tracing frontier along the curve itself.
  float leadDist = abs(tAng - p_trace);
  leadDist = min(leadDist, 1.0 - leadDist);
  float frontier = (1.0 - fullBlend) * step(0.015, p_trace) * exp(-leadDist * leadDist * 140.0);

  // Granular ash noise + bottom-up dissolution as the sigil lifts away.
  vec2 nPos = uv * 5.6 + vec2(fract(PLAY * 4.3) * 6.0, fract(PLAY * 9.1) * 6.0);
  float ashNoise = fbm(nPos);
  float bottomBias = clamp(0.5 - uv.y * 0.52, 0.0, 1.0);
  float diss = p_dissolve * (1.05 + 0.45 * bottomBias);

  // Stroke narrows smoothly as it dissolves; pixel themes stay >= 0.85 art pixel until eroded away.
  float wBase = max(p_width * (1.0 - 0.72 * smoothstep(0.2, 1.0, p_dissolve)), 0.001);
  float wEff = PIXEL > 0.0 ? max(wBase, 0.85 * PIXEL) : wBase;
  float erodePush = max(0.0, diss * 1.18 - ashNoise) * 0.26;
  float dFill = dSigil - wEff * 0.5 + erodePush;

  // Taper stroke smoothly into the reveal rather than clipping a full-quad wedge.
  float dRevealed = dFill + (1.0 - reveal) * 0.16;
  float body = fillw(dRevealed, 0.25) * step(0.01, reveal) * (1.0 - step(0.99, p_dissolve));

  // Soft ember halo on glowing themes only, hugging the revealed strokes and tapering before quad edge.
  float haloAmt = EDGE > 0.2
    ? EDGE * 0.52 * p_bloom * halo(max(dRevealed, 0.0), wEff * 2.2 + 0.045) * reveal * (1.0 - p_dissolve) * (1.0 - smoothstep(0.88, 1.0, r))
    : 0.0;
  float cover = clamp(max(body, haloAmt), 0.0, 1.0);

  // Distinct colour zones: outer ring & stroke flanks stay ash primary (c0), while inner knot veins and the
  // 2*lobes interlaced crossings burn with warm ember accent (c1) and bright core (c2), cooling as p_ember drops.
  float onKnot = 1.0 - smoothstep(0.0, 0.025, dKnot - dRing);
  float centreLine = 1.0 - clamp(dSigil / max(wEff * 0.48, 0.002), 0.0, 1.0);
  float crossing = exp(-pow(abs((r - R0) / max(wEff * 2.0, 0.055)), 2.0)) * (1.0 - smoothstep(0.0, 0.42, abs(cs)));
  float veinPulse = 0.72 + 0.28 * sin(a * lobes * 2.0 - U * 6.2831853 + ashNoise * 4.5);
  float emberAmt = clamp((centreLine * (0.45 + 0.55 * onKnot) + crossing * 0.92) * p_ember * veinPulse + frontier * 0.95, 0.0, 1.0);
  float coreAmt = clamp((centreLine * centreLine * 0.42 * onKnot + crossing * 0.85) * p_ember + frontier, 0.0, 1.0);

  vec3 strokeCol = mix(c0, c1, emberAmt);
  strokeCol = mix(strokeCol, c2, coreAmt * 0.82);
  // Keep toon ink outline to a crisp outer rim sliver so strokes keep vibrant colour inside.
  float inkD = dRevealed * max(1.0, 0.15 / max(wEff, 0.006));
  vec3 finalRgb = inked(strokeCol, inkD);
  vec3 rgb = mix(c1, finalRgb, clamp(body / max(cover, 0.0001), 0.0, 1.0));
  return vec4(rgb, cover);
}`,
});
