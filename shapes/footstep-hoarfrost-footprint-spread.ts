import { defineShape } from '../core/index.ts';

/**
 * Custom fragment shapes for `footstep.hoarfrost-footprint-spread`.
 *
 * Paints exclusively with theme role slots (`c0`, `c1`, `c2`, `INK`), stays inside the quad via `quadMask`,
 * avoids translucent alpha in flat themes (`EDGE < 0.2`), and converts cleanly to WGSL.
 */

const COMMON = /* glsl */ `
float sdBox2(vec2 p, vec2 b) {
  vec2 d = abs(p) - b;
  return length(max(d, vec2(0.0))) + min(max(d.x, d.y), 0.0);
}
`;

/**
 * Damp wooden floorboard plank with wood grain seams and a crisp stamped boot footprint
 * (separated heel pad, arched waist, and treaded forefoot sole).
 * Thaws/recedes smoothly along the grain via `p_reveal` rather than shrinking into a miniature card.
 */
export const heelPrintPlank = defineShape({
  name: 'footstep-hoarfrost-footprint-spread-plank',
  about: 'Damp wooden floorboard plank section carrying a deeply stamped boot heel and treaded sole print.',
  params: {
    depth: 1,
    plank: 1,
    frost: 0,
    reveal: 1,
  },
  glsl: /* glsl */ `
${COMMON}

vec4 shape(vec2 uv) {
  float quadMask = (1.0 - smoothstep(0.80, 0.97, max(abs(uv.x), abs(uv.y))));
  if (quadMask <= 0.001) return vec4(0.0);

  float softMode = smoothstep(0.10, 0.30, EDGE);
  float reveal = clamp(p_reveal, 0.0, 1.0);
  if (reveal <= 0.01) return vec4(0.0);

  float depthAmt = clamp(p_depth, 0.35, 1.85);
  float plankHalfY = clamp(0.44 * p_plank, 0.24, 0.68);
  float frostAmt = clamp(p_frost, 0.0, 1.0);

  // Damp wooden floorboard strip bounded cleanly at y = +-plankHalfY; dissolves along grain via reveal.
  float plankSpanX = 0.82 * (0.18 + 0.82 * reveal);
  float dPlank = sdBox2(uv, vec2(plankSpanX, plankHalfY * (0.25 + 0.75 * smoothstep(0.0, 0.35, reveal)))) - 0.015;
  float xFeather = smoothstep(plankSpanX + 0.04, plankSpanX - 0.22, abs(uv.x));

  // Bold unmistakable two-part boot footprint centered on the plank (facing +x):
  // 1) Heel pad centered at (-0.28, 0.0): rounded D-shape with flat front breast.
  vec2 heelP = (uv - vec2(-0.30, 0.0)) / vec2(0.20, 0.195);
  float dHeel = max((length(heelP) - 1.0) * 0.195, uv.x - (-0.12));

  // 2) Forefoot sole centered at (+0.23, 0.0): broad oval tapering to rounded toe.
  float toeTaper = 1.0 - 0.18 * smoothstep(0.18, 0.54, uv.x);
  vec2 soleP = (uv - vec2(0.23, 0.0)) / vec2(0.30, 0.225 * toeTaper);
  float dSole = max((length(soleP) - 1.0) * 0.225, 0.00 - uv.x);

  float dBoot = min(dHeel, dSole);
  // Crisp transverse boot-sole tread lug grooves inside the footprint.
  float treadWave = 0.5 + 0.5 * sin(uv.x * 54.0);
  float treadGroove = smoothstep(0.38, 0.78, treadWave) * step(dBoot, -0.025);

  // Subtle damp wood grain running parallel to the plank length.
  float grain = 0.5 + 0.5 * sin(uv.y * 40.0 + 1.5 * sin(uv.x * 5.0 + uv.y * 6.0));
  float plankEdgeRim = (1.0 - smoothstep(0.0, 0.055, abs(abs(uv.y) - plankHalfY))) * step(abs(uv.x), plankSpanX);

  // Dissolve mask for flat themes so the board recedes cleanly along its wood grain without rounding into an oval.
  float revealClipFlat = step(abs(uv.x), plankSpanX) * step(0.06, reveal);

  float ew = mix(0.014, 0.052, softMode);
  float plankSoft = smoothstep(ew, -ew, dPlank) * xFeather * reveal;
  float plankFlat = step(0.0, -dPlank) * revealClipFlat;
  float bootSoft = smoothstep(ew * 0.85, -ew * 0.85, dBoot) * smoothstep(0.0, 0.35, reveal);
  float bootFlat = step(0.0, -dBoot) * revealClipFlat;

  // Inner boot-stamp rim bevel (sharper with printDepth).
  float bootRim = exp(-pow(abs(dBoot / (0.024 + 0.015 * depthAmt)), 2.0)) * smoothstep(0.0, 0.35, reveal);
  float bootRimFlat = step(-0.034 * depthAmt, dBoot) * step(dBoot, 0.012) * revealClipFlat;

  // Radial frost glaze washing over the damp plank from the heel center (-0.26, 0).
  float rHeel = length(uv - vec2(-0.26, 0.0));
  float frostWash = smoothstep(frostAmt * 0.94 + 0.08, frostAmt * 0.65 - 0.08, rHeel) * step(0.02, frostAmt);

  // Colour roles:
  // c0 = secondary (damp plank timber & recessed boot stamp interior),
  // c1 = primary (frost-rimmed boot bevel, tread ridges & frosted plank sheen),
  // c2 = accent (icy plank-seam border & glazed tread highlights).
  vec3 woodCol = mix(c0, mix(c0, INK, 0.45), 0.25 * (1.0 - grain) + 0.18);
  woodCol = mix(woodCol, c1, frostWash * 0.44);
  woodCol = mix(woodCol, c2, plankEdgeRim * (0.48 + 0.45 * frostAmt));

  // Deep recessed boot print darkened by printDepth, with crisp frosted bevel rim and tread bars.
  vec3 printCol = mix(c0, INK, clamp(0.32 + 0.28 * depthAmt, 0.35, 0.72));
  printCol = mix(printCol, c1, treadGroove * (0.34 + 0.26 * depthAmt));
  printCol = mix(printCol, c2, treadGroove * frostAmt * 0.38);

  float bootMix = mix(bootFlat, bootSoft, softMode);
  vec3 col = mix(woodCol, printCol, bootMix * 0.92);

  float rimMix = mix(bootRimFlat, bootRim, softMode);
  col = mix(col, c1, clamp(rimMix * (0.58 + 0.30 * depthAmt), 0.0, 0.92));

  // Crisp ink border around plank edges & stamped boot silhouette in flat themes.
  float plankInk = step(-0.034, dPlank) * step(dPlank, 0.018) * revealClipFlat;
  float bootInk = step(-0.022, dBoot) * step(dBoot, 0.016) * revealClipFlat;
  float anyInk = clamp(plankInk + bootInk * 0.85, 0.0, 1.0);
  col = mix(col, INK, (1.0 - softMode) * anyInk * 0.84);

  float aSoft = clamp(plankSoft * (0.56 + 0.24 * frostWash) + bootSoft * 0.44 + bootRim * 0.58 + plankEdgeRim * 0.52 * reveal, 0.0, 1.0) * quadMask;
  float aFlat = max(max(plankFlat, bootFlat), step(0.5, anyInk)) * step(0.06, reveal) * step(0.10, quadMask);

  float alpha = mix(aFlat, aSoft, softMode);
  return vec4(col, clamp(alpha, 0.0, 1.0));
}
`,
});

/**
 * Six-pointed (configurable 4..8) dendritic hoarfrost star spreading outward in fine branched ice-fern
 * needles from the cursed heel print and stopping neatly at the damp plank's edges.
 */
export const hoarfrostStar = defineShape({
  name: 'footstep-hoarfrost-footprint-spread-rime',
  about: 'Spreading dendritic hoarfrost star with branched crystal needles clipped neatly to the floorboard plank edge.',
  params: {
    spread: 1,
    needles: 6,
    branch: 1,
    plank: 1,
  },
  glsl: /* glsl */ `
const float PI = 3.14159265;
const float TAU = 6.2831853;

vec4 shape(vec2 uv) {
  float quadMask = (1.0 - smoothstep(0.80, 0.97, max(abs(uv.x), abs(uv.y))));
  if (quadMask <= 0.001) return vec4(0.0);

  float softMode = smoothstep(0.10, 0.30, EDGE);
  float spread = clamp(p_spread, 0.0, 1.0);
  if (spread <= 0.01) return vec4(0.0);

  float arms = max(4.0, floor(p_needles + 0.5));
  float branchAmt = clamp(p_branch, 0.3, 1.9);
  float plankHalfY = clamp(0.44 * p_plank, 0.24, 0.68);

  // Stop neatly at the damp floorboard plank's parallel seam edges!
  float dPlankY = abs(uv.y) - plankHalfY;
  float plankClipSoft = (1.0 - smoothstep(-0.025, 0.025, dPlankY)) * (1.0 - smoothstep(0.68, 0.84, abs(uv.x)));
  float plankClipFlat = step(abs(uv.y), plankHalfY) * step(abs(uv.x), 0.82);

  // Origin right on the stamped heel print (-0.26, 0.0).
  vec2 p = uv - vec2(-0.26, 0.0);
  float r = length(p);
  float maxR = 0.94 * spread;
  float ang = atan(p.y, p.x);

  // Fold polar space into symmetric crystal sectors.
  float sector = TAU / arms;
  float localAng = abs(mod(ang + sector * 0.5, sector) - sector * 0.5);

  // Coordinates along the primary crystal spine (ax) and perpendicular to it (ay).
  float ax = r * cos(localAng);
  float ay = r * sin(localAng);

  // Main sharp crystalline spine tapering gracefully to a needle tip at maxR.
  float tSpine = clamp(ax / max(maxR, 0.05), 0.0, 1.0);
  float spineHalfW = (0.048 * (1.0 - 0.78 * pow(tSpine, 0.85)) + 0.009) * smoothstep(maxR + 0.04, maxR - 0.04, ax);
  float dSpine = ay - spineHalfW;

  // Fine herringbone side-needles branching outward at 60 degrees and tapering naturally to feathery crystal tips!
  float frondFreq = mix(6.5 + 2.2 * branchAmt, 12.0 + 4.0 * branchAmt, softMode);
  float chevron = fract((ax - ay * 0.72) * frondFreq);
  float dFrondLine = abs(chevron - 0.5) / frondFreq;
  float naturalJagged = 0.82 + 0.24 * sin(ax * 24.0 + 0.8);
  float frondSpan = (0.14 + 0.14 * branchAmt) * naturalJagged * sin(clamp(tSpine * 1.05, 0.0, 1.0) * PI) * smoothstep(0.08, 0.20, ax);
  float tipTaper = 1.0 - 0.85 * smoothstep(0.25, 1.0, ay / max(frondSpan, 0.02));
  float frondHalfW = mix(0.016 + 0.006 * branchAmt, 0.012 + 0.006 * branchAmt, softMode) * tipTaper;
  float dFrond = max(dFrondLine - frondHalfW, ay - frondSpan);
  float frondCap = step(ax, maxR * 0.94);

  // Central hexagonal frost rosette stamped directly under the heel.
  float rosetteR = (0.13 + 0.07 * spread) * (1.0 + 0.14 * cos(localAng * arms));
  float dRosette = r - rosetteR;

  // Frost rim collecting neatly right along the plank's edge where the crystal needles meet the seam!
  float seamTouch = smoothstep(maxR + 0.06, maxR - 0.18, r) * (1.0 - smoothstep(0.0, 0.10, abs(dPlankY)));
  float dSeamFrost = abs(dPlankY) - (0.032 * smoothstep(maxR + 0.04, maxR - 0.22, r));

  float dPrimaryStar = min(dSpine, dRosette);
  float dCrystal = min(dPrimaryStar, mix(1.0, dFrond, frondCap));
  dCrystal = min(dCrystal, dSeamFrost);

  float ew = mix(0.012, 0.038, softMode);
  float crySoft = smoothstep(ew, -ew, dCrystal) * plankClipSoft;
  float cryFlat = step(0.0, -dCrystal) * plankClipFlat;

  // Prismatic crystal facet shimmer along the needles & rosette.
  float facet = 0.5 + 0.5 * sin(r * 28.0 - localAng * 12.0 + U * TAU);
  float coreSpine = (1.0 - smoothstep(-0.010, 0.030, dPrimaryStar));

  // Colour roles:
  // c0 = core/primary (blazing white-ice central rosette & main crystal spine cores),
  // c1 = primary (hoarfrost needles, branched fern side-fronds & plank-seam frost line),
  // c2 = accent (icy prismatic facets, needle tips & chilled edge shimmer).
  vec3 colSoft = mix(c1, c2, clamp(0.32 + 0.45 * facet + 0.48 * seamTouch, 0.0, 0.88));
  colSoft = mix(colSoft, c0, clamp(coreSpine * 0.92, 0.0, 0.96));

  vec3 colFlat = c1;
  colFlat = mix(colFlat, c2, step(0.45, max(step(0.0, -dFrond) * frondCap, seamTouch)));
  colFlat = mix(colFlat, c0, step(0.45, coreSpine));

  // In flat themes, outline ONLY the bold primary star & rosette (not the fine side-fronds!) so
  // branched ice needles read as crisp bright frost fronds rather than a dark ink blotch!
  float outline = step(-0.022, dPrimaryStar) * step(dPrimaryStar, 0.015) * plankClipFlat;
  colFlat = mix(colFlat, INK, outline * 0.82);

  float aSoft = clamp(crySoft * (0.76 + 0.24 * facet + 0.25 * coreSpine), 0.0, 1.0) * quadMask;
  float aFlat = max(cryFlat, outline) * step(0.10, quadMask);

  vec3 col = mix(colFlat, colSoft, softMode);
  float alpha = mix(aFlat, aSoft, softMode);
  return vec4(col, clamp(alpha, 0.0, 1.0));
}
`,
});
