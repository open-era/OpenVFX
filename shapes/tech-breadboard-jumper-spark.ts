// Shape for tech.breadboard-jumper-spark: a solderless plastic breadboard section with top/bottom power rail
// stripes, a recessed centre DIP canyon gap, crisp square spring-clip holes, and a soft crawling tie-bar light
// sweep that illuminates each hole in turn up to the centre gap.
import { defineShape } from '../core/define.ts';

/**
 * Solderless breadboard tie-bar grid: moulded outer bezel, bold power rail stripes, recessed centre DIP canyon
 * channel, crisp individual square spring-clip pin holes (left & right 5-hole banks), and an animated current
 * light crawling along the active middle tie-bar row from the outer jumper pin to the centre gap.
 * c0: board bezel & pin sockets (secondary), c1: power rail stripes & active hole halo (accent),
 * c2: lit spring-clip holes & copper tie-bar bus (primary).
 */
export const breadboardTieGrid = defineShape({
  name: 'breadboard-tie-grid',
  about: 'A solderless breadboard section with power rails, centre canyon gap and a tie-bar row of spring-clip holes lit by a crawling sweep.',
  params: {
    rows: 5,
    cycles: 1,
    holeGlow: 1.1,
    power: 1,
    aspect: 1.75,
    calm: 0,
  },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float asp = max(p_aspect, 0.6);
  vec2 boardHalf = vec2(0.91, 0.84);
  vec2 bv = abs(uv) - boardHalf;
  float sdBoard = length(max(bv, 0.0)) + min(max(bv.x, bv.y), 0.0);
  if (sdBoard > 0.08) return vec4(0.0);

  // Crisp outer moulded board frame (uniform visual thickness across width/height via aspect scaling).
  float rimW = max(0.044, PIXEL * 1.0);
  float dRimX = max(abs(abs(uv.x) - boardHalf.x) * asp - rimW * 0.55, abs(uv.y) - boardHalf.y - rimW * 0.5);
  float dRimY = max(abs(abs(uv.y) - boardHalf.y) - rimW * 0.55, (abs(uv.x) - boardHalf.x) * asp - rimW * 0.5);
  float dRim = min(dRimX, dRimY);

  // Top & bottom coloured power-rail bus stripes.
  float railY = 0.69;
  float railThick = max(0.066, PIXEL * 1.0);
  float dRail = max(abs(abs(uv.y) - railY) - railThick * 0.5, abs(uv.x) - 0.83);

  // Recessed centre DIP canyon channel dividing left & right tie-bar banks.
  float gapHalf = 0.085;
  float dGapWall = max(abs(abs(uv.x) - gapHalf) * asp - max(0.034, PIXEL * 0.9), abs(uv.y) - 0.56);
  float inGap = step(abs(uv.x), gapHalf) * step(abs(uv.y), 0.56);

  // Tie-bar hole grid: left bank [-0.81, -0.14] and right bank [+0.14, +0.81].
  float cols = PIXEL > 0.0 ? 4.0 : 5.0;
  float reqRows = max(3.0, floor(p_rows + 0.5));
  float rows = PIXEL > 0.0 ? min(reqRows, 5.0) : reqRows;

  float inGridY = step(abs(uv.y), 0.54);
  float sideX = abs(uv.x);
  float inBank = step(0.14, sideX) * step(sideX, 0.81) * inGridY;

  // bankX01 runs 0 at outer board edge -> 1 right beside the centre canyon gap.
  float bankX01 = clamp((0.81 - sideX) / (0.81 - 0.14), 0.0, 0.999);
  float holeCol = floor(bankX01 * cols);
  float gridY01 = clamp((uv.y + 0.54) / 1.08, 0.0, 0.999);
  float holeRow = floor(gridY01 * rows);
  float midRow = floor(rows * 0.5);
  float isActiveRow = (1.0 - step(0.5, abs(holeRow - midRow))) * step(uv.x, -0.10);

  // Smooth triangle-wave periodic cell offsets: ZERO derivative jumps at cell boundaries so fwidth() stays exact!
  float cellW = (0.81 - 0.14) / cols;
  float cellH = 1.08 / rows;
  float tx = abs(fract(bankX01 * cols) - 0.5) * cellW * asp;
  float ty = abs(fract(gridY01 * rows) - 0.5) * cellH;
  float holeRad = min(cellW * asp, cellH) * (PIXEL > 0.0 ? 0.24 : 0.30);
  float dHoleBox = max(tx, ty) - holeRad;
  float dHole = max(dHoleBox, (1.0 - inBank) * 0.5);

  // Active tie-bar light sweep crawling from left outer hole (0) to the centre canyon gap (1), stopping at the gap.
  float cyc = max(1.0, floor(p_cycles + 0.5));
  float sweepU = fract(U * cyc);
  float crawlPos = clamp(sweepU / 0.70, 0.0, 1.0);
  float sweepFade = 1.0 - smoothstep(0.72, 0.94, sweepU);
  float sweepEnv = smoothstep(0.0, 0.07, sweepU) * sweepFade * p_power;

  // Sequential per-hole illumination as the light crawls from pin 1 to pin 5, stopping crisply at the centre gap.
  float holePos = (holeCol + 0.5) / cols;
  float passed = smoothstep(holePos - 0.14, holePos + 0.04, crawlPos);
  float trailDecay = exp(-max(0.0, crawlPos - holePos) * mix(1.8, 0.85, p_calm));
  float headNear = exp(-pow(abs((holePos - crawlPos) / 0.16), 2.0));
  float activeHoleLight = isActiveRow * passed * (0.45 + 0.55 * trailDecay) * sweepEnv * clamp(p_holeGlow, 0.3, 2.0);

  // Glowing copper tie-bar bus strip connecting the 5 holes of the active row up to the centre gap edge.
  float busH = cellH * (PIXEL > 0.0 ? 0.20 : 0.25);
  float dBus = max(abs(uv.y) - busH, max(uv.x + 0.13, -0.82 - uv.x));
  float busX01 = clamp((uv.x + 0.82) / (0.82 - 0.13), 0.0, 1.0);
  float busReached = 1.0 - smoothstep(crawlPos - 0.06, crawlPos + 0.06, busX01);
  float busLit = fillw(dBus, 0.16) * busReached * sweepEnv;

  // Crisp analytic AA for periodic holes (never distorted by cell-edge fwidth jumps).
  float holeAA = PIXEL > 0.0 ? 0.0001 : max(0.012, EDGE * 0.018);
  float holeMask = (PIXEL > 0.0 ? step(dHoleBox, 0.0) : (1.0 - smoothstep(-holeAA, holeAA, dHoleBox))) * inBank;

  float rimCov = fillw(dRim, 0.18);
  float railCov = fillw(dRail, 0.18);
  float gapCov = fillw(dGapWall, 0.18);
  float holeBaseCov = holeMask * (EDGE > 0.2 ? 0.78 : 1.0);
  float activePinCov = holeMask * clamp(activeHoleLight * 1.25, 0.0, 1.0);

  // Subtle recessed plastic slab tint on soft themes only; crisp open blueprint grid on flat/pixel themes.
  float slabWash = EDGE > 0.2 ? (1.0 - step(0.0, sdBoard)) * (0.15 - 0.07 * inGap) : 0.0;
  float railHalo = EDGE > 0.2 ? EDGE * 0.52 * halo(max(dRail, 0.0), 0.09) * (1.0 - step(0.0, sdBoard)) : 0.0;
  float holeHalo = EDGE > 0.2
    ? EDGE * 0.72 * clamp(activeHoleLight, 0.0, 1.4) * halo(max(dHole, 0.0), 0.16) * inGridY * step(uv.x, -0.04)
    : 0.0;
  float busCov = EDGE > 0.2 ? busLit * 0.62 : busLit * 0.95;

  float structCov = max(max(rimCov, max(railCov, railHalo)), max(gapCov, holeBaseCov));
  float activeCov = max(max(activePinCov, holeHalo), busCov);
  float cover = clamp(max(max(structCov, activeCov), slabWash), 0.0, 1.0) * (1.0 - smoothstep(0.02, 0.07, sdBoard));

  // Colour roles: secondary (c0) outer board frame & inactive spring-clip holes, accent (c1) power rail stripes & warm hole halo,
  // primary (c2) active lit tie-bar copper bus & spring-clip holes.
  vec3 col = c0;
  // Crisp inner metallic clip glint inside inactive holes so every hole reads vividly in recoloured palettes on dark & light.
  float innerClip = (1.0 - smoothstep(0.0, holeRad * 0.62, max(tx, ty))) * holeMask * (1.0 - isActiveRow);
  col = mix(col, c1, clamp(max(railCov, railHalo) * 0.96 + gapCov * 0.62 + holeHalo * 0.78 + innerClip * 0.55, 0.0, 1.0));
  float litAmt = clamp(activePinCov + busLit * 0.85, 0.0, 1.0);
  col = mix(col, c2, clamp(litAmt * 0.92, 0.0, 1.0));
  // Bright crest shift on the leading spring-clip hole as the sweep passes over it (pure role blend).
  col = mix(col, max(c1, c2), clamp(activePinCov * headNear * 0.85, 0.0, 0.88));

  // Apply toon ink outline only to the outer board bezel, power rails and canyon walls:
  // on small periodic pin holes an outline would turn the holes into solid black ink.
  float dInkStruct = min(dRim, min(dRail, dGapWall));
  float inkD = dInkStruct * max(1.0, 0.16 / max(rimW, 0.015));
  vec3 finalRgb = EDGE > 0.2 ? col : mix(col, inked(col, inkD), clamp(max(rimCov, max(railCov, gapCov)), 0.0, 1.0));
  return vec4(finalRgb, cover);
}`,
});
