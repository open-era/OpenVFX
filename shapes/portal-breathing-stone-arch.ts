// Shapes for portal.breathing-stone-arch: breathing carved stone archway, undulating arch distortion field,
// expanding arch breath waves, and optical scene-image arch warp.
import { defineShape } from '../core/define.ts';

/**
 * Carved stone archway with radial voussoirs, raised keystone, pillar courses, plinth bases, and organic
 * breathing inflation/contraction.
 * c0 is the lit stone face and inner rim (primary), c1 the deep carved masonry body (secondary),
 * and c2 the glowing breathing mortar seams and keystone accent (accent).
 */
export const stoneArchway = defineShape({
  name: 'stone-archway',
  about: 'A carved stone archway with voussoirs, keystone, and plinths that visibly breathes and flexes.',
  params: {
    breath: 0,
    amp: 0.18,
    warp: 0.82,
    archR: 0.43,
    thickness: 0.24,
    bloom: 1,
  },
  thin: '',
  glsl: `float sdArchOpen(vec2 p, float r, float hBot) {
  if (p.y >= 0.0) return length(p) - r;
  vec2 d = vec2(abs(p.x) - r, -hBot - p.y);
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}

float sdBox2(vec2 p, vec2 b) {
  vec2 d = abs(p) - b;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}

vec4 shape(vec2 uv) {
  float b = clamp(p_breath, -1.0, 1.0);
  float amp = clamp(p_amp, 0.02, 0.35);
  float springY = 0.08;
  float hBot = 0.78;

  // Visceral breathing masonry deformation: jambs bow outward and crown rises on inhale, cinching inward on exhale.
  vec2 p = uv - vec2(0.0, springY);
  float belly = exp(-pow(abs((p.y + 0.14) * 1.55), 2.0));
  float ripple = sin(p.y * 5.0 + b * 1.6) * 0.22 * clamp(p_warp, 0.2, 1.4);
  float scaleX = 1.0 + b * amp * (0.82 * belly + 0.3) + b * amp * 0.22 * ripple;
  float scaleY = 1.0 + b * amp * 0.42;
  p = vec2(p.x / max(scaleX, 0.62), (p.y - b * amp * 0.1) / max(scaleY, 0.62));

  float rIn = clamp(p_archR, 0.32, 0.52);
  float thick = clamp(p_thickness, 0.16, 0.3);
  float rOut = rIn + thick;

  // Main arched stone masonry ring, open cleanly at the threshold floor.
  float dOuter = sdArchOpen(p, rOut, hBot);
  float dInner = sdArchOpen(p, rIn, hBot + 0.09);
  float dArch = max(dOuter, -dInner);

  // Prominent tapered keystone at the crown that lifts subtly as the arch inhales.
  float keyLift = b * amp * 0.12;
  vec2 pk = p - vec2(0.0, rIn + thick * 0.58 + keyLift);
  float keyT = clamp((pk.y + thick * 0.65) / max(thick * 1.3, 0.01), 0.0, 1.0);
  float keyHalfW = mix(0.088, 0.155, keyT);
  float dKey = sdBox2(pk, vec2(keyHalfW, thick * 0.68)) - 0.018;

  // Grounded stone plinths at the base of the left and right jamb pillars.
  float jambMidX = rIn + thick * 0.5;
  vec2 pp = vec2(abs(p.x) - jambMidX, p.y + hBot - 0.075);
  float dPlinth = sdBox2(pp, vec2(thick * 0.72, 0.088)) - 0.015;

  // Capital impost ledges where the arch springs from the pillars.
  vec2 pc = vec2(abs(p.x) - jambMidX, p.y);
  float dCapital = sdBox2(pc, vec2(thick * 0.64, 0.052)) - 0.012;

  float dStone = min(min(dArch, dKey), min(dPlinth, dCapital));

  // Carved stone block seams & alternating masonry tones: 7 radial voussoirs around the arch, 4 courses on the pillars.
  float seamD = 1.0;
  float blockAlt = 0.0;
  if (p.y > 0.02) {
    float ang = atan(p.y, p.x); // 0..PI
    float stepA = 3.14159265 / 7.0;
    float nearSlot = abs(mod(ang + stepA * 0.5, stepA) - stepA * 0.5);
    float radAt = max(length(p), rIn);
    seamD = nearSlot * radAt;
    blockAlt = mod(floor((ang + stepA * 0.5) / stepA), 2.0);
  } else {
    float courseH = hBot / 4.0;
    float nearY = abs(mod(p.y + hBot + courseH * 0.5, courseH) - courseH * 0.5);
    seamD = nearY;
    blockAlt = mod(floor((p.y + hBot + courseH * 0.5) / courseH) + step(0.0, p.x), 2.0);
  }
  // Keep seams crisply carved around the keystone and capital ledges.
  seamD = min(seamD, abs(dKey));
  seamD = min(seamD, abs(dCapital));

  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float solid = fillw(dStone, 0.06);
  float borderFade = 1.0 - smoothstep(0.84, 0.98, max(abs(uv.x), abs(uv.y)));
  float inhale = 0.5 + 0.5 * b;
  float haloGlow = EDGE * p_bloom * (0.28 + 0.28 * inhale) * halo(max(dStone, 0.0), 0.14) * borderFade;
  float cover = max(solid, haloGlow);

  // Seam breath glow: mortar joints visibly widen and glow brighter on inhale.
  float seamW = max(0.014 + 0.016 * inhale, px * 0.9);
  float isSeam = (1.0 - smoothstep(seamW * 0.4, seamW * 1.35, seamD)) * step(dStone, 0.005);

  // Inner soffit rim glow facing the warped aperture.
  float innerRim = (1.0 - smoothstep(0.0, 0.075, abs(dInner))) * step(dStone, 0.01);

  // Carved bevel & alternating masonry shading: outer shadow & alternating stone blocks in c1 (secondary), lit faces in c0 (primary).
  float blockShade = clamp(1.0 - (-dStone) / max(thick * 0.52, 0.01), 0.0, 1.0);
  float outerHalf = smoothstep(-0.02, 0.14, dInner + thick * 0.48);
  float litVal = clamp(0.18 + 0.46 * (1.0 - blockAlt) + 0.36 * (1.0 - outerHalf) * (1.0 - blockShade * 0.45), 0.0, 1.0);
  float faceMix = mix(step(0.54, litVal), litVal, EDGE);

  vec3 stoneCol = mix(c1, c0, faceMix);
  float isKey = (1.0 - smoothstep(-0.015, 0.015, dKey - dArch));
  stoneCol = mix(stoneCol, c0, isKey * 0.58);
  stoneCol = mix(stoneCol, c2, clamp(isSeam * (0.64 + 0.34 * inhale) + innerRim * (0.3 + 0.32 * inhale), 0.0, 1.0));

  vec3 outRgb = mix(c2, inked(stoneCol, dStone), clamp(solid / max(cover, 0.0001), 0.0, 1.0));
  return vec4(outRgb, cover);
}`,
});

/**
 * Undulating spatial distortion field filling the stone arch opening.
 * Concentric breathing refraction ribbons bend and pulse inside the aperture, reading cleanly in both
 * soft (luminous mirage veil) and flat (crisp graphic distortion waves) themes.
 * c0 is primary, c1 is secondary, c2 is accent/core crest.
 */
export const archDistortion = defineShape({
  name: 'arch-distortion',
  about: 'Undulating concentric refraction distortion bands breathing inside a stone arch opening.',
  params: {
    breath: 0,
    amp: 0.18,
    warp: 0.82,
    bands: 4,
    rate: 1,
    archR: 0.43,
    bloom: 1,
  },
  thin: '',
  glsl: `float sdArchOpen(vec2 p, float r, float hBot) {
  if (p.y >= 0.0) return length(p) - r;
  vec2 d = vec2(abs(p.x) - r, -hBot - p.y);
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}

vec4 shape(vec2 uv) {
  float b = clamp(p_breath, -1.0, 1.0);
  float amp = clamp(p_amp, 0.02, 0.35);
  float warp = clamp(p_warp, 0.15, 1.5);
  float rate = max(floor(p_rate + 0.5), 1.0);
  float phase = U * 6.2831853 * rate;
  float springY = 0.08;
  float hBot = 0.78;

  // Match the breathing stone aperture deformation so distortion locks tightly to the archway.
  vec2 p = uv - vec2(0.0, springY);
  float belly = exp(-pow(abs((p.y + 0.14) * 1.55), 2.0));
  float scaleX = 1.0 + b * amp * (0.82 * belly + 0.3);
  float scaleY = 1.0 + b * amp * 0.42;
  p = vec2(p.x / max(scaleX, 0.62), (p.y - b * amp * 0.1) / max(scaleY, 0.62));

  float rIn = clamp(p_archR, 0.32, 0.52);
  float dOpen = sdArchOpen(p, rIn + 0.02, hBot);
  // Clean threshold fade near the base so pixel and toon themes never show a jagged bottom ink bar.
  float botFade = smoothstep(-hBot - 0.02, -hBot + 0.11, p.y);

  // Distance inward from the arch boundary (0 at stone rim, positive toward inner axis).
  float depth = -dOpen;
  // Warped coordinates for spatial refraction waves undulating across the doorway.
  float waveCount = clamp(p_bands, 2.0, 8.0);
  float shearX = 0.13 * warp * sin(p.y * 7.2 - phase + PLAY * 6.2831853);
  float shearY = 0.08 * warp * cos(p.x * 7.5 + phase);
  vec2 q = p + vec2(shearX, shearY);
  float dWarped = -sdArchOpen(q, rIn + 0.02, hBot);

  // Concentric breathing distortion rings + luminous warped focal lens inside the doorway.
  float freqScale = mix(10.5, 7.8, step(0.004, PIXEL));
  float wPhase = dWarped * waveCount * freqScale - phase + b * 1.5;
  float ripple = 0.5 + 0.5 * sin(wPhase);
  float lensCore = exp(-length(vec2(q.x * 1.1, (q.y + 0.2) * 0.75)) * 2.35);

  // Flat themes: crisp clean concentric distortion bands (no noisy inner ink squiggles in pixel art).
  float bandThresh = mix(0.5, 0.36, clamp(warp * 0.52, 0.0, 1.0));
  float flatBandDist = (bandThresh - ripple) * 0.18;
  float dBand = max(dOpen, flatBandDist);
  float flatSolid = fillw(dBand, 0.048) * step(0.45, botFade);

  // Soft themes: luminous spatial mirage veil + bright undulating refraction wave crests.
  float insideMask = (1.0 - smoothstep(-0.04, 0.03, dOpen)) * botFade;
  float softField = insideMask * (0.24 + 0.42 * pow(ripple, 1.35) + 0.28 * lensCore) * clamp(0.62 + 0.32 * warp, 0.55, 1.2);
  float softRim = insideMask * (1.0 - smoothstep(0.0, 0.13, depth)) * (0.4 + 0.24 * (0.5 + 0.5 * b));
  float softCover = clamp(max(softField, softRim), 0.0, 1.0);

  float cover = mix(flatSolid, max(softCover, flatSolid * 0.65), EDGE);
  float borderFade = 1.0 - smoothstep(0.84, 0.98, max(abs(uv.x), abs(uv.y)));
  cover *= borderFade;

  // Rich three-role colour separation across the distortion field (secondary trough -> primary wave -> accent crest).
  float crest = smoothstep(0.58, 0.92, ripple);
  float coreMix = clamp(lensCore * (0.5 + 0.34 * (0.5 + 0.5 * b)) + crest * 0.44, 0.0, 1.0);
  float bandMid = mix(step(0.62, ripple), smoothstep(0.44, 0.78, ripple), EDGE);
  vec3 col = mix(c1, c0, bandMid);
  col = mix(col, c2, mix(step(0.76, ripple * 0.68 + lensCore * 0.5), coreMix, EDGE));

  // Keep toon inked lightly along the outer distortion edge, and skip inner ink in pixel so waves stay crisp.
  float inkMix = (1.0 - EDGE) * (1.0 - step(0.004, PIXEL)) * clamp(flatSolid / max(cover, 0.0001), 0.0, 1.0);
  float inkD = dBand * 1.45;
  vec3 outRgb = mix(col, inked(col, inkD), inkMix);
  return vec4(outRgb, cover);
}`,
});

/**
 * Expanding arch-shaped breathing distortion wave rippling outward around the stone archway contour.
 * c0 is accent, c1 is primary, c2 is core.
 */
export const breathWave = defineShape({
  name: 'breath-wave',
  about: 'An arch-shaped distortion ripple ring pulsing outward from a breathing stone archway.',
  params: {
    radius: 0.68,
    width: 0.09,
    warp: 0.82,
    phase: 0,
    bloom: 1,
  },
  thin: 'width',
  glsl: `float sdOpenArchCurve(vec2 p, float r, float hBot) {
  // Exact Euclidean distance to an open U-shaped arch curve (no bottom bar, rounded caps at threshold).
  if (p.y >= 0.0) return abs(length(p) - r);
  vec2 qJamb = vec2(abs(p.x) - r, max(-hBot - p.y, 0.0));
  return length(qJamb);
}

vec4 shape(vec2 uv) {
  vec2 p = uv - vec2(0.0, 0.07);
  float ang = atan(p.y, p.x);
  float wob = 0.038 * clamp(p_warp, 0.15, 1.4) * sin(ang * 5.0 - p_phase * 6.2831853 + PLAY * 6.2831853)
            + 0.022 * clamp(p_warp, 0.15, 1.4) * cos(p.y * 8.5 + p_phase * 6.2831853);
  float r = clamp(p_radius, 0.3, 0.84) + wob;
  float hBot = clamp(r * 1.06, 0.35, 0.78);

  float dCurve = sdOpenArchCurve(p, r, hBot);
  float w = max(p_width * 0.5, 0.001);
  float dRing = dCurve - w;

  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float keep = step(0.6 * px, w);
  float solid = fillw(dRing, max(p_width * 0.85, 0.03));
  float borderFade = 1.0 - smoothstep(0.8, 0.96, max(abs(uv.x), abs(uv.y)));
  float haloGlow = EDGE * p_bloom * 0.56 * halo(max(dRing, 0.0), p_width * 1.4 + 0.03) * borderFade;
  float cover = max(solid, haloGlow) * keep;

  float crest = 0.5 + 0.5 * sin(ang * 3.0 + p_phase * 6.2831853);
  vec3 col = mix(c1, c0, mix(step(0.5, crest), crest, EDGE));
  float centerBand = 1.0 - smoothstep(0.0, max(w, 0.01), dCurve);
  col = mix(col, c2, centerBand * (0.35 + 0.35 * EDGE));

  float inkD = dRing * max(1.0, 0.11 / max(w, 0.001));
  vec3 outRgb = mix(c0, inked(col, inkD), clamp(solid / max(cover, 0.0001), 0.0, 1.0));
  return vec4(outRgb, cover);
}`,
});

/**
 * Optical scene-image warp for fx.post: bends and magnifies the scene behind the breathing stone archway.
 * width, height, and strength are in effect units.
 */
export const archWarp = defineShape({
  name: 'arch-warp',
  about: 'Bends the scene behind a breathing stone arch with pulsing lens magnification and refraction waves.',
  params: {
    width: 1.05,
    height: 1.25,
    strength: 0.08,
    breath: 0,
    rate: 1,
  },
  warp: true,
  glsl: `float sdArchOpen(vec2 p, float r, float hBot) {
  if (p.y >= 0.0) return length(p) - r;
  vec2 d = vec2(abs(p.x) - r, -hBot - p.y);
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}

vec2 warp(vec2 uv) {
  vec2 q = (uv - ANCHOR) * vec2(ASPECT, 1.0) / max(UNIT, 0.00001);
  vec2 p = vec2(q.x / max(p_width, 0.1), (q.y - 0.08 * p_height) / max(p_height, 0.1));
  float d = sdArchOpen(p, 0.64, 0.88);
  float mask = 1.0 - smoothstep(-0.08, 0.38, d);
  if (mask <= 0.001) return vec2(0.0);

  float rate = max(floor(p_rate + 0.5), 1.0);
  float phase = U * 6.2831853 * rate;
  vec2 fromCenter = p - vec2(0.0, -0.18);
  float r = length(fromCenter);
  vec2 dir = fromCenter / max(r, 0.001);
  float lens = (0.7 + 0.6 * p_breath) * sin(r * 5.2 - phase);
  vec2 ripple = vec2(
    sin(p.y * 8.5 - phase + PLAY * 6.2831853),
    cos(p.x * 7.5 + phase) * 0.65
  );
  return (dir * lens * 0.76 + ripple * 0.58) * mask * p_strength * UNIT * 0.5;
}`,
});
