// Custom shapes for light.moving-walkway-chevrons: a moving airport-concourse walkway deck with rolling steel
// pallet seams and comb thresholds, plus a bold row of directional chevron lamps (`> > >`) lighting in a chase.
import { defineShape } from '../core/define.ts';

/**
 * The moving walkway deck & threshold frame (`space: 'ground'`).
 * Draws a sleek elongated walkway track (`[-0.84, 0.84] x [-0.58, 0.58]`) with metallic curb borders (`c0`),
 * a recessed grooved belt (`c1`) whose steel pallet seams roll smoothly along +x with `p_phase`, and subtle
 * entry/exit comb-plate teeth markings (`c2`).
 */
export const walkwayBelt = defineShape({
  name: 'walkway-belt',
  about: 'A moving walkway pallet belt deck with rolling steel seams, curb rails and threshold comb plates.',
  params: {
    phase: 0,
    scale: 1,
    pallets: 8,
  },
  glsl: `vec4 shape(vec2 uv) {
  float flatMode = step(EDGE, 0.2);
  float s = max(p_scale, 0.001);
  vec2 q = uv / s;

  // Outer walkway housing comfortably inside [-0.84, 0.84] x [-0.58, 0.58]
  vec2 outerHalf = vec2(0.82, 0.56);
  vec2 b = abs(q) - (outerHalf - vec2(0.06));
  float dOuter = (length(max(b, vec2(0.0))) + min(max(b.x, b.y), 0.0) - 0.06) * s;

  // Inner recessed moving belt bed
  vec2 innerHalf = vec2(0.73, 0.43);
  vec2 bi = abs(q) - (innerHalf - vec2(0.03));
  float dInner = (length(max(bi, vec2(0.0))) + min(max(bi.x, bi.y), 0.0) - 0.03) * s;

  // Rolling vertical steel pallet seam grooves translating steadily along +x (periodic in p_phase * 1.0)
  float pitch = 1.46 / max(p_pallets, 4.0);
  float rollX = q.x - p_phase * pitch * 2.0;
  float seamDist = abs(mod(rollX + pitch * 0.5, pitch) - pitch * 0.5);
  float dSeam = (seamDist - 0.015) * s;

  // Threshold comb-plate strips at the left (-0.77) and right (+0.77) landings
  float dComb = (max(abs(abs(q.x) - 0.775) - 0.038, abs(q.y) - 0.39)) * s;

  float vis = step(0.08, p_scale);
  float cOuter = fill(dOuter) * vis;
  float cInner = fillw(dInner, 0.16 * s) * vis;
  float cSeam = fillw(dSeam, 0.05 * s) * cInner;
  float cComb = fillw(dComb, 0.08 * s) * cOuter;

  float bloom = (1.0 - flatMode) * EDGE * 0.32 * vis
    * halo(max(dOuter, 0.0), 0.08)
    * (1.0 - smoothstep(0.84, 0.96, max(abs(uv.x), abs(uv.y))));

  float cover = max(cOuter, bloom);

  // Outer curb rail (c0), recessed belt deck (c1) with subtle pallet grooves, threshold comb plates (c2)
  vec3 deckCol = mix(c1, c0, clamp(cSeam * 0.35, 0.0, 1.0));
  vec3 col = mix(c0, deckCol, clamp(cInner, 0.0, 1.0));
  col = mix(col, c2, clamp(cComb * 0.85, 0.0, 1.0));

  vec3 inkedCol = inked(col, dOuter * 1.15);
  vec3 rgb = mix(c0, inkedCol, clamp(cOuter / max(cover, 1e-4), 0.0, 1.0));

  return vec4(rgb, clamp(cover, 0.0, 1.0));
}`,
});

/**
 * A bold row of directional chevron lamps (`> > > > >`) embedded along the moving walkway (`space: 'ground'`).
 * Computes chevron SDF in aspect-balanced coordinates so every arrow arm has chunky, uniform stroke weight in neon,
 * toon, and pixel themes. Each lamp brightens sharply (`c0` -> hot `c1`) as `p_phase` sweeps past while lamps behind
 * settle back to crisp standby `c2`.
 */
export const chevronChaseLamps = defineShape({
  name: 'chevron-chase-lamps',
  about: 'A bold row of directional chevron lamps pointing along +x that brighten one by one in a steady chase.',
  params: {
    count: 5,
    phase: 0,
    gap: 0.5,
    thick: 1,
    scale: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float flatMode = step(EDGE, 0.2);
  float s = max(p_scale, 0.001);
  vec2 q = uv / s;

  float count = max(p_count, 3.0);
  float span = 1.40;
  float pitch = span / count;

  // Clamp cell index cleanly to [0, count - 1] inside [-0.70, +0.70]
  float rawIdx = floor((q.x + 0.70) / pitch);
  float idx = clamp(rawIdx, 0.0, count - 1.0);
  float cellX = -0.70 + (idx + 0.5) * pitch;

  // Aspect-balanced local coordinates so diagonal chevron arms stay bold and uniform on wide quads
  float asp = max(ASPECT, 1.0);
  vec2 lc = vec2((q.x - cellX) * asp, abs(q.y));
  float cellHalfX = pitch * 0.5 * asp;

  // Chevron size & thickness respond cleanly to p_gap and p_thick
  float arrowHalfX = cellHalfX * mix(0.86, 0.52, clamp(p_gap, 0.0, 1.0));
  float arrowHalfY = 0.36;
  float strokeW = clamp((0.12 + 0.04 * flatMode) * p_thick * mix(1.12, 0.85, clamp(p_gap, 0.0, 1.0)), 0.065, 0.24);

  // Clean right-pointing chevron (>): tip at (+arrowHalfX, 0), tails at (-arrowHalfX, ±arrowHalfY)
  float dx = max(2.0 * arrowHalfX, 0.08);
  float slope = dx / max(arrowHalfY, 0.08);
  float lineDist = abs((lc.x - arrowHalfX * 0.85) + lc.y * slope) / sqrt(1.0 + slope * slope);
  float dArm = lineDist - strokeW * 0.5;
  float dBounds = max(max(-arrowHalfX - lc.x, lc.x - arrowHalfX - strokeW * 0.45), lc.y - arrowHalfY);
  // Convert distance back to uv scale so fillw / halo / inkD stay well-proportioned
  float dChev = max(dArm, dBounds) * s / sqrt(asp);

  // Seamless periodic chase wave sweeping from idx = 0 -> count - 1 -> wrap
  float normIdx = (idx + 0.5) / count;
  float diff = fract(p_phase - normIdx + 1.0);
  float trail = exp(-diff * 3.4) * (1.0 - smoothstep(0.88, 1.0, diff));
  float lead = exp(-pow(min(diff, 1.0 - diff) / 0.14, 2.0));
  float lit = clamp(max(trail, lead), 0.0, 1.0);

  float vis = step(0.08, p_scale);
  float solid = fillw(dChev, max(strokeW * 1.4 * s / sqrt(asp), 0.08)) * vis;

  float bloom = (1.0 - flatMode) * EDGE * (0.42 + 0.55 * lit) * vis
    * halo(max(dChev, 0.0), 0.045 + 0.045 * lit)
    * (1.0 - smoothstep(0.84, 0.96, max(abs(uv.x), abs(uv.y))));

  float cover = max(solid, bloom);

  // Crisp contrast: standby & cooling chevrons shine in accent (c2); active chase crest surges primary (c0) -> hot core (c1)
  vec3 standbyCol = c2;
  vec3 activeCol = mix(c0, c1, clamp(0.28 + 0.72 * lit, 0.0, 1.0));
  vec3 lampCol = mix(standbyCol, activeCol, smoothstep(0.18, 0.85, lit));

  float inkD = dChev * max(1.0, 0.12 / max(strokeW * 0.5 * s / sqrt(asp), 0.018));
  vec3 inkedLamp = inked(lampCol, inkD);
  vec3 glowCol = mix(c2, mix(c0, c1, 0.45), smoothstep(0.18, 0.85, lit));
  vec3 rgb = mix(glowCol, inkedLamp, clamp(solid / max(cover, 1e-4), 0.0, 1.0));

  return vec4(rgb, clamp(cover, 0.0, 1.0));
}`,
});
