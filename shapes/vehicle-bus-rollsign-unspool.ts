// Custom shapes for vehicle.bus-rollsign-unspool: a vintage bus destination window housing, an unspooling printed
// cloth destination blind that settles into a catenary sag, and a rotating top wooden roller drum.
import { defineShape } from '../core/define.ts';

const ROUND_BOX_GLSL = `
float bruRoundBox(vec2 p, vec2 b, float r) {
  vec2 k = abs(p) - b + r;
  return length(max(k, 0.0)) + min(max(k.x, k.y), 0.0) - r;
}`;

export const rollsignFrame = defineShape({
  name: 'rollsign-frame',
  about:
    'A bus front destination sign window frame: c0 bevelled outer bezel, c1 deep backlit window recess, ' +
    'and c2 subtle glass reflection strip and top lamp bar.',
  params: {
    /** Outer metal bezel border thickness in vertical uv units. */
    border: 0.10,
    /** 1 for flat themes; 0 for soft themes. */
    solid: 0,
  },
  glsl: `${ROUND_BOX_GLSL}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float asp = max(ASPECT, 0.8);
  vec2 q = vec2(uv.x * asp, uv.y);
  // Generous >= 0.28 quad margin so halos and ink never clip on quad borders.
  vec2 halfBox = vec2(asp - 0.28, 0.72);
  float d = bruRoundBox(q, halfBox, 0.11);
  float body = fill(d);

  float borderW = max(p_border, 0.90 * PIXEL);
  float inside = fillw(d + borderW, 0.28);
  float gradY = smoothstep(-halfBox.y, halfBox.y, q.y);

  // Deep backlit transit sign glass recess in c1 (secondary), with a soft diagonal window reflection in c2 (accent).
  vec3 recess = c1 * mix(0.42, 0.68, gradY);
  float glassDiag = abs((q.x - q.y * 0.65) - halfBox.x * 0.25) - 0.16;
  float glassA = mix(1.0 - smoothstep(0.0, 0.18, max(glassDiag, 0.0)), fillw(glassDiag, 0.25) * 0.35, S);
  recess = mix(recess, mix(c1, c2, 0.45) * 1.15, glassA * 0.24 * inside);

  // Outer machined metallic window bezel in c0 (primary).
  vec3 bezel = c0 * mix(0.78, 1.14, gradY);
  vec3 rgb = mix(bezel, recess, inside);

  // Subtle top interior lamp bar glow in c2 (accent) just under the upper frame lip.
  float dLamp = bruRoundBox(q - vec2(0.0, halfBox.y - borderW - 0.05), vec2(halfBox.x - borderW - 0.14, max(0.032, 0.75 * PIXEL)), 0.015);
  rgb = mix(rgb, c2 * 1.15, fillw(dLamp, 0.25) * 0.75 * inside);

  float haloA = (1.0 - S) * EDGE * 0.30 * halo(max(d, 0.0), 0.15);
  float a = max(body, haloA);
  vec3 outRgb = mix(c0, inked(rgb, d), body);
  return vec4(outRgb, clamp(a, 0.0, 1.0));
}`,
});

export const rollsignCloth = defineShape({
  name: 'rollsign-cloth',
  about:
    'An unspooling printed destination blind cloth whose printed route badge and lettering feed down off the top ' +
    'roller and bow into a catenary sag: c1 woven canvas, c2 route tile and sub-line, c0 headline bars and hem.',
  params: {
    /** Normalized drop progress 0.06..1.0 from top roller down across the window. */
    drop: 1,
    /** Catenary sag depth in vertical uv units when the blind settles after over-turning (0..0.28). */
    sag: 0,
    /** 1 for flat themes; 0 for soft themes. */
    solid: 0,
  },
  glsl: `${ROUND_BOX_GLSL}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float asp = max(ASPECT, 0.8);
  vec2 q = vec2(uv.x * asp, uv.y);
  // Generous >= 0.30 horizontal and >= 0.34 vertical margin so even max catenary sag never touches the quad edge.
  float halfW = asp - 0.30;
  float topY = 0.66;
  float maxSpan = 0.96;
  float dropSpan = max(0.08, maxSpan * clamp(p_drop, 0.06, 1.0));

  // Parabolic catenary cloth sag bows the bottom hem and printed lettering downward in the center.
  float nx = clamp(q.x / max(halfW, 0.1), -1.0, 1.0);
  float sagCurve = clamp(p_sag, 0.0, 0.30) * (1.0 - nx * nx);
  float yFromTop = topY - q.y;
  float vNorm = clamp(yFromTop / max(dropSpan, 0.08), 0.0, 1.0);
  float localSag = sagCurve * vNorm * vNorm;
  float botY = topY - dropSpan - sagCurve;

  // Signed distance to the hanging cloth sheet with curved sagging bottom hem.
  float dx = abs(q.x) - halfW;
  float dy = max(q.y - topY, botY - q.y);
  float dCloth = max(dx, dy);
  float body = fillw(dCloth, 0.30);

  // Print coordinates are anchored to the sliding bottom hem so the route badge & lettering literally feed out
  // from under the wooden top roller as the blind unspools downward!
  float printCenterY = (topY - dropSpan) + maxSpan * 0.48;
  float relY = (q.y + localSag) - printCenterY;

  // Rich woven destination canvas base in c1 (secondary), with subtle linen weave and soft sag crease shadow.
  float weave = 0.94 + 0.06 * sin(q.x * 26.0) * sin((q.y - (topY - dropSpan)) * 28.0) * (1.0 - 0.5 * S);
  float sagShade = 1.0 - 0.26 * clamp(p_sag * 3.5, 0.0, 1.0) * (1.0 - nx * nx) * sin(vNorm * 3.14159);
  vec3 col = c1 * mix(0.58, 0.92, 1.0 - 0.35 * vNorm) * weave * sagShade;

  // Printed border pinstripe near the bottom sliding hem edge in c0 (primary).
  float hemBand = stroke(q.y - (botY + max(0.075, 0.85 * PIXEL)), max(0.032, 0.65 * PIXEL));
  col = mix(col, c0 * 1.14, hemBand * 0.95);

  // Printed route-number badge box on the left side of the blind in c2 (accent), sliding down with the cloth.
  float badgeW = min(0.46, halfW * 0.26);
  float badgeX = -halfW + badgeW + 0.16;
  float dBadge = bruRoundBox(vec2(q.x - badgeX, relY), vec2(badgeW, 0.24), 0.055);
  float badgeA = fillw(dBadge, 0.25);
  // Inner stencil numeral blocks inside the route badge.
  float dNumA = bruRoundBox(vec2(q.x - (badgeX - badgeW * 0.25), relY), vec2(badgeW * 0.18, 0.13), 0.02);
  float dNumB = bruRoundBox(vec2(q.x - (badgeX + badgeW * 0.23), relY), vec2(badgeW * 0.18, 0.13), 0.02);
  vec3 badgeCol = mix(c2 * 1.06, c1 * 0.44, fillw(min(dNumA, dNumB), 0.22) * 0.85);
  col = mix(col, badgeCol, badgeA * 0.96);

  // Bold printed destination lettering rows on the right side of the blind (segmented transit block bars).
  float textLeft = badgeX + badgeW + 0.16;
  float textRight = halfW - 0.16;
  float span = max(0.36, textRight - textLeft);
  float midX = 0.5 * (textLeft + textRight);
  float letterGap = step(0.18, fract((q.x - textLeft) * 3.4));

  // Upper main destination line in bright c0 (primary).
  float dRow1 = bruRoundBox(vec2(q.x - midX, relY - 0.12), vec2(span * 0.48, max(0.082, 0.72 * PIXEL)), 0.028);
  float row1A = fillw(dRow1, 0.25) * mix(0.65 + 0.35 * letterGap, 0.72 + 0.28 * letterGap, S);
  col = mix(col, c0 * 1.18, row1A * 0.95);

  // Lower secondary via-stop line in c2 (accent), slightly shorter.
  float row2W = span * 0.34;
  float dRow2 = bruRoundBox(vec2(q.x - (textLeft + row2W), relY + 0.12), vec2(row2W, max(0.058, 0.62 * PIXEL)), 0.022);
  float row2A = fillw(dRow2, 0.25) * (0.7 + 0.3 * letterGap);
  col = mix(col, c2 * 1.12, row2A * 0.95);

  // Top shadow band cast right under the wooden roller drum.
  float topShadow = 1.0 - smoothstep(0.0, 0.18, yFromTop);
  col *= mix(1.0, 0.54, topShadow);

  float haloA = (1.0 - S) * EDGE * 0.22 * halo(max(dCloth, 0.0), 0.13);
  float a = max(body, haloA);
  vec3 outRgb = mix(c0, inked(col, dCloth), body);
  return vec4(outRgb, clamp(a, 0.0, 1.0));
}`,
});

export const rollsignDrum = defineShape({
  name: 'rollsign-drum',
  about:
    'A rotating cylindrical wooden rollsign drum with wound cloth coils and flanged metal end-caps: ' +
    'c1 dark timber drum with rolling ridge lines, c0 metallic end-flanges, and c2 spindle axles.',
  params: {
    /** Cylindrical radius in vertical uv units (shrinks slightly as the cloth unwinds). */
    radius: 0.46,
    /** Rotation phase in radians (keeps turning for a beat after the cloth finishes unspooling). */
    spin: 0,
    /** 1 for flat themes; 0 for soft themes. */
    solid: 0,
  },
  glsl: `${ROUND_BOX_GLSL}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float asp = max(ASPECT, 1.0);
  vec2 q = vec2(uv.x * asp, uv.y);
  float halfW = asp - 0.30;
  float R = clamp(p_radius, 0.22, 0.62);

  // Main wooden roller drum barrel.
  float barrelW = halfW - 0.22;
  float dBarrel = bruRoundBox(q, vec2(barrelW, R), min(0.08, R * 0.32));

  // Left and right flanged metallic roller end-caps.
  float capW = 0.11;
  float dCapL = bruRoundBox(q - vec2(-barrelW - capW * 0.6, 0.0), vec2(capW, R * 1.18), 0.04);
  float dCapR = bruRoundBox(q - vec2( barrelW + capW * 0.6, 0.0), vec2(capW, R * 1.18), 0.04);
  float dCaps = min(dCapL, dCapR);

  // Protruding spindle pins at the extreme left and right ends.
  float dPinL = bruRoundBox(q - vec2(-barrelW - capW * 1.5, 0.0), vec2(0.09, max(R * 0.34, 0.8 * PIXEL)), 0.02);
  float dPinR = bruRoundBox(q - vec2( barrelW + capW * 1.5, 0.0), vec2(0.09, max(R * 0.34, 0.8 * PIXEL)), 0.02);
  float dPins = min(dPinL, dPinR);

  float dAll = min(min(dBarrel, dCaps), dPins);
  float body = fillw(dAll, 0.35);

  // Cylindrical 3D shading across the rotating drum with clearly visible spinning horizontal ridges.
  float ny = clamp(q.y / max(R, 1e-3), -1.0, 1.0);
  float theta = asin(ny) + p_spin;
  float ridge = 0.5 + 0.5 * cos(theta * 5.0);
  float ridgeShade = mix(0.64 + 0.36 * ridge, 0.68 + 0.32 * step(0.45, ridge), S);
  float cylLight = smoothstep(-0.95, 0.45, ny);
  vec3 woodCol = mix(c1 * 0.50, c1 * 1.08, cylLight) * ridgeShade;
  float gloss = mix(exp(-pow(abs((ny - 0.36) * 3.4), 2.0)), step(0.22, ny) * step(ny, 0.52), S);
  woodCol = mix(woodCol, mix(c1, c0, 0.55) * 1.18, gloss * 0.48);

  vec3 capCol = c0 * mix(0.76, 1.18, cylLight);
  vec3 pinCol = c2 * mix(0.82, 1.18, cylLight);

  vec3 rgb = woodCol;
  rgb = mix(rgb, capCol, fillw(dCaps, 0.3));
  rgb = mix(rgb, pinCol, fillw(dPins, 0.3));

  float haloA = (1.0 - S) * EDGE * 0.26 * halo(max(dAll, 0.0), 0.14);
  float a = max(body, haloA);
  vec3 outRgb = mix(c0, inked(rgb, dAll), body);
  return vec4(outRgb, clamp(a, 0.0, 1.0));
}`,
});
