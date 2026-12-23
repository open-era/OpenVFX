import { defineShape } from '../core/index.ts';

/**
 * Custom fragment shapes for `light.sun-pouring-jugs`.
 *
 * Paints exclusively with theme role slots (`c0`, `c1`, `c2`, `INK`), stays inside the quad via `quadMask`,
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

float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
`;

/**
 * Squat glazed clay pitcher with loop handle, flared pouring spout lip, decorative band,
 * and brimming liquid sunlight glowing at its mouth.
 */
export const clayJug = defineShape({
  name: 'light-sun-pouring-jugs-jug',
  about: 'Squat glazed clay jug with loop handle, flared pouring lip and glowing light brimming at its mouth.',
  params: {
    brim: 1,
    sheen: 1,
  },
  glsl: /* glsl */ `
${COMMON}

vec4 shape(vec2 uv) {
  float quadMask = (1.0 - smoothstep(0.82, 0.97, max(abs(uv.x), abs(uv.y))));
  if (quadMask <= 0.001) return vec4(0.0);

  float softMode = smoothstep(0.10, 0.30, EDGE);
  float brimAmt = clamp(p_brim, 0.0, 1.2);
  float sheenAmt = clamp(p_sheen, 0.2, 1.6);

  // Squat rounded clay belly with slightly flattened potter's foot at the bottom.
  vec2 bellyP = (uv - vec2(-0.02, -0.14)) / vec2(0.46, 0.40);
  float dBelly = (length(bellyP) - 1.0) * 0.42;
  float dFootCut = -0.52 - uv.y;
  float dBellyFoot = max(dBelly, dFootCut);

  // Tapered neck rising smoothly from belly shoulder to rim at y = +0.46.
  float neckT = clamp((uv.y - 0.16) / 0.32, 0.0, 1.0);
  float neckHalfW = mix(0.24, 0.18, sin(neckT * 3.14159) * 0.65) + 0.06 * smoothstep(0.70, 1.0, neckT);
  float dNeckX = abs(uv.x - 0.01) - neckHalfW;
  float dNeckY = max(uv.y - 0.47, 0.12 - uv.y);
  float dNeck = max(dNeckX, dNeckY);

  // Flared pouring spout lip extending toward +x at the top right of the mouth.
  float dSpout = sdSeg(uv, vec2(0.14, 0.42), vec2(0.37, 0.47)) - 0.068;

  // Classic curved C-loop clay handle on the left (-x) side.
  vec2 hP = uv - vec2(-0.36, 0.06);
  float hR = length(vec2(hP.x * 1.15, hP.y * 0.92));
  float dHandleRing = abs(hR - 0.24) - 0.062;
  float dHandle = max(dHandleRing, uv.x + 0.20);

  // Smooth union of belly, neck, spout and loop handle.
  float dVessel = smin(dBellyFoot, dNeck, 0.11);
  dVessel = smin(dVessel, dSpout, 0.06);
  dVessel = min(dVessel, dHandle);

  // Glowing oval mouth cavity & brimming liquid sunlight spilling over the right spout lip.
  vec2 mouthP = (uv - vec2(0.08, 0.47)) / vec2(0.27, 0.075);
  float dMouth = (length(mouthP) - 1.0) * 0.12;
  float dLipGlow = sdSeg(uv, vec2(0.16, 0.46), vec2(0.39, 0.48)) - (0.055 * (0.55 + 0.45 * brimAmt));
  float dLightMouth = min(dMouth, dLipGlow);

  float dAll = min(dVessel, dLightMouth);
  float ew = mix(0.015, 0.042, softMode);

  float bodySoft = smoothstep(ew, -ew, dVessel);
  float bodyFlat = step(0.0, -dVessel);
  float mouthSoft = smoothstep(ew * 1.2, -ew, dLightMouth);
  float mouthFlat = step(0.0, -dLightMouth);

  // Ceramic shading & sunlit glaze sheen across the curved belly shoulder:
  // c0 = secondary (glazed terracotta clay vessel),
  // c1 = primary (warm sunlit glaze highlight on shoulder & rim),
  // c2 = accent (brimming liquid light at mouth, spout flare & decorative shoulder stripe).
  float shoulderBand = (1.0 - smoothstep(0.01, 0.08, abs(uv.y - 0.04))) * step(dBellyFoot, 0.02);
  float glazeArc = exp(-pow(length((uv - vec2(0.16, -0.02)) / vec2(0.24, 0.30)), 2.0)) * sheenAmt;
  float rimSheen = smoothstep(-0.08, 0.02, dVessel) * (1.0 - smoothstep(-0.02, 0.04, dVessel)) * smoothstep(-0.3, 0.35, uv.x);
  float shadeShadow = (1.0 - smoothstep(-0.44, 0.18, uv.x));

  vec3 clayCol = mix(c0, mix(c0, INK, 0.42), shadeShadow * 0.55);
  float glazeMix = clamp(glazeArc * 0.72 + rimSheen * 0.55, 0.0, 0.90);
  float bandGlaze = mix(step(0.42, glazeMix), glazeMix, softMode);
  clayCol = mix(clayCol, c1, bandGlaze * 0.85);
  clayCol = mix(clayCol, c2, mix(step(0.45, shoulderBand), shoulderBand, softMode) * 0.65);

  // Brimming mouth light glows brightly in c2 (accent) + c1 (primary).
  vec3 brimCol = mix(c1, c2, 0.62 + 0.25 * brimAmt);
  float mouthMask = mix(mouthFlat, mouthSoft, softMode) * clamp(brimAmt, 0.25, 1.0);
  vec3 col = mix(clayCol, brimCol, mouthMask);

  // Crisp ink outline in flat themes (toon/pixel).
  float outline = step(-0.042, dAll) * step(dAll, 0.018);
  col = mix(col, INK, (1.0 - softMode) * outline * 0.88);

  float aSoft = clamp(max(bodySoft, mouthSoft * brimAmt), 0.0, 1.0) * quadMask;
  float aFlat = max(max(bodyFlat, mouthFlat * step(0.15, brimAmt)), outline) * step(0.10, quadMask);

  float alpha = mix(aFlat, aSoft, softMode);
  return vec4(col, clamp(alpha, 0.0, 1.0));
}
`,
});

/**
 * Curved parabolic ribbon of poured liquid sunlight bending out of the jug lip and plunging into a pool,
 * thinning to falling droplets as the jug comes upright again.
 */
export const sunlightPour = defineShape({
  name: 'light-sun-pouring-jugs-stream',
  about: 'Parabolic ribbon of liquid light curving out of a tilted jug lip, rippling as it falls and breaking into drops.',
  params: {
    head: 1,
    tail: 0,
    width: 1,
    flow: 0,
    bend: 1,
  },
  glsl: /* glsl */ `
const float TAU = 6.2831853;

vec4 shape(vec2 uv) {
  float quadMask = (1.0 - smoothstep(0.80, 0.97, max(abs(uv.x), abs(uv.y))));
  if (quadMask <= 0.001) return vec4(0.0);

  float softMode = smoothstep(0.10, 0.30, EDGE);
  float head = clamp(p_head, 0.0, 1.0);
  float tail = clamp(p_tail, 0.0, 1.0);
  float wScale = clamp(p_width, 0.25, 2.0);
  float bendAmt = clamp(p_bend, 0.5, 1.6);

  if (head <= tail + 0.005) return vec4(0.0);

  // Gravity parabola from jug lip (-0.54, +0.72) bending rightward and plunging to landing spot (+0.52, -0.74).
  float yNorm = clamp((0.72 - uv.y) / 1.46, 0.0, 1.0);
  float s = sqrt(yNorm);
  float yCap = (1.0 - smoothstep(0.68, 0.78, uv.y)) * smoothstep(-0.80, -0.68, uv.y);

  // Curve centerline x(s): starts horizontally off lip, curves smoothly under gravity.
  float xCenter = -0.54 + 1.06 * pow(s, 0.64) * (0.85 + 0.15 * bendAmt);
  // Subtle organic liquid wobble travelling downward along the falling stream.
  float wobble = 0.032 * sin(s * 14.0 - p_flow * TAU) * smoothstep(0.05, 0.35, s);
  float dx = uv.x - (xCenter + wobble);

  // Compensate perpendicular thickness around the curved lip bend so the stream never pinches thin at top.
  float slopeDxDy = 0.68 * pow(max(s, 0.06), -0.36);
  float perpScale = 1.0 / sqrt(1.0 + slopeDxDy * slopeDxDy * 0.42);
  float dCurve = abs(dx) * perpScale;

  // Natural liquid taper: fuller at pouring lip, slims smoothly as gravity accelerates it, flares gently at impact.
  float gravitySlim = 1.0 - 0.24 * s + 0.20 * smoothstep(0.80, 1.0, s);
  // Rounded teardrop meniscus at head and tail, pinching into glistening beads as the pour ends!
  float headTaper = smoothstep(head + 0.01, head - 0.10, s);
  float tailTaper = smoothstep(tail - 0.01, tail + 0.13, s);
  float endRound = mix(1.0, min(headTaper, tailTaper), smoothstep(0.02, 0.25, tail) + (1.0 - smoothstep(0.20, 0.95, head)));
  float beadWave = 0.5 + 0.5 * sin(s * 24.0 - p_flow * TAU * 1.4);
  float beadPinch = smoothstep(0.28, 0.78, tail) * (1.0 - pow(beadWave, 1.4));
  float halfW = (0.095 + 0.088 * wScale) * gravitySlim * clamp(endRound, 0.22, 1.0) * (1.0 - 0.72 * beadPinch);

  // Head and tail caps along arc parameter s.
  float headMaskSoft = smoothstep(head + 0.06, head - 0.05, s);
  float tailMaskSoft = smoothstep(tail - 0.06, tail + 0.05, s);
  float spanSoft = headMaskSoft * tailMaskSoft * yCap;

  float headMaskFlat = step(s, head);
  float tailMaskFlat = step(tail, s);
  float spanFlat = headMaskFlat * tailMaskFlat * step(0.35, yCap);

  float dStream = dCurve - halfW;
  float ew = mix(0.018, 0.068, softMode);
  float bodySoft = smoothstep(ew, -ew, dStream) * spanSoft;
  float bodyFlat = step(0.0, -dStream) * spanFlat;

  // Flowing downward liquid caustics & bright sun-core filament.
  float coreRatio = 1.0 - clamp(dCurve / max(halfW, 0.02), 0.0, 1.0);
  float ripple1 = 0.5 + 0.5 * sin(s * 22.0 - p_flow * TAU + dx * 12.0);
  float ripple2 = 0.5 + 0.5 * cos(s * 34.0 - p_flow * TAU * 1.5 - dx * 9.0);
  float caustic = smoothstep(0.32, 0.84, 0.60 * ripple1 + 0.40 * ripple2);

  // Colour roles:
  // c0 = core/primary (blazing hot spine of liquid sunlight),
  // c1 = primary (rich golden liquid ribbon body),
  // c2 = accent (shimmering caustic ripples & bright liquid edge glints).
  vec3 colSoft = mix(c1, c2, clamp(caustic * 0.65 + (1.0 - coreRatio) * 0.35, 0.0, 0.85));
  colSoft = mix(colSoft, c0, clamp(pow(coreRatio, 1.6) * (0.72 + 0.28 * ripple1), 0.0, 0.96));

  vec3 colFlat = c1;
  colFlat = mix(colFlat, c2, step(0.56, caustic));
  colFlat = mix(colFlat, c0, step(0.52, coreRatio));

  // Crisp graphic ink outline in flat themes.
  float outline = step(-0.036, dStream) * step(dStream, 0.018) * spanFlat;
  colFlat = mix(colFlat, INK, outline * 0.84);

  float aSoft = bodySoft * (0.76 + 0.24 * caustic) * quadMask;
  float aFlat = max(bodyFlat, outline) * step(0.10, quadMask);

  vec3 col = mix(colFlat, colSoft, softMode);
  float alpha = mix(aFlat, aSoft, softMode);
  return vec4(col, clamp(alpha, 0.0, 1.0));
}
`,
});

/**
 * Ground-plane sunlit splash pool and expanding concentric ripples where the poured light lands.
 */
export const sunPool = defineShape({
  name: 'light-sun-pouring-jugs-pool',
  about: 'Glowing liquid sunlight pool with outward-travelling concentric ripples and central splash crown.',
  params: {
    fill: 1,
    flow: 0,
    splash: 1,
  },
  glsl: /* glsl */ `
const float TAU = 6.2831853;

vec4 shape(vec2 uv) {
  float quadMask = (1.0 - smoothstep(0.80, 0.97, max(abs(uv.x), abs(uv.y))));
  if (quadMask <= 0.001) return vec4(0.0);

  float softMode = smoothstep(0.10, 0.30, EDGE);
  float fillAmt = clamp(p_fill, 0.0, 1.0);
  float splashAmt = clamp(p_splash, 0.0, 1.0);
  if (fillAmt <= 0.01) return vec4(0.0);

  float r = length(uv);
  float ang = atan(uv.y, uv.x);

  // Gently organic liquid edge expanding with p_fill.
  float rimWobble = 0.035 * sin(ang * 5.0 - p_flow * TAU) + 0.02 * cos(ang * 8.0 + p_flow * TAU);
  float poolR = (0.14 + 0.64 * fillAmt) + rimWobble * splashAmt;
  float dPool = r - poolR;

  float ew = mix(0.018, 0.075, softMode);
  float bodySoft = smoothstep(ew, -ew, dPool);
  float bodyFlat = step(0.0, -dPool);

  // Outward-travelling concentric golden ripples radiating from the pour entry point.
  float ripWave = 0.5 + 0.5 * sin(r * 22.0 - p_flow * TAU);
  float ripSoft = pow(ripWave, 2.4) * bodySoft;
  float ripFlat = step(0.68, ripWave) * bodyFlat;

  // Bright splash impact heart & subtle crown petals where the liquid ribbon enters the pool.
  float crownPetal = 0.045 * sin(ang * 7.0 + p_flow * TAU * 1.3) * splashAmt;
  float crownR = 0.16 + 0.10 * splashAmt + crownPetal;
  float crownSoft = exp(-pow(r / max(crownR, 0.05), 2.0)) * (0.50 + 0.55 * splashAmt);
  float crownFlat = step(r, crownR * 0.92) * step(0.25, splashAmt);

  // Warm rim meniscus framing the edge of the pool (in secondary/accent).
  float rimBand = (1.0 - smoothstep(0.0, 0.12, abs(dPool))) * bodySoft;
  float rimBandFlat = step(-0.11, dPool) * step(dPool, 0.0);

  // Colour roles:
  // c0 = primary (bright sunlit mirror pool body),
  // c1 = secondary (warm basin shadow rim & deep ripple troughs),
  // c2 = accent (concentric glowing ripple crests & central splash crown).
  vec3 colSoft = mix(c1, c0, clamp(0.45 + 0.55 * smoothstep(poolR, 0.08, r), 0.0, 1.0));
  colSoft = mix(colSoft, c1, rimBand * 0.55);
  colSoft = mix(colSoft, c2, clamp(ripSoft * 0.72 + crownSoft * 0.85, 0.0, 0.94));

  vec3 colFlat = c0;
  colFlat = mix(colFlat, c1, step(0.45, rimBandFlat));
  colFlat = mix(colFlat, c2, step(0.45, max(ripFlat, crownFlat)));

  float outline = step(-0.04, dPool) * step(dPool, 0.018);
  colFlat = mix(colFlat, INK, outline * 0.84);

  float aSoft = bodySoft * (0.62 + 0.38 * ripSoft + 0.35 * crownSoft) * quadMask;
  float aFlat = max(bodyFlat, outline) * step(0.10, quadMask);

  vec3 col = mix(colFlat, colSoft, softMode);
  float alpha = mix(aFlat, aSoft, softMode);
  return vec4(col, clamp(alpha, 0.0, 1.0));
}
`,
});
