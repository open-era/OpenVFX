// Shapes for light.candle-metal-reflection: a curved polished metal surface, an anamorphically bent
// candle flame reflection, curved horizontal metallic caustic bands, and a secondary curved rim echo.
// All four shapes are WGSL-portable (no loops, no non-portable builtins) and adapt cleanly between
// soft glowing themes (EDGE > 0.2) and crisp solid flat themes (toon, pixel) with zero translucent ghosts.
import { defineShape } from '../core/define.ts';

/**
 * Curved polished metal surface (convex vessel face / curved chalice / cylindrical shield panel)
 * with strongly arched 3D cylindrical top and bottom rims, brushed horizontal metallic grain,
 * cylindrical Fresnel shading, and a flicker-responsive candle light wrap.
 * Colours: c0 = deep curved metallic body (secondary), c1 = warm candle-lit metallic wash (primary),
 * c2 = specular reflection column & curved rim catchlights (accent).
 */
export const curvedMetalSurface = defineShape({
  name: 'curved-metal-surface',
  about: 'A curved cylindrical polished metal surface with arched rims, brushed grain and metallic shading.',
  params: {
    /** Live candle flicker level, 0..1. */
    flicker: 0.5,
    /** Live candle horizontal sway, -1..1. */
    sway: 0,
    /** Metallic curvature bend strength, 0.15..1.25. */
    bend: 0.68,
    /** Curvature direction sign, -1 or 1. */
    dir: 1,
    /** Half-width of the metal body in uv. */
    halfW: 0.84,
    /** Half-height of the metal body in uv. */
    halfH: 0.76,
    /** Per-play seed offset for brushed metallic grain, 0..1. */
    grainSeed: 0.25,
  },
  glsl: `vec4 shape(vec2 uv) {
  float soft = smoothstep(0.15, 0.4, EDGE);
  float asp = max(ASPECT, 0.5);

  // 3D cylindrical barrel silhouette: top and bottom rims arch cleanly downward/upward like a curved vessel,
  // and left/right flanks bow subtly outward so it reads as curved polished metal rather than a flat tile.
  float nx = clamp(uv.x / max(p_halfW, 0.18), -1.3, 1.3);
  float ny = clamp(uv.y / max(p_halfH, 0.18), -1.3, 1.3);
  float cylArch = (0.10 + 0.08 * p_bend) * (1.0 - nx * nx);
  float sideBulge = (0.04 + 0.045 * p_bend) * (1.0 - ny * ny);
  float localHalfW = p_halfW + sideBulge - 0.04;
  float localHalfH = p_halfH - 0.06 + cylArch * 0.65;
  float curvedY = uv.y + cylArch * 0.22;

  float cornerR = min(localHalfW * asp, localHalfH) * 0.18;
  vec2 pw = vec2(abs(uv.x) * asp, abs(curvedY));
  vec2 bw = vec2(max(localHalfW, 0.2) * asp, max(localHalfH, 0.2)) - vec2(cornerR);
  vec2 q = pw - bw;
  float dBody = length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - cornerR;

  float bodyA = fill(dBody);

  // Normalized cylindrical coordinates inside the curved metal panel.
  vec2 np = vec2(uv.x / max(localHalfW, 0.18), curvedY / max(localHalfH, 0.18));
  float sDir = p_dir >= 0.0 ? 1.0 : -1.0;

  // Fine horizontal anisotropic brushed-metal micro-grain (wrapped coordinates for GPU stability).
  float seedOff = fract(p_grainSeed) * 13.0;
  float g1 = vnoise(vec2(np.x * 2.4 + seedOff, np.y * 38.0 + seedOff * 1.9));
  float g2 = vnoise(vec2(np.x * 5.8 + seedOff * 2.1, np.y * 72.0 + 4.3));
  float grain = clamp(0.62 * g1 + 0.38 * g2, 0.0, 1.0);
  float grainSigned = (grain - 0.5) * 2.0;

  // Curved reflection spine matching the bent candle flame's arc across the cylinder.
  float s = clamp(np.y, -1.1, 1.1);
  float bendShift = sDir * p_bend * (0.36 * s * s - 0.18) + p_sway * 0.12 * clamp(0.5 + 0.5 * s, 0.0, 1.0);
  float dxAxis = np.x - bendShift;

  // Classic cylindrical chrome/brass shading: deep dark edge rolloff, bright metallic mid-band, subtle horizon drop.
  float edgeRoll = pow(clamp(abs(np.x), 0.0, 1.0), 1.95);
  float cylLuma = mix(0.92, 0.42, edgeRoll) + grainSigned * 0.13;
  float horizonDip = smoothstep(-0.18, 0.14, np.y + 0.12 * (1.0 - np.x * np.x));
  cylLuma *= mix(0.82, 1.04, horizonDip);
  float litStrength = 0.45 + 0.55 * p_flicker;

  // Warm candle light pool wrapping around the curved belly (restrained so flame stays crisp on top).
  float warmColumn = exp(-pow(abs(dxAxis / (0.42 + 0.14 * p_flicker)), 2.0)) * exp(-pow(abs((np.y + 0.02) * 1.25), 2.0));
  float washMix = clamp(warmColumn * 0.56 * litStrength * (0.80 + 0.32 * grain), 0.0, 0.68);

  // Curved metallic rim bevels and specular flank highlight column.
  float rimInset = min(localHalfW * asp, localHalfH) * 0.10;
  float rimBevel = clamp(1.0 - abs(dBody + rimInset) / max(0.024, PIXEL * 1.25), 0.0, 1.0);
  float topArcGlint = smoothstep(-rimInset * 1.15, -0.005, dBody) * step(dBody, 0.004) * smoothstep(0.15, 0.85, np.y);
  float botArcGlint = smoothstep(-rimInset * 1.15, -0.005, dBody) * step(dBody, 0.004) * (1.0 - smoothstep(-0.88, -0.25, np.y));
  float flankCol = exp(-pow(abs((np.x + sDir * 0.62) / 0.11), 2.0)) * (1.0 - smoothstep(0.22, 0.96, abs(np.y)));

  // Soft theme shading: deep shaded metal (c0) -> warm curved wash (c1) -> rim bevels & metallic sheen (c2).
  vec3 softCol = c0 * clamp(cylLuma, 0.38, 1.02);
  softCol = mix(softCol, c1, washMix);
  float specCatch = clamp(
    flankCol * (0.24 + 0.28 * p_flicker)
    + rimBevel * (0.16 + 0.30 * litStrength)
    + topArcGlint * (0.36 + 0.40 * litStrength)
    + botArcGlint * (0.20 + 0.26 * litStrength),
    0.0,
    0.76
  );
  softCol = mix(softCol, c2, specCatch);

  // Flat themes (toon & pixel): bold iconic curved-metal cel reflection bands following the cylindrical curve.
  float celDarkFlank = step(0.68, abs(np.x));
  float celWarmCurve = step(abs(dxAxis), 0.28 + 0.08 * p_flicker) * step(abs(np.y), 0.88);
  float celSpecBar = step(abs(np.x + sDir * 0.56 - sDir * 0.08 * p_bend * s * s), 0.068 + 0.02 * p_flicker) * step(abs(np.y), 0.86);
  vec3 flatCol = mix(c0, c0 * 0.64, celDarkFlank * 0.65);
  flatCol = mix(flatCol, c1, clamp(celWarmCurve * 0.72, 0.0, 1.0));
  flatCol = mix(flatCol, c2, clamp(celSpecBar * 0.86 + topArcGlint * 0.88 + rimBevel * 0.45, 0.0, 1.0));

  vec3 surfaceCol = mix(flatCol, softCol, soft);
  surfaceCol = inked(surfaceCol, dBody);

  // Very tight rim sheen on soft themes only; zero bleed in flat themes.
  float edgeFade = (1.0 - smoothstep(0.84, 0.99, abs(uv.x))) * (1.0 - smoothstep(0.84, 0.99, abs(uv.y)));
  float spillA = soft * (0.04 + 0.10 * p_flicker) * halo(max(dBody, 0.0), 0.055) * edgeFade;
  float cover = max(bodyA, spillA);
  vec3 outCol = mix(mix(c1, c2, 0.35), surfaceCol, clamp(bodyA / max(cover, 1e-4), 0.0, 1.0));
  return vec4(outCol, cover);
}`,
});

/**
 * Anamorphically bent reflection of a flickering candle flame on curved metal, complete with
 * a curved reflected candle wax collar and dark wick stem following the same sweeping arc.
 * Colours: c0 = main bent flame mantle (primary), c1 = bright golden mid-flame tongue (accent),
 * c2 = incandescent inner core filament (core, or primary if part-recoloured).
 */
export const bentCandleFlame = defineShape({
  name: 'bent-candle-flame',
  about: 'A flickering candle flame and collar reflection swept into an unmistakable curve on polished metal.',
  params: {
    /** Live candle flicker height/brightness, 0..1. */
    flicker: 0.5,
    /** Live flame tip sway, -1..1. */
    sway: 0,
    /** Curvature bend strength, 0.15..1.25. */
    bend: 0.68,
    /** Curvature direction sign, -1 or 1. */
    dir: 1,
    /** Half-width of the bent flame belly in uv (0.16..0.38). */
    belly: 0.26,
    /** Per-play metallic micro-ripple seed, 0..1. */
    grainSeed: 0.25,
  },
  glsl: `vec4 shape(vec2 uv) {
  float soft = smoothstep(0.15, 0.4, EDGE);
  float sDir = p_dir >= 0.0 ? 1.0 : -1.0;

  // Optical C-curve bend: the reflected candle bows cleanly along the curved metal surface,
  // smooth through the tip so flat-theme outlines stay crisp with zero pinched cusp.
  float s = clamp((uv.y + 0.04) / 0.78, -1.12, 1.12);
  float tipFactor = clamp((uv.y + 0.42) / 1.16, 0.0, 1.0);
  float bendAmp = p_bend * 0.40;
  float cx = sDir * bendAmp * (s * s - 0.46) + p_sway * (0.04 + 0.18 * tipFactor * tipFactor);

  // Tangent compensation keeps the bent flame's visual thickness natural even at high curvature.
  float slope = sDir * bendAmp * (2.0 * s / 0.78);
  float invStretch = 1.0 / sqrt(1.0 + slope * slope * 0.40);

  // Subtle horizontal metallic-grain warp slicing across the reflected flame on soft themes.
  float seedOff = fract(p_grainSeed) * 11.0;
  float metalRipple = (vnoise(vec2(uv.y * 28.0 + seedOff, p_sway * 1.8 + seedOff * 1.3)) - 0.5) * 0.028 * soft;
  float dx = (uv.x - cx - metalRipple) * invStretch;

  // Main bent teardrop candle flame SDF: plump curved belly tapering to a smooth flickering curved tip.
  float yc = 0.04 + 0.07 * p_flicker;
  float hh = 0.48 + 0.14 * p_flicker;
  float v = (uv.y - yc) / max(hh, 0.2);
  float taper = mix(1.06, 0.25, smoothstep(-0.44, 0.94, v));
  float rx = clamp(p_belly * (0.88 + 0.18 * p_flicker), 0.14, 0.40) * taper;
  vec2 qFlame = vec2(dx / max(rx, 0.036), v);
  float dFlame = (length(qFlame) - 1.0) * min(rx, hh);

  // Curved reflected candle wax pillar & melted rim below the flame, bent smoothly along the same arc.
  float colY = -0.64;
  float colH = 0.17;
  float colW = clamp(p_belly * 0.70, 0.10, 0.27);
  vec2 qCol = abs(vec2(dx, uv.y - colY)) - vec2(colW, colH) + vec2(0.065);
  float dCollar = length(max(qCol, vec2(0.0))) + min(max(qCol.x, qCol.y), 0.0) - 0.065;

  // Curved reflected wick stem bridging the candle rim and flame base.
  vec2 qWick = abs(vec2(dx, uv.y - (-0.46))) - vec2(max(0.022, PIXEL * 0.8), 0.065);
  float dWick = length(max(qWick, vec2(0.0))) + min(max(qWick.x, qWick.y), 0.0);

  float dAll = min(dFlame, min(dCollar, dWick));
  float bodyA = fillw(dAll, 0.20);
  float flameMask = fillw(dFlame, 0.18);
  float collarMask = fillw(dCollar, 0.16);

  // Bright curved golden mid-flame tongue (c1 = accent) nested cleanly inside the bent flame silhouette.
  float vMid = (uv.y - (yc - 0.05)) / max(hh * 0.74, 0.14);
  float rxMid = rx * 0.70;
  float dMid = (length(vec2(dx / max(rxMid, 0.024), vMid)) - 1.0) * min(rxMid, hh * 0.74);
  float midMask = fillw(dMid, 0.14);

  // Hot slender incandescent curved filament right above the wick (c2 = core).
  float vCore = (uv.y - (yc - 0.15)) / max(hh * 0.38, 0.09);
  float rxCore = rx * 0.30;
  float dCore = (length(vec2(dx / max(rxCore, 0.016), vCore)) - 1.0) * min(rxCore, hh * 0.38);
  float coreMask = fillw(dCore, 0.10);

  // Subtle horizontal metallic sheen striation across the bent flame reflection.
  float grainBar = 0.88 + 0.12 * sin(uv.y * 44.0 + seedOff * 4.0);

  // Crisp chromatic layering: outer mantle c0 (primary) -> bright tongue c1 (accent) -> hot filament c2 (core).
  vec3 flameCol = c0;
  flameCol = mix(flameCol, c1, midMask * (0.80 + 0.18 * p_flicker));
  flameCol = mix(flameCol, c2, coreMask * (0.76 + 0.20 * p_flicker));
  flameCol *= mix(1.0, grainBar, soft);

  // Reflected wax collar: glowing melted rim at top (c1/c0), warm shaded wax reflection beneath.
  float collarTop = smoothstep(-0.76, -0.47, uv.y);
  vec3 collarCol = mix(c0 * 0.54, mix(c0, c1, 0.56), collarTop);
  vec3 bodyCol = mix(collarCol, flameCol, clamp(flameMask / max(flameMask + collarMask * 0.32, 0.001), 0.0, 1.0));

  // Dark wick stem visible right at the base of the curved flame.
  float wickMask = fillw(dWick, 0.07) * (1.0 - flameMask * 0.65);
  bodyCol = mix(bodyCol, c0 * 0.38, wickMask * 0.74);

  // Scaled ink outline so toon & pixel keep a sharp curved flame silhouette without thickening the tip.
  float inkD = dAll * max(1.0, 0.09 / max(p_belly, 0.15));
  bodyCol = inked(bodyCol, inkD);

  // Restrained anisotropic flame halo on soft themes only (preserves crisp bent silhouette, no whiteout).
  float edgeFade = (1.0 - smoothstep(0.80, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.80, 0.98, abs(uv.y)));
  float haloA = soft * (0.14 + 0.18 * p_flicker) * halo(max(dFlame, 0.0), 0.18) * edgeFade;
  float cover = max(bodyA, haloA);
  vec3 haloCol = mix(c0, c1, 0.32 + 0.22 * p_flicker);
  vec3 outCol = mix(haloCol, bodyCol, clamp(bodyA / max(cover, 1e-4), 0.0, 1.0));
  return vec4(outCol, cover);
}`,
});

/**
 * Curved horizontal anisotropic metallic caustic ribbons wrapping sideways across the curved metal
 * contour behind and beside the bent candle flame.
 * Colours: c0 = main arched metallic specular streaks (accent), c1 = warm metallic glaze (primary),
 * c2 = razor-bright specular catchline (core, or primary if part-recoloured).
 */
export const curvedCausticBands = defineShape({
  name: 'curved-caustic-bands',
  about: 'Curved horizontal specular caustic ribbons arching across a curved metallic surface.',
  params: {
    /** Live candle flicker level, 0..1. */
    flicker: 0.5,
    /** Live candle sway, -1..1. */
    sway: 0,
    /** Curvature arch strength, 0.15..1.25. */
    bend: 0.68,
    /** Curvature direction sign, -1 or 1. */
    dir: 1,
    /** Horizontal half-reach of the main caustic streak in uv (<= 0.92). */
    reach: 0.78,
    /** Vertical half-thickness of the main caustic band in uv. */
    thick: 0.095,
  },
  glsl: `vec4 shape(vec2 uv) {
  float soft = smoothstep(0.15, 0.4, EDGE);
  float sDir = p_dir >= 0.0 ? 1.0 : -1.0;

  // Barrel/cylindrical arch: horizontal specular bands bow smoothly as they wrap around the metal curve.
  float xShift = uv.x - p_sway * 0.11;
  float ax = abs(xShift);
  float arch = (0.11 + 0.15 * p_bend) * (xShift * xShift);

  float lit = 0.45 + 0.55 * p_flicker;
  float lenMain = clamp(p_reach * (0.72 + 0.28 * lit), 0.22, 0.92);
  float hMain = max(p_thick * (0.68 + 0.42 * lit), PIXEL * 0.90);

  // Band 1: primary arched caustic ribbon sweeping horizontally across the flame belly height.
  float y1 = uv.y + 0.06 - arch * 0.92;
  float xf1 = clamp(ax / max(lenMain, 0.08), 0.0, 1.0);
  float t1 = pow(1.0 - xf1, 1.55);
  float hh1 = max(hMain * t1, PIXEL * 0.75 * step(0.14, t1));
  float dBand1 = max(abs(y1) - hh1, ax - lenMain);

  // Band 2: upper arched specular shimmer sweeping around the upper metal contour near the flame tip.
  float x2 = uv.x - sDir * p_bend * 0.14 - p_sway * 0.16;
  float ax2 = abs(x2);
  float len2 = lenMain * 0.66;
  float y2 = uv.y - 0.46 - arch * 1.15;
  float xf2 = clamp(ax2 / max(len2, 0.08), 0.0, 1.0);
  float t2 = pow(1.0 - xf2, 1.4);
  float hh2 = max(hMain * 0.52 * t2, PIXEL * 0.75 * step(0.18, t2));
  float dBand2 = max(abs(y2) - hh2, ax2 - len2);

  // Band 3: lower curved reflection ribbon wrapping around the metal base beside the candle collar.
  float x3 = uv.x - sDir * p_bend * 0.10;
  float ax3 = abs(x3);
  float len3 = lenMain * 0.62;
  float y3 = uv.y + 0.56 + arch * 0.82;
  float xf3 = clamp(ax3 / max(len3, 0.08), 0.0, 1.0);
  float t3 = pow(1.0 - xf3, 1.4);
  float hh3 = max(hMain * 0.46 * t3, PIXEL * 0.75 * step(0.18, t3));
  float dBand3 = max(abs(y3) - hh3, ax3 - len3);

  float dAll = min(dBand1, min(dBand2, dBand3));
  float bodyA = fillw(dAll, max(hMain * 1.3, 0.05));

  // Crisp narrow specular spine inside Band 1.
  float spineH = max(hh1 * 0.32, PIXEL * 0.5);
  float dSpine = max(abs(y1) - spineH, ax - lenMain * 0.72);
  float spineMask = fillw(dSpine, max(hMain * 0.8, 0.04));

  // Restrained soft anisotropic sheen around the curved bands on soft themes only.
  float edgeFade = (1.0 - smoothstep(0.80, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.80, 0.98, abs(uv.y)));
  float g1 = soft * (0.14 + 0.26 * lit) * exp(-pow(y1 / max(hMain * 1.6, 0.05), 1.9)) * exp(-pow(ax / max(lenMain * 0.74, 0.14), 2.0)) * edgeFade;
  float g2 = soft * (0.10 + 0.20 * lit) * exp(-pow(y2 / max(hMain * 0.95, 0.04), 1.8)) * exp(-pow(ax2 / max(len2 * 0.74, 0.12), 2.0)) * edgeFade;
  float glowA = max(g1, g2);

  float cover = max(bodyA, glowA);
  vec3 bodyCol = mix(c0, c2, spineMask * (0.42 + 0.36 * p_flicker));
  float isOuterBand = step(min(dBand2, dBand3), dBand1);
  bodyCol = mix(bodyCol, mix(c1, c0, 0.58), isOuterBand);

  vec3 glowCol = mix(c1, c0, 0.52);
  vec3 outCol = mix(glowCol, bodyCol, clamp(bodyA / max(cover, 1e-4), 0.0, 1.0));
  return vec4(outCol, cover);
}`,
});

/**
 * Secondary bent reflection crescent caught along the opposite curved flank of the metal,
 * mirroring the candle's flicker as an elongated distorted crescent plus a curved bevel lip highlight.
 * Colours: c0 = deep reflected skirt (secondary), c1 = warm reflected flame echo (primary),
 * c2 = sharp crescent specular edge (accent).
 */
export const curvedRimEcho = defineShape({
  name: 'curved-rim-echo',
  about: 'A slender secondary bent candle reflection crescent caught along the curved metal flank.',
  params: {
    /** Live candle flicker level, 0..1. */
    flicker: 0.5,
    /** Live candle sway, -1..1. */
    sway: 0,
    /** Curvature bend strength, 0.15..1.25. */
    bend: 0.68,
    /** Curvature direction sign, -1 or 1. */
    dir: 1,
    /** Crescent arc thickness in uv. */
    thick: 0.09,
    /** Horizontal rim offset inside quad in uv. */
    rimX: 0.56,
  },
  glsl: `vec4 shape(vec2 uv) {
  float soft = smoothstep(0.15, 0.4, EDGE);
  float sDir = p_dir >= 0.0 ? 1.0 : -1.0;

  // Elongated secondary bent reflection crescent along the opposite curved flank of the metal.
  float s = clamp((uv.y - 0.02) / 0.74, -1.15, 1.15);
  float curveX = -sDir * (p_rimX - (0.14 + 0.18 * p_bend) * (s * s)) - p_sway * 0.06 * (1.0 - s * s);
  float dx = uv.x - curveX;

  float halfLen = 0.56 + 0.12 * p_flicker;
  float yf = clamp((uv.y - 0.02) / max(halfLen, 0.2), -1.1, 1.1);
  float taper = pow(max(0.0, 1.0 - yf * yf), 0.82) * mix(1.05, 0.45, smoothstep(-0.2, 1.0, yf));
  float w = max(p_thick * (0.74 + 0.36 * p_flicker) * taper, PIXEL * 0.85 * step(0.10, taper));
  float dMain = max(abs(dx) - w, abs(uv.y - 0.02) - halfLen);

  // Curved upper-bevel catchlight hugging the opposite curved shoulder, clear of the flame tip.
  float lipX = uv.x + sDir * 0.24 - p_sway * 0.05;
  float lipY = 0.76 - (0.08 + 0.06 * p_bend) * (lipX * lipX);
  float lipLen = 0.34 + 0.08 * p_flicker;
  float lxf = clamp(abs(lipX) / lipLen, 0.0, 1.0);
  float lipTaper = pow(1.0 - lxf * lxf, 0.85);
  float lipW = max(p_thick * 0.44 * lipTaper, PIXEL * 0.8 * step(0.18, lipTaper));
  float dLip = max(abs(uv.y - lipY) - lipW, abs(lipX) - lipLen);

  float dAll = min(dMain, dLip);
  float bodyA = fillw(dAll, max(p_thick * 1.4, 0.06));

  // Crisp inner highlight filament along the inner curve of the secondary crescent.
  float dEdge = max(abs(dx + sDir * w * 0.28) - max(w * 0.38, PIXEL * 0.5), abs(uv.y - 0.02) - halfLen * 0.80);
  float edgeMask = fillw(dEdge, max(p_thick * 0.9, 0.04));

  float edgeFade = (1.0 - smoothstep(0.82, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.82, 0.98, abs(uv.y)));
  float haloA = soft * (0.12 + 0.18 * p_flicker) * halo(max(dAll, 0.0), 0.12) * edgeFade;
  float cover = max(bodyA, haloA);

  float isMain = step(dMain, dLip);
  vec3 bodyCol = mix(mix(c1, c2, 0.72), mix(mix(c0, c1, 0.62), c2, edgeMask * (0.68 + 0.28 * p_flicker)), isMain);
  float inkD = dAll * max(1.0, 0.09 / max(p_thick, 0.04));
  bodyCol = inked(bodyCol, inkD);

  vec3 haloCol = mix(c0, c1, 0.55);
  vec3 outCol = mix(haloCol, bodyCol, clamp(bodyA / max(cover, 1e-4), 0.0, 1.0));
  return vec4(outCol, cover);
}`,
});
