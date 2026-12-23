// Custom shapes for water.water-column-figure-rise: sculpted wet shoreline footprints pressed into
// northern shingle pebbles, and a sweeping tide-wash sheet with sunlit caustic foam lace.
import { defineShape } from '../core/define.ts';

/**
 * A single wet footprint pressed into shoreline shingle pebbles.
 * Draws a sculpted anatomical foot basin (heel pad, arched midfoot, forefoot pad, and 5 toes,
 * mirrored left/right via `p_side`), a displaced pebble rim scaled by `p_depth`, and a sweeping
 * low-sun wet specular gleam (`p_gleam`, `p_sheen`) that drains inward as `p_drain` goes 0 -> 1.
 * Colours: c0 = wet pooled water, c1 = pressed pebble trough & rim, c2 = sunlit wet sheen & meniscus.
 */
export const shingleFootprint = defineShape({
  name: 'shingle-footprint',
  about: 'A wet footprint pressed into shoreline shingle with five toes, displaced pebble rim and sunlit water sheen that drains flat.',
  params: {
    side: 1,
    depth: 1,
    sheen: 1,
    gleam: 0.5,
    drain: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float flatMode = step(EDGE, 0.2);
  float shrink = max(1.0 - p_drain * 0.92, 0.001);
  // Mirror left/right foot across x; foot points slightly upward-right (+y is toe direction)
  vec2 q = vec2(uv.x * (p_side < 0.0 ? -1.0 : 1.0), uv.y) / shrink;

  // Heel pad at bottom (slightly bolder for unmistakable silhouette at small sizes)
  vec2 pHeel = (q - vec2(-0.02, -0.45)) / vec2(0.24, 0.25);
  float dHeel = (length(pHeel) - 1.0) * 0.24;

  // Gently arched midfoot connecting heel to forefoot
  vec2 pArch = (q - vec2(0.04, -0.14)) / vec2(0.19, 0.26);
  float dArch = (length(pArch) - 1.0) * 0.19;

  // Broad forefoot ball pad
  vec2 pBall = (q - vec2(-0.01, 0.14)) / vec2(0.30, 0.25);
  float dBall = (length(pBall) - 1.0) * 0.25;

  // Smooth union of heel, arch and ball
  float k1 = 0.14;
  float h1 = clamp(0.5 + 0.5 * (dArch - dHeel) / k1, 0.0, 1.0);
  float dSole = mix(dArch, dHeel, h1) - k1 * h1 * (1.0 - h1);
  float h2 = clamp(0.5 + 0.5 * (dBall - dSole) / k1, 0.0, 1.0);
  float dFoot = mix(dBall, dSole, h2) - k1 * h2 * (1.0 - h2);

  // Five distinct rounded toes arcing along the top of the forefoot
  float dT1 = length((q - vec2(-0.22, 0.50)) / vec2(0.135, 0.155)) * 0.135 - 0.135;
  float dT2 = length((q - vec2(-0.03, 0.55)) / vec2(0.095, 0.12)) * 0.095 - 0.095;
  float dT3 = length((q - vec2(0.11, 0.51)) / vec2(0.085, 0.105)) * 0.085 - 0.085;
  float dT4 = length((q - vec2(0.23, 0.44)) / vec2(0.075, 0.092)) * 0.075 - 0.075;
  float dT5 = length((q - vec2(0.33, 0.34)) / vec2(0.065, 0.082)) * 0.065 - 0.065;
  float dToes = min(min(min(dT1, dT2), min(dT3, dT4)), dT5);

  float dAll = min(dFoot, dToes) * shrink;

  // Pebble-textured displaced shingle rim just outside the footprint edge
  float ang = atan(q.y, q.x);
  float pebbleBump = 0.018 * sin(ang * 9.0 + q.y * 12.0) + 0.012 * cos(ang * 15.0 - q.x * 10.0);
  float rimThick = (0.075 + 0.048 * p_depth) * shrink;
  float dRim = max(dAll + pebbleBump * shrink - rimThick, -(dAll + 0.015 * shrink));

  float vis = step(0.05, 1.0 - p_drain);
  float cBasin = fillw(dAll, max(0.08 * shrink, 0.03)) * vis;
  float cRim = fillw(dRim, max(0.075 * shrink, 0.03)) * vis;

  // Low-sun sweeping wet water-film sheen band gliding across the footprint basin
  float sweepPos = -0.75 + p_gleam * 1.5;
  float sheenBand = exp(-pow(abs((q.y * 0.8 + q.x * 0.45 - sweepPos) / 0.25), 2.0));
  // Bright meniscus lip right inside the foot edge where water pools against the pebbles
  float meniscus = exp(-pow(abs((dAll + 0.025 * shrink) / max(0.045 * shrink, 0.02)), 2.0));
  float wetHighlight = clamp((sheenBand * 0.95 + meniscus * 0.78) * p_sheen, 0.0, 1.0);

  // Subtle soft glow around the gleaming wet print on soft themes only
  float softGlow = (1.0 - flatMode) * EDGE * (0.30 + 0.26 * p_sheen) * vis
    * halo(max(dAll, 0.0), 0.12)
    * (1.0 - smoothstep(0.82, 0.96, max(abs(uv.x), abs(uv.y))));

  // Flat themes stay opaque and shrink cleanly to 0; soft themes also ease alpha gently as water drains
  float drainFade = mix(1.0 - smoothstep(0.55, 1.0, p_drain), 1.0, flatMode);
  float body = max(cBasin, cRim * (0.78 + 0.22 * flatMode));
  float cover = max(body * drainFade, softGlow * drainFade);

  // Colour: deep pressed rim (c1) -> pooled water basin (c0) -> bright low-sun wet sheen (c2)
  vec3 basinCol = mix(c0, c2, wetHighlight * (0.75 + 0.18 * flatMode));
  vec3 rimCol = mix(c1, c2, meniscus * 0.30 * p_sheen);

  vec3 col = mix(rimCol, basinCol, clamp(cBasin, 0.0, 1.0));
  col = inked(col, min(dAll, dRim) * 1.45);

  return vec4(col, clamp(cover, 0.0, 1.0));
}`,
});

/**
 * Northern shoreline wet shingle bed and sweeping tide-wash sheet.
 * Renders a rounded pebble shoreline oval (`c1`) washed over by an advancing and ebbing sheet of
 * translucent surf (`c0`) edged with sunlit foam lace (`c2`) as `p_tide` progresses from 0 -> 1.
 */
export const tideWashSheet = defineShape({
  name: 'tide-wash-sheet',
  about: 'A wet northern shingle shoreline patch swept by a gleaming tide wash sheet and sunlit foam lace.',
  params: {
    tide: 0,
    depth: 1,
    sheen: 1,
    scale: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float flatMode = step(EDGE, 0.2);
  float s = max(p_scale, 0.001);
  vec2 q = uv / s;

  // Gently organic shoreline pebble bed strictly inside [-0.82, 0.82] x [-0.58, 0.58]
  float edgeWave = 0.038 * sin(q.x * 5.2 + 0.8) + 0.022 * cos(q.x * 11.0 - q.y * 4.0);
  vec2 bedScale = vec2(0.80, 0.56);
  float dBed = (length(q / bedScale) - 1.0) * 0.56 + edgeWave * 0.45;
  dBed *= s;

  // Subtle shingle pebble grain inside the bed (softened in flat themes so prints stand out cleanly)
  float peb1 = sin(q.x * 22.0 + sin(q.y * 14.0)) * cos(q.y * 18.0 + cos(q.x * 12.0));
  float peb2 = sin((q.x + q.y) * 28.0) * sin((q.x - q.y) * 24.0);
  float pebbles = 0.5 + 0.28 * peb1 + 0.22 * peb2;

  // Advancing tide front sweeping across the shingle bed to wash the prints flat
  float frontPos = mix(-0.92, 0.86, p_tide);
  float surfRipple = 0.065 * sin(q.x * 6.5 + p_tide * 6.0) + 0.032 * cos(q.x * 12.0 - p_tide * 4.0);
  float dSurf = (q.y - (frontPos * 0.56 + surfRipple)) * s;
  // Wet wash covers behind the leading tide edge inside the bed
  float dWash = max(dBed, dSurf);

  // Crisp sunlit foam lace ribbon riding the leading edge of the sliding tide
  float foamHalf = (0.045 + 0.025 * p_sheen) * s;
  float dFoam = max(abs(dSurf) - foamHalf, dBed);

  // Gentle shoreline water caustic shimmer behind the foam edge (kept soft in flat themes — no zebra stripes!)
  float nearEdge = exp(-pow(max(-dSurf, 0.0) / max(0.24 * s, 0.04), 2.0));
  float caustic = pow(max(0.0, sin(q.x * 10.0 + p_tide * 7.0) * cos(q.y * 9.0 - p_tide * 4.0)), 2.0) * nearEdge;
  float inWash = fill(dWash);

  float vis = step(0.10, p_scale);
  float cBed = fill(dBed) * vis;
  float cWash = inWash * vis;
  float cFoam = fillw(dFoam, max(0.065 * s, 0.03)) * vis;

  // Soft themes: rich shoreline sheen; flat themes: crisp inked wet pebble pad + bold foam crest
  float bedAlpha = mix(0.45 + 0.22 * p_depth, 1.0, flatMode);
  float washAlpha = mix(0.68 + 0.22 * p_sheen, 1.0, flatMode);
  float haloSoft = (1.0 - flatMode) * EDGE * (0.24 + 0.18 * p_sheen) * vis
    * halo(max(dBed, 0.0), 0.10)
    * (1.0 - smoothstep(0.84, 0.96, max(abs(uv.x), abs(uv.y))));

  float solid = max(cBed * bedAlpha, max(cWash * washAlpha, cFoam));
  float cover = max(solid, haloSoft);

  // Colour: shingle pebble bed (c1) -> tide wash surf (c0) -> sunlit foam lace & subtle edge caustics (c2)
  vec3 bedCol = mix(c1, mix(c1, c0, 0.22), smoothstep(0.45, 0.9, pebbles) * (1.0 - flatMode * 0.5));
  float washSheen = clamp((caustic * 0.5 * (1.0 - flatMode * 0.7) + nearEdge * 0.28) * p_sheen, 0.0, 0.65);
  vec3 washCol = mix(c0, c2, washSheen);
  vec3 col = mix(bedCol, washCol, clamp(cWash * (0.82 + 0.12 * flatMode), 0.0, 1.0));
  col = mix(col, c2, clamp(cFoam * (0.88 + 0.12 * flatMode), 0.0, 1.0));
  col = inked(col, min(dBed, dFoam) * 1.15);

  return vec4(col, clamp(cover, 0.0, 1.0));
}`,
});
