// Shapes for beam.entrance-spotlight-ring: parting pleated arena curtain with light seam,
// corner ring apron with ropes, pivoting overhead followspot shaft, and softening floor spotlight pool.
import { defineShape } from '../core/define.ts';

/**
 * Heavy pleated arena entrance curtain parting down the centre to reveal a blinding vertical seam of light.
 * c0: pleated arena curtain drape (secondary), c1: spilling seam light & rim spill (primary),
 * c2: hot white light seam core (core).
 */
export const arenaCurtainSeam = defineShape({
  name: 'arena-curtain-seam',
  about:
    'A pleated arena entrance curtain parting vertically to reveal a bright seam of light. ' +
    'c0 is the pleated curtain, c1 the spilling doorway light, c2 the hot seam core.',
  params: {
    open: 0.5,
    solid: 0,
    chunk: 1,
    gapScale: 1,
  },
  thin: '',
  glsl: `
vec4 curtOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  // Outer doorway arch frame (-0.72..+0.72, -0.78..+0.78).
  vec2 qBox = abs(uv) - vec2(0.70, 0.74);
  float dArch = length(max(qBox, 0.0)) + min(max(qBox.x, qBox.y), 0.0) - 0.05;
  float archMask = fillw(dArch, 0.4);

  // Opening vertical seam width expands smoothly with p_open * p_gapScale, keeping generous pleated drapes on both sides.
  float gapT = clamp(p_open, 0.0, 1.0) * clamp(p_gapScale, 0.35, 1.6);
  float gapHalf = min(0.40, (0.03 + 0.24 * gapT) * (0.88 + 0.20 * clamp((0.75 - uv.y) / 1.5, 0.0, 1.0)));
  // Curved curtain drape inner edge parting left and right.
  float dSeam = abs(uv.x) - gapHalf;
  float seamMask = fillw(max(dSeam, dArch + 0.03), 0.35);

  // Pleated vertical fabric folds on the two parted curtain panels.
  float panelDist = max(0.0, abs(uv.x) - gapHalf);
  float pleat = 0.5 + 0.5 * cos(panelDist * 26.0 + sign(uv.x) * 0.4);
  float pleatBand = mix(pleat, step(0.45, pleat), S * 0.75);
  float rimLit = exp(-panelDist * 7.5) * clamp(0.4 + 0.8 * p_open, 0.0, 1.2);

  // Curtain body in vivid c0 (secondary), lit along the parting edge by spilling c1/c2 light.
  vec3 drapeCol = mix(c0 * mix(0.54, 0.72, S), c0 * mix(0.84, 0.96, S), pleatBand);
  drapeCol = mix(drapeCol, mix(c1, c2, 0.45), clamp(rimLit * 0.72, 0.0, 0.85));

  // Curtain lintel / top valance bar across y = +0.70.
  float dValance = max(abs(uv.y - 0.70) - 0.09, abs(uv.x) - 0.76);
  float valMask = fillw(dValance, 0.35);
  vec3 valCol = mix(c0 * 0.65, c1, 0.35);

  // Blinding vertical seam of light glowing out from behind the parted curtains.
  float seamCenter = 1.0 - clamp(abs(uv.x) / max(gapHalf, 0.03), 0.0, 1.0);
  vec3 seamCol = mix(c1, c2, clamp(0.42 + 0.58 * seamCenter, 0.0, 1.0));
  float seamHalo = (1.0 - S) * EDGE * halo(max(dSeam, 0.0), 0.24) * archMask * (0.45 + 0.55 * p_open);

  float dCurtPanel = max(dArch, -dSeam);
  float panelMask = fillw(dCurtPanel, 0.38);

  vec4 outCol = vec4(seamCol, seamMask);
  outCol = curtOver(vec4(inked(drapeCol, dCurtPanel), panelMask), outCol);
  outCol = curtOver(vec4(mix(c1, c2, 0.55), seamHalo * 0.65), outCol);
  outCol = curtOver(vec4(inked(valCol, dValance), valMask), outCol);

  // Subtle floor threshold spill line right under the open seam.
  float dThresh = max(abs(uv.y + 0.72) - max(0.035 * p_chunk, 0.9 * px), abs(uv.x) - gapHalf * 1.35);
  outCol = curtOver(vec4(c2, fillw(dThresh, 0.3) * clamp(p_open, 0.0, 1.0)), outCol);

  return outCol;
}`,
});

/**
 * Corner of the boxing/combat-sport ring apron with padded corner post, canvas deck edge, and three taut ropes.
 * c0: ring apron skirt & canvas deck (secondary), c1: padded corner post & taut ropes (accent),
 * c2: illuminated apron edge gleam when the spotlight arrives (core).
 */
export const arenaRingApron = defineShape({
  name: 'arena-ring-apron',
  about:
    'A perspective corner of a combat-sport ring apron with a padded post and three taut ropes. ' +
    'c0 is the canvas skirt, c1 the accent post and ropes, c2 the spotlight arrival gleam.',
  params: {
    lit: 0.2,
    solid: 0,
    chunk: 1,
  },
  thin: '',
  glsl: `
float segSdf(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
  return length(pa - ba * h);
}
vec4 apronOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  // Angled ring apron deck & vertical skirt along the right side of the stage.
  // Corner sits at (-0.18, -0.22), receding up-right to (+0.78, +0.10) and down-right skirt to y = -0.68.
  float deckTopY = -0.22 + (uv.x + 0.18) * 0.32;
  float deckBotY = -0.66 + (uv.x + 0.18) * 0.26;
  float dSkirt = max(max(-0.20 - uv.x, uv.x - 0.78), max(uv.y - deckTopY, deckBotY - uv.y));
  // Crisp canvas deck lip tucked neatly under the bottom rope so the 3 ropes silhouette clearly above it.
  float canvasBackY = deckTopY + 0.15;
  float dCanvas = max(max(-0.14 - uv.x, uv.x - 0.78), max(uv.y - canvasBackY, deckTopY - uv.y));

  float skirtMask = fillw(dSkirt, 0.35);
  float canvasMask = fillw(dCanvas, 0.35);

  float litAmt = clamp(p_lit, 0.0, 1.2);
  // Apron skirt in rich c0 (secondary) with decorative stitched trim band in c1 (accent).
  vec3 skirtCol = mix(c0 * mix(0.62, 0.78, S), mix(c0, c1, 0.35), 0.35 + 0.45 * litAmt);
  float dTrim = abs(uv.y - (deckTopY - 0.10)) - max(0.03 * p_chunk, 0.95 * px);
  skirtCol = mix(skirtCol, c1, fillw(dTrim, 0.3) * 0.85);
  // Canvas deck brightens cleanly as the spotlight pool arrives on the apron.
  vec3 canvasCol = mix(c0 * mix(0.76, 0.86, S), mix(c1, c2, 0.55), clamp(0.25 + 0.62 * litAmt, 0.0, 0.92));

  // Padded corner ring post standing at x = -0.16 from y = -0.24 up to +0.62.
  float dPost = segSdf(uv, vec2(-0.16, -0.24), vec2(-0.16, 0.62)) - max(0.092, 1.35 * px);
  float postMask = fillw(dPost, 0.32);
  vec3 postCol = mix(c1 * 0.86, c2, clamp(0.22 + 0.45 * smoothstep(-0.22, -0.10, uv.x) + 0.32 * litAmt, 0.0, 0.92));

  // Three taut perspective ring ropes with crisp open spacing stretching from the corner post up-right.
  float ropeW = max(0.028 * p_chunk, 0.95 * px);
  float dR0 = segSdf(uv, vec2(-0.14, 0.54), vec2(0.76, 0.82)) - ropeW;
  float dR1 = segSdf(uv, vec2(-0.14, 0.28), vec2(0.76, 0.56)) - ropeW;
  float dR2 = segSdf(uv, vec2(-0.14, 0.02), vec2(0.76, 0.30)) - ropeW;
  float dRopes = min(dR0, min(dR1, dR2));
  float ropeMask = fillw(dRopes, 0.3);
  vec3 ropeCol = mix(c1, c2, clamp(0.28 + 0.52 * litAmt, 0.0, 0.9));

  // Apron arrival rim glint right along the front canvas edge.
  float dEdge = segSdf(uv, vec2(-0.18, -0.22), vec2(0.76, 0.08)) - max(0.024 * p_chunk, 0.85 * px);
  float edgeMask = fillw(dEdge, 0.3);

  vec4 outCol = vec4(inked(canvasCol, dCanvas), canvasMask);
  outCol = apronOver(vec4(inked(skirtCol, dSkirt), skirtMask), outCol);
  outCol = apronOver(vec4(inked(ropeCol, dRopes * 2.2), ropeMask), outCol);
  outCol = apronOver(vec4(inked(postCol, dPost), postMask), outCol);
  outCol = apronOver(vec4(c2, edgeMask * (0.35 + 0.65 * litAmt)), outCol);

  return outCol;
}`,
});

/**
 * Overhead volumetric followspot shaft descending from the arena rafters and pivoting toward the advancing floor pool.
 * c0: primary spotlight shaft, c1: outer volumetric shimmer rays (accent), c2: hot beam core (core).
 */
export const followspotBeam = defineShape({
  name: 'followspot-beam',
  about:
    'An angled overhead arena followspot shaft that pivots to follow the floor pool. ' +
    'c0 is the main beam, c1 the accent ray fringe, c2 the hot central axis.',
  params: {
    aimX: 0,
    aimY: -0.6,
    width: 1,
    soft: 1,
    solid: 0,
    shimmer: 0,
  },
  thin: '',
  glsl: `
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  // Work in round aspect-matched coordinates so cone width and landing point stay exact.
  vec2 p = vec2(uv.x * ASPECT, uv.y);
  // Spotlight rig lamp sits overhead in the rafters and aims straight onto (aimX * ASPECT, aimY).
  vec2 rig = vec2((-0.18 + p_aimX * 0.25) * ASPECT, 0.86);
  vec2 tgt = vec2(p_aimX * ASPECT, p_aimY);
  vec2 axis = tgt - rig;
  float len = max(length(axis), 0.2);
  vec2 dir = axis / len;
  vec2 perp = vec2(-dir.y, dir.x);

  vec2 rel = p - rig;
  float along = dot(rel, dir) / len;
  float across = dot(rel, perp);

  // Cone broadens smoothly from the tight rafter lens (0.09) to the floor pool width.
  float wK = clamp(p_width, 0.45, 1.85);
  float halfW = mix(0.09, 0.44 * wK, clamp(along, 0.0, 1.0));
  float tCross = abs(across) / max(halfW, 0.05);

  // Soft volumetric spotlight shaft with subtle internal dust-ray modulation and clean quad edge fade.
  float edgeSoft = mix(0.32, 0.85, clamp(p_soft * 0.5, 0.0, 1.0));
  float coneBody = (1.0 - smoothstep(1.0 - edgeSoft, 1.0 + edgeSoft * 0.45, tCross));
  float quadGuard = (1.0 - smoothstep(0.76, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.76, 0.98, abs(uv.y)));
  float span = smoothstep(-0.04, 0.10, along) * (1.0 - smoothstep(0.84, 1.08, along)) * quadGuard;
  float rays = 0.82 + 0.18 * cos(tCross * 6.2831853 + p_shimmer);

  float coreAxis = exp(-tCross * tCross * 4.2) * span;
  float softA = clamp((coneBody * span * rays * 0.50 + coreAxis * 0.36) * clamp(wK * 0.7 + 0.3, 0.4, 1.35), 0.0, 0.86);
  vec3 softCol = mix(c1, c0, clamp(1.0 - tCross * 0.65, 0.15, 0.92));
  softCol = mix(softCol, c2, clamp(coreAxis * 0.82, 0.0, 0.9));

  // Flat themes (toon / pixel): crisp opaque stylized followspot lens hood + 3 bold converging beam rays.
  float raySpan = smoothstep(0.06, 0.16, along) * (1.0 - smoothstep(0.82, 0.94, along));
  float rayW = max(0.064 * clamp(wK, 0.58, 1.35), 1.35 * px);
  float dR0 = abs(across) - rayW * 0.55;
  float dR1 = abs(across - halfW * 0.66) - rayW * 0.45;
  float dR2 = abs(across + halfW * 0.66) - rayW * 0.45;
  float dRays = min(dR0, min(dR1, dR2));
  float raysFlat = fillw(dRays, 0.32) * raySpan;

  // Overhead followspot lamp housing circle at rig.
  float dLamp = length(p - vec2(rig.x, 0.78)) - 0.12 * clamp(wK, 0.6, 1.3);
  float lampFlat = fillw(dLamp, 0.32);

  float flatA = clamp(max(raysFlat, lampFlat), 0.0, 1.0);
  vec3 flatCol = mix(c1, c0, step(dR0, min(dR1, dR2)) * 0.55);
  flatCol = mix(flatCol, c2, lampFlat);
  float dFlat = min(dLamp, mix(1.0, dRays * 2.5, raySpan));
  flatCol = inked(flatCol, dFlat);

  return vec4(mix(softCol, flatCol, S), mix(softA, flatA, S));
}`,
});

/**
 * Perspective oval round floor spotlight pool that opens from the curtain seam, slides forward,
 * and softens its edge as it reaches the ring apron.
 * c0: bright pool fill (primary), c1: feathered outer halo & stride ring (accent), c2: hot white centre (core).
 */
export const floorSpotPool = defineShape({
  name: 'floor-spot-pool',
  about:
    'A perspective round floor spotlight pool whose edge softens as it slides toward the ring apron. ' +
    'c0 is the pool body, c1 the accent outer rim, c2 the bright centre.',
  params: {
    radius: 0.72,
    softness: 0.35,
    pulse: 0,
    solid: 0,
    chunk: 1,
  },
  thin: '',
  glsl: `
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  // Perspective oval floor pool (aspect ~2.3:1).
  vec2 q = vec2(uv.x, uv.y * 2.25);
  float r = length(q);
  float R = max(p_radius, 0.08);
  float soft = clamp(p_softness, 0.08, 1.4);

  // Soft-theme pool: starts crisp-edged near curtain, feathers wider and softer as softness climbs toward ring apron.
  float innerR = R * clamp(1.0 - 0.42 * soft, 0.25, 0.92);
  float outerR = R * (1.0 + 0.24 * soft);
  float quadGuard = 1.0 - smoothstep(0.76, 0.98, max(abs(uv.x), abs(uv.y)));
  float poolSoft = (1.0 - smoothstep(innerR, outerR, r)) * quadGuard;
  // Subtle crisp rim glow ring when edge is tighter, softening into a wide accent halo as softness rises.
  float rimBand = exp(-pow(abs((r - R * 0.92) / max(0.06 + 0.14 * soft, 0.05)), 2.0)) * quadGuard;
  float coreSpot = (1.0 - smoothstep(0.0, R * (0.58 + 0.12 * p_pulse), r)) * quadGuard;

  float softA = clamp(poolSoft * 0.88 + rimBand * 0.45, 0.0, 0.96);
  vec3 softCol = mix(c1, c0, clamp(poolSoft * 1.15, 0.0, 1.0));
  softCol = mix(softCol, c2, clamp(coreSpot * (0.72 + 0.22 * p_pulse), 0.0, 0.96));

  // Flat themes (toon / pixel): crisp opaque concentric cel-shaded floor pool with outer accent feather ring!
  float dOut = (r - outerR * 0.92) * 0.45;
  float dMid = (r - R * 0.72) * 0.45;
  float dCore = (r - R * 0.42) * 0.45;
  float outM = fillw(dOut, 0.35);
  float midM = fillw(dMid, 0.35);
  float coreM = fillw(dCore, 0.35);
  // As softness increases, the outer accent ring visibly broadens around the inner pool!
  vec3 flatCol = mix(c1, c0, midM);
  flatCol = mix(flatCol, c2, coreM * (0.75 + 0.2 * p_pulse));
  flatCol = inked(flatCol, dOut);

  return vec4(mix(softCol, flatCol, S), mix(softA, outM, S));
}`,
});
