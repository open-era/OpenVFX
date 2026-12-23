import { defineShape } from '../core/define.ts';

/**
 * Radiant backlit halo behind the hanging banner silhouette.
 * Soft themes draw a layered oval bloom; flat themes draw crisp stepped bands with zero alpha dither.
 * c0: primary backlit light, c1: secondary outer falloff, c2: hot core heart.
 */
export const bannerBacklight = defineShape({
  name: 'banner-backlight',
  about: 'A vertical backlit glow pool pulsing softly behind a hanging banner silhouette.',
  params: {
    aspect: 0.62,
    pulse: 0.5,
    glow: 0.8,
  },
  glsl: `vec4 shape(vec2 uv) {
  float rx = clamp(0.58 + 0.26 * p_aspect, 0.56, 0.84);
  float ry = 0.88;
  float r = length(vec2(uv.x / rx, uv.y / ry));
  float ang = atan(uv.y, uv.x);
  float reach = clamp(0.84 + 0.11 * p_pulse, 0.70, 0.96);

  // Soft themes: smooth radial backlit pool fading cleanly to zero before the quad edge.
  float tSoft = clamp(1.0 - r / reach, 0.0, 1.0);
  float softA = pow(tSoft, 1.65) * (0.76 + 0.22 * p_glow);
  vec3 softCol = mix(c1, c0, smoothstep(0.06, 0.55, tSoft));
  softCol = mix(softCol, c2, smoothstep(0.46, 0.90, tSoft) * 0.80);

  // Flat themes: radiant fluted light corona (no dark ink outline, so it reads as pure light, not a solid badge).
  float flute = 1.0 + 0.055 * cos(ang * 8.0 + PLAY * 6.2831853);
  float scale = min(rx, ry);
  float rFlat = r / flute;
  float dOuter = (rFlat - reach * 0.78) * scale;
  float dMid = (rFlat - reach * 0.58) * scale;
  float dCore = (rFlat - reach * 0.36) * scale;
  float aFlat = fillw(dOuter, 0.22);
  vec3 flatCol = mix(c1, c0, fillw(dMid, 0.20));
  flatCol = mix(flatCol, c2, fillw(dCore, 0.20) * 0.85);

  float isSoft = smoothstep(0.18, 0.35, EDGE);
  return vec4(mix(flatCol, softCol, isSoft), mix(aFlat, softA, isSoft));
}`,
});

/**
 * Volumetric radial light shafts fanning outward from behind the banner silhouette.
 * Periodic over phase (0..1) and uses PLAY so loops close seamlessly.
 * c0: accent shaft core, c1: primary outer beam, c2: hot inner root.
 */
export const bannerRays = defineShape({
  name: 'banner-rays',
  about: 'Radial backlight shafts fanning out from behind a banner silhouette.',
  params: {
    rays: 8.0,
    phase: 0.0,
    pulse: 0.5,
    glow: 0.8,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float rot = ang + sin(p_phase * 6.2831853) * 0.16 + PLAY * 6.2831853;

  float count = max(floor(p_rays + 0.5), 3.0);
  float sector = 6.2831853 / count;
  float cell = floor((rot + sector * 0.5) / sector);
  float localA = abs(mod(rot + sector * 0.5, sector) - sector * 0.5);

  float alt = 0.74 + 0.24 * cos(cell * 2.39996 + PLAY * 6.2831853);
  float maxR = (0.90 + 0.08 * p_pulse) * alt;

  // Soft volumetric shafts extending cleanly outward behind the silhouette.
  float beam = pow(clamp(1.0 - localA / (sector * 0.40), 0.0, 1.0), 1.32);
  float radEnv = smoothstep(0.06, 0.22, r) * pow(clamp(1.0 - r / maxR, 0.0, 1.0), 1.08);
  float softA = beam * radEnv * (0.90 + 0.10 * p_glow);
  vec3 softCol = mix(c1, c0, smoothstep(0.10, 0.65, beam));
  softCol = mix(softCol, c2, (1.0 - smoothstep(0.14, 0.56, r)) * 0.80);

  // Flat bold comic/pixel sunburst rays radiating beyond the light corona.
  float taper = clamp(1.0 - r / max(maxR, 0.1), 0.0, 1.0);
  float halfW = sector * (0.11 + 0.15 * taper);
  float dAng = (localA - halfW) * max(r, 0.14);
  float dRad = max(0.16 - r, r - maxR);
  float dRay = max(dAng, dRad);
  float aFlat = fillw(dRay, 0.14);
  vec3 flatCol = mix(c1, c0, smoothstep(maxR, 0.24, r));
  flatCol = mix(flatCol, c2, fillw(r - 0.44, 0.18) * 0.72);

  float isSoft = smoothstep(0.18, 0.35, EDGE);
  return vec4(mix(flatCol, softCol, isSoft), mix(aFlat, softA, isSoft));
}`,
});

/**
 * Luminous silhouette rim glow hugging the exact waving swallowtail banner contour.
 * c0: hot inner rim (core / primary), c1: primary outer rim glow, c2: accent rim shimmer.
 */
export const bannerRimGlow = defineShape({
  name: 'banner-rim-glow',
  about: 'A bright backlit silhouette rim tracing the waving outline of a hanging swallowtail banner.',
  params: {
    aspect: 0.62,
    notch: 0.32,
    rim: 0.16,
    sway: 0.35,
    phase: 0.0,
    pulse: 0.5,
  },
  glsl: `vec4 shape(vec2 uv) {
  float hw = clamp(p_aspect * 0.50, 0.22, 0.44);
  float topY = 0.54;
  float botY = -0.56;
  float h = topY - botY;
  float t = clamp((topY - uv.y) / h, 0.0, 1.0);

  float wave = sin(t * 4.2 - p_phase * 6.2831853 + PLAY * 6.2831853) * p_sway * 0.13 * t * t;
  float bx = uv.x - wave;
  float billow = 1.0 - 0.05 * t + 0.04 * sin(t * 5.2 - p_phase * 6.2831853 + PLAY * 6.2831853) * p_sway * t;
  float localW = hw * billow;

  float dx = abs(bx) - localW;
  float dy = max(uv.y - topY, botY - uv.y);
  float dBox = length(max(vec2(dx, dy), vec2(0.0))) + min(max(dx, dy), 0.0) - 0.014;

  float notchH = clamp(p_notch, 0.02, 0.55) * 0.62;
  float slope = notchH / max(localW, 0.05);
  float dNotch = ((botY + notchH - slope * abs(bx)) - uv.y) / sqrt(1.0 + slope * slope);
  float dBanner = max(dBox, dNotch);

  float rw = clamp(p_rim, 0.05, 0.32) * (0.90 + 0.18 * p_pulse);
  float dRimBand = abs(dBanner - rw * 0.36) - (rw * 0.48 + 0.02);
  float dHotEdge = abs(dBanner - rw * 0.10) - (rw * 0.22 + 0.015);

  // Soft themes: intense hot rim hugging the contour plus smooth backlit bloom spilling outward.
  float outerHalo = halo(max(dBanner, 0.0), rw * 1.45) * 0.92;
  float innerRim = halo(max(-dBanner, 0.0), 0.08) * step(dBanner, 0.0) * 0.72;
  float coreBand = fillw(dHotEdge, 0.16);
  float softA = clamp(max(coreBand, max(outerHalo, innerRim)), 0.0, 1.0);
  float shimmer = 0.5 + 0.5 * sin(uv.y * 8.0 + p_phase * 6.2831853);
  vec3 softCol = mix(c1, c2, clamp(dBanner / max(rw, 0.05) * 0.6 + shimmer * 0.3, 0.0, 1.0));
  softCol = mix(softCol, c0, clamp(coreBand * 0.9 + innerRim * 0.5, 0.0, 1.0));

  // Flat themes: crisp two-tone silhouette rim band with clean edge.
  float aFlat = fillw(dRimBand, 0.15);
  vec3 flatCol = mix(c2, c1, fillw(dBanner - rw * 0.52, 0.15));
  flatCol = mix(flatCol, c0, fillw(dHotEdge, 0.15));
  float inkScale = max(1.0, 0.12 / max(rw, 0.04));
  flatCol = inked(flatCol, dRimBand * inkScale);

  float isSoft = smoothstep(0.18, 0.35, EDGE);
  return vec4(mix(flatCol, softCol, isSoft), mix(aFlat, softA, isSoft));
}`,
});

/**
 * Silhouetted hanging heraldic cloth banner with swallowtail notch, subtle cloth folds,
 * backlit edge translucency, and woven accent trim.
 * c0: shaded banner silhouette (secondary), c1: woven border & crest trim (accent), c2: backlit translucent edge (primary).
 */
export const bannerCloth = defineShape({
  name: 'banner-cloth',
  about: 'A swaying backlit swallowtail banner silhouette with woven border trim and glowing translucent edges.',
  params: {
    aspect: 0.62,
    notch: 0.32,
    sway: 0.35,
    phase: 0.0,
    pulse: 0.5,
  },
  glsl: `vec4 shape(vec2 uv) {
  float hw = clamp(p_aspect * 0.50, 0.22, 0.44);
  float topY = 0.54;
  float botY = -0.56;
  float h = topY - botY;
  float t = clamp((topY - uv.y) / h, 0.0, 1.0);

  float wave = sin(t * 4.2 - p_phase * 6.2831853 + PLAY * 6.2831853) * p_sway * 0.13 * t * t;
  float bx = uv.x - wave;
  float billow = 1.0 - 0.05 * t + 0.04 * sin(t * 5.2 - p_phase * 6.2831853 + PLAY * 6.2831853) * p_sway * t;
  float localW = hw * billow;

  float dx = abs(bx) - localW;
  float dy = max(uv.y - topY, botY - uv.y);
  float dBox = length(max(vec2(dx, dy), vec2(0.0))) + min(max(dx, dy), 0.0) - 0.014;

  float notchH = clamp(p_notch, 0.02, 0.55) * 0.62;
  float slope = notchH / max(localW, 0.05);
  float dNotch = ((botY + notchH - slope * abs(bx)) - uv.y) / sqrt(1.0 + slope * slope);
  float dBanner = max(dBox, dNotch);

  // Subtle vertical cloth ripples and dramatic backlit silhouette shading.
  float fold = 0.5 + 0.5 * sin(bx * 12.0 + t * 4.6 - p_phase * 6.2831853 + PLAY * 6.2831853);
  float edgeLight = smoothstep(-0.13 - 0.04 * p_pulse, -0.003, dBanner);
  float centerShade = 0.28 + 0.22 * fold + 0.12 * (1.0 - t);

  vec3 col = c0 * centerShade;
  // Subsurface backlit edge glow bleeding through the thin cloth hem.
  col = mix(col, c2, edgeLight * (0.64 + 0.22 * p_pulse));

  // Woven heraldic border stripe hugging inside the banner silhouette.
  float borderIn = 0.068;
  float dBorder = abs(dBanner + borderIn) - 0.017;
  float borderMask = fillw(dBorder, 0.14) * step(dBanner, -0.02);

  // Clean silhouetted heraldic diamond emblem & vertical centre ribbon on the upper cloth.
  vec2 crestUv = vec2(bx, uv.y - 0.08);
  float crestR = min(hw * 0.44, 0.16);
  float dDiamond = (abs(crestUv.x) * 1.15 + abs(crestUv.y) * 0.85) - crestR;
  float dDiamondRing = abs(dDiamond) - 0.022;
  float dStem = max(abs(bx) - 0.016, max(uv.y - (topY - 0.07), (botY + notchH + 0.08) - uv.y));
  float trimMask = max(borderMask, max(fillw(dDiamondRing, 0.14), fillw(dStem, 0.14) * 0.65));

  col = mix(col, c1, trimMask * 0.86);
  col = inked(col, dBanner);

  return vec4(col, fillw(dBanner, 0.18));
}`,
});

/**
 * Mounting crossbar pole, decorative end finials, hanging clasps, and top suspension cord.
 * c0: shaded crossbar pole (secondary), c1: finials & clasps (accent), c2: backlit top specular rim (primary).
 */
export const bannerCrossbar = defineShape({
  name: 'banner-crossbar',
  about: 'A banner crossbar pole with decorative finials, mounting rings and hanging cord.',
  params: {
    aspect: 0.62,
    pulse: 0.5,
  },
  glsl: `vec4 shape(vec2 uv) {
  float hw = clamp(p_aspect * 0.50, 0.22, 0.44);
  float barY = 0.57;
  float barW = hw + 0.14;

  // Horizontal crossbar rod.
  float dRod = length(vec2(uv.x - clamp(uv.x, -barW, barW), uv.y - barY)) - 0.036;

  // Decorative diamond-spear finials at both ends.
  float finX = barW + 0.068;
  vec2 fq = vec2(abs(uv.x) - finX, uv.y - barY);
  float dFinial = (abs(fq.x) * 0.80 + abs(fq.y) * 1.12) - 0.070;

  // Hanging cord V-shape from bar up to wall mount pin.
  float cordX = barW * 0.68;
  float apexY = barY + 0.21;
  vec2 p0 = vec2(cordX, barY + 0.02);
  vec2 p1 = vec2(0.0, apexY);
  vec2 aq = vec2(abs(uv.x), uv.y) - p0;
  vec2 seg = p1 - p0;
  float proj = clamp(dot(aq, seg) / max(dot(seg, seg), 1e-4), 0.0, 1.0);
  float dCord = length(aq - seg * proj) - 0.018;
  float dPin = length(uv - p1) - 0.038;

  // Small mounting rings clasping the banner cloth to the bar.
  float ringSpan = hw * 0.72;
  float dRingCenter = length(vec2(uv.x, uv.y - (barY - 0.016))) - 0.042;
  float dRingSides = length(vec2(abs(uv.x) - ringSpan, uv.y - (barY - 0.016))) - 0.042;
  float dRings = min(dRingCenter, dRingSides);

  float dAll = min(min(dRod, dFinial), min(min(dCord, dPin), dRings));

  // Backlit highlight along the top edge of the bar and finials.
  float topRim = smoothstep(barY - 0.005, barY + 0.034, uv.y);
  vec3 col = c0 * 0.42;
  float ornamentMask = max(fillw(dFinial, 0.14), max(fillw(dRings, 0.14), fillw(dPin, 0.14)));
  col = mix(col, c1, ornamentMask * 0.92);
  col = mix(col, c2, topRim * (0.58 + 0.24 * p_pulse));
  col = inked(col, dAll);

  return vec4(col, fillw(dAll, 0.16));
}`,
});
