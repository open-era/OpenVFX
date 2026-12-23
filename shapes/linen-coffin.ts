// Shapes for one effect: a golden casket lying in three-quarter view, a linen sheet that lifts off it,
// and a warm gilded aura that swells as the sheet leaves.
import { defineShape } from '../core/define.ts';

export const goldenCoffin = defineShape({
  name: 'golden-coffin',
  about: 'A gilded casket lying in three-quarter view, with a lid seam, inset panel, two straps, rivets and a lozenge medallion.',
  params: {
    /** Sweeping sheen position along the lid, in uv units (-1.5 off the head .. 1.5 off the foot). */
    shine: -2.2,
    /** Warm light along the lid seam and medallion rim, 0 to 1. */
    reveal: 0,
    /** Gentle breathing of the reveal light, 0 to 1. */
    pulse: 0.5,
  },
  glsl: `vec4 shape(vec2 uv) {
  // Lid (top face): tapered hexagon, widest at the shoulder x = -0.29.
  float tTL = (uv.y - (0.3675 + 0.3016 * uv.x)) / 1.0445;
  float tTR = (uv.y - (0.2345 - 0.1570 * uv.x)) / 1.0123;
  float bTL = (-0.2475 - 0.3016 * uv.x - uv.y) / 1.0445;
  float bTR = (-0.1145 + 0.1570 * uv.x - uv.y) / 1.0123;
  float endL = -0.92 - uv.x;
  float endR = uv.x - 0.92;
  float dTop = max(max(max(tTL, tTR), max(bTL, bTR)), max(endL, endR));

  // Front wall hanging below the lower edge of the lid.
  float yb = uv.x < -0.29 ? (-0.2475 - 0.3016 * uv.x) : (-0.1145 + 0.1570 * uv.x);
  float sl = uv.x < -0.29 ? 1.0445 : 1.0123;
  float dep = 0.20;
  float dWall = max(max((uv.y - yb) / sl, ((yb - dep) - uv.y) / sl), max(endL, endR));
  float dBody = min(dTop, dWall);
  float topMask = smoothstep(-0.014, 0.014, dWall - dTop);

  // Shaded gold: lid lit from the upper left, front wall deep below.
  float lidLight = clamp(0.46 - 0.24 * (uv.x + 0.2) + 1.05 * (uv.y - yb), 0.0, 1.0);
  vec3 lid = mix(c0, c1, smoothstep(0.48, 0.96, lidLight) * 0.9);
  lid = mix(lid, c2, (1.0 - smoothstep(0.0, 0.30, lidLight)) * 0.38);
  float wallLight = clamp((uv.y - (yb - dep)) / dep, 0.0, 1.0);
  vec3 front = mix(c2, c0, 0.18 + 0.82 * smoothstep(0.05, 0.92, wallLight));
  vec3 rgb = mix(front, lid, topMask);

  // Sweeping sheen band across the lid.
  float sw = uv.x * 0.92 + uv.y * 0.38 - p_shine;
  float sheen = exp(-sw * sw * 26.0) * topMask;
  rgb = mix(rgb, c1, clamp(sheen * 0.85, 0.0, 0.85));

  // Bright upper lid rim, inset lid panel line and a soft inner glow.
  float rim = stroke(dTop + 0.026, 0.018) * topMask;
  rgb = mix(rgb, c1, rim * 0.75);
  float dInset = dTop + 0.072;
  float insetLine = stroke(dInset, 0.016) * topMask;
  rgb = mix(rgb, c2, insetLine * 0.85);
  float panel = step(dInset, 0.0) * topMask;
  rgb = mix(rgb, c1, panel * (0.05 + 0.14 * lidLight));

  // Two gold straps wrapping the casket, with rivets on the front wall.
  float strapZone = max(abs(uv.x + 0.52) - 0.050, abs(uv.x - 0.34) - 0.050);
  float strapMask = fillw(strapZone, 0.18) * fillw(dBody, 0.6);
  float strapHi = 0.5 + 0.5 * clamp((uv.y - yb) / 0.34, 0.0, 1.0);
  vec3 strapCol = mix(c2, c0, 0.35 + 0.5 * strapHi);
  rgb = mix(rgb, strapCol, strapMask * 0.8);
  vec2 r1 = vec2(uv.x + 0.52, uv.y - (yb - 0.10));
  vec2 r2 = vec2(uv.x - 0.34, uv.y - (yb - 0.10));
  float riv = min(length(r1), length(r2)) - 0.022;
  rgb = mix(rgb, c1, fillw(riv, 0.09) * fillw(dBody, 0.6));

  // Centre lozenge medallion on the lid.
  vec2 mc = uv - vec2(-0.09, 0.06);
  float med = abs(mc.x) * 0.80 + abs(mc.y) - 0.105;
  float medOuter = fillw(med, 0.18);
  float medInner = fillw(med + 0.040, 0.13);
  rgb = mix(rgb, c2, medOuter * 0.85);
  rgb = mix(rgb, c1, medInner);

  // Lid seam and the warm reveal light waking as the linen leaves.
  float seam = stroke((uv.y - yb) / sl, 0.016) * fillw(max(max(-0.92 - uv.x, uv.x - 0.92), 0.0), 0.3);
  float gg = clamp(p_reveal * (0.7 + 0.3 * p_pulse), 0.0, 1.0);
  rgb = mix(rgb, c2, seam * 0.85 * (1.0 - gg));
  rgb = mix(rgb, c1, (seam * 0.65 + medOuter * 0.4) * gg);

  float a = fillw(dBody, 0.55);
  return vec4(inked(rgb, dBody), a);
}`,
});

export const linenSheet = defineShape({
  name: 'linen-sheet',
  about: 'A sheet of woven linen that lies draped over a casket and lifts free into an undulating floating cloth.',
  params: {
    /** 0 draped over the casket .. 1 fully airborne. */
    lift: 0,
    /** Wave and hem amplitude, in uv units of swell. */
    billow: 0.7,
    /** Wave phase 0..2 (animated over the layer). */
    phase: 0,
    /** Sideways bend / twist of the airy sheet, -1..1. */
    tilt: 0,
    /** Vertical stretch of the sheet: 1 is the standard drop and span. */
    length: 1,
    /** Number of extra fold stripes across the cloth. */
    folds: 3,
  },
  glsl: `vec4 shape(vec2 uv) {
  const float TAU = 6.2831853;
  float x = uv.x;
  float ax = abs(x);
  float lf = clamp(p_lift, 0.0, 1.0);
  float bil = max(p_billow, 0.0);
  float ph = p_phase * TAU;
  float len = clamp(p_length, 0.5, 1.6);

  // Draped state: top edge hugs the casket lid, hem hangs to the ground in front.
  float topD = 0.16 * (0.60 + 0.40 * len) - 0.44 * len * x * x * x * x;
  float botD = (-0.47 - 0.05 * cos(x * 2.6 + 0.6)) * mix(1.0, len, 0.5);

  // Airborne state: an undulating cloth band that twists, flares and droops at the ends.
  float w1 = sin(x * 2.7 + ph) + 0.42 * sin(x * 4.9 - ph * 1.5);
  float w2 = sin(x * 2.1 + ph * 1.2 + 0.7) + 0.35 * sin(x * 4.3 - ph * 0.8);
  float bend = p_tilt * (0.22 * x + 0.08 * (x * x - 0.33));
  float droop = -0.16 * lf * smoothstep(0.50, 0.97, ax) * (0.75 + 0.25 * sin(ph * 0.7 + x * 2.0));
  float flen = mix(1.0, len, 0.75);
  float topA = (0.30 + 0.12 * w1 * bil) * flen + bend + droop * 0.6;
  float botA = (-0.28 - 0.20 * w2 * bil - 0.06 * w1 * bil) * flen + bend + droop;

  // Top edge leaves first; the lower hem trails behind as the cloth peels upward.
  float topE = mix(topD, topA, smoothstep(0.0, 0.62, lf));
  float botE = mix(botD, botA, smoothstep(0.22, 1.0, lf));
  float thick = max(topE - botE, 0.02);

  // Cloth body: inside the band and inside the width, sides pulled slightly in as it curls.
  float sideIn = mix(0.97, 0.93, lf) - 0.025 * lf * sin(uv.y * 3.0 + ph);
  float d = max(max(uv.y - topE, botE - uv.y), ax - sideIn);
  float a = fillw(d, 0.45);

  // Position along the cloth: 0 at the lower hem, 1 at the upper edge.
  float v = clamp((uv.y - botE) / thick, 0.0, 1.0);

  // Fold stripes running along the linen, with a breathing second harmonic.
  float nf = 3.5 + max(p_folds, 0.0);
  float fold = sin(x * nf + 1.5 * v + ph * 0.7 + 0.9 * sin(x * 2.2 + ph * 0.5 + v * 1.2));
  fold = 0.5 + 0.5 * fold;
  fold = clamp(fold + 0.14 * sin(x * (nf * 2.1) - v * 2.6 + ph * 1.3), 0.0, 1.0);

  // Pale body, narrow deeper creases, bright fold crests.
  vec3 rgb = mix(c2, c0, smoothstep(0.03, 0.20, fold));
  rgb = mix(rgb, c1, smoothstep(0.80, 0.97, fold) * 0.9);

  // Draped: the hanging front sits in the lid's shadow; airborne: gentle belly shade.
  float hang = (1.0 - lf) * (1.0 - smoothstep(0.30, 0.60, v));
  float belly = lf * (1.0 - smoothstep(0.0, 0.85, abs(v - 0.5)));
  rgb = mix(rgb, c2, hang * 0.42 + belly * 0.12);

  // Bright folded top rim, woven hem band and a row of stitch dots.
  float topRim = smoothstep(0.90, 0.985, v);
  rgb = mix(rgb, c1, topRim * 0.5);
  float hemBand = 1.0 - smoothstep(0.075, 0.115, v);
  rgb = mix(rgb, c2, hemBand * 0.42);
  float dots = fillw(abs(fract(x * 9.0 + 0.35) - 0.5) * 0.45 - 0.085, 0.10);
  float hemLine = fillw(abs(v - 0.095) - 0.022, 0.08);
  rgb = mix(rgb, c1, dots * hemLine * 0.8);

  // A little inner light once it is airborne.
  rgb = mix(rgb, c1, lf * 0.06);
  return vec4(inked(rgb, d), a);
}`,
});

export const giltAura = defineShape({
  name: 'gilt-aura',
  about: 'A warm gilded aura around the casket: a soft halo with slow rays in soft styles, a fine halo ring with short rays in flat ones.',
  params: {
    /** Brightness and reach of the aura, 0 to 1.6. */
    strength: 0.8,
    /** How far the aura has opened as the linen leaves, 0 to 1. */
    lift: 0,
    /** Phase of the slow rays, 0..2. */
    phase: 0,
    /** Number of rays around the halo. */
    rays: 12,
  },
  glsl: `vec4 shape(vec2 uv) {
  const float TAU = 6.2831853;
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float st = clamp(p_strength, 0.0, 2.0);
  float opened = 0.55 + 0.45 * clamp(p_lift, 0.0, 1.0);
  // Keep the aura above the ground line (uv.y = -0.345 is the casket's base in this quad).
  float floorFade = smoothstep(-0.40, -0.28, uv.y);
  float nRays = max(6.0, floor(p_rays + 0.5));
  float phase = p_phase * TAU;

  // Soft styles: a warm halo with slowly turning spokes of light.
  float glow = pow(clamp(1.0 - r * 0.95, 0.0, 1.0), 2.0);
  float spoke = pow(abs(sin(ang * nRays * 0.5 + phase)), 8.0);
  float rayBand = smoothstep(0.26, 0.55, r) * (1.0 - smoothstep(0.62, 0.95, r));
  float softA = clamp((glow * 0.44 + spoke * rayBand * 0.42) * st * opened, 0.0, 1.0) * floorFade;
  vec3 softRgb = mix(c0, c1, clamp(glow * 0.42 + spoke * rayBand * 0.62, 0.0, 1.0));

  // Flat styles: an opaque fine ring with short rays, clipped at the ground line.
  float ringD = abs(r - 0.72) - 0.028;
  float idx = floor(ang / TAU * nRays + 0.25);
  float alt = fract(idx * 0.5) * 2.0;
  float rLen = 0.72 + mix(0.23, 0.13, alt) * (0.35 + 0.65 * clamp(st / 1.6, 0.0, 1.0));
  float sector = abs(fract(ang / TAU * nRays + 0.25) - 0.5);
  float ad = sector * (TAU / nRays) * max(r, 0.02);
  float rayD = max(max(ad - 0.025, 0.725 - r), r - rLen);
  float ringM = fillw(ringD, 0.20);
  float rayM = fillw(rayD, 0.14);
  float flatM = max(ringM, rayM) * step(-0.36, uv.y);
  vec3 flatRgb = mix(c0, c1, clamp(0.22 + rayM * 0.68, 0.0, 1.0));
  float flatA = flatM * step(0.05, st);

  float isSoft = smoothstep(0.20, 0.35, EDGE);
  float a = mix(flatA, softA, isSoft);
  // A fine line: no ink outline (an outline wider than the line would turn the whole halo dark).
  vec3 rgb = mix(flatRgb, softRgb, isSoft);
  return vec4(rgb, a);
}`,
});
