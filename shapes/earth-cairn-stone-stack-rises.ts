// Custom shapes for earth.cairn-stone-stack-rises (Shore Pebble Sort Tide):
// sleek tapered beach swash sheet, scalloped shoreline foam crest, size-sorted rolling river pebbles
// with crisp wet-top rim catch-light, and water-film specular glints.
import { defineShape } from '../core/define.ts';

/**
 * Tapered coastal tidal swash apron sliding down and back up a gently sloping shingle beach.
 * Anchored directly behind the leading scalloped wave lip so it never detaches or reads as a block.
 * c0: glistening tidal water sheet, c1: inner surf foam lacing, c2: crisp shoreline specular lip.
 */
export const shoreTideWash = defineShape({
  name: 'earth-cairn-tide-wash',
  about: 'Tapered coastal tidal swash sheet trailing behind the scalloped shoreline edge.',
  params: { waveY: 0.0, sheetDepth: 0.34, foamW: 0.12, sheen: 0.78, vis: 1.0, phase: 0.0 },
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float vis = clamp(p_vis, 0.0, 1.0);
  // Gently sloping beach frame: high on upper-left, sloping down-right toward the sea.
  float uAlong = 0.987 * uv.x - 0.159 * uv.y;
  float vSlope = 0.159 * uv.x + 0.987 * uv.y;

  // Natural arched & scalloped coastal swash contour along the leading edge.
  float span = max(0.001, 0.88 * clamp(vis * 1.15, 0.0, 1.0));
  float xNorm = clamp(abs(uAlong) / span, 0.0, 1.4);
  float arch = -0.15 * uAlong * uAlong;
  float scallop = 0.044 * sin(uAlong * 6.8 + p_phase * 2.2)
                + 0.022 * sin(uAlong * 13.2 - p_phase * 3.1)
                + arch;
  float topY = p_waveY + scallop;

  // Tapered crescent swash thickness: deepest in the middle, sweeping smoothly to slender tips at both flanks.
  float flankTaper = clamp(1.0 - pow(min(xNorm, 1.0), 2.15), 0.0, 1.0);
  float localDepth = p_sheetDepth * vis * (0.14 + 0.86 * flankTaper);
  float halfH = localDepth * 0.5;
  float midY = topY - halfH;

  // Smooth signed distance to the tapered crescent swash band.
  float dVert = abs(vSlope - midY) - halfH;
  float dEnds = (abs(uAlong) - span * 0.94);
  float sd = max(dVert, dEnds * 0.85);
  // Soft corner rounding where the flanks meet the vertical band.
  float rRound = min(0.06, halfH * 0.75);
  vec2 k = max(vec2(dVert + rRound, dEnds + rRound), vec2(0.0));
  sd = min(max(dVert, dEnds), 0.0) + length(k) - rRound;

  float on = step(max(0.014, 1.4 * px), halfH) * step(abs(uAlong), span * 1.02);
  float inside = fill(sd) * on;

  // Distance seaward from the scalloped leading edge.
  float dEdge = max(topY - vSlope, 0.0);
  float foamBand = clamp(p_foamW * vis, 0.028, max(0.036, localDepth * 0.6));
  float ripple = 0.5 + 0.5 * sin(uAlong * 15.0 + dEdge * 25.0 - p_phase * 4.5);
  float laceMask = smoothstep(foamBand * 1.12, foamBand * 0.18, dEdge + (ripple - 0.5) * 0.034);
  float secondBand = (1.0 - smoothstep(0.01, 0.046, abs(dEdge - foamBand * 1.65 - 0.022 * sin(uAlong * 11.0 + p_phase * 2.4))));
  float sheenRim = (1.0 - smoothstep(0.0, 0.038, abs(dEdge - 0.018))) * clamp(p_sheen, 0.25, 1.5);

  vec3 col;
  float a;
  if (EDGE <= 0.2) {
    float flatLace = step(0.45, max(laceMask, secondBand * 0.82));
    col = mix(c0, c1, flatLace);
    col = mix(col, c2, step(0.56, sheenRim));
    float inkD = sd * max(1.0, 0.11 / max(halfH, 1e-4));
    col = inked(col, inkD);
    a = inside;
  } else {
    // Seaward trailing edge melts smoothly into the shingle shore with zero boxy border.
    float shoreFade = pow(clamp(1.0 - dEdge / max(localDepth, 0.01), 0.0, 1.0), 1.35);
    float sideFade = smoothstep(span * 0.98, span * 0.56, abs(uAlong));
    col = mix(c0, c1, clamp(laceMask * 0.85 + secondBand * 0.55, 0.0, 1.0));
    col = mix(col, c2, clamp(sheenRim * 0.72, 0.0, 0.92));
    // Soft luminous rim strictly hugging the leading edge (abs distance so nothing leaks below the sheet!).
    float topGlow = halo(abs(vSlope - topY), 0.052) * sideFade * on * 0.42 * vis;
    a = clamp(inside * (0.16 + 0.76 * shoreFade + 0.16 * laceMask) * sideFade + topGlow, 0.0, 1.0);
  }
  return vec4(col, a);
}`,
});

/**
 * Crisp scalloped shoreline foam crest locked to the leading wave edge.
 * c0: main scalloped surf foam crest, c1: trailing shallow surf wash, c2: bright foam lip.
 */
export const tideFoamCrest = defineShape({
  name: 'earth-cairn-foam-crest',
  about: 'Scalloped shoreline foam arc riding the retreating and returning tidal wave lip.',
  params: { waveY: 0.0, foamW: 0.088, vis: 1.0, phase: 0.0, surge: 0.0 },
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float vis = clamp(p_vis, 0.0, 1.0);
  float uAlong = 0.987 * uv.x - 0.159 * uv.y;
  float vSlope = 0.159 * uv.x + 0.987 * uv.y;

  float arch = -0.15 * uAlong * uAlong;
  float scallop = 0.044 * sin(uAlong * 6.8 + p_phase * 2.2)
                + 0.022 * sin(uAlong * 13.2 - p_phase * 3.1)
                + arch;
  float edgeY = p_waveY + scallop;

  float span = max(0.001, 0.82 * clamp(vis * 1.12, 0.0, 1.0));
  float taper = clamp(1.0 - pow(min(abs(uAlong) / span, 1.0), 2.3), 0.0, 1.0);
  float bubble = 0.86 + 0.14 * sin(uAlong * 19.0 - p_phase * 4.2);
  float hwEnv = p_foamW * 0.5 * vis * (1.0 + 0.24 * p_surge);
  float hw = hwEnv * taper * bubble;
  float drawnHw = max(hw, 0.72 * PIXEL);

  float sd = abs(vSlope - (edgeY - hw * 0.52)) - drawnHw;
  float capMask = smoothstep(span + 0.02, span - 0.06, abs(uAlong));
  float on = step(max(0.008, 1.1 * px), hwEnv * (0.25 + 0.75 * taper)) * step(0.05, capMask);

  // Secondary thinner trailing lacy surf thread just seaward of the main crest.
  float trailY = edgeY - p_foamW * 1.32 * vis - 0.018 * sin(uAlong * 13.5 + p_phase * 3.0);
  float hw2 = hw * 0.44;
  float sd2 = abs(vSlope - trailY) - max(hw2, 0.72 * PIXEL);
  float on2 = step(max(0.007, 1.1 * px), hwEnv * 0.44 * (0.25 + 0.75 * taper)) * step(0.18, capMask);

  float coreBand = smoothstep(drawnHw * 0.85, 0.0, abs(vSlope - (edgeY + hw * 0.12)));
  vec3 col;
  float a;
  if (EDGE <= 0.2) {
    float cov1 = fill(sd) * on;
    float cov2 = fill(sd2) * on2;
    float isTrail = cov2 * (1.0 - cov1);
    col = mix(c0, c1, isTrail);
    col = mix(col, c2, step(0.58, coreBand) * cov1);
    float dMin = mix(sd2, sd, step(0.5, cov1));
    float wRef = mix(hw2, hw, step(0.5, cov1));
    col = inked(col, dMin * max(1.0, 0.12 / max(wRef, 1e-4)));
    a = max(cov1, cov2);
  } else {
    float cov1 = fill(sd) * on;
    float cov2 = fill(sd2) * on2 * 0.68;
    float glow1 = halo(max(sd, 0.0), 0.05) * on * 0.62;
    float glow2 = halo(max(sd2, 0.0), 0.034) * on2 * 0.34;
    float cov = max(cov1, cov2);
    float g = max(glow1, glow2);
    col = mix(c1, c0, clamp(cov1 + glow1 * 0.6, 0.0, 1.0));
    col = mix(col, c2, clamp(coreBand * (0.72 + 0.22 * p_surge), 0.0, 0.94) * max(cov1, glow1 * 0.45));
    a = clamp(max(cov, g), 0.0, 1.0);
  }
  return vec4(col, a);
}`,
});

/**
 * Wet river pebbles rolling down a sloping beach and sorting into 3 rough size-sorted cairn piles.
 * Each wet stone catches a crisp luminous thin rim of light along its top before the next wave covers it.
 * c0: shadowed wet riverstone belly, c1: lit wet upper stone glaze, c2: crisp wet-top rim light.
 */
export const cairnPebblePiles = defineShape({
  name: 'earth-cairn-pebble-piles',
  about: 'Three rough size-sorted cairn piles of rolling river pebbles with luminous wet-top rim light.',
  params: { sortT: 0.6, count: 7.0, sheen: 0.78, coverY: -0.9, sweep: 0.5, vis: 1.0 },
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float vis = clamp(p_vis, 0.0, 1.0);
  float uAlong = 0.987 * uv.x - 0.159 * uv.y;
  float vSlope = 0.159 * uv.x + 0.987 * uv.y;

  float sweepX = p_sweep * 1.5 - 0.75;

  vec3 outCol = c0;
  float outA = 0.0;
  float softGlow = 0.0;
  vec3 glowCol = c2;

  // 8 smooth water-worn river pebbles ordered bottom-to-top across 3 rough size-sorted piles.
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float enabled = step(fi + 0.5, p_count);

    vec2 target = vec2(0.01, -0.10);
    vec2 rad = vec2(0.285, 0.132);
    float tilt = -0.025;
    vec2 startShift = vec2(-0.24, 0.36);
    float rollDir = -1.0;
    float toneShift = 0.04;

    if (i == 1) {
      target = vec2(-0.52, -0.07);
      rad = vec2(0.235, 0.122);
      tilt = 0.07;
      startShift = vec2(-0.18, 0.36);
      rollDir = -1.0;
      toneShift = -0.02;
    } else if (i == 2) {
      target = vec2(0.0, 0.085);
      rad = vec2(0.218, 0.108);
      tilt = 0.045;
      startShift = vec2(-0.28, 0.40);
      rollDir = -1.0;
      toneShift = 0.12;
    } else if (i == 3) {
      target = vec2(0.015, 0.232);
      rad = vec2(0.162, 0.088);
      tilt = -0.055;
      startShift = vec2(-0.22, 0.42);
      rollDir = 1.0;
      toneShift = 0.18;
    } else if (i == 4) {
      target = vec2(0.51, -0.085);
      rad = vec2(0.19, 0.102);
      tilt = -0.065;
      startShift = vec2(-0.26, 0.38);
      rollDir = -1.0;
      toneShift = 0.10;
    } else if (i == 5) {
      target = vec2(-0.50, 0.092);
      rad = vec2(0.168, 0.092);
      tilt = -0.08;
      startShift = vec2(-0.16, 0.40);
      rollDir = 1.0;
      toneShift = 0.16;
    } else if (i == 6) {
      target = vec2(0.01, 0.352);
      rad = vec2(0.112, 0.068);
      tilt = 0.04;
      startShift = vec2(-0.20, 0.44);
      rollDir = -1.0;
      toneShift = 0.24;
    } else if (i == 7) {
      target = vec2(0.495, 0.055);
      rad = vec2(0.13, 0.075);
      tilt = 0.08;
      startShift = vec2(-0.22, 0.42);
      rollDir = 1.0;
      toneShift = 0.22;
    }

    float stagger = fi * 0.046;
    float loc = clamp((p_sortT - stagger) / 0.55, 0.0, 1.0);
    float ease = 1.0 - pow(max(1.0 - loc, 0.0), 3.0);
    float bounce = sin(loc * 3.1415926) * (1.0 - ease) * 0.11;
    vec2 pos = target + startShift * (1.0 - ease) + vec2(0.0, bounce);

    float ang = tilt + (1.0 - ease) * 1.85 * rollDir;
    float ca = cos(ang);
    float sa = sin(ang);

    float appear = smoothstep(0.0, 0.2, loc);
    // Stones stay intact until the advancing wave lip actually reaches & covers them (no mid-air floaters).
    float waveLocal = p_coverY - 0.15 * pos.x * pos.x;
    float underWave = smoothstep(-0.04, 0.10, (pos.y + rad.y * 0.45) - waveLocal);
    float pScale = enabled * vis * appear * underWave;
    float stoneOn = step(0.16, pScale) * step(max(0.01, 1.3 * px), rad.y * pScale);

    vec2 d = vec2(uAlong, vSlope) - pos;
    vec2 lp = vec2(ca * d.x + sa * d.y, -sa * d.x + ca * d.y);
    vec2 sRad = max(rad * pScale, vec2(0.008));

    // Smooth water-worn river pebble: gently domed top, flatter seating base.
    vec2 n = lp / sRad;
    n.y += 0.095 * (n.x * n.x - 0.32);
    float sd = (length(n) - 1.0) * min(sRad.x, sRad.y);

    float cov = fill(sd) * stoneOn;

    // Crisp luminous thin wet-top rim light hugging strictly the upper dome edge of every pebble.
    float sheenOn = smoothstep(0.18, 0.76, loc) * clamp(p_sheen, 0.25, 1.5);
    float rimThick = max(0.015, min(sRad.x, sRad.y) * (0.20 + 0.15 * clamp(p_sheen, 0.25, 1.4)));
    float nearEdge = smoothstep(rimThick, 0.0, -sd) * step(sd, 0.0);
    float topArc = smoothstep(0.18, 0.76, n.y - 0.14 * n.x) * (1.0 - smoothstep(0.18, 0.92, abs(n.x)));
    float sweepBoost = 0.82 + 0.52 * exp(-pow(abs((pos.x - sweepX) * 2.0), 2.0));
    float rimLight = nearEdge * topArc * sheenOn * sweepBoost;

    // Two-tone wet riverstone paint: shadowed secondary belly + vivid primary wet upper face.
    float litSplit = n.y - 0.16 * n.x + toneShift;
    vec3 stoneCol;
    if (EDGE <= 0.2) {
      float litFlat = step(-0.05, litSplit);
      stoneCol = mix(c0, c1, litFlat);
      stoneCol = mix(stoneCol, c2, step(0.24, rimLight));
      float inkD = sd * max(1.0, 0.095 / max(min(sRad.x, sRad.y), 1e-4));
      stoneCol = inked(stoneCol, inkD);
    } else {
      float litSmooth = smoothstep(-0.52, 0.36, litSplit);
      stoneCol = mix(c0, c1, clamp(0.28 + 0.72 * litSmooth, 0.0, 1.0));
      stoneCol = mix(stoneCol, c2, clamp(rimLight * 1.55, 0.0, 0.99));
      float rimHalo = halo(max(sd, 0.0), 0.044) * smoothstep(0.12, 0.78, n.y) * sheenOn * stoneOn * 0.74;
      float bodyHalo = halo(max(sd, 0.0), 0.03) * stoneOn * 0.22;
      softGlow = max(softGlow, max(rimHalo, bodyHalo));
      glowCol = mix(c1, c2, clamp(rimHalo / max(max(rimHalo, bodyHalo), 1e-4), 0.0, 1.0));
    }

    outCol = mix(outCol, stoneCol, cov);
    outA = max(outA, cov);
  }

  if (EDGE > 0.2) {
    float g = softGlow * (1.0 - outA);
    outCol = mix(outCol, glowCol, clamp(g * 0.95, 0.0, 1.0));
    outA = clamp(max(outA, softGlow), 0.0, 1.0);
  }
  return vec4(outCol, outA);
}`,
});

/**
 * Crisp water-film specular glints catching the wet upper rims of the sorted cairn piles.
 * c0: diamond glint rays, c1: hot specular center, c2: soft wet-film sheen ring.
 */
export const wetRimGlints = defineShape({
  name: 'earth-cairn-rim-glints',
  about: 'Five crisp water-film specular catch-lights sparkling along the wet pebble tops.',
  params: { sweep: 0.5, sheen: 0.78, vis: 1.0, count: 7.0, phase: 0.0 },
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float vis = clamp(p_vis, 0.0, 1.0);
  float uAlong = 0.987 * uv.x - 0.159 * uv.y;
  float vSlope = 0.159 * uv.x + 0.987 * uv.y;
  float sweepX = p_sweep * 1.5 - 0.75;

  float covSoft = 0.0;
  float haloSoft = 0.0;
  float hotSoft = 0.0;
  float flatCov = 0.0;
  float flatHot = 0.0;
  float flatMinD = 1.0;

  for (int i = 0; i < 5; i++) {
    vec2 gPos = vec2(0.01, 0.415);
    float reqCount = 4.0;
    float baseR = 0.112;
    float phOff = 0.0;

    if (i == 1) {
      gPos = vec2(-0.50, 0.182);
      reqCount = 6.0;
      baseR = 0.1;
      phOff = 1.3;
    } else if (i == 2) {
      gPos = vec2(0.11, 0.302);
      reqCount = 4.0;
      baseR = 0.086;
      phOff = 2.5;
    } else if (i == 3) {
      gPos = vec2(-0.12, 0.175);
      reqCount = 4.0;
      baseR = 0.082;
      phOff = 3.7;
    } else if (i == 4) {
      gPos = vec2(0.495, 0.128);
      reqCount = 5.0;
      baseR = 0.095;
      phOff = 4.9;
    }

    float enabled = step(reqCount - 0.5, p_count);
    float sweepPulse = 0.56 + 0.44 * exp(-pow(abs((gPos.x - sweepX) * 2.2), 2.0));
    float twinkle = 0.76 + 0.24 * sin(p_phase * 7.5 + phOff);
    float r = baseR * clamp(p_sheen, 0.25, 1.4) * vis * sweepPulse * twinkle * enabled;
    float on = step(max(0.016, 1.45 * px), r);

    vec2 p = vec2(uAlong, vSlope) - gPos;
    vec2 ap = abs(p);
    float starD = (min(ap.x + ap.y * 3.0, ap.y + ap.x * 3.0) * 0.62 - r * 0.56);
    float diaD = (ap.x + ap.y) * 0.7071 - r * 0.36;
    float sd = min(starD, diaD);
    float coreD = length(p) - r * 0.2;

    if (EDGE <= 0.2) {
      float c = fill(sd) * on;
      float h = fill(coreD) * on;
      flatCov = max(flatCov, c);
      flatHot = max(flatHot, h);
      flatMinD = min(flatMinD, mix(1.0, sd, on));
    } else {
      covSoft = max(covSoft, fill(sd) * on);
      haloSoft = max(haloSoft, halo(max(sd, 0.0), max(0.028, r * 0.62)) * on * 0.78);
      hotSoft = max(hotSoft, fill(coreD) * on);
    }
  }

  vec3 col;
  float a;
  if (EDGE <= 0.2) {
    col = mix(c0, c1, flatHot);
    col = inked(col, flatMinD * 2.5);
    a = flatCov;
  } else {
    col = mix(c2, c0, clamp(covSoft + haloSoft * 0.55, 0.0, 1.0));
    col = mix(col, c1, clamp(hotSoft * 0.94 + covSoft * 0.35, 0.0, 0.98));
    a = clamp(max(covSoft, haloSoft), 0.0, 1.0);
  }
  return vec4(col, a);
}`,
});
