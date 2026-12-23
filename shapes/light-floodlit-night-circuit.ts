// Shapes for light.floodlit-night-circuit: a tall stadium floodlight mast with a warming lamp bank,
// a sweeping volumetric floodlight beam cone, and a curved joined track-surface sheet of light. All three are WGSL-portable.
import { defineShape } from '../core/define.ts';

/**
 * A tall steel lattice floodlight mast with a wide top crossbar bank of four stadium lamps.
 * As `warm` climbs 0..1, the lamp bank intensifies from dull c1/c0 warm-up glow to blazing c2 hard white.
 */
export const floodMast = defineShape({
  name: 'flood-mast',
  about: 'A tall steel floodlight tower (c1) topped with a 4-lamp stadium bank that warms from c1/c0 to hard-white c2.',
  params: {
    /** Warm-up progress 0..1: 0 is dim/off, 1 is full blazing hard white. */
    warm: 1,
    /** Warm-up glow richness 0.3..2.0. */
    tint: 1,
    /** Overall visibility scale 0..1 for clean shrink-out closing. */
    scale: 1,
  },
  thin: '',
  glsl: `float mastBox(vec2 p, vec2 c, vec2 b) {
  vec2 q = abs(p - c) - b;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
}

vec4 shape(vec2 uv) {
  float sc = max(p_scale, 0.001);
  float vis = step(0.08, p_scale);
  float softOn = smoothstep(0.15, 0.35, EDGE);
  vec2 p = uv / sc;
  float w = clamp(p_warm, 0.0, 1.0);

  // Tapered vertical steel lattice tower (y in -0.82..+0.52), base plinth, upper collar under hood, and crossbar hood.
  float poleT = clamp((p.y + 0.82) / 1.34, 0.0, 1.0);
  float poleHW = mix(0.09, 0.048, poleT);
  float dPole = max(abs(p.x) - poleHW, max(-p.y - 0.82, p.y - 0.54));
  float dBase = mastBox(p, vec2(0.0, -0.78), vec2(0.19, 0.07)) - 0.014;
  float dBrace = mastBox(p, vec2(0.0, 0.44), vec2(0.20, 0.036)) - 0.01;
  float dHood = mastBox(p, vec2(0.0, 0.62), vec2(0.39, 0.145)) - 0.024;
  float dFrame = min(min(min(dPole, dBase), dBrace), dHood);

  // Four stadium lamp cells across the crossbar head (x = -0.24, -0.08, +0.08, +0.24).
  float cellX = clamp(floor((p.x + 0.32) / 0.16) * 0.16 - 0.24, -0.24, 0.24);
  float dLamps = mastBox(p, vec2(cellX, 0.59), vec2(0.058, 0.072)) - 0.012;

  float dAll = min(dFrame, dLamps);
  float bodyA = fill(dAll) * vis;

  // Steel tower in c1 (secondary) with truss-rung highlights in c0 so the silhouette reads over dark backdrops.
  float rung = step(0.68, fract((p.y + 0.82) * 5.5)) * step(p.y, 0.45);
  float metalHi = (1.0 - smoothstep(-0.05, 0.05, p.x));
  vec3 steelCol = mix(c1, c0, clamp(metalHi * 0.35 + rung * 0.28 + w * 0.12, 0.0, 0.72));

  // Lamp bank shifts from dull c1 warm-up filament -> vivid c0 -> blazing c2 hard white as p_warm rises.
  vec3 warmStage = mix(c1, c0, smoothstep(0.05, 0.52, w));
  vec3 lampCol = mix(warmStage, c2, smoothstep(0.42, 0.96, w) * clamp(0.62 + 0.34 * p_tint, 0.4, 1.0));
  float lampMask = fillw(dLamps, 0.15);
  vec3 col = mix(steelCol, lampCol, lampMask);

  // Soft lamp head bloom strictly on glowing themes, fading cleanly before the quad edge.
  float edgeFade = 1.0 - smoothstep(0.84, 0.98, max(abs(uv.x), abs(uv.y)));
  float headDist = length((p - vec2(0.0, 0.59)) * vec2(0.82, 1.0));
  float haloR = 0.22 + 0.28 * w * clamp(p_tint, 0.4, 1.8);
  float haloA = softOn * (0.20 + 0.76 * w) * halo(max(headDist - 0.16, 0.0), haloR) * edgeFade * vis;
  float alpha = max(bodyA, haloA);
  vec3 haloRgb = mix(mix(c1, c0, smoothstep(0.1, 0.72, w) * 0.65), c2, smoothstep(0.55, 1.0, w) * 0.45);
  vec3 rgb = mix(haloRgb, inked(col, dAll), clamp(bodyA / max(alpha, 1e-4), 0.0, 1.0));
  return vec4(rgb, alpha);
}`,
});

/**
 * A sweeping floodlight beam cone fanning downward from the mast head at uv = (0, 0.82) onto the asphalt at uv.y = -0.82.
 * Sweeps horizontally via `aim`, widens via `spread`, and shifts from warm c1/c0 to hard-white c2 as `warm` climbs.
 */
export const floodBeam = defineShape({
  name: 'flood-beam',
  about: 'A sweeping stadium floodlight beam cone shifting from warm c1/c0 to hard-white c2 as the lamp warms up.',
  params: {
    /** Warm-up brightness 0..1. */
    warm: 1,
    /** Horizontal aim offset of the beam foot (-0.3..0.3). */
    aim: 0,
    /** Half-width of the beam cone at the asphalt base (0.2..0.76). */
    spread: 0.6,
    /** Warm-up tint richness 0.3..2.0. */
    tint: 1,
    /** Beam extension progress 0..1 from mast head down to asphalt. */
    reach: 1,
  },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float w = clamp(p_warm, 0.0, 1.0);
  float rch = clamp(p_reach, 0.0, 1.0);
  float softOn = smoothstep(0.15, 0.35, EDGE);
  float vis = step(0.05, rch) * step(0.05, w) * step(0.05, p_spread);

  // Normalized distance down the beam: 0 at mast lamp (y = +0.82), 1 at track asphalt (y = -0.82).
  float t = clamp((0.82 - uv.y) / 1.64, 0.0, 1.0);
  float centerX = p_aim * t;
  // Slightly flared profile near the ground so adjacent cones join smoothly into a continuous light curtain.
  float flareT = pow(t, 0.88);
  float halfW = mix(0.10, p_spread, flareT) * vis;
  float dx = abs(uv.x - centerX);

  // Cone SDF along x and vertical extent [0, reach].
  float dSide = dx - halfW;
  float dTop = uv.y - 0.82;
  float dBot = (0.82 - 1.64 * rch) - uv.y;
  float dCone = max(dSide, max(dTop, dBot));

  // On flat themes draw crisp layered light cones with inner white shafts; on soft themes draw volumetric shafts.
  float xNorm = clamp(dx / max(halfW, 0.01), 0.0, 1.0);
  float softFalloff = pow(1.0 - xNorm, 1.45) * smoothstep(0.0, 0.07, t) * (1.0 - 0.24 * t) * smoothstep(rch + 0.04, max(rch - 0.14, 0.0), t);
  float flatCone = fill(dCone);
  float coneA = mix(flatCone, clamp(softFalloff * (0.46 + 0.50 * w), 0.0, 0.94), softOn) * vis;

  // Outer flank preserves strong c1 (secondary), mid beam carries c0 (primary), inner core blazes c2 (hard white).
  float innerCore = mix(step(xNorm, 0.34 + 0.16 * w), pow(1.0 - xNorm, 2.7), softOn);
  float flankMix = mix(step(xNorm, 0.68), (1.0 - smoothstep(0.32, 0.82, xNorm)), softOn);
  vec3 edgeCol = mix(c1, c0, flankMix * (0.30 + 0.62 * smoothstep(0.1, 0.78, w)));
  vec3 midCol = mix(edgeCol, c0, flankMix * clamp(p_tint * 0.32, 0.0, 0.55));
  vec3 col = mix(midCol, c2, clamp(innerCore * smoothstep(0.35, 0.96, w) * (0.56 + 0.34 * min(p_tint, 1.5)), 0.0, 1.0));

  float edgeFade = 1.0 - smoothstep(0.86, 0.99, max(abs(uv.x), abs(uv.y)));
  float alpha = coneA * edgeFade;
  float inkD = dCone * 2.5;
  vec3 rgb = mix(inked(col, inkD), col, softOn);
  return vec4(rgb, alpha);
}`,
});

/**
 * The bright sheet of floodlit asphalt on the night circuit surface, gently curved like a sweeping race track
 * with racing kerbs, dashed centre line, and a travelling glare wave once the beams join.
 */
export const trackSheet = defineShape({
  name: 'track-sheet',
  about: 'A curved merged sheet of floodlit circuit asphalt in c0 (accent), c1 (secondary) rim and blazing c2 (core) centre.',
  params: {
    /** Horizontal fill progress 0..1 as mast beams join left-to-right into one sheet. */
    fillAmt: 1,
    /** Overall scale 0..1 for clean shrink-out closing. */
    scale: 1,
    /** Sheet intensity 0..1.5 (shifts centre toward blazing hard white). */
    bright: 1,
    /** Travelling highlight sheen position -0.2..1.2 along the track once joined. */
    sweep: 0.5,
  },
  thin: '',
  glsl: `float sheetBox(vec2 p, vec2 c, vec2 b) {
  vec2 q = abs(p - c) - b;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
}

vec4 shape(vec2 uv) {
  float sc = max(p_scale, 0.001);
  float fa = clamp(p_fillAmt, 0.0, 1.0);
  float vis = step(0.08, p_scale) * step(0.06, fa);
  float softOn = smoothstep(0.15, 0.35, EDGE);
  vec2 p = uv / sc;

  // Gentle sweeping race-circuit bend across x so the lit surface reads as a curving night track.
  float bendY = 0.085 * sin(p.x * 2.1);
  vec2 tp = vec2(p.x, p.y - bendY);

  // Wide rounded track ribbon growing left-to-right from x = -0.82 to mix(-0.40, +0.82, fa).
  float xLeft = -0.80;
  float xRight = mix(-0.36, 0.80, fa);
  float xMid = (xLeft + xRight) * 0.5;
  float xHalf = max((xRight - xLeft) * 0.5, 0.10);
  float yHalf = 0.24 + 0.15 * fa;
  float dSheet = sheetBox(tp, vec2(xMid, 0.0), vec2(xHalf, yHalf)) - 0.18;
  float bodyA = fill(dSheet) * vis;

  // Alternating racing kerb blocks along both track edges + dashed racing centre line.
  float kerbBand = abs(abs(tp.y) - (yHalf + 0.04));
  float kerbDash = step(0.46, fract(tp.x * 4.8));
  float kerbMask = step(kerbBand, 0.05) * kerbDash * bodyA;
  float centreLine = step(abs(tp.y), 0.03) * step(0.38, fract(tp.x * 3.4)) * bodyA;

  // Travelling specular glint sweeping along the merged floodlit asphalt.
  float sweepX = mix(-0.95, 0.95, clamp(p_sweep, 0.0, 1.0));
  float glint = exp(-pow(abs((tp.x - sweepX) * 4.2), 2.0)) * smoothstep(0.55, 0.95, fa);

  // Vivid c0 (accent) track body, c1 (secondary) outer illuminated run-off border, c2 (core) merged blazing centre.
  float rimN = clamp(-dSheet / 0.30, 0.0, 1.0);
  vec3 baseCol = mix(c1, c0, mix(step(0.24, rimN), smoothstep(0.0, 0.58, rimN), softOn));
  float corePool = mix(step(0.76, rimN * p_bright + glint * 0.32), smoothstep(0.34, 0.96, rimN) * clamp(p_bright * 0.80, 0.0, 1.0) + glint * 0.42, softOn);
  vec3 col = mix(baseCol, c2, clamp(corePool * 0.76, 0.0, 1.0));
  col = mix(col, c0, kerbMask * 0.85);
  col = mix(col, c2, centreLine * 0.88);

  float edgeFade = 1.0 - smoothstep(0.84, 0.98, max(abs(uv.x), abs(uv.y)));
  float haloA = softOn * clamp(0.38 + 0.36 * p_bright, 0.0, 0.88) * halo(max(dSheet, 0.0), 0.24) * edgeFade * vis;
  float alpha = max(bodyA, haloA);
  vec3 sheetHaloCol = mix(c1, c0, 0.48);
  vec3 rgb = mix(sheetHaloCol, inked(col, dSheet), clamp(bodyA / max(alpha, 1e-4), 0.0, 1.0));
  return vec4(rgb, alpha);
}`,
});
