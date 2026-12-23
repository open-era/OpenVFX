import { defineShape } from '../core/define.ts';

/**
 * Painted centre-ice face-off dot, outer circle, flanking hockey L-hash marks,
 * specular frost sheen, and dynamic puck drop shadow.
 */
export const faceoffDot = defineShape({
  name: 'faceoff-dot',
  about:
    'Painted hockey centre-ice face-off circle (c0), centre dot (c2), frost specular sheen (c1), flanking hash marks, and puck contact shadow.',
  params: { reveal: 1, pulse: 0, sweep: 0, shadow: 0 },
  glsl: `float sdBox2(vec2 p, vec2 b) {
  vec2 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
}

vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float rev = clamp(p_reveal, 0.0, 1.0);
  float flatMode = 1.0 - smoothstep(0.08, 0.28, EDGE);
  float s = mix(0.55, 1.0, smoothstep(0.0, 0.9, rev));
  float shrink = smoothstep(0.0, 0.92, rev);
  float r = length(uv);

  // Outer painted face-off circle ring
  float ringRad = 0.73 * s;
  float ringHalf = (0.052 + 0.015 * p_pulse) * shrink;
  float dRing = abs(r - ringRad) - max(ringHalf, 0.0005);

  // Flanking symmetrical face-off hash marks (classic hockey L-brackets + wing ticks)
  vec2 ap = abs(uv);
  float dVertHash = sdBox2(ap - vec2(0.41 * s, 0.16 * s), vec2(0.025 * shrink, 0.088 * shrink));
  float dHorzHash = sdBox2(ap - vec2(0.355 * s, 0.225 * s), vec2(0.078 * shrink, 0.025 * shrink));
  float dWingTick = sdBox2(ap - vec2(0.815 * s, 0.145 * s), vec2(0.050 * shrink, 0.024 * shrink));
  float dMarks = min(min(dVertHash, dHorzHash), dWingTick);
  float dOuter = min(dRing, dMarks);

  // Painted centre face-off dot
  float dotRad = (0.225 + 0.032 * p_pulse) * shrink;
  float dDot = r - dotRad;

  // Inner bright frost impact rim around the centre dot
  float frostRad = (0.265 + 0.13 * p_pulse) * s;
  float frostHalf = (0.022 + 0.026 * p_pulse) * shrink;
  float dFrostRing = abs(r - frostRad) - max(frostHalf, 0.0005);

  // Diagonal ice specular sweep across the painted circle
  float diag = (uv.x * 0.76 - uv.y * 0.65) - (p_sweep * 1.9 - 0.95);
  float sheenBand = exp(-diag * diag * 18.0) * smoothstep(0.82 * s, 0.15 * s, r);

  // Dynamic puck drop shadow right over the centre dot (theme-tinted darkened c0)
  float shadRad = mix(0.24, 0.155, clamp(p_shadow, 0.0, 1.0)) * shrink;
  float dShadow = length(vec2(uv.x, uv.y * 1.15)) - shadRad;
  float shadowMask = (1.0 - smoothstep(-0.02, 0.06, dShadow)) * clamp(p_shadow, 0.0, 1.0) * 0.44;

  float edgeMask = (1.0 - smoothstep(0.84, 0.99, max(abs(uv.x), abs(uv.y))));

  // Soft-theme rendering
  float softOuter = smoothstep(0.03 + px, -0.008, dOuter);
  float softOuterGlow = exp(-max(dOuter, 0.0) * 14.0) * 0.45 * shrink;
  float softDot = smoothstep(0.022 + px, -0.01, dDot);
  float softDotGlow = exp(-max(dDot, 0.0) * 10.0) * (0.42 + 0.45 * p_pulse) * shrink;
  float softFrost = smoothstep(0.025 + px, -0.005, dFrostRing) * (0.35 + 0.65 * p_pulse);
  float icePlate = smoothstep(ringRad + 0.02, ringRad - 0.08, r) * (0.14 + 0.18 * sheenBand) * shrink;

  vec3 softCol = c0 * (softOuter + softOuterGlow * 0.85)
    + c2 * (softDot + softDotGlow)
    + c1 * (softFrost * 0.9 + sheenBand * (softOuter * 0.65 + softDot * 0.45 + icePlate * 1.15));
  float softA = clamp(max(max(softOuter + softOuterGlow * 0.55, softDot + softDotGlow * 0.6), max(softFrost * 0.8, icePlate)), 0.0, 1.0);
  softCol = mix(softCol, c0 * 0.35, shadowMask * softDot);
  softCol = softCol / max(softA, 0.08) * min(softA, 1.0);
  softA *= rev * edgeMask;

  // Flat / toon / pixel rendering (crisp solid fills that thin & shrink smoothly to zero without dotted dashes)
  float ringAlive = step(0.65 * px, ringHalf);
  float dotAlive = step(0.65 * px, dotRad);
  float alive = step(0.05, rev) * max(ringAlive, dotAlive);
  float fRing = stroke(r - ringRad, max(ringHalf, 0.75 * PIXEL)) * ringAlive;
  float fMarks = fill(dMarks) * step(0.55 * px, 0.025 * shrink);
  float fOuter = max(fRing, fMarks);
  float fDot = fill(dDot) * dotAlive;
  float fFrost = stroke(r - frostRad, max(frostHalf, 0.75 * PIXEL)) * step(0.12, p_pulse) * step(0.65 * px, frostHalf);
  float dUnion = min(dOuter, dDot);
  float fAll = max(max(fOuter, fDot), fFrost);

  vec3 flatCol = c0;
  flatCol = mix(flatCol, c2, fDot);
  flatCol = mix(flatCol, c1, max(fFrost * 0.85, step(0.45, sheenBand) * fAll * 0.65));
  flatCol = mix(flatCol, c0 * 0.42, step(dShadow, 0.0) * clamp(p_shadow, 0.0, 1.0) * 0.42 * fDot);
  float inkD = dUnion * max(1.0, 0.11 / max(ringHalf, 0.01));
  flatCol = inked(flatCol, inkD);
  float flatA = fAll * alive;

  vec3 col = mix(softCol, flatCol, flatMode);
  float a = mix(softA, flatA, flatMode);
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});

/**
 * Bevelled vulcanised hockey puck in 3/4 rink perspective: top face (c0),
 * ribbed cylinder sidewall (c2), and spinning glossy catchlight rim (c1).
 */
export const hockeyPuck = defineShape({
  name: 'hockey-puck',
  about:
    'Bevelled 3/4-perspective hockey puck with primary top face (c0), ribbed secondary sidewall (c2), and glossy spinning catchlight (c1).',
  params: { squash: 0, spin: 0, sheen: 0.5, scale: 1 },
  glsl: `float sdBox2p(vec2 p, vec2 b) {
  vec2 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
}

vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float sc = clamp(p_scale, 0.0, 1.4);
  float flatMode = 1.0 - smoothstep(0.08, 0.28, EDGE);
  float sx = (1.0 + 0.20 * p_squash) * max(sc, 0.001);
  float sy = (1.0 - 0.16 * p_squash) * max(sc, 0.001);
  vec2 p = vec2(uv.x / sx, uv.y / sy);

  // Stout bevelled hockey puck cylinder (top ellipse, ribbed sidewall, bottom rim)
  float rx = 0.66;
  float ry = 0.30;
  float yTop = 0.14;
  float yBot = -0.17;

  float eTop = length(vec2(p.x / rx, (p.y - yTop) / ry));
  float eBot = length(vec2(p.x / rx, (p.y - yBot) / ry));
  float dTop = (eTop - 1.0) * ry;
  float dBot = (eBot - 1.0) * ry;
  float dMid = sdBox2p(p - vec2(0.0, 0.5 * (yTop + yBot)), vec2(rx, 0.5 * (yTop - yBot)));
  float dBody = min(min(dTop, dBot), dMid);

  // Vulcanised rubber knurled sidewall ribs animated by spin
  float ribPhase = p.x * 22.0 + p_spin * 6.28318;
  float ribShade = 0.76 + 0.24 * sin(ribPhase);
  float sideFace = step(0.0, dTop) * step(dBody, 0.015);

  // Recessed inner chamfer ring & sweeping catchlight on the top face
  float bevelRing = (1.0 - smoothstep(0.02, 0.09, abs(eTop - 0.80))) * step(dTop, 0.01);
  float angle = atan(p.y - yTop, p.x);
  float specArc = pow(max(0.0, cos(angle - 1.15 - p_spin * 6.28318)), 3.5) * (1.0 - smoothstep(0.52, 0.95, eTop)) * smoothstep(0.16, 0.52, eTop);
  float rimSheen = (1.0 - smoothstep(0.0, 0.055, abs(dTop))) * (0.50 + 0.50 * clamp(p_sheen, 0.0, 1.0));
  float centerMedallion = (1.0 - smoothstep(0.24, 0.38, eTop));

  // Base puck paint: c0 top face, c2 ribbed sidewall, c1 glossy bevel/catchlight
  vec3 topCol = mix(c0, mix(c0, c1, 0.36), centerMedallion * 0.40);
  topCol = mix(topCol, c1, clamp(bevelRing * 0.58 + specArc * (0.58 + 0.42 * p_sheen) + rimSheen * 0.68, 0.0, 1.0));
  vec3 sideCol = c2 * ribShade;
  sideCol = mix(sideCol, c1, (1.0 - smoothstep(0.0, 0.045, abs(p.y - yBot))) * 0.32);

  vec3 baseCol = mix(topCol, sideCol, sideFace);

  // Soft theme: smooth body + subtle icy rim halo
  float edgeMask = (1.0 - smoothstep(0.78, 0.99, max(abs(uv.x), abs(uv.y))));
  float bodySoft = smoothstep(0.02 + px, -0.012, dBody);
  float rimHalo = exp(-max(dBody, 0.0) * 11.0) * (0.35 + 0.35 * p_sheen) * smoothstep(0.05, 0.3, sc);
  vec3 softCol = mix(mix(c0, c1, 0.45), baseCol, bodySoft);
  float softA = clamp(max(bodySoft, rimHalo * 0.65), 0.0, 1.0) * smoothstep(0.0, 0.14, sc) * edgeMask;

  // Flat / toon / pixel theme: crisp solid silhouette + bold front rim crease
  float alive = step(0.05, sc);
  float bodyFlat = fill(dBody);
  float crease = smoothstep(0.036 + px, 0.0, abs(dTop)) * step(p.y, yTop + 0.02);
  vec3 flatCol = mix(baseCol, c1, crease * 0.72);
  flatCol = inked(flatCol, dBody * max(1.0, 0.42 / max(sc, 0.1)));
  float flatA = bodyFlat * alive;

  vec3 col = mix(softCol, flatCol, flatMode);
  float a = mix(softA, flatA, flatMode);
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});

/**
 * Overhead arena spotlight cone & opening gloved-hand release crescents at the top of the drop column.
 */
export const rinkLampCone = defineShape({
  name: 'rink-lamp-cone',
  about:
    'Hushed overhead rink spotlight cone (c0/c1) with symmetrical opening gloved-release crescents at the top (c2).',
  params: { open: 1, focus: 0.5, cuff: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float op = clamp(p_open, 0.0, 1.0);
  float foc = clamp(p_focus, 0.0, 1.0);
  float cuff = clamp(p_cuff, 0.0, 1.0);
  float flatMode = 1.0 - smoothstep(0.08, 0.28, EDGE);

  // Vertical coordinate t = 0 at top (uv.y = +0.85), t = 1 at bottom ice (uv.y = -0.85)
  float t = clamp((0.86 - uv.y) / 1.72, 0.0, 1.0);
  float halfW = mix(0.18, 0.62, t) * (0.52 + 0.48 * op);
  float coreW = mix(0.07, 0.24, t) * (0.45 + 0.55 * foc) * op;

  // Symmetrical opening gloved-hand release crescents cupping the puck near the top of the cone
  float spreadX = mix(0.46, 0.22, cuff);
  vec2 gUv = vec2(abs(uv.x) - spreadX, uv.y - 0.50);
  float gLen = length(vec2(gUv.x * 1.12, gUv.y * 0.72));
  float gRad = 0.21 * (0.42 + 0.58 * cuff) * op;
  float cuffThick = 0.046 * op * (0.35 + 0.65 * cuff);
  float dCuffRing = abs(gLen - gRad) - max(cuffThick, 0.0005);
  float dCuff = max(dCuffRing, -gUv.x + 0.045);

  float edgeMask = (1.0 - smoothstep(0.80, 0.98, max(abs(uv.x), abs(uv.y))));

  // Soft-theme volumetric arena lamp shaft + subtle cold-air draft bands
  float vFade = smoothstep(-0.88, -0.45, uv.y) * (1.0 - smoothstep(0.54, 0.92, uv.y));
  float hSoft = smoothstep(halfW + 0.14, halfW * 0.22, abs(uv.x));
  float coreSoft = smoothstep(coreW + 0.08, 0.0, abs(uv.x)) * (0.42 + 0.58 * foc);
  float draftWave = 0.85 + 0.15 * sin(uv.y * 15.0 + foc * 8.0);
  float beamSoft = hSoft * vFade * draftWave * op;
  float cuffSoft = smoothstep(0.03 + px, -0.01, dCuff) * (0.45 + 0.55 * cuff) * op;
  float cuffGlow = exp(-max(dCuff, 0.0) * 14.0) * 0.45 * cuff * op;

  vec3 softCol = c0 * (beamSoft * 0.70)
    + c1 * (coreSoft * vFade * op * 0.82 + cuffSoft * 0.28)
    + c2 * (cuffSoft * 0.95 + cuffGlow * 0.85);
  float softA = clamp(max(beamSoft * 0.54 + coreSoft * vFade * op * 0.34, cuffSoft + cuffGlow * 0.5), 0.0, 1.0) * edgeMask;
  softCol = softCol / max(softA, 0.08) * min(softA, 1.0);

  // Flat / toon / pixel theme: crisp opening glove arcs + hovering downward air-hush chevrons (no rigid floor pole)
  float alive = step(0.06, op);
  float chev1Y = uv.y - (0.28 - 0.18 * foc) + abs(uv.x) * 0.55;
  float chev2Y = uv.y - (-0.08 - 0.22 * foc) + abs(uv.x) * 0.55;
  float chevW1 = (0.34 - 0.10 * cuff) * op;
  float chevW2 = (0.46 - 0.08 * cuff) * op;
  float chevHalf = 0.028 * op;
  float dChev1 = max(abs(chev1Y) - max(chevHalf, 0.0005), abs(uv.x) - max(chevW1, 0.001));
  float dChev2 = max(abs(chev2Y) - max(chevHalf, 0.0005), abs(uv.x) - max(chevW2, 0.001));
  float fChev1 = fill(dChev1) * step(0.75 * px, chevHalf);
  float fChev2 = fill(dChev2) * step(0.75 * px, chevHalf) * step(0.2, op);
  float fCuff = fill(dCuff) * step(0.05, cuff) * step(0.75 * px, cuffThick);

  float dFlat = min(min(dChev1, dChev2), dCuff);
  float fFlat = max(max(fChev1, fChev2), fCuff);
  vec3 flatCol = c0;
  flatCol = mix(flatCol, c1, fChev1 * 0.65);
  flatCol = mix(flatCol, c2, fCuff);
  flatCol = inked(flatCol, dFlat * 1.45);
  float flatA = fFlat * alive;

  vec3 col = mix(softCol, flatCol, flatMode);
  float a = mix(softA, flatA, flatMode);
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});
