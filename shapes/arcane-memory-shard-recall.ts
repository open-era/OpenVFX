// Shapes for arcane.memory-shard-recall: an asymmetric fractured cluster of floating broken
// mirror glass shards catching sweeping specular glints, and broken refractive recall arcs.
import { defineShape } from '../core/define.ts';

/**
 * Seven asymmetric broken mirror glass shards hovering apart along jagged fracture lines.
 * Each shard floats with its own radial drift offset and catches a sharp diagonal specular glint in turn.
 * c0: lit mirror glass (primary), c1: specular glint & bevel highlight (core), c2: shaded angled glass facet (secondary).
 */
export const crackedMirrorPane = defineShape({
  name: 'arcane-cracked-mirror-pane',
  about:
    'Seven irregular broken hand-mirror glass shards drifting apart along jagged fracture seams, each catching a sharp diagonal white glint in turn.',
  params: {
    /** Width of the fracture gaps and outward drift separating the shards. */
    gap: 0.1,
    /** Whole specular glint sweeps per layer period. */
    glintCycles: 2,
    /** Subtle shard bob/drift cycles per layer period (whole integer, 0 for calm). */
    driftCycles: 1,
    /** Per-play starting phase, 0..1. */
    phase: 0,
    /** Thickness/scale factor for crisp shrink-out close. */
    thick: 1,
    /** Overall cluster scale inside the quad. */
    scale: 1,
  },
  thin: 'thick',
  glsl: `void testShard(
  vec2 p,
  vec2 seed,
  float id,
  float reach,
  inout float d1,
  inout float d2,
  inout vec2 bestSeed,
  inout float bestId,
  inout float bestReach
) {
  float d = length(p - seed);
  if (d < d1) {
    d2 = d1;
    d1 = d;
    bestSeed = seed;
    bestId = id;
    bestReach = reach;
  } else if (d < d2) {
    d2 = d;
  }
}

vec4 shape(vec2 uv) {
  if (p_thick <= 0.02) return vec4(0.0);
  vec2 p = uv / max(p_scale, 0.1);

  float dCyc = floor(p_driftCycles + 0.5);
  float gCyc = max(1.0, floor(p_glintCycles + 0.5));
  float driftAng = 6.2831853 * (U * dCyc + p_phase);

  // Subtle independent floating bob of each jagged shard.
  float bob = dCyc > 0.5 ? 0.032 : 0.0;
  float spread = 0.86 + p_gap * 1.15;

  // Seven genuinely asymmetric shatter seeds (off-center impact fracture: big main plate, tall splinters, corner chips).
  vec2 s0 = vec2(-0.18, 0.44) * spread + bob * vec2(sin(driftAng + 0.3), cos(driftAng + 0.3));
  vec2 s1 = vec2(0.30, 0.36) * spread + bob * vec2(cos(driftAng + 1.4), sin(driftAng + 1.4));
  vec2 s2 = vec2(0.42, -0.08) * spread + bob * vec2(sin(driftAng + 2.5), -cos(driftAng + 2.5));
  vec2 s3 = vec2(0.14, -0.46) * spread + bob * vec2(-cos(driftAng + 3.2), sin(driftAng + 3.2));
  vec2 s4 = vec2(-0.34, -0.34) * spread + bob * vec2(sin(driftAng + 4.1), cos(driftAng + 4.1));
  vec2 s5 = vec2(-0.44, 0.08) * spread + bob * vec2(-cos(driftAng + 5.0), -sin(driftAng + 5.0));
  vec2 s6 = vec2(-0.04, 0.04) + bob * 0.6 * vec2(sin(driftAng + 5.9), cos(driftAng + 5.9));

  float d1 = 10.0;
  float d2 = 10.0;
  vec2 bestSeed = vec2(0.0);
  float bestId = 0.0;
  float bestReach = 0.72;

  // Different per-shard outer reaches break the silhouette into authentic jagged floating mirror pieces.
  testShard(p, s0, 0.0, 0.78, d1, d2, bestSeed, bestId, bestReach);
  testShard(p, s1, 1.0, 0.68, d1, d2, bestSeed, bestId, bestReach);
  testShard(p, s2, 2.0, 0.76, d1, d2, bestSeed, bestId, bestReach);
  testShard(p, s3, 3.0, 0.80, d1, d2, bestSeed, bestId, bestReach);
  testShard(p, s4, 4.0, 0.70, d1, d2, bestSeed, bestId, bestReach);
  testShard(p, s5, 5.0, 0.74, d1, d2, bestSeed, bestId, bestReach);
  testShard(p, s6, 6.0, 0.62, d1, d2, bestSeed, bestId, bestReach);

  // Jagged angular outer silhouette per shard (polygonal crystal mirror hull, never a uniform round orange).
  vec2 lp = p - bestSeed;
  float ang = atan(p.y, p.x);
  float facetWave = 1.0 + 0.09 * cos(ang * 3.0 + 0.5) + 0.06 * sin(ang * 5.0 - 0.8);
  vec2 stretched = vec2(p.x * 1.12, p.y * 0.94);
  float dHull = length(stretched) * facetWave - bestReach;
  // Also clip each outer shard neatly around its own center so no sliver runs to the quad edge.
  float dLocal = length(lp) - 0.44;
  float dOuter = max(dHull, dLocal);

  // Exact Voronoi fracture seam width.
  float seam = (d2 - d1) * 0.52;
  float gapHalf = max(p_gap * 0.5, PIXEL * 0.7);
  float dShard = max(dOuter, gapHalf - seam);

  float solid = fillw(dShard, 0.32);

  // Per-shard specular glint sweep: each mirror fragment turns and catches a crisp diagonal white flash in turn.
  float shardSlot = fract(U * gCyc + p_phase + bestId * 0.142857);
  float glintDist = abs(shardSlot - 0.5) * 2.0;
  float shardGlint = exp(-glintDist * glintDist * 13.0);

  // Sharp diagonal specular reflection band crossing the tilted glass face.
  float tilt = 0.65 + 0.35 * sin(bestId * 1.9);
  float bandCoord = lp.x * tilt + lp.y * (1.15 - tilt) - (shardSlot - 0.5) * 0.78;
  float sheen = (1.0 - smoothstep(0.01, 0.085, abs(bandCoord))) * (0.45 + 0.55 * shardGlint);

  // Distinct mirror facet values between bright c0 (primary) and deeper c2 (secondary).
  float facetVal = fract(bestId * 0.381966 + 0.2);
  float faceGrad = clamp(0.4 + 0.6 * (lp.y * 1.95 - lp.x * 1.15), 0.0, 1.0);
  vec3 glassCol = mix(c2, c0, clamp(0.15 + 0.68 * facetVal + 0.17 * faceGrad, 0.0, 1.0));

  // Razor-crisp bevel rim highlight along each shard's fractured edges.
  float rimBright = smoothstep(-0.055, -0.006, dShard) * (0.45 + 0.55 * shardGlint);
  vec3 shardRgb = mix(glassCol, c1, clamp(sheen * 0.88 + rimBright * 0.45 + shardGlint * 0.25, 0.0, 1.0));

  float inkD = dShard * max(1.0, 0.14 / max(0.08 * p_thick, 0.005));
  vec3 inkedBody = inked(shardRgb, inkD);

  float edgeFade = 1.0 - smoothstep(0.86, 0.99, max(abs(uv.x), abs(uv.y)));
  float crackGlow = EDGE * 0.48 * halo(max(dShard, 0.0), 0.13) * edgeFade;
  float glintGlow = EDGE * 0.52 * shardGlint * halo(max(dShard, 0.0), 0.2) * edgeFade;
  float haloA = max(crackGlow, glintGlow);

  float cover = max(solid, haloA);
  vec3 haloCol = mix(c0, c1, clamp(shardGlint * 0.8, 0.0, 1.0));
  vec3 col = mix(haloCol, inkedBody, clamp(solid / max(cover, 1e-4), 0.0, 1.0));
  return vec4(col, cover);
}`,
});

/**
 * Broken refractive recall arcs and orbiting diamond crystal slivers framing the drifting mirror shards.
 * Leaves wide open air around the shards so the silhouette reads as a suspended memory rather than a closed badge.
 * c0: broken crystalline arcs (secondary), c1: diamond shard-glint nodes (accent), c2: specular tips (core).
 */
export const memoryHaloRing = defineShape({
  name: 'arcane-memory-halo-ring',
  about:
    'Three broken crystalline recall arcs and slender diamond shard nodes drifting around a cluster of floating memory fragments.',
  params: {
    /** Arc radius inside the quad (kept inside 0.74 so thick diamond nodes and bloom never clip quad edges). */
    radius: 0.74,
    /** Arc thickness. */
    width: 0.032,
    /** Whole turns per period (0 for calm). */
    turns: 1,
    /** Starting phase, 0..1. */
    phase: 0,
    /** Breathing/pulse strength. */
    pulse: 1,
    /** Thickness multiplier (scales down to 0 on close). */
    thick: 1,
  },
  thin: 'thick',
  glsl: `float sdSlenderDiamond(vec2 p, vec2 s) {
  vec2 q = abs(p) / max(s, vec2(0.002));
  return (q.x + q.y - 1.0) * min(s.x, s.y) * 0.70710678;
}

vec4 shape(vec2 uv) {
  if (p_thick <= 0.02) return vec4(0.0);
  float tr = floor(p_turns + 0.5);
  float rotA = 6.2831853 * (U * tr + p_phase);
  vec2 p = rot2(-rotA) * uv;

  float r = p_radius;
  float w = max(p_width * p_thick, PIXEL * 0.85 * step(0.05, p_thick));
  float ang = atan(p.y, p.x);

  // Three graceful broken recall arcs (each spanning ~64 degrees with generous airy gaps between them).
  float seg = 2.0943951; // 2*PI / 3
  float k = floor(ang / seg + 0.5);
  float localA = ang - k * seg;
  float halfSpan = 0.54;
  float dAng = abs(localA) - halfSpan;
  // Taper arc ends smoothly into pointed glass slivers.
  float tipTaper = clamp(1.0 - max(0.0, abs(localA) / halfSpan) * 0.65, 0.25, 1.0);
  float dRadial = abs(length(p) - r) - w * 0.52 * tipTaper;
  float dArc = max(dRadial, dAng * r);

  // Three slender crystalline diamond shard nodes hovering inside the open gaps between arcs.
  // Tangential orientation (long axis along the arc, narrow axis radially) so nodes never approach quad edges.
  float kGap = floor((ang - 1.0471976) / seg + 0.5);
  float gapA = kGap * seg + 1.0471976;
  vec2 nodePos = r * vec2(cos(gapA), sin(gapA));
  vec2 nq = rot2(-gapA) * (p - nodePos);
  float radHalf = min(w * 1.45, 0.085);
  float tanHalf = min(w * 2.85, 0.165);
  float dNode = sdSlenderDiamond(nq, vec2(radHalf, tanHalf));

  float dAll = min(dArc, dNode);

  float solidArc = fillw(dArc, 0.3);
  float solidNode = fillw(dNode, 0.28);
  float solid = max(solidArc, solidNode);

  float edgeFade = 1.0 - smoothstep(0.84, 0.985, length(uv));
  float haloA = EDGE * (0.42 + 0.22 * clamp(p_pulse, 0.0, 1.5)) * halo(max(dAll, 0.0), min(w * 2.4 + 0.09, 0.16)) * edgeFade;

  float accentMix = smoothstep(-0.012, 0.012, dArc - dNode);
  float coreSpot = smoothstep(w * 1.1, 0.0, abs(dNode + w * 0.8)) * (0.48 + 0.4 * EDGE);
  vec3 baseCol = mix(c0, c1, accentMix);
  vec3 bodyCol = mix(baseCol, c2, clamp(coreSpot, 0.0, 0.85));

  float inkD = dAll * max(1.0, 0.15 / max(w, 0.005));
  vec3 inkedBody = inked(bodyCol, inkD);

  float cover = max(solid, haloA);
  vec3 col = mix(baseCol, inkedBody, clamp(solid / max(cover, 1e-4), 0.0, 1.0));
  return vec4(col, cover);
}`,
});
