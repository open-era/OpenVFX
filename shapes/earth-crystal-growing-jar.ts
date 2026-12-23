// Shapes for earth.crystal-growing-jar: a glass science jar filled with sugar water, a horizontal wooden pencil
// laid across the rim holding a hanging cotton thread, and a multi-faceted growing crystal cluster catching
// window light one flat plane at a time.
//
// All looping motion wraps seamlessly on U (0..1) with integer cycle counts. Written in WGSL-portable GLSL ES 3.00.
import { defineShape } from '../core/define.ts';

const JAR_HELPERS_GLSL = `
float sdRoundRect(vec2 p, vec2 c, vec2 b, float r) {
  vec2 q = abs(p - c) - b + vec2(r);
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
}
float sdCapsule(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
  return length(pa - ba * h) - r;
}`;

/**
 * The upright glass jar and shimmering sugar-water solution inside it.
 * c0: sugar water liquid body (secondary), c1: crisp window glass highlights & meniscus (core), c2: inner crystal backlight (primary).
 */
export const crystalJarVessel = defineShape({
  name: 'crystal-jar-vessel',
  about:
    'Glass science jar holding a curved meniscus of c0 sugar water with c2 inner backlight and c1 glass specular highlights.',
  params: {
    /** Liquid fill fraction inside the jar body, 0.35..0.92. */
    fillLevel: 0.72,
    /** Horizontal liquid slosh phase tied to the hanging thread sway. */
    sway: 0,
    /** Window-light highlight strength, 0.25..2. */
    glint: 1,
    /** 1 for flat/solid themes (cel-shaded liquid & crisp glass rim); 0 for soft glowing themes. */
    solid: 0,
  },
  glsl: `${JAR_HELPERS_GLSL}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);

  // Chunky mason-jar silhouette: rounded main body + narrower glass neck + rolled rim lip.
  float dBody = sdRoundRect(uv, vec2(0.0, -0.15), vec2(0.55, 0.56), 0.15);
  float dNeck = sdRoundRect(uv, vec2(0.0, 0.43), vec2(0.41, 0.12), 0.045);
  float dRim = sdRoundRect(uv, vec2(0.0, 0.52), vec2(0.46, 0.048), 0.028);
  float dJar = min(min(dBody, dNeck), dRim);

  // Inner glass cavity for the sugar water solution.
  float wall = max(0.046, 0.9 * PIXEL * S);
  float dInner = sdRoundRect(uv, vec2(0.0, -0.15), vec2(0.55 - wall, 0.56 - wall), 0.12);

  // Sugar water surface height with a gentle curved meniscus and subtle sway tilt.
  float lvl = clamp(p_fillLevel, 0.3, 0.95);
  float waterTop = mix(-0.58, 0.34, lvl) + uv.x * p_sway * 0.065 + 0.012 * cos(uv.x * 6.5);
  float meniscusLift = 0.028 * pow(clamp(abs(uv.x) / 0.5, 0.0, 1.0), 3.0);
  float dWater = max(dInner, uv.y - (waterTop + meniscusLift));
  float waterA = fillw(dWater, 0.25);

  // Liquid shading: rich c0 (secondary) deepening near jar base so the submerged crystal pops with crisp contrast.
  float depthT = clamp((uv.y + 0.68) / max(waterTop + 0.68, 0.15), 0.0, 1.0);
  float depthStep = mix(depthT, floor(depthT * 3.999) / 3.0, S * 0.78);
  vec3 liqCol = mix(c0 * 0.44, c0 * 0.92, 0.28 + 0.72 * depthStep);

  // Gentle backlit refraction halo in c2 (primary) behind the submerged crystal (restrained so crystal facets stay crisp).
  float glowPool = clamp(1.0 - length((uv - vec2(0.0, -0.15)) / vec2(0.42, 0.46)), 0.0, 1.0);
  float glowAmt = mix(glowPool * glowPool, smoothstep(0.38, 0.48, glowPool) * 0.55, S);
  liqCol = mix(liqCol, c2, glowAmt * (0.28 + 0.14 * clamp(p_glint, 0.25, 2.0)));

  // Bright curved meniscus line along the top surface of the sugar water.
  float dSurf = abs(uv.y - (waterTop + meniscusLift)) - max(0.015, 0.75 * PIXEL * S);
  float surfA = fillw(max(dSurf, dInner), 0.16);
  liqCol = mix(liqCol, mix(c2, c1, 0.58), surfA * 0.82);

  // Glass outline wall & subtle translucent upper air-space glass tint.
  float dWall = abs(dJar) - max(wall * 0.52, 0.8 * PIXEL * S);
  float wallA = fillw(dWall, 0.18);
  float glassBodyA = fillw(dJar, 0.25) * mix(0.16, 0.0, S);

  // Tall curved window specular highlight streak down the left jar wall + smaller right counter-glint.
  float dSpecL = sdCapsule(uv, vec2(-0.39, -0.44), vec2(-0.39, 0.25), max(0.032, 0.85 * PIXEL * S));
  float dSpecR = sdCapsule(uv, vec2(0.41, -0.34), vec2(0.41, 0.08), max(0.018, 0.7 * PIXEL * S));
  float specA = max(fillw(dSpecL, 0.16), fillw(dSpecR, 0.15) * 0.62) * clamp(0.75 + 0.35 * p_glint, 0.45, 1.25);

  // Soft outer glass rim halo on glowing themes, safely guarded from the quad edge.
  float edgeGuard = (1.0 - smoothstep(0.85, 0.97, max(abs(uv.x), abs(uv.y))));
  float outerHalo = (1.0 - S) * EDGE * 0.24 * clamp(p_glint, 0.25, 2.0) * halo(max(dJar, 0.0), 0.10) * edgeGuard;

  float a = max(max(waterA, max(wallA, glassBodyA)), outerHalo);
  vec3 col = mix(c2, c1, 0.32);
  if (waterA > 0.05) {
    col = liqCol;
  }
  if (wallA > 0.35) {
    col = mix(mix(c0, c2, 0.55), c1, 0.38 + 0.22 * clamp(p_glint, 0.25, 2.0));
  }
  if (specA > 0.25) {
    col = mix(col, c1, clamp(specA * 0.85, 0.0, 0.9));
    a = max(a, specA * 0.82);
  }

  float dMain = min(dJar, dWater);
  float inkD = dMain * max(1.0, 0.08 / max(wall * 0.5, 1e-4));
  return vec4(inked(col, inkD), clamp(a, 0.0, 1.0));
}`,
});

/**
 * The horizontal wooden pencil resting across the top rim of the jar, with a cotton knot wrapped at the center.
 * c0: pencil body (accent), c1: bright ferrule & top bevel highlight (core), c2: shaded underside & tip cone (secondary).
 */
export const crystalJarPencil = defineShape({
  name: 'crystal-jar-pencil',
  about:
    'Wooden pencil resting across a glass jar rim in c0 with c1 ferrule and highlight, c2 shaded bevel and central thread knot.',
  params: {
    /** Pencil vertical position in uv units (rests on top of the jar rim). */
    yPos: 0.60,
    /** Highlight strength, 0.25..2. */
    glint: 1,
    /** 1 for flat/solid themes; 0 for soft glowing themes. */
    solid: 0,
  },
  glsl: `${JAR_HELPERS_GLSL}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float yp = p_yPos;
  vec2 p = uv - vec2(0.0, yp);

  // Chunky horizontal wooden pencil shaft (-0.64 to +0.58) so it reads clearly at game scale and 96px thumbnails.
  float shaftH = 0.064;
  float dShaft = sdRoundRect(p, vec2(-0.04, 0.0), vec2(0.60, shaftH), 0.02);

  // Sharpened conical tip on the right (+0.54 to +0.78).
  float tipT = clamp((p.x - 0.54) / 0.24, 0.0, 1.0);
  float tipHalf = shaftH * (1.0 - tipT);
  float dTip = max(abs(p.y) - tipHalf, max(0.54 - p.x, p.x - 0.78));

  // Eraser & metal ferrule cap on the left (-0.77 to -0.58).
  float dEraser = sdRoundRect(p, vec2(-0.70, 0.0), vec2(0.075, shaftH * 0.96), 0.028);

  // Wrapped cotton thread knot at the exact center (0, 0).
  float dKnot = sdRoundRect(p, vec2(0.0, -0.005), vec2(0.056, shaftH * 1.24), 0.026);

  float dAll = min(min(dShaft, dTip), min(dEraser, dKnot));
  float mask = fillw(dAll, 0.16) * (1.0 - smoothstep(0.88, 0.98, max(abs(uv.x), abs(uv.y))));

  // Hexagonal wooden shaft bevel shading: crisp top highlight, rich c0 mid body, shaded c2 underside.
  float vNorm = clamp(p.y / shaftH, -1.0, 1.0);
  vec3 shaftCol = mix(mix(c0, c2, 0.42), c0, smoothstep(-0.8, 0.1, vNorm));
  shaftCol = mix(shaftCol, c1, smoothstep(0.38, 0.88, vNorm) * (0.38 + 0.18 * clamp(p_glint, 0.25, 2.0)));

  // Distinct ferrule band at x in [-0.635, -0.55] and sharpened tip collar.
  float inFerrule = smoothstep(-0.64, -0.625, p.x) * (1.0 - smoothstep(-0.56, -0.545, p.x));
  float inTipWood = smoothstep(0.54, 0.56, p.x) * (1.0 - smoothstep(0.69, 0.71, p.x));
  float inLead = smoothstep(0.69, 0.71, p.x);

  vec3 col = shaftCol;
  col = mix(col, mix(c1, c0, 0.25), inFerrule);
  col = mix(col, mix(c1, c2, 0.35), inTipWood * 0.75);
  col = mix(col, c2 * 0.48, inLead);

  float knotA = fillw(dKnot, 0.16);
  if (knotA > 0.45) {
    col = mix(c1, c0, 0.22);
  }

  float edgeGuard = (1.0 - smoothstep(0.86, 0.97, max(abs(uv.x), abs(uv.y))));
  float haloA = (1.0 - S) * EDGE * 0.2 * clamp(p_glint, 0.25, 2.0) * halo(max(dAll, 0.0), 0.06) * edgeGuard;
  float a = max(mask, haloA);

  float inkD = dAll * 1.4;
  return vec4(inked(col, inkD), clamp(a, 0.0, 1.0));
}`,
});

/**
 * Multi-faceted growing crystal cluster hanging at the tip of the cotton thread.
 * Bold angular flat crystal prisms push out of the central seed and catch window light one flat plane at a time.
 * c0: luminous crystal body (primary), c1: window-light flat plane flash (core), c2: secondary prism facets & edges (accent).
 */
export const growingCrystalCluster = defineShape({
  name: 'growing-crystal-cluster',
  about:
    'Angular faceted crystal cluster growing outward from a seed: c0 crystal planes, c2 bevel prisms, c1 window-light flashes catching one flat plane at a time.',
  params: {
    /** Overall crystal cluster reach in quad half-size units (0.15..0.80). */
    growth: 0.68,
    /** Number of angular crystal prism planes pushing out around the seed (4..12). */
    facets: 7,
    /** Whole window-light sweep cycles per period (0 holds steady for opening or reduced motion). */
    cycles: 1,
    /** Constant per-play orientation phase, 0..1. */
    phase: 0,
    /** Window-light flash brightness, 0.25..2. */
    glint: 1,
    /** 1 for flat/solid themes; 0 for soft glowing themes. */
    solid: 0,
  },
  glsl: `
vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float G = max(p_growth, 0.0);
  float on = step(mix(1e-3, 1.4 * px, S), G);

  float len = length(uv);
  float ang = atan(uv.y, uv.x);
  float a0 = ang + p_phase * TURN;
  float n = clamp(floor(p_facets + 0.5), 4.0, 12.0);
  float sector = TURN / n;

  // Quantise angle into n discrete angular crystal prism sectors with strong protruding spire tips!
  float idx = floor((a0 + TURN) / sector);
  float localA = mod(a0 + TURN, sector) - sector * 0.5;
  float fMod = mod(idx, n);
  // High-contrast natural crystal prism lengths: long angular spires alternating with shorter stepped terraces.
  float fHash = fract(sin(fMod * 19.37 + p_phase * 47.1) * 43758.5453);
  float altTall = mod(idx, 2.0) * 0.22;
  float prismReach = G * (0.52 + 0.32 * fHash + altTall);

  // Sharp faceted hexagonal/quartz spire silhouette: deep crisp notches between protruding angular crystal prisms!
  float normA = abs(localA) / max(sector * 0.5, 0.15);
  float spireEdge = mix(prismReach, prismReach * 0.56, pow(normA, 0.85));
  float dCrystal = (len - spireEdge) * 0.85;
  // Inner polygonal seed crystal table so even small growth reads as a crisp faceted gem.
  float dCore = len * cos(localA * 0.85) - G * 0.36;
  float d = min(dCrystal, dCore);

  float mask = fillw(d, 0.16) * (1.0 - smoothstep(0.88, 0.98, len)) * on;

  // Internal flat crystal plane subdivision: crisp left/right bevel planes + central seed table facet.
  float inTable = step(len * cos(localA * 0.85), G * 0.38);
  float bevelSide = step(0.0, localA);
  // Crisp thin bevel ridge lines along each crystal spine and table edge.
  float spineDist = abs(localA) * len;
  float tableDist = abs(len * cos(localA * 0.85) - G * 0.38);
  float ridgeDist = min(spineDist, tableDist);
  float ridgeLine = 1.0 - smoothstep(max(0.006, 0.45 * px), max(0.02, 1.1 * px), ridgeDist);

  // Window light sweeps cleanly around the crystal, catching ONE flat plane brightly at a time!
  float cyc = max(0.0, floor(p_cycles + 0.5));
  float lightAng = TURN * (U * cyc + p_phase * 0.7) + 0.8;
  float facetCenterAng = (idx + 0.5) * sector - p_phase * TURN;
  float align = 0.5 + 0.5 * cos(facetCenterAng - lightAng);
  // Sharp specular catch on the active flat plane (high exponent so only 1-2 flat planes flash bright at once).
  float planeFlash = pow(align, 9.0) * (0.55 + 0.45 * bevelSide);
  float windowCatch = clamp(planeFlash * clamp(p_glint, 0.25, 2.0), 0.0, 1.0);

  // Rich jewel-like facet shading so individual planes never wash out to flat white in neon:
  // - Even planes paint rich c0 (primary), odd planes paint vibrant c2 (accent).
  // - Left bevel shaded (0.62), right bevel lit (1.08) for razor-sharp 3D crystal geometry!
  // - Active window-lit plane flashes crisp luminous c1 (core).
  float altPlane = mod(idx, 2.0);
  vec3 baseFace = mix(c0, c2, altPlane * 0.76);
  baseFace *= mix(0.62, 1.06, bevelSide);
  // Central seed table shows deeper translucent core refraction with a crisp bright rim.
  baseFace = mix(baseFace, mix(c0, c2, 0.35) * 0.88, inTable * 0.65);

  vec3 col = mix(baseFace, c1, clamp(windowCatch * 0.92 + ridgeLine * 0.42, 0.0, 0.95));

  // Subtle restrained crystal rim glow on soft themes so facets stay sharp and readable.
  float edgeGuard = (1.0 - smoothstep(0.84, 0.97, len));
  float glowA = (1.0 - S) * EDGE * (0.26 + 0.22 * clamp(p_glint, 0.25, 2.0)) * halo(max(d, 0.0), 0.11) * edgeGuard * on;
  float a = max(mask, glowA);

  float inkD = d * max(1.0, 0.065 / max(G * 0.35, 1e-4));
  return vec4(inked(col, inkD), clamp(a, 0.0, 1.0));
}`,
});
