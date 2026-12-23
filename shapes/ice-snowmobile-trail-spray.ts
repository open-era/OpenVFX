import { defineShape } from '../core/index.ts';

/**
 * Custom fragment shapes for `ice.snowmobile-trail-spray`.
 *
 * Strictly periodic over `U` (0..1) using integer cycle counts so sustained loops wrap cleanly,
 * paints exclusively with theme colour slots (`c0`, `c1`, `c2`, `INK`), stays inside the quad via `quadMask`,
 * avoids translucent alpha in flat themes (`EDGE < 0.2`), and converts cleanly to WGSL.
 */

const COMMON = /* glsl */ `
float sdSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float denom = max(dot(ba, ba), 1e-4);
  float h = clamp(dot(pa, ba) / denom, 0.0, 1.0);
  return length(pa - ba * h);
}
`;

/**
 * Sweeping ballistic rooster-tail snow plume thrown up and backward off a snowmobile track.
 * `p_mode < 0.5`: main sunlit powder fan with billowing snow clouds and feathery falling tail.
 * `p_mode >= 0.5`: cohesive lower shadowed powder curtain nestled directly beneath the main fan.
 */
export const roosterPlume = defineShape({
  name: 'ice-snowmobile-trail-spray-plume',
  about: 'Sweeping ballistic rooster-tail powder fan and falling snow curtain kicked up behind a climbing snowmobile track.',
  params: {
    grow: 1,
    cycles: 4,
    density: 1,
    height: 1,
    mode: 0,
  },
  glsl: /* glsl */ `
const float TAU = 6.2831853;

vec4 shape(vec2 uv) {
  float quadMask = (1.0 - smoothstep(0.80, 0.97, max(abs(uv.x), abs(uv.y))));
  if (quadMask <= 0.001) return vec4(0.0);

  float softMode = smoothstep(0.10, 0.30, EDGE);
  float isBank = step(0.5, p_mode);
  float cyc = max(1.0, floor(p_cycles + 0.5));
  float phase = U * cyc * TAU;
  float hScale = clamp(p_height, 0.45, 1.65);
  float dScale = clamp(p_density, 0.35, 1.65);
  float grow = clamp(p_grow, 0.0, 1.0);

  // s = 0 at the rear track launch throat (right, x = +0.80), s = 1 at the trailing falling snow mist (left, x = -0.84).
  float s = clamp((0.80 - uv.x) / 1.64, 0.0, 1.0);
  float rootClip = (1.0 - smoothstep(0.72, 0.86, uv.x));
  float tailClip = smoothstep(-0.88, -0.70, uv.x);
  float growClip = smoothstep(grow + 0.09, grow - 0.11, s) * step(0.01, grow);

  // Cohesive ballistic rooster-tail fan: main plume arcs high off the track; lower bank hugs its belly
  // with zero split gap while keeping a clear arch of open air above the carved snow trench below.
  float hGain = 0.56 + 0.44 * hScale;
  float mainArc = (2.82 * s - 2.38 * s * s) * hGain;
  float bankArc = (2.22 * s - 2.08 * s * s) * hGain;
  float yBase = mix(-0.60, -0.64, isBank);
  float yCenter = yBase + mix(mainArc, bankArc, isBank);

  float dy = uv.y - yCenter;

  // Lush billowing powder fan: tight churned jet at track lip, expanding into fluffy cloud billows,
  // then thinning and drifting downward at the tail.
  float mainSpread = 0.095 + 0.34 * pow(s, 0.70) * (1.0 - 0.36 * s * s);
  float bankSpread = 0.105 + 0.36 * pow(s, 0.66) * (1.0 - 0.24 * s * s);
  float halfThick = mix(mainSpread, bankSpread, isBank) * (0.68 + 0.34 * dScale);

  // Periodic puffy snow-cloud billows advecting along the trajectory (exact integer cycle wrap in U).
  float b1 = sin(s * 14.0 - phase + dy * 3.2);
  float b2 = cos(s * 23.0 - phase * 2.0 - dy * 5.4 + 1.1);
  float b3 = sin(s * 9.0 - phase + dy * 2.2 - 0.7);
  float puffField = 0.48 * b1 + 0.32 * b2 + 0.20 * b3;

  // Fluffy scalloped cloud silhouette along the top crest; soft draping fall-back curtain underneath.
  float cloudScallop = (0.04 + 0.15 * pow(s, 0.85)) * (0.55 + 0.62 * abs(sin(s * 8.5 - phase * 0.5 * 2.0)) + 0.32 * puffField);
  float lowerDrape = (0.03 + 0.12 * pow(s, 1.15)) * (0.45 - 0.48 * b2);

  float upperLim = halfThick * mix(1.04, 0.96, isBank) + cloudScallop * mix(1.0, 0.78, isBank);
  float lowerLim = halfThick * mix(0.86, 1.05, isBank) + lowerDrape * mix(0.75, 1.15, isBank);

  float dTop = dy - upperLim;
  float dBot = -dy - lowerLim;
  float dPlume = max(dTop, dBot);

  // Break the far tail (s > 0.58) into thinning falling snow wisps and drifting powder pockets.
  float tailBreak = smoothstep(0.56, 1.0, s) * (0.05 + 0.15 * (0.5 - 0.5 * sin(s * 17.0 - phase + dy * 8.0)));
  dPlume += tailBreak;

  float edgeW = mix(0.022, 0.105, softMode);
  float bodySoft = smoothstep(edgeW, -edgeW, dPlume) * rootClip * tailClip * growClip;
  float bodyFlat = step(0.0, -dPlume) * step(0.35, rootClip * tailClip * growClip);

  // Domain-warped wind-swept snow grain & curved spray shear (zero checkerboard regularity).
  float ny = dy / max(halfThick, 0.06);
  float warpA = 0.24 * sin(ny * 3.6 + s * 6.5 - phase) + 0.14 * cos(s * 11.0 - phase * 2.0);
  float flow1 = 0.5 + 0.5 * sin((ny * 6.8 + warpA * 4.5) - s * 9.5 + phase);
  float flow2 = 0.5 + 0.5 * sin((ny * 11.5 - warpA * 3.8) - s * 15.5 + phase * 2.0 + 1.3);
  float mistWisp = 0.5 + 0.5 * cos(s * 12.0 - phase + 1.4 * sin(ny * 3.4 - s * 5.0 + phase));
  float powderDetail = smoothstep(0.24, 0.86, 0.46 * flow1 + 0.28 * flow2 + 0.26 * mistWisp);

  float rootJet = exp(-s * 4.2) * exp(-ny * ny * 3.0);
  float upperLit = smoothstep(-0.08, 0.62, ny + 0.16 * puffField) * (1.0 - smoothstep(0.10, 0.98, s));
  float coreCrest = smoothstep(0.18, 0.76, ny + 0.16 * mistWisp) * (1.0 - smoothstep(0.08, 0.92, s));

  // Colour composition:
  // Main plume: c0 = primary (dense powder cloud), c1 = core/primary (bright sunlit top puffs & launch jet), c2 = accent (cool frosty shear & rim).
  // Lower bank: c0 = secondary (cool shadowed snow curtain), c1 = primary (lit falling powder puffs), c2 = accent (icy curls).
  float accentMix = clamp(powderDetail * (0.34 + 0.34 * s) * (1.0 - 0.35 * coreCrest), 0.0, 0.72);
  float crestMix = clamp(
    mix(0.64 * coreCrest + 0.62 * rootJet + 0.24 * upperLit, 0.52 * upperLit + 0.25 * rootJet, isBank),
    0.0,
    0.92
  );

  float bandAccent = mix(step(0.46, accentMix), accentMix, softMode);
  float bandCrest = mix(step(0.44, crestMix), crestMix, softMode);

  vec3 col = mix(c0, c2, bandAccent * 0.84);
  col = mix(col, c1, bandCrest * mix(0.88, 0.68, isBank));

  // Crisp graphic outline in flat themes (toon/pixel) so the billowing snow fan pops on light & dark backdrops.
  float outlineBand = step(-0.042, dPlume) * step(dPlume, 0.015) * step(0.35, rootClip * tailClip * growClip);
  col = mix(col, INK, (1.0 - softMode) * outlineBand * 0.84);

  // Soft powder thinning toward the falling tail in neon.
  float tailThin = mix(1.0, (1.0 - smoothstep(0.20, 1.03, s)) * 0.62 + 0.38, softMode);
  float softTex = clamp(0.62 + 0.38 * powderDetail + 0.28 * rootJet, 0.0, 1.0);
  float aSoft = bodySoft * tailThin * softTex * quadMask;
  float aFlat = max(bodyFlat, outlineBand) * step(0.10, quadMask);

  float alpha = mix(aFlat, aSoft, softMode);
  return vec4(col, clamp(alpha, 0.0, 1.0));
}
`,
});

/**
 * Side-profile rear snowmobile rubber lug track, twin bogie wheels, slide rail, and kicking snow-bite wedge.
 */
export const snowTrack = defineShape({
  name: 'ice-snowmobile-trail-spray-track',
  about: 'Side-profile spinning snowmobile rear rubber track with animated paddle lugs, bogie wheels and frosted snow bite.',
  params: {
    cycles: 4,
    bite: 1,
    open: 1,
  },
  glsl: /* glsl */ `
const float TAU = 6.2831853;
${COMMON}

vec4 shape(vec2 uv) {
  float quadMask = (1.0 - smoothstep(0.82, 0.97, max(abs(uv.x), abs(uv.y))));
  if (quadMask <= 0.001) return vec4(0.0);

  float softMode = smoothstep(0.10, 0.30, EDGE);
  float cyc = max(1.0, floor(p_cycles + 0.5));
  float phase = U * cyc * TAU;
  float openAmt = clamp(p_open, 0.0, 1.0);
  float biteAmt = clamp(p_bite, 0.0, 1.0);

  // Classic sloped snowmobile rear track chassis:
  // Rear bogie wheel at (-0.34, -0.10), lower flat skid run to (+0.52, -0.16),
  // front upper drive tunnel angled up to (+0.44, +0.30).
  vec2 pRear = vec2(-0.34, -0.10);
  vec2 pFrontBot = vec2(0.52, -0.16);
  vec2 pFrontTop = vec2(0.44, 0.30);

  float dBot = sdSeg(uv, pRear, pFrontBot) - 0.25;
  float dTop = sdSeg(uv, pRear, pFrontTop) - 0.21;
  float dFront = sdSeg(uv, pFrontBot, pFrontTop) - 0.21;
  float dTrackOuter = min(dBot, min(dTop, dFront));

  // Deep recessed suspension cavity inside the rubber track loop.
  float dInner = min(
    sdSeg(uv, pRear + vec2(0.03, 0.01), pFrontBot - vec2(0.04, -0.02)) - 0.145,
    sdSeg(uv, pRear + vec2(0.05, 0.02), pFrontTop - vec2(0.06, 0.03)) - 0.115
  );

  // Bold protruding rubber paddle lugs marching around the track loop (exact integer cycle wrap).
  float lugBot = step(0.10, sin(uv.x * 24.0 + phase)) * (1.0 - smoothstep(-0.28, -0.08, uv.y)) * smoothstep(-0.48, -0.28, uv.x) * (1.0 - smoothstep(0.44, 0.64, uv.x));
  vec2 relRear = uv - pRear;
  float rearAng = atan(relRear.y, relRear.x);
  float rearR = length(relRear);
  float lugRear = step(0.08, sin(rearAng * 7.0 - phase)) * (1.0 - smoothstep(-0.34, -0.18, uv.x)) * smoothstep(0.18, 0.25, rearR) * (1.0 - smoothstep(0.29, 0.39, rearR));
  float lugTop = step(0.14, sin(uv.x * 22.0 - phase)) * smoothstep(0.02, 0.20, uv.y) * smoothstep(-0.38, -0.18, uv.x) * (1.0 - smoothstep(0.38, 0.58, uv.x));
  float lugMask = clamp(lugBot + lugRear + lugTop, 0.0, 1.0);
  float dWithLugs = dTrackOuter - 0.082 * lugMask;

  // Rear bogie wheel, mid bogie roller, front sprocket hub, and metallic suspension slide rail.
  float dWheelRear = length(relRear) - 0.145;
  float dHubRear = length(relRear) - 0.058;
  float spokeRear = 0.5 + 0.5 * sin(rearAng * 4.0 - phase);

  vec2 relMid = uv - vec2(0.14, -0.14);
  float midAng = atan(relMid.y, relMid.x);
  float dWheelMid = length(relMid) - 0.095;
  float spokeMid = 0.5 + 0.5 * sin(midAng * 4.0 - phase * 2.0);

  vec2 relTop = uv - vec2(0.36, 0.12);
  float dWheelTop = length(relTop) - 0.09;

  float dRail = sdSeg(uv, pRear + vec2(0.06, -0.05), pFrontBot + vec2(-0.06, 0.01)) - 0.042;

  // Compact frosted snow-bite crest tucked tightly behind the rear bogie launch lip.
  vec2 snowP = uv - vec2(-0.62, -0.18);
  float snowAng = atan(snowP.y, snowP.x);
  float snowRipple = 0.04 * sin(snowAng * 5.0 - phase) + 0.02 * cos(uv.y * 16.0 - phase * 2.0);
  float dSnowWedge = length(vec2(snowP.x * 1.05, (snowP.y - 0.04) * 1.2)) - (0.20 * biteAmt + snowRipple);
  float dGroundPack = sdSeg(uv, vec2(-0.76, -0.39), vec2(0.40, -0.42)) - (0.075 * biteAmt + 0.015 * sin(uv.x * 18.0 + phase));
  float dSnow = min(dSnowWedge, dGroundPack);

  float dAll = min(dWithLugs, dSnow);
  float ew = mix(0.014, 0.042, softMode);

  float maskTrackSoft = smoothstep(ew, -ew, dWithLugs);
  float maskTrackFlat = step(0.0, -dWithLugs);
  float maskSnowSoft = smoothstep(ew * 1.35, -ew, dSnow);
  float maskSnowFlat = step(0.0, -dSnow);
  float maskAllSoft = smoothstep(ew, -ew, dAll);
  float maskAllFlat = step(0.0, -dAll);

  // Colour roles:
  // c0 = secondary (dark rubber track belt & deep suspension bay),
  // c1 = accent (paddle lugs, bogie wheels & slide rail),
  // c2 = primary (snow-bite crest & wheel hub frost glint).
  vec3 darkBelt = mix(c0, INK, 0.28);
  vec3 trackCol = darkBelt;
  float cavity = (1.0 - smoothstep(-0.02, 0.015, dInner));
  trackCol = mix(trackCol, mix(c0, INK, 0.62), cavity * 0.85);

  float hardware = clamp(
    (1.0 - smoothstep(-0.015, 0.015, dRail)) * 0.92 +
    (1.0 - smoothstep(-0.015, 0.015, dWheelMid)) * (0.45 + 0.55 * step(0.45, spokeMid)) +
    (1.0 - smoothstep(-0.015, 0.015, dWheelTop)) * 0.80 +
    (1.0 - smoothstep(-0.015, 0.015, dWheelRear)) * (0.45 + 0.55 * step(0.45, spokeRear)),
    0.0,
    1.0
  );
  trackCol = mix(trackCol, c1, hardware * 0.95);
  trackCol = mix(trackCol, c2, (1.0 - smoothstep(-0.015, 0.015, dHubRear)) * 0.90);

  // Crisp bright paddle lugs along the track exterior.
  float rimLug = lugMask * smoothstep(-0.07, 0.04, dTrackOuter);
  trackCol = mix(trackCol, c1, clamp(rimLug * 0.95, 0.0, 1.0));

  // Frosted snow-bite wedge colour.
  float snowHighlight = smoothstep(-0.05, 0.12, snowP.y) * (0.45 + 0.55 * sin(uv.y * 14.0 - phase));
  vec3 snowCol = mix(c2, c1, clamp(snowHighlight * 0.40, 0.0, 0.48));

  float snowOver = mix(maskSnowFlat, maskSnowSoft, softMode) * (1.0 - smoothstep(-0.56, -0.34, uv.x + 0.16 * uv.y));
  float trackMask = mix(maskTrackFlat, maskTrackSoft, softMode);
  vec3 col = mix(snowCol, trackCol, clamp(trackMask * (1.0 - snowOver * 0.82), 0.0, 1.0));
  col = mix(col, snowCol, snowOver * 0.88);

  // Bold ink outline in flat themes so the track pops unmistakably from the snow plume.
  float outline = step(-0.042, dAll) * step(dAll, 0.018);
  col = mix(col, INK, (1.0 - softMode) * outline * 0.90);

  float aSoft = maskAllSoft * openAmt * quadMask;
  float aFlat = max(maskAllFlat, outline) * step(0.05, openAmt) * step(0.10, quadMask);
  float alpha = mix(aFlat, aSoft, softMode);
  return vec4(col, clamp(alpha, 0.0, 1.0));
}
`,
});

/**
 * Ground-plane carved packed-snow track trench and disturbed powder wake stretching behind the sled.
 */
export const snowTrailBed = defineShape({
  name: 'ice-snowmobile-trail-spray-trail',
  about: 'Carved snowmobile track trench with scrolling chevron cleat imprints and banked snow wake.',
  params: {
    cycles: 4,
    open: 1,
    density: 1,
  },
  glsl: /* glsl */ `
const float TAU = 6.2831853;

vec4 shape(vec2 uv) {
  float quadMask = (1.0 - smoothstep(0.80, 0.97, max(abs(uv.x), abs(uv.y))));
  if (quadMask <= 0.001) return vec4(0.0);

  float softMode = smoothstep(0.10, 0.30, EDGE);
  float cyc = max(1.0, floor(p_cycles + 0.5));
  float phase = U * cyc * TAU;
  float openAmt = clamp(p_open, 0.0, 1.0);
  float dScale = clamp(p_density, 0.35, 1.65);

  // s = 0 under track (right, x = +0.78), s = 1 at trailing wake fade (left, x = -0.84).
  float s = clamp((0.78 - uv.x) / 1.62, 0.0, 1.0);
  float xReveal = smoothstep(openAmt + 0.06, openAmt - 0.12, s) * step(0.02, openAmt);
  float xCap = (1.0 - smoothstep(0.68, 0.85, uv.x)) * smoothstep(-0.88, -0.68, uv.x);

  // Outer banked snow berm widens gently behind the sled then tapers cleanly.
  float bermRipple = 0.055 * sin(s * 18.0 - phase) + 0.028 * cos(s * 31.0 - phase * 2.0);
  float bermHalfY = (0.36 + 0.24 * sin(s * 3.14159) + bermRipple) * (0.72 + 0.28 * dScale);
  float dBerm = abs(uv.y) - bermHalfY;

  // Central carved rubber-track trench (double rut).
  float trenchHalfY = 0.25 + 0.05 * s;
  float dTrench = abs(uv.y) - trenchHalfY;
  float doubleRut = smoothstep(0.06, 0.14, abs(uv.y)) * smoothstep(trenchHalfY + 0.02, trenchHalfY - 0.08, abs(uv.y));

  // Scrolling chevron paddle-cleat imprints stamped into the packed snow trench.
  float chevron = s * 14.0 - phase / TAU * 2.0 + abs(uv.y) * 2.2;
  float cleatBar = 0.5 + 0.5 * sin(chevron * TAU);
  float cleatMask = smoothstep(0.45, 0.82, cleatBar) * smoothstep(trenchHalfY + 0.02, trenchHalfY - 0.05, abs(uv.y));

  float ew = mix(0.02, 0.09, softMode);
  float bermSoft = smoothstep(ew, -ew, dBerm) * xCap * xReveal;
  float bermFlat = step(0.0, -dBerm) * step(0.35, xCap * xReveal);

  // Colour roles:
  // c0 = secondary (recessed carved track rut),
  // c1 = primary (banked disturbed snow berm),
  // c2 = accent (caught-light chevron cleat ridges and frost edges).
  float inTrench = mix(step(0.0, -dTrench), (1.0 - smoothstep(-0.05, 0.05, dTrench)), softMode);
  vec3 col = mix(c1, c0, inTrench * (0.64 + 0.30 * doubleRut));
  float cleatShade = mix(step(0.55, cleatMask), cleatMask, softMode);
  col = mix(col, c2, cleatShade * 0.74);

  // Outer ink outline in flat themes.
  float outline = step(-0.04, dBerm) * step(dBerm, 0.018) * step(0.35, xCap * xReveal);
  col = mix(col, INK, (1.0 - softMode) * outline * 0.80);

  float tailFade = mix(1.0, (1.0 - smoothstep(0.18, 1.02, s)) * 0.66 + 0.34, softMode);
  float aSoft = bermSoft * tailFade * (0.70 + 0.30 * inTrench) * quadMask;
  float aFlat = max(bermFlat, outline) * step(0.10, quadMask);
  float alpha = mix(aFlat, aSoft, softMode);
  return vec4(col, clamp(alpha, 0.0, 1.0));
}
`,
});
