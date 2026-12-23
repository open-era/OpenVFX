// Shapes for water.porthole-wave-splash: refractive water-sheet warp, riveted porthole bezel, draining spray fan, and impact slap crest.
import { defineShape } from '../core/define.ts';

/**
 * Refractive water-sheet warp inside the circular porthole pane.
 * Bends the deck lights and scene behind the glass as the bow spray slides downward.
 */
export const glassRefract = defineShape({
  name: 'glass-refract',
  about: 'Refracts the underlying scene inside a circular porthole pane as a water sheet slides down the glass.',
  params: {
    radius: 1.25,
    slide: 0,
    blur: 1,
    rivulets: 6,
  },
  warp: true,
  glsl: `vec2 warp(vec2 uv) {
  vec2 q = (uv - ANCHOR) * vec2(ASPECT, 1.0) / max(UNIT, 0.00001);
  float r = length(q) / max(p_radius, 0.1);
  if (r >= 1.0) return vec2(0.0);
  float paneMask = (1.0 - smoothstep(0.8, 1.0, r));

  // Sliding wave sheet band and organic vertical drainage rivulet ripples inside the glass.
  float yRel = q.y / max(p_radius, 0.1) - p_slide;
  float sheet = exp(-yRel * yRel * 2.0) * paneMask;
  float riv = sin(q.x * p_rivulets * 3.6 + vnoise(q * 3.2 + vec2(0.0, T * 2.2)) * 2.8);
  vec2 ripple = vec2(riv * 0.7, -0.9 - 0.45 * cos(yRel * 4.5));
  return ripple * sheet * p_blur * 0.032 * UNIT;
}`,
});

/**
 * Round riveted ship's cabin porthole bezel framing the wet glass pane.
 * c0 is the heavy bezel collar, c1 the wet inner lip highlight, and c2 the brass rivet glints.
 */
export const portholeRing = defineShape({
  name: 'porthole-ring',
  about: 'A round riveted cabin porthole bezel with an inner wet rim highlight and eight bolted rivets.',
  params: {
    radius: 0.78,
    width: 0.165,
    rivets: 8,
    bloom: 1,
  },
  thin: 'width',
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x);
  float w = max(p_width * 0.5, 0.001);
  float dRing = abs(r - p_radius) - w;

  // Inner glass lip bevel just inside the heavy porthole collar.
  float lipR = p_radius - w * 0.82;
  float dLip = abs(r - lipR) - w * 0.24;

  // Eight bold circular bolts/rivets seated around the porthole rim.
  float n = max(floor(p_rivets + 0.5), 6.0);
  float cell = 6.2831853 / n;
  float k = floor(a / cell + 0.5);
  float ra = k * cell;
  vec2 rPos = vec2(cos(ra), sin(ra)) * p_radius;
  float dRivet = length(uv - rPos) - w * 0.54;

  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float keep = step(0.7 * px, w);
  float dAll = min(dRing, dLip);
  float softW = max(p_width * 0.85, 0.038);
  float solid = max(fillw(dRing, softW), fillw(dLip, softW));
  float haloGlow = EDGE * p_bloom * 0.36 * halo(max(dAll, 0.0), p_width * 1.1 + 0.03) * (1.0 - smoothstep(0.88, 1.0, r));
  float cover = max(solid, haloGlow) * keep;

  // Bevel shading across the circular porthole frame: outer collar c0, wet inner lip c1, bright rivets c2.
  float bevel = smoothstep(p_radius - w, p_radius + w, r);
  vec3 collar = mix(c1, c0, clamp(0.28 + 0.62 * bevel, 0.0, 1.0));
  float isLip = 1.0 - smoothstep(-0.01, 0.01, dLip - dRing);
  float isRivet = fillw(dRivet, max(w * 0.45, 0.02));
  vec3 col = mix(collar, c1, isLip * 0.85);
  col = mix(col, c2, isRivet * 0.94);

  float inkD = dAll * max(1.0, 0.12 / max(w, 0.001));
  vec3 outRgb = mix(c0, inked(col, inkD), clamp(solid / max(cover, 0.0001), 0.0, 1.0));
  return vec4(outRgb, cover);
}`,
});

/**
 * Fan-shaped sheet of breaking bow spray slapping across and draining down inside the circular porthole pane.
 * c0 is the translucent sea-water sheet, c1 the refracted light sheen and foam lace, and c2 the bright leading crest.
 */
export const spraySheet = defineShape({
  name: 'spray-sheet',
  about: 'A fan-shaped sheet of salt water and organic draining runnels clipped cleanly inside a round porthole.',
  params: {
    glassR: 0.71,
    slide: 0.2,
    fan: 1,
    thick: 0.55,
    rivulets: 6,
    blur: 1,
    bloom: 1,
  },
  thin: 'thick',
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float dGlass = r - p_glassR;
  if (dGlass > 0.12) return vec4(0.0);

  // Diagonal bow-splash tilt so the wave slaps across from upper-left and fans smoothly downward.
  vec2 p = rot2(0.16) * uv;
  float nx = p.x / max(p_glassR, 0.1);
  float ny = p.y / max(p_glassR, 0.1);

  // Curved descending wave-sheet arch that fans outward as it slides down the glass.
  float arch = p_slide - 0.16 * nx * nx / max(p_fan, 0.35);
  float waveN = (vnoise(vec2(nx * 3.4 + PLAY * 7.0, ny * 2.4 - p_slide * 1.5)) - 0.5) * 0.28;
  float yDist = ny - (arch + waveN);

  // Organic, uneven water runnels (varied height & slight liquid meander, tapered at top like wet streaks).
  float nRiv = max(floor(p_rivulets + 0.5), 3.0);
  float meander = 0.07 * sin(ny * 4.5 + nx * 3.0 + PLAY * 6.283);
  float rx = (nx + meander) * nRiv * 0.55;
  float cellId = floor(rx);
  float cellF = fract(rx) - 0.5;
  float hRand = hash21(vec2(cellId + 13.0, floor(PLAY * 61.0)));
  float wRand = 0.22 + 0.16 * hash21(vec2(cellId + 31.0, floor(PLAY * 43.0)));
  float runnelLen = (0.18 + 0.52 * hRand) * min(1.0, p_thick * 1.8);
  float topY = arch + p_thick * 0.36 + runnelLen;
  float inRunnelY = smoothstep(topY + 0.06, topY - 0.12, ny) * smoothstep(arch - 0.1, arch + 0.12, ny);
  // Taper each runnel toward a fine liquid tip near topY.
  float tipTaper = clamp((topY - ny) / max(runnelLen, 0.08), 0.0, 1.0);
  float runnelW = wRand * (0.35 + 0.65 * sqrt(tipTaper));
  float dRunnel = (abs(cellF) - runnelW) / max(nRiv * 0.55, 1.0);
  float dRunnelClip = max(dRunnel, max(ny - topY, arch - 0.08 - ny));

  float halfBand = max(p_thick * 0.42, 0.002);
  float fanClip = abs(nx) - (0.58 + 0.48 * p_fan);
  float dSheet = max(abs(yDist) - halfBand, max(fanClip, dGlass));
  float dRunnelAll = max(dRunnelClip, max(fanClip + 0.05, dGlass));
  float dAll = min(dSheet, dRunnelAll);

  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float keep = step(0.65 * px, p_thick * 0.35);
  float softW = max(0.055 + 0.045 * p_blur, 0.038);
  float bodyCov = fillw(dSheet, softW);
  float chanCov = fillw(dRunnelAll, 0.045) * inRunnelY;
  float solid = max(bodyCov, chanCov);
  float haloGlow = EDGE * p_bloom * 0.4 * halo(max(dAll, 0.0), 0.08 * p_blur + 0.03) * fillw(dGlass, 0.05);
  float cover = max(solid, haloGlow) * keep * fillw(dGlass, 0.04);

  // Foam lace & refracted deck-light sheen along the curved splash crest and glistening runnels.
  float crest = 1.0 - smoothstep(0.0, max(halfBand * 0.5, 0.05), abs(yDist + halfBand * 0.52));
  float lace = smoothstep(0.32, 0.84, vnoise(vec2(nx * 8.5 + PLAY * 11.0, (ny - p_slide) * 7.5)));
  float isRunnel = 1.0 - smoothstep(-0.01, 0.01, dRunnelAll - dSheet);
  vec3 waterRgb = mix(c0, c1, clamp(0.26 + 0.42 * lace + 0.32 * isRunnel + 0.28 * crest, 0.0, 1.0));
  waterRgb = mix(waterRgb, c2, clamp(crest * (0.48 + 0.28 * EDGE), 0.0, 1.0));

  float inkD = dAll * max(1.0, 0.12 / max(halfBand, 0.008));
  vec3 outRgb = mix(c1, inked(waterRgb, inkD), clamp(solid / max(cover, 0.0001), 0.0, 1.0));
  return vec4(outRgb, cover);
}`,
});

/**
 * Curved white-water wave slap fan clipped inside the circular porthole pane on impact.
 * c0 is the bright frothy spray fan, c1 the sea-water sheet arc, and c2 the crisp white-water slap crest.
 */
export const impactCrest = defineShape({
  name: 'impact-crest',
  about: 'A curved breaking-wave slap fan clipped inside the circular porthole glass on impact.',
  params: {
    glassR: 0.72,
    radius: 0.72,
    spread: 1.0,
    width: 0.17,
    bloom: 1,
  },
  thin: 'width',
  glsl: `vec4 shape(vec2 uv) {
  float gr = length(uv);
  float dGlass = gr - p_glassR;
  if (dGlass > 0.1) return vec4(0.0);

  // Slap strikes upper-left of the glass and fans in an asymmetric breaking crescent downward & across.
  vec2 p = uv - vec2(-0.22, 0.26);
  float r = length(p);
  float a = atan(p.y, p.x);

  // Asymmetric spray crescent aimed diagonally down-right across the pane (-0.8 rad).
  float fanAngle = mod(a + 0.8 + 3.14159265, 6.2831853) - 3.14159265;
  float arcSpan = 1.1 + 0.55 * p_spread;
  float arcTaper = clamp(1.0 - abs(fanAngle) / arcSpan, 0.0, 1.0);
  float noiseEdge = 0.88 + 0.2 * vnoise(vec2(a * 4.5 + PLAY * 9.0, r * 3.0));
  float ringR = p_radius * noiseEdge;
  float w = max(p_width * 0.55 * pow(arcTaper, 0.65), 0.001);
  float dArc = max(abs(r - ringR) - w, dGlass);

  // Secondary trailing froth arc just behind the leading slap crest.
  float dInnerArc = max(abs(r - ringR * 0.68) - w * 0.55, dGlass);
  float dAll = min(dArc, dInnerArc);

  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float keep = step(0.65 * px, p_width * 0.5);
  float softW = max(p_width * 0.9, 0.042);
  float solid = max(fillw(dArc, softW), fillw(dInnerArc, softW)) * step(0.05, arcTaper);
  float haloGlow = EDGE * p_bloom * 0.45 * halo(max(dAll, 0.0), p_width * 1.2 + 0.03) * smoothstep(0.0, 0.25, arcTaper) * fillw(dGlass, 0.04);
  float cover = max(solid, haloGlow) * keep * fillw(dGlass, 0.03);

  float coreBand = 1.0 - smoothstep(0.0, max(w * 0.7, 0.015), abs(r - ringR));
  float foamTex = smoothstep(0.3, 0.8, vnoise(p * 11.0 + PLAY * 13.0));
  vec3 col = mix(c1, c0, clamp(0.35 + 0.5 * foamTex, 0.0, 1.0));
  col = mix(col, c2, coreBand * (0.55 + 0.28 * EDGE));

  float inkD = dAll * max(1.0, 0.12 / max(w, 0.002));
  vec3 outRgb = mix(c0, inked(col, inkD), clamp(solid / max(cover, 0.0001), 0.0, 1.0));
  return vec4(outRgb, cover);
}`,
});
