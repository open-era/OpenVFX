// Shapes for water.boiling-spoon-splash: a deep angled cooking spoon holding churning boiling water,
// and an erupting frothy boiling-water splash crest with scalloped tongues and surface boil blisters.
import { defineShape } from '../core/define.ts';

/**
 * A side-profile cooking spoon tilted slightly to scoop and sling boiling water upward-right.
 * `boil` drives churning meniscus waves & dome blisters above the bowl rim;
 * `fill` scales how high the boiling water surges in the bowl.
 * c0 = spoon body, c1 = churning boiling water in the bowl, c2 = bright rim & highlight sheen.
 */
export const boilingSpoon = defineShape({
  name: 'boiling-spoon',
  about: 'A side-profile cooking spoon with churning boiling water surging above its curved bowl rim.',
  params: { boil: 0.8, fill: 0.85, sheen: 1 },
  thin: '',
  glsl: `float segDist(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
  return length(pa - ba * h);
}
vec4 shape(vec2 uv) {
  vec2 sz = max(SIZE, vec2(0.01));
  vec2 p = uv * sz;
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  // Generous inner margin so ink outlines and neon halos never clip the quad edges.
  float hx = sz.x * 0.78;
  float hy = sz.y * 0.68;

  // Tapered ergonomic spoon handle running from upper-left down into the bowl collar.
  vec2 hA = vec2(-hx * 0.90, hy * 0.42);
  vec2 hB = vec2(-hx * 0.08, -hy * 0.02);
  vec2 hDir = hB - hA;
  float hT = clamp(dot(p - hA, hDir) / max(dot(hDir, hDir), 1e-6), 0.0, 1.0);
  float handleR = mix(hy * 0.16, hy * 0.105, hT);
  float dHandle = segDist(p, hA, hB) - handleR;

  // Deep rounded spoon bowl on the right side, slightly tilted toward the right splashing lip.
  vec2 bowlC = vec2(hx * 0.34, -hy * 0.04);
  vec2 bp = p - bowlC;
  float bowlRx = hx * 0.54;
  float bowlRy = hy * 0.64;
  vec2 bn = vec2(bp.x / max(bowlRx, 1e-4), bp.y / max(bowlRy, 1e-4));
  float dEllip = (length(bn) - 1.0) * min(bowlRx, bowlRy);
  float rimY = -hy * 0.02 + bp.x * 0.09;
  float dBowl = max(dEllip, p.y - rimY);

  // Outer rim lip collar to give the spoon bowl a crisp readable kitchen silhouette.
  vec2 lipL = vec2(bowlC.x - bowlRx * 0.94, rimY - bowlRx * 0.08);
  vec2 lipR = vec2(bowlC.x + bowlRx * 0.96, rimY + bowlRx * 0.08);
  float dRim = segDist(p, lipL, lipR) - hy * 0.085;

  float dSpoon = min(dHandle, min(dBowl, dRim));

  // Churning boiling water crest bubbling above the bowl rim.
  float boilAmt = clamp(p_boil, 0.0, 2.0);
  float fillAmt = clamp(p_fill, 0.0, 1.2);
  float phase = mod(T * 15.0, 62.831853) + SEED * 6.2831853;
  float xFrac = clamp(bp.x / max(bowlRx * 0.92, 1e-4), -1.0, 1.0);
  float env = max(0.0, 1.0 - xFrac * xFrac);
  float wave1 = sin(xFrac * 5.2 + phase) * 0.5 + 0.5;
  float wave2 = sin(xFrac * 9.6 - phase * 1.35 + 1.4) * 0.5 + 0.5;
  float domeH = hy * (0.18 + 0.28 * boilAmt * (0.45 + 0.55 * wave1) + 0.12 * boilAmt * wave2) * env * fillAmt;
  float topWaterY = rimY + domeH;
  float dWater = max(abs(bp.x) - bowlRx * 0.92, max(p.y - topWaterY, rimY - hy * 0.14 - p.y));

  // Two surging boil blisters popping on the surface of the spoon water.
  vec2 b1C = vec2(bowlC.x - bowlRx * 0.24, rimY + hy * (0.18 + 0.16 * sin(phase * 0.9)) * fillAmt);
  vec2 b2C = vec2(bowlC.x + bowlRx * 0.28, rimY + hy * (0.20 + 0.16 * cos(phase * 1.15)) * fillAmt);
  float b1R = hy * (0.13 + 0.09 * boilAmt) * fillAmt;
  float b2R = hy * (0.15 + 0.09 * boilAmt) * fillAmt;
  float dBlisters = min(length(p - b1C) - b1R, length(p - b2C) - b2R);
  float dWaterAll = min(dWater, dBlisters);
  float hasWater = step(0.04, fillAmt);
  float dAll = mix(dSpoon, min(dSpoon, dWaterAll), hasWater);

  float dNorm = dAll / sz.y;
  float bodyA = fill(dNorm);

  // Shaded spoon surface using pure role colours (no fixed tones, so recolours stay clean).
  float bellyShade = clamp(0.72 + 0.28 * (p.y / max(hy, 1e-4)), 0.58, 1.0);
  vec3 spoonCol = c0 * bellyShade;
  float sheenAmt = clamp(p_sheen, 0.0, 1.6);
  // Crisp highlight along the upper handle edge and curved lower bowl belly.
  float hSpec = smoothstep(handleR * 0.85, 0.0, abs(segDist(p, hA + vec2(0.0, handleR * 0.35), hB + vec2(0.0, handleR * 0.32))));
  float bSpec = (1.0 - smoothstep(0.0, 0.34, abs(length(bn - vec2(-0.14, -0.34)) - 0.34))) * step(0.0, -bp.y);
  spoonCol = mix(spoonCol, c2, clamp(max(hSpec * 0.62, bSpec * 0.72) * sheenAmt, 0.0, 0.90));

  // Churning boiling water inside the spoon: main body c1 with frothy hot highlight c2 at crest.
  float waterMask = hasWater * fill(dWaterAll / sz.y) * step(dWaterAll, dSpoon + 0.015 * sz.y);
  float froth = smoothstep(hy * 0.22, 0.0, abs(p.y - topWaterY));
  float blisterRim = smoothstep(hy * 0.08, 0.0, abs(dBlisters));
  vec3 waterCol = mix(c1, c2, clamp(froth * 0.55 + blisterRim * 0.52, 0.0, 0.92));

  vec3 col = mix(spoonCol, waterCol, waterMask);

  // Crisp bright rim seam separating spoon lip and boiling water.
  float seam = fill((abs(p.y - rimY) - max(0.016, 0.55 * px * sz.y)) / sz.y) * step(abs(bp.x), bowlRx * 0.94);
  col = mix(col, c2, seam * 0.62);

  vec3 rgb = inked(col, dNorm);
  float glowA = EDGE * 0.24 * halo(max(dNorm, 0.0), 0.15);
  float a = max(bodyA, glowA);
  vec3 outRgb = mix(mix(c0, c1, 0.5), rgb, bodyA / max(a, 1e-4));
  return vec4(outRgb, a);
}`,
});

/**
 * An asymmetric frothy boiling-water splash crown erupting upward and slightly rightward out of a spoon bowl.
 * `rise` (0..1) drives vertical eruption height; `spread` widens the fan; `boil` agitates the scalloped tongues;
 * `tear` (0..1) breaks the upper crest into detached droplets as it peaks; `bloom` enables soft glow on soft themes.
 * c0 = main water sheet, c1 = hot frothy crest & boil-bubble highlights, c2 = shaded deep water underside.
 */
export const boilSplashCrown = defineShape({
  name: 'boil-splash-crown',
  about: 'An erupting asymmetric crown of boiling water with frothy scalloped tongues and bubble cutouts.',
  params: { rise: 0.8, spread: 0.8, boil: 1.0, tear: 0.2, bloom: 1 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float rAmt = clamp(p_rise, 0.0, 1.05);
  float live = step(0.04, rAmt);
  float sp = clamp(p_spread, 0.4, 1.35);
  float boilAmt = clamp(p_boil, 0.2, 2.0);
  float tearAmt = clamp(p_tear, 0.0, 1.0);

  // Base sits at uv.y = -0.74, erupting upward and fanning slightly toward +x (matching the tilted spoon).
  float baseY = -0.74;
  float maxH = 1.40 * rAmt;
  float relY = uv.y - baseY;
  float yFrac = clamp(relY / max(maxH, 0.06), 0.0, 1.4);

  // Slight rightward sling lean as the splash leaps over the spoon lip.
  float leanX = 0.16 * yFrac * (0.7 + 0.3 * sp);
  float x = uv.x - leanX;

  // Flaring fan width from spoon bowl width at the base to wide scalloped crest at the top.
  float halfW = mix(0.24, 0.66 * sp, pow(clamp(yFrac, 0.0, 1.0), 0.72));
  float xNorm = x / max(halfW, 0.05);

  // Churning scalloped splash cusps along the crest.
  float ph = mod(T * 13.0, 62.831853) + SEED * 6.2831853;
  float cusp1 = 0.5 + 0.5 * cos(xNorm * 10.5 + sin(ph * 0.4) * 1.4);
  float cusp2 = 0.5 + 0.5 * sin(xNorm * 17.0 - ph * 0.75);
  float domeArch = max(0.0, 1.0 - 0.52 * xNorm * xNorm);
  float topEdge = maxH * domeArch * (0.64 + 0.24 * pow(cusp1, 1.4) + 0.14 * boilAmt * 0.6 * cusp2);

  // Side walls and curved bottom lip matching the spoon rim.
  float dSide = abs(x) - halfW;
  float botCurve = -0.10 * (1.0 - min(1.0, xNorm * xNorm));
  float dBot = botCurve - relY;
  float dTop = relY - topEdge;

  // Base crown distance: smooth rounded liquid sheet.
  float dSheet = max(max(dSide, dBot), dTop);

  // As tear rises, upper spray notches carve into the crest so it breaks up organically instead of fading flat.
  float notchMask = smoothstep(0.35, 0.92, yFrac);
  float notch = (0.5 + 0.5 * sin(xNorm * 14.0 + SEED * 12.0 + 1.2)) * notchMask * tearAmt * 0.28;
  float d = dSheet + notch;

  // Boil-bubble froth pockets inside the churning sheet.
  float bCellX = fract((xNorm * 2.4 + 2.5) + 0.12 * sin(ph * 0.5));
  float bCellY = fract(yFrac * 2.6 - ph * 0.06);
  float bDist = length(vec2(bCellX - 0.5, bCellY - 0.5));
  float bubbleRing = (1.0 - smoothstep(0.16, 0.30, bDist)) * smoothstep(0.08, 0.18, bDist) * smoothstep(0.10, 0.35, yFrac);

  float bodyA = fill(d) * live;

  // Rich three-role liquid shading: deeper c2 at the lower core, bright c0 across the sheet, hot frothy c1 at the crest & bubbles.
  vec3 col = mix(c2, c0, smoothstep(0.0, 0.58, yFrac));
  float crestFroth = (1.0 - smoothstep(0.0, 0.20, abs(dTop))) + smoothstep(0.55, 0.95, yFrac) * 0.45;
  col = mix(col, c1, clamp(crestFroth * 0.65 + bubbleRing * 0.72, 0.0, 0.95));

  vec3 rgb = inked(col, d);
  float glowA = EDGE * 0.38 * p_bloom * halo(max(d, 0.0), 0.16) * live;
  float a = max(bodyA, glowA);
  vec3 outRgb = mix(mix(c0, c1, 0.45), rgb, bodyA / max(a, 1e-4));
  return vec4(outRgb, a);
}`,
});
