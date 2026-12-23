// Custom shapes for ambient.rc-pylon-race: an open metal RC field toolbox resting on a grass strip
// with a wiped castor-oil sheen across its tray and a slow shimmering morning-sun streak.
import { defineShape } from '../core/define.ts';

const RPR_HELPERS = `
float rprRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
}

float rprSegment(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}

float rprCross(vec2 a, vec2 b) {
  return a.x * b.y - a.y * b.x;
}

float rprQuad(vec2 p, vec2 v0, vec2 v1, vec2 v2, vec2 v3) {
  float d0 = rprSegment(p, v0, v1);
  float d1 = rprSegment(p, v1, v2);
  float d2 = rprSegment(p, v2, v3);
  float d3 = rprSegment(p, v3, v0);
  float d = min(min(d0, d1), min(d2, d3));
  float k0 = rprCross(v1 - v0, p - v0);
  float k1 = rprCross(v2 - v1, p - v1);
  float k2 = rprCross(v3 - v2, p - v2);
  float k3 = rprCross(v0 - v3, p - v3);
  bool pos = (k0 >= 0.0) && (k1 >= 0.0) && (k2 >= 0.0) && (k3 >= 0.0);
  bool neg = (k0 <= 0.0) && (k1 <= 0.0) && (k2 <= 0.0) && (k3 <= 0.0);
  return (pos || neg) ? -d : d;
}

float rprEllipse(vec2 p, vec2 r) {
  float k0 = length(p / r);
  float k1 = length(p / (r * r));
  return k0 * (k0 - 1.0) / max(k1, 1e-4);
}

vec4 rprOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
`;

/** Open metal field-box resting on a grass strip with recessed compartments, hinged lid, handle and castor-oil smear. */
export const fieldToolbox = defineShape({
  name: 'rpr-field-toolbox',
  about:
    'An open metal toolbox lying on a grass strip with a castor-oil smear across its tray: c0 painted steel box and grass strip, c1 brushed metal tray and ribs, c2 oil sheen and sunlit trim.',
  params: {
    /** Brightness of the shimmering castor-oil smear across the metal tray. */
    sheen: 1.0,
    /** Breadth of the wiped castor-oil smear across the tray, 0.4 tight to 1.7 wide. */
    spread: 1.0,
    /** How far back the hinged metal lid lies open, 0.35 half-cracked to 1.0 wide open. */
    lidTilt: 0.72,
    /** Whole number of shimmering sun sweeps per loop period. */
    passes: 1,
    /** Constant per-play phase offset 0..1. */
    phase: 0,
    /** Wetness factor 1 wet gleaming -> 0 dried dull film (multiplied down during stop release). */
    wet: 1,
    /** 1 for flat themes (crisp inked toolbox & solid cel shading), 0 for soft themes. */
    solid: 0,
  },
  glsl: `${RPR_HELPERS}
vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float edgeFade = (1.0 - smoothstep(0.80, 0.98, max(abs(uv.x), abs(uv.y))));

  // 1) Airfield grass strip running horizontally beneath the open field toolbox (real share of accent c2!).
  vec2 g0 = vec2(-0.88, -0.66);
  vec2 g1 = vec2(0.88, -0.66);
  vec2 g2 = vec2(0.82, -0.34);
  vec2 g3 = vec2(-0.82, -0.34);
  float dTurf = rprQuad(uv, g0, g1, g2, g3) - 0.025;
  float turfA = fillw(dTurf, 0.18);
  float bladeNoise = vnoise(uv * vec2(18.0, 7.0) + 2.3);
  vec3 turfCol = mix(c0 * 0.76, c2, 0.44 + 0.18 * bladeNoise * (1.0 - 0.35 * S));
  vec4 acc = vec4(inked(turfCol, dTurf), turfA * mix(0.88, 1.0, S));

  // Crisp stylized grass tufts flanking the toolbox along the grass strip.
  float b1 = rprSegment(uv, vec2(-0.74, -0.44), vec2(-0.82, -0.22)) - max(0.019, 0.85 * PIXEL);
  float b2 = rprSegment(uv, vec2(-0.66, -0.46), vec2(-0.70, -0.27)) - max(0.017, 0.85 * PIXEL);
  float b3 = rprSegment(uv, vec2(0.72, -0.44), vec2(0.81, -0.21)) - max(0.019, 0.85 * PIXEL);
  float b4 = rprSegment(uv, vec2(0.64, -0.47), vec2(0.69, -0.28)) - max(0.017, 0.85 * PIXEL);
  float b5 = rprSegment(uv, vec2(-0.78, -0.58), vec2(-0.85, -0.42)) - max(0.016, 0.80 * PIXEL);
  float b6 = rprSegment(uv, vec2(0.76, -0.58), vec2(0.84, -0.42)) - max(0.016, 0.80 * PIXEL);
  float dBlades = min(min(min(b1, b2), min(b3, b4)), min(b5, b6));
  float bladeA = fillw(dBlades, 0.14);
  acc = rprOver(vec4(inked(mix(c0, c2, 0.72), dBlades), bladeA), acc);

  // 2) Curved tubular steel carry-handle peeking above the open hinged metal lid!
  float tilt = clamp(p_lidTilt, 0.30, 1.0);
  float lidTopY = mix(0.22, 0.52, (tilt - 0.30) / 0.70);
  float dHandleOuter = rprRoundBox(uv - vec2(0.0, lidTopY + 0.07), vec2(0.20, 0.085), 0.045);
  float dHandleInner = rprRoundBox(uv - vec2(0.0, lidTopY + 0.055), vec2(0.13, 0.048), 0.024);
  float dHandle = max(dHandleOuter, -dHandleInner);
  float handleA = fillw(dHandle, 0.14);
  acc = rprOver(vec4(inked(mix(c1, c2, 0.45), dHandle), handleA), acc);

  // 3) Hinged open metal lid folded back behind the hinge crease (slightly wider perspective step so silhouette reads as an open box!).
  vec2 l0 = vec2(-0.56, 0.01);
  vec2 l1 = vec2(0.56, 0.01);
  vec2 l2 = vec2(0.60, lidTopY);
  vec2 l3 = vec2(-0.60, lidTopY);
  float dLid = rprQuad(uv, l0, l1, l2, l3) - 0.026;
  float lidA = fillw(dLid, 0.16);

  // Recessed inner lid cavity & stamped horizontal stiffening ribs.
  vec2 li0 = vec2(-0.50, 0.06);
  vec2 li1 = vec2(0.50, 0.06);
  vec2 li2 = vec2(0.53, lidTopY - 0.04);
  vec2 li3 = vec2(-0.53, lidTopY - 0.04);
  float dLidIn = rprQuad(uv, li0, li1, li2, li3) - 0.012;
  float lidInA = fillw(dLidIn, 0.14) * lidA;
  float lidYNorm = clamp((uv.y - 0.01) / max(lidTopY - 0.01, 0.1), 0.0, 1.0);
  float rib1 = rprSegment(uv, vec2(-0.42, mix(0.08, lidTopY - 0.07, 0.35)), vec2(0.42, mix(0.08, lidTopY - 0.07, 0.35)));
  float rib2 = rprSegment(uv, vec2(-0.42, mix(0.08, lidTopY - 0.07, 0.72)), vec2(0.42, mix(0.08, lidTopY - 0.07, 0.72)));
  float lidRibs = stroke(min(rib1, rib2), max(0.015, 0.85 * PIXEL)) * lidInA;
  vec3 lidCol = mix(c0 * 0.88, c1, 0.18 + 0.16 * lidYNorm);
  lidCol = mix(lidCol, c0 * 0.65, lidInA * 0.42);
  lidCol = mix(lidCol, c1, lidRibs * 0.70);
  float dLidRim = rprSegment(uv, vec2(-0.56, lidTopY + 0.01), vec2(0.56, lidTopY + 0.01));
  float lidRimA = stroke(dLidRim, max(0.018, 0.85 * PIXEL)) * lidA;
  lidCol = mix(lidCol, c2, lidRimA * 0.76);
  acc = rprOver(vec4(inked(lidCol, dLid), lidA), acc);

  // Dark hinge crease line separating open lid from lower tool tray.
  float dCrease = rprSegment(uv, vec2(-0.58, -0.01), vec2(0.58, -0.01));
  float creaseA = stroke(dCrease, max(0.020, 0.90 * PIXEL));
  acc = rprOver(vec4(c0 * 0.45, creaseA * 0.92), acc);

  // 4) Lower metal toolbox body & recessed tool tray sitting forward in 3/4 perspective.
  vec2 t0 = vec2(-0.66, -0.50);
  vec2 t1 = vec2(0.66, -0.50);
  vec2 t2 = vec2(0.60, -0.02);
  vec2 t3 = vec2(-0.60, -0.02);
  float dBox = rprQuad(uv, t0, t1, t2, t3) - 0.028;
  float boxA = fillw(dBox, 0.16);
  // Distinct front vertical enameled steel face below the tray rim (y = -0.50 .. -0.35).
  float frontWall = (1.0 - smoothstep(-0.38, -0.33, uv.y));
  vec3 boxCol = mix(mix(c0, c1, 0.34), c0 * 0.78, frontWall);
  acc = rprOver(vec4(inked(boxCol, dBox), boxA), acc);

  // Recessed interior brushed-metal tray floor + side compartment divider.
  vec2 r0 = vec2(-0.58, -0.35);
  vec2 r1 = vec2(0.58, -0.35);
  vec2 r2 = vec2(0.53, -0.06);
  vec2 r3 = vec2(-0.53, -0.06);
  float dTray = rprQuad(uv, r0, r1, r2, r3) - 0.016;
  float trayA = fillw(dTray, 0.14);
  float metalBrush = vnoise(uv * vec2(26.0, 6.0) + 4.1);
  vec3 trayCol = mix(c1, c0, 0.32 + 0.14 * metalBrush * (1.0 - 0.45 * S));

  // Compartment divider bar + small metal wrench/spark-tool resting in the right-hand slot!
  float dDiv = rprSegment(uv, vec2(0.24, -0.34), vec2(0.22, -0.07));
  float divA = stroke(dDiv, max(0.018, 0.85 * PIXEL)) * trayA;
  trayCol = mix(trayCol, c0 * 0.68, divA * 0.85);
  float dTool = rprSegment(uv, vec2(0.32, -0.29), vec2(0.45, -0.13)) - max(0.018, 0.85 * PIXEL);
  float dToolHead = length(uv - vec2(0.45, -0.13)) - max(0.036, 1.0 * PIXEL);
  float toolA = fillw(min(dTool, dToolHead), 0.14) * trayA;
  trayCol = mix(trayCol, mix(c1, c2, 0.45), toolA * 0.82);

  // 5) Wiped castor-oil smear across the main metal tray, catching the slow shimmering morning sun!
  float spread = clamp(p_spread, 0.35, 1.85);
  float wet = clamp(p_wet, 0.0, 1.0);
  float dry = 1.0 - wet;
  vec2 oilP = uv - vec2(-0.10, -0.20);
  float warp = (vnoise(oilP * 7.5 + vec2(PLAY * 4.0, 1.2)) - 0.5) * 0.08;
  float dOil = rprEllipse(rot2(0.14) * oilP + vec2(0.0, warp), vec2(0.32 * spread, 0.115 * (0.72 + 0.28 * spread)));
  float oilMask = fillw(dOil, mix(0.22, 0.12, S)) * trayA * step(uv.x, 0.22);

  // Seamless periodic morning-sun streak gliding across the oil smear (exact whole passes per period!).
  float nPass = max(1.0, floor(p_passes + 0.5));
  float sweepX = sin(TURN * (U * nPass + p_phase)) * (0.34 * spread);
  float diag = dot(oilP, vec2(0.88, -0.47));
  float streak = exp(-pow(abs((diag - sweepX) / max(0.11 * (0.75 + 0.25 * spread), 0.045)), 2.0));
  float sheenAmt = clamp(p_sheen * wet, 0.0, 2.0);
  vec3 oilBase = mix(mix(c0 * 0.72, c2, 0.68 * wet), c0 * 0.58, dry * 0.88);
  vec3 oilCol = mix(oilBase, mix(c2, c1, 0.42), clamp(streak * sheenAmt * (0.72 + 0.25 * (1.0 - S)), 0.0, 0.96));
  float oilRim = stroke(dOil, max(0.012, 0.8 * PIXEL)) * trayA * step(uv.x, 0.22) * wet;
  oilCol = mix(oilCol, c2, oilRim * 0.68 * clamp(sheenAmt, 0.2, 1.2));

  trayCol = mix(trayCol, oilCol, oilMask * mix(0.90, 0.98, S));
  acc = rprOver(vec4(trayCol, trayA), acc);

  // Dual steel hinge knuckles along the lid fold & two front chrome latch clasps.
  float h1 = rprRoundBox(uv - vec2(-0.34, -0.01), vec2(0.056, 0.028), 0.012);
  float h2 = rprRoundBox(uv - vec2(0.34, -0.01), vec2(0.056, 0.028), 0.012);
  float cL = rprRoundBox(uv - vec2(-0.34, -0.44), vec2(0.052, 0.038), 0.012);
  float cR = rprRoundBox(uv - vec2(0.34, -0.44), vec2(0.052, 0.038), 0.012);
  float dHardware = min(min(h1, h2), min(cL, cR));
  float hwA = fillw(dHardware, 0.14);
  acc = rprOver(vec4(inked(mix(c1, c2, 0.48), dHardware), hwA), acc);

  return vec4(acc.rgb, clamp(acc.a * edgeFade, 0.0, 1.0));
}`,
});

/** Shimmering morning-sun specular streak & star glint riding over the wiped castor-oil smear. */
export const sunSheenStreak = defineShape({
  name: 'rpr-sun-streak',
  about:
    'A slow shimmering morning-sun reflection streak gliding across the oily tray: c0 white-hot specular streak core, c1 iridescent oil edge, c2 sunlit air wash.',
  params: {
    /** Streak brightness & sheen intensity. */
    sheen: 1.0,
    /** Width and sweep reach matching the wiped oil smear. */
    spread: 1.0,
    /** Thickness multiplier (thins smoothly to 0 on flat themes as the oil dries). */
    width: 1.0,
    /** Whole number of sweeps per loop period. */
    passes: 1,
    /** Constant per-play phase offset 0..1. */
    phase: 0,
    /** 1 for flat themes (crisp un-inked specular band & glint), 0 for soft morning shimmer. */
    solid: 0,
  },
  thin: 'width',
  glsl: `${RPR_HELPERS}
vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float edgeFade = (1.0 - smoothstep(0.78, 0.98, max(abs(uv.x), abs(uv.y))));

  float wMul = max(p_width, 0.0);
  float on = step(mix(0.005, 1.4 * px, S), wMul);
  float spread = clamp(p_spread, 0.35, 1.85);
  float sheen = clamp(p_sheen, 0.15, 2.0);
  float nPass = max(1.0, floor(p_passes + 0.5));

  // Seamless periodic gliding position of the shimmering streak kept strictly inside the recessed main tray.
  float cyc = sin(TURN * (U * nPass + p_phase));
  float peak = 0.55 + 0.45 * cos(TURN * (U * nPass + p_phase));
  float reachX = min(0.24, 0.19 * spread);
  vec2 center = vec2(-0.14 + cyc * reachX, -0.20);
  float inTray = smoothstep(-0.56, -0.50, uv.x) * (1.0 - smoothstep(0.18, 0.24, uv.x)) * smoothstep(-0.36, -0.32, uv.y) * (1.0 - smoothstep(-0.08, -0.04, uv.y));

  // Sleek angled specular shimmer streak sweeping cleanly inside the castor-oil smear.
  vec2 q = rot2(0.46) * (uv - center);
  float halfLen = 0.18 * (0.75 + 0.25 * min(spread, 1.4)) * wMul;
  float halfW = max(0.026 * wMul * (0.7 + 0.3 * sheen), 0.95 * PIXEL);
  float dBar = rprRoundBox(q, vec2(halfLen, halfW), halfW * 0.75);
  float barFill = fillw(dBar, 0.16) * step(0.12, wMul) * inTray;
  float barGlow = (1.0 - S) * EDGE * 0.78 * sheen * halo(max(dBar, 0.0), 0.10 * (0.7 + 0.3 * sheen)) * peak * inTray;
  vec3 barCol = mix(c1, c0, clamp(0.42 + 0.55 * peak, 0.0, 1.0));
  vec4 acc = vec4(barCol, clamp(max(barFill * mix(0.90, 1.0, S), barGlow), 0.0, 1.0));

  // Crisp 4-point morning sunlight catch star right at the hottest ridge of the streak.
  vec2 sp = uv - center;
  float starR = (0.10 + 0.075 * peak) * (0.65 + 0.35 * sheen) * wMul;
  float sH = rprSegment(sp, vec2(-starR, 0.0), vec2(starR, 0.0));
  float sV = rprSegment(sp, vec2(0.0, -starR * 0.78), vec2(0.0, starR * 0.78));
  float dStar = min(sH, sV);
  float starW = max(0.016 * wMul, 0.85 * PIXEL);
  float starA = max(stroke(dStar, starW) * step(0.16, wMul), (1.0 - S) * EDGE * 0.72 * sheen * halo(dStar, 0.065)) * peak;
  acc = rprOver(vec4(c0, clamp(starA, 0.0, 1.0)), acc);

  // Soft morning sun-slant kiss above the open toolbox in soft themes only.
  vec2 sunQ = rot2(-0.48) * (uv - vec2(0.08, 0.18));
  float sunW = 0.28 * (0.7 + 0.3 * spread);
  float sunEnv = (1.0 - smoothstep(sunW * 0.15, sunW * 1.15, abs(sunQ.x))) * smoothstep(-0.62, -0.18, sunQ.y) * (1.0 - smoothstep(0.22, 0.74, sunQ.y));
  float sunA = (1.0 - S) * sunEnv * 0.24 * sheen * (0.75 + 0.25 * peak) * wMul;
  acc = rprOver(vec4(mix(c2, c1, 0.5), clamp(sunA, 0.0, 1.0)), acc);

  return vec4(acc.rgb, clamp(acc.a * on * edgeFade, 0.0, 1.0));
}`,
});
