// Shapes for ambient.blocky-hill-mist: a stepped voxel blocky hill emerging out of billowing valley mist clouds.
// Both shapes render in a landscape quad (uv in -1..1, y up), leaving sky clear above the silhouette.
import { defineShape } from '../core/define.ts';

const COMMON = `float cel() {
  return 1.0 - smoothstep(0.1, 0.4, EDGE);
}
float sdBox(vec2 p, vec2 c, vec2 b) {
  vec2 q = abs(p - c) - b;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
}
float sdOval(vec2 p, vec2 c, vec2 r) {
  vec2 q = (p - c) / max(r, vec2(0.001));
  return (length(q) - 1.0) * min(r.x, r.y);
}
`;

/**
 * A stepped blocky voxel hill built as the exact SDF union of up to 8 axis-aligned terraced block tiers.
 * c0: lit main voxel faces, c1: shaded voxel faces and deeper rock strata, c2: exposed horizontal terrace top caps.
 */
export const blockyHill = defineShape({
  name: 'blocky-hill',
  about:
    'A terraced blocky voxel hill emerging from a clipped mist floor. c0 lit block faces, c1 shaded faces and lower strata, c2 horizontal terrace top caps. `steps` (3..8) sets tier count, `emerge` (0..1.35) lifts the hill from below the floor, `shoulder` (0 for main hill, 1 for distant offset knoll), `mistVeil` softens the foot into mist.',
  params: { steps: 6, emerge: 1, shoulder: 0, mistVeil: 0.35 },
  glsl: `${COMMON}
vec4 shape(vec2 uv) {
  float c = cel();
  float n = clamp(floor(p_steps + 0.5), 3.0, 8.0);
  float baseY = -0.50;
  float totalH = mix(1.34, 1.02, p_shoulder) * clamp(p_emerge, 0.0, 1.35);
  if (totalH <= 0.04) return vec4(c0, 0.0);

  float stepH = totalH / n;
  float sdSeed = fract(PLAY * 7.13 + p_shoulder * 0.41);
  // Distinct asymmetric summit offset so main hill and distant blocky shoulder frame a rich voxel skyline.
  float peakBias = p_shoulder > 0.5
    ? mix(0.24, 0.40, sdSeed)
    : mix(-0.22, 0.06, sdSeed);
  float maxW = mix(0.78, 0.54, p_shoulder);

  float d = 10.0;
  float surfaceY = -2.0;

  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float on = step(fi + 0.5, n);
    float t = n > 1.5 ? fi / (n - 1.0) : 1.0;
    float hRandL = hash21(vec2(fi + 1.3, floor(PLAY * 31.0) + p_shoulder * 5.0));
    float hRandR = hash21(vec2(fi + 9.7, floor(PLAY * 31.0) + p_shoulder * 5.0));

    // Pronounced blocky mesa / terraced hill taper with a chunky lower terrace shoulder.
    float halfW = maxW * mix(1.0, 0.24, pow(t, 0.88));
    float jogL = (hRandL - 0.5) * 0.14 * (1.0 - 0.35 * t);
    float jogR = (hRandR - 0.5) * 0.14 * (1.0 - 0.35 * t);
    float flank = (1.0 - smoothstep(0.18, 0.65, t)) * 0.16 * (p_shoulder > 0.5 ? -1.0 : 1.0);
    float cx = peakBias * pow(t, 0.72) + flank + (jogR - jogL) * 0.45;
    float leftX = clamp(cx - halfW + jogL * 0.35, -0.84, 0.66);
    float rightX = clamp(cx + halfW + jogR * 0.35, leftX + 0.18, 0.84);

    float topY = min(0.86, baseY + (fi + 1.0) * stepH);
    float boxCy = 0.5 * (baseY + topY);
    float boxHy = max(0.005, 0.5 * (topY - baseY));
    float boxCx = 0.5 * (leftX + rightX);
    float boxHx = 0.5 * (rightX - leftX);

    float di = sdBox(uv, vec2(boxCx, boxCy), vec2(boxHx, boxHy));
    d = min(d, mix(10.0, di, on));

    if (on > 0.5 && uv.x >= leftX && uv.x <= rightX && uv.y <= topY) {
      if (topY > surfaceY) {
        surfaceY = topY;
      }
    }
  }

  // Clip cleanly at the valley mist floor so the hill rises seamlessly out of the clouds.
  d = max(d, baseY - uv.y);

  // Voxel block grid in aspect-corrected square cells rising with the hill.
  float bSize = max(0.11, stepH * 0.94);
  float gx = (uv.x * ASPECT) / bSize;
  float gy = (uv.y - (baseY + totalH)) / bSize;
  vec2 cell = floor(vec2(gx, gy));
  vec2 f = fract(vec2(gx, gy));
  float blkHash = hash21(mod(cell, 32.0) + vec2(floor(PLAY * 19.0), p_shoulder * 7.0));

  // Bold horizontal top-cap slab on every exposed terrace ledge (in c2 = accent).
  float depthFromTop = max(0.0, surfaceY - uv.y);
  float capThick = clamp(stepH * 0.38, 0.055, 0.145);
  float capMask = mix(
    1.0 - smoothstep(capThick * 0.75, capThick * 1.12, depthFromTop),
    step(depthFromTop, capThick),
    c
  );

  // Quantized per-column directional shading + per-cube tonal variation between c0 (lit faces) and c1 (shaded faces).
  float colX = (cell.x + 0.5) * bSize / max(ASPECT, 0.25);
  float sideShade = smoothstep(-0.24, 0.36, colX - peakBias * 0.55);
  float heightShade = 1.0 - clamp((uv.y - baseY) / max(totalH, 0.1), 0.0, 1.0);
  float faceMix = clamp(sideShade * 0.60 + heightShade * 0.26 + (blkHash - 0.5) * 0.34, 0.0, 1.0);
  faceMix = mix(faceMix, step(0.46, faceMix), c);
  vec3 blockCol = mix(c0, c1, faceMix);

  // Crisp voxel block seams and top-left lit bevels for unmistakable cubic block readability.
  float seamW = max(0.085, PIXEL * 1.15 / max(bSize, 0.08));
  float darkSeam = max(step(1.0 - seamW, f.x), step(f.y, seamW));
  float litEdge = max(step(f.x, seamW * 0.85), step(1.0 - seamW * 0.85, f.y));
  blockCol = mix(blockCol, c1 * 0.70, darkSeam * mix(0.50, 0.42, c));
  blockCol = mix(blockCol, mix(c0, c2, 0.40) * 1.16, litEdge * mix(0.30, 0.22, c));

  // Cap ledge colouring: vivid c2 top terrace slab with a crisp shadow lip right beneath it.
  float capLip = (1.0 - capMask) * (1.0 - smoothstep(capThick, capThick * 1.6, depthFromTop));
  blockCol = mix(blockCol, c1 * 0.66, capLip * mix(0.46, 0.34, c));
  vec3 capCol = mix(c2, mix(c2, c0, 0.22), sideShade * 0.38);
  vec3 rgb = mix(blockCol, capCol, capMask);

  // Soft atmospheric mist hug near the base on soft themes only.
  float footVeil = (1.0 - smoothstep(baseY, baseY + 0.34 * max(p_mistVeil, 0.1), uv.y)) * p_mistVeil * (1.0 - c);
  rgb = mix(rgb, mix(c2, c0, 0.45), footVeil * 0.28);

  rgb = inked(rgb, d);
  float a = fillw(d, 0.05);
  float sideWin = mix(1.0 - smoothstep(0.86, 0.98, abs(uv.x)), step(abs(uv.x), 0.96), c);
  return vec4(rgb, a * sideWin);
}
`,
});

/**
 * Rolling billowing valley mist cloud bank built from overlapping smooth cloud lobes with a flat-tucked cloud base.
 * c0: main mist body, c1: bright sunlit upper cloud crest, c2: deeper shadowed cloud underside.
 */
export const mistBank = defineShape({
  name: 'mist-bank',
  about:
    'Billowing valley mist cloud lobes across the quad: c0 mist body, c1 bright upper crest, c2 deeper underside. `level` (-0.8..0.8) sets bank height, `part` (0..1) pushes and dips the center around the emerging hill, `density` scales puff size, `drift` scrolls lobes across, `rise` (0..1) swells and clears the mist, `front` (0 back, 1 front).',
  params: { level: -0.15, part: 0.4, density: 1, drift: 0.8, rise: 1, front: 1 },
  glsl: `${COMMON}
vec4 shape(vec2 uv) {
  float c = cel();
  float rise = smoothstep(0.0, 1.0, clamp(p_rise, 0.0, 1.0));
  if (rise <= 0.06) return vec4(c0, 0.0);

  float dens = clamp(p_density, 0.35, 1.75);
  float baseY = mix(-0.58, -0.62, p_front);
  float ph = PLAY * 13.7 + p_front * 5.3;

  // Union of 8 overlapping rounded mist cloud lobes rolling smoothly across the valley floor, kept cleanly inside the quad.
  float d = 10.0;
  float crestRef = baseY;
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float slot = (fi + 0.5) / 8.0;
    float phase = fract(slot + T * p_drift * mix(0.055, 0.095, p_front) + PLAY * 0.29);
    float edgeEnv = pow(sin(phase * 3.14159265), 0.52);

    float cx = mix(-0.62, 0.62, phase);
    // Foreground mist visibly parts outward and dips slightly where the blocky hill breaks through center.
    float centerBell = exp(-cx * cx * 3.6);
    float pushOut = p_front * p_part * 0.11 * sign(cx + 0.001) * centerBell;
    cx = clamp(cx + pushOut, -0.66, 0.66);

    float hVar = hash21(vec2(fi * 3.1 + p_front * 7.0, floor(PLAY * 23.0)));
    float sway = sin(T * (0.9 + 0.3 * hVar) + fi * 2.1 + ph) * 0.026;
    float flankLift = p_front * p_part * (0.09 * smoothstep(0.22, 0.64, abs(cx)) - 0.13 * centerBell);

    float rx = mix(0.21, 0.29, hVar) * (0.80 + 0.18 * dens) * edgeEnv * rise;
    float ry = mix(0.17, 0.26, 1.0 - hVar) * (0.80 + 0.18 * dens) * edgeEnv * rise;
    float cy = mix(baseY, p_level + flankLift + sway + (hVar - 0.45) * 0.08, rise);

    float di = sdOval(uv, vec2(cx, cy), vec2(max(rx, 0.005), max(ry, 0.005)));
    d = min(d, di);
    crestRef = max(crestRef, cy + ry);
  }

  // Tuck the underside smoothly along baseY with a gentle rounded contour (no saucer sticking out underneath!).
  float floorCurve = baseY - 0.03 * max(0.0, 1.0 - uv.x * uv.x * 1.4) * rise;
  d = max(d, floorCurve - uv.y);

  // Soft fbm-like edge perturbation on soft themes so neon mist feels truly volumetric and airy.
  float scroll = T * p_drift * mix(0.5, 0.85, p_front);
  float nVal = vnoise(vec2(mod(uv.x * ASPECT * 2.1 - scroll + ph, 48.0), mod(uv.y * 2.6 + 2.4, 48.0)));
  float nFine = vnoise(vec2(mod(uv.x * ASPECT * 4.4 - scroll * 1.4 + ph, 48.0), mod(uv.y * 4.8 + 7.1, 48.0)));
  float cloudTex = nVal * 0.65 + nFine * 0.35;

  float dSoft = d - (cloudTex - 0.48) * 0.11 * (1.0 - c);
  float dUse = mix(dSoft, d, c);

  // Height shading across the cloud bank: bright c1 sunlit top crest, c0 mid mist, c2 deep cloud underside.
  float hNorm = clamp((uv.y - baseY) / max(0.22, crestRef - baseY), 0.0, 1.0);
  float topGlow = clamp(hNorm + (cloudTex - 0.5) * 0.24 * (1.0 - c), 0.0, 1.0);
  float crestBand = mix(smoothstep(0.45, 0.90, topGlow), step(0.56, topGlow), c);
  float bellyBand = mix(1.0 - smoothstep(0.06, 0.46, topGlow), 1.0 - step(0.28, topGlow), c);

  vec3 col = mix(c0, c2, bellyBand * 0.68);
  col = mix(col, c1, crestBand * mix(0.78, 0.84, c));
  col = inked(col, dUse);

  // Clean quad-border margin so neither soft glow nor billows ever clip against the quad boundary.
  float quadWin = (1.0 - smoothstep(0.76, 0.95, abs(uv.x))) * (1.0 - smoothstep(0.76, 0.95, abs(uv.y)));
  float softAlpha = (1.0 - smoothstep(-0.11, 0.11, dSoft)) * quadWin * mix(0.76, 1.04, cloudTex) * clamp(0.62 + 0.28 * dens, 0.46, 0.95);
  float flatAlpha = fillw(d, 0.05) * step(abs(uv.x), 0.92) * step(abs(uv.y), 0.92);
  float a = mix(clamp(softAlpha, 0.0, 0.95), flatAlpha, c);

  return vec4(col, a);
}
`,
});
