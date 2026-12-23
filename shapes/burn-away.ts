// Screen shapes for transition.burn-away: the charred paper cover (burnChar) and the glowing combustion front
// (burnEdge), split into two shapes so each is its own named part with its own colours and sizing.
// uv is -1..1 across the screen; uv * vec2(ASPECT, 1.0) gives round screen coordinates 2 units tall.
import { defineShape } from '../core/define.ts';

/**
 * Shared progress maps for the burning and crumbling paper sheet.
 * Returns vec4(burnMap, crumbleMap, grain, flakeSeam):
 * - burnMap in [0.04, 0.96]: when this pixel ignites and chars during burn-in (p_burn 0..1).
 * - crumbleMap in [0.04, 0.96]: continuous field where Voronoi flake borders crack open first and each solid
 *   polygonal ash flake detaches and shrinks away during crumble-out (p_crumble 0..1).
 * - grain in [0, 1]: multi-scale fibrous paper scorch noise.
 * - flakeSeam in [0, 1]: irregular polygonal Voronoi fracture crack weight between detaching ash flakes.
 */
const BURN_FIELD = `
vec4 burnMaps(vec2 uv) {
  vec2 q = uv * vec2(ASPECT, 1.0);
  vec2 dir = vec2(cos(p_angle), sin(p_angle));
  float maxProj = max(abs(dir.x) * ASPECT + abs(dir.y), 0.001);
  float sidePos = clamp((dot(q, dir) / maxProj) * 0.5 + 0.5, 0.0, 1.0);
  float sp = fract(PLAY * 13.71);
  float sp2 = fract(PLAY * 29.17);
  vec2 seedOff = vec2(sp * 9.3, sp2 * 9.3);

  float n1 = fbm(q * 2.1 + seedOff);
  float n2 = fbm(q * 5.6 - seedOff * 0.6 + vec2(3.7, 8.2));
  float grain = clamp(n1 * 0.62 + n2 * 0.38, 0.0, 1.0);

  // Scattered ignition holes spread across the page; blended in by p_scatter.
  float spotMin = 2.0;
  float spanX = ASPECT * 0.74;
  float spanNorm = max(ASPECT * 0.90, 0.90);
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    float hx = (hash21(vec2(fi + 1.3, sp * 19.0 + 0.7)) * 2.0 - 1.0) * spanX;
    float hy = (hash21(vec2(fi + 5.1, sp2 * 23.0 + 1.9)) * 2.0 - 1.0) * 0.72;
    float stagger = hash21(vec2(fi + 9.7, sp * 11.0)) * 0.22;
    float dist = length(q - vec2(hx, hy)) / spanNorm + stagger;
    spotMin = min(spotMin, dist);
  }
  float spotPos = clamp(spotMin, 0.0, 1.0);

  float baseField = mix(sidePos, spotPos, p_scatter);
  float ragOff = (grain - 0.5) * 0.56 * p_ragged;
  float burnMap = clamp((baseField + ragOff + 0.29) / 1.58, 0.0, 1.0) * 0.92 + 0.04;

  // Organic jittered Voronoi paper flakes: rotated, warped polygonal chunks (4-cell seamless neighborhood).
  vec2 rotQ = rot2(0.54 + sp * 1.2) * q;
  float cellScale = 3.0 + 2.4 * p_ragged;
  vec2 flakeWarp = vec2(n1 - 0.5, n2 - 0.5) * (0.62 + 0.58 * p_ragged);
  vec2 fq = rotQ * cellScale + flakeWarp + seedOff * 0.5;
  vec2 baseC = floor(fq - 0.5);
  float d1 = 9.0;
  float d2 = 9.0;
  float cellRnd = 0.0;
  for (int i = 0; i < 4; i++) {
    float ox = float(i - (i / 2) * 2);
    float oy = float(i / 2);
    vec2 cell = baseC + vec2(ox, oy);
    vec2 wrapped = mod(cell, 64.0);
    vec2 jitter = vec2(
      hash21(wrapped + vec2(sp * 17.0, 3.1)),
      hash21(wrapped + vec2(9.7, sp2 * 13.0))
    );
    vec2 pt = cell + 0.22 + 0.56 * jitter;
    float dist = length(fq - pt);
    if (dist < d1) {
      d2 = d1;
      d1 = dist;
      cellRnd = hash21(wrapped + vec2(21.3, sp * 29.0));
    } else if (dist < d2) {
      d2 = dist;
    }
  }
  float edgeDist = clamp(d2 - d1, 0.0, 1.0);
  float flakeSeam = 1.0 - smoothstep(0.03, 0.22, edgeDist);
  // Multiply cellRnd by insideFlake (0 on every seam) so crumbleMap is continuous everywhere (no 1-px seam jumps),
  // fracture seams open first, and each solid polygonal flake detaches and shrinks away cleanly.
  float insideFlake = smoothstep(0.0, 0.26, edgeDist);
  float flakeCore = clamp(edgeDist * 0.95 + (n2 - 0.5) * 0.20, 0.0, 1.0);

  float crumbleRaw = baseField * 0.58 + (cellRnd * (0.24 + 0.14 * p_ragged) + flakeCore * 0.26) * insideFlake;
  float crumbleMap = clamp(crumbleRaw / 1.20, 0.0, 1.0) * 0.92 + 0.04;

  return vec4(burnMap, crumbleMap, grain, flakeSeam);
}
`;

/**
 * The charred burned paper cover. Paint with color 'primary', color2 'secondary', color3 'accent'.
 * Unrecoloured (whole 0): deep dark charred paper built from theme INK with organic ridged ember cracks and
 * glowing fracture seams along the crumbling flakes.
 * Recoloured (whole 1): full sheet painted in deep c1/c0 charred parchment mottling with sharp c2 ridged ember
 * cracks so every colour of a game's list is clearly seen over dark and light backdrops.
 */
export const burnChar = defineShape({
  name: 'burn-char',
  about:
    'The charred paper cover of a burn-away transition: creeps across on a ragged front as p_burn goes 0 to 1, ' +
    'then crumbles away in solid polygonal ash flakes as p_crumble goes 0 to 1.',
  params: { burn: 0, crumble: 0, ragged: 0.65, scatter: 0, angle: 0, px: 0, whole: 0, calm: 0 },
  glsl: `${BURN_FIELD}
vec4 shape(vec2 uv) {
  vec4 m = burnMaps(uv);
  float dBurn = m.x - p_burn;
  float dCrumble = p_crumble - m.y;
  float dChar = max(dBurn, dCrumble);

  float hard = step(0.5, p_px);
  float cel = max(hard, 1.0 - smoothstep(0.1, 0.4, EDGE));
  float softCov = fillw(dChar, 0.14);
  float cov = mix(softCov, step(dChar, 0.0), hard);
  // Guarantee completely clean start (burn 0) and end (crumble 1), and 100% solid cover at full hold.
  cov *= step(0.001, p_burn) * step(p_crumble, 0.999);
  if (p_burn >= 0.999 && p_crumble <= 0.001) cov = 1.0;

  vec2 q = uv * vec2(ASPECT, 1.0);
  float sp = fract(PLAY * 7.13);
  // Organic ridged ember cracks across the charred paper (zero grid regularity).
  float rNoise = abs(fbm(q * 4.4 + vec2(sp * 8.1, 2.3)) * 2.0 - 1.0);
  float cracks = pow(clamp(1.0 - rNoise, 0.0, 1.0), 3.0);
  float hotSpots = fbm(q * 3.1 - vec2(sp * 5.2, 4.7));

  float nearBurn = (1.0 - smoothstep(0.0, 0.34, max(0.0, -dBurn))) * step(0.001, p_burn) * (1.0 - smoothstep(0.92, 1.0, p_burn));
  float nearCrumble = (1.0 - smoothstep(0.0, 0.26, max(0.0, -dCrumble))) * step(0.001, p_crumble);

  // Unrecoloured: deep charred soot with smouldering ridged ember cracks and glowing crumble fracture seams.
  // Keeping the char cover's own luminance moderate lets burnEdge (marked flash: true) carry the fierce blaze
  // while stacked plays and reduced motion stay comfortably under the WCAG flash threshold.
  vec3 charred = mix(INK, c1, 0.07 + 0.10 * m.z + 0.08 * p_calm);
  float veinRaw = clamp(cracks * (0.24 + 0.56 * nearBurn) + m.w * nearCrumble * 0.72, 0.0, 1.0);
  float veinBand = mix(veinRaw, step(0.34, veinRaw) * 0.75, cel);
  vec3 col = mix(charred, c2, veinBand * mix(0.34, 0.16, p_calm));
  col = mix(col, c0, nearBurn * cracks * 0.22 * (1.0 - p_calm));

  // Recoloured (whole 1): paint the entire charred sheet from c1 (deep scorch), c0 (main), and c2 (ember cracks),
  // leaving zero theme INK behind while preserving dramatic dark-char contrast and balanced 3-colour visibility.
  if (p_whole > 0.5) {
    float tone = mix(smoothstep(0.24, 0.76, m.z), step(0.48, m.z), cel);
    vec3 sheet = mix(c1, c0, 0.24 + 0.64 * tone);
    float crackVal = clamp(cracks * 0.95 + m.w * nearCrumble * 0.85 + nearBurn * 0.45, 0.0, 1.0);
    float reVein = mix(smoothstep(0.26, 0.64, crackVal), step(0.38, crackVal), cel);
    col = mix(sheet, c2, 0.82 * reVein);
  } else if (cel > 0.5 && (p_burn < 0.999 || p_crumble > 0.001)) {
    col = inked(col, dChar * 1.5);
  }

  return vec4(col, cov);
}`,
});

/**
 * The glowing burning paper edge and crumbling flake embers. Paint with color 'core', color2 'primary', color3 'accent'.
 * Follows the exact same burnMaps field as burnChar, adding flickering hot combustion tongues on burn-in and
 * cooling ember seams along detaching polygonal flakes on crumble-out.
 */
export const burnEdge = defineShape({
  name: 'burn-edge',
  about:
    'The blazing combustion front and cooling flake ember rims of a burn-away transition: c0 incandescent core, ' +
    'c1 main flame band and c2 trailing smouldering coals.',
  params: { burn: 0, crumble: 0, ragged: 0.65, scatter: 0, angle: 0, width: 0.075, units: 4, px: 0 },
  glsl: `${BURN_FIELD}
vec4 shape(vec2 uv) {
  vec4 m = burnMaps(uv);
  float dBurn = m.x - p_burn;
  float dCrumble = p_crumble - m.y;

  float hard = step(0.5, p_px);
  float cel = max(hard, 1.0 - smoothstep(0.1, 0.4, EDGE));

  vec2 q = uv * vec2(ASPECT, 1.0);
  float flick = fbm(q * 8.5 + vec2(T * 3.4, -T * 5.0) + vec2(fract(PLAY * 5.3) * 7.0, 1.9));
  float unitScale = UNIT > 0.0 ? clamp(UNIT * p_units, 0.45, 2.4) : 1.0;
  float w = p_width * (0.76 + 0.48 * flick) * unitScale;

  // Phase 1: fierce glowing combustion front along dBurn = 0.
  float burnLive = smoothstep(0.004, 0.045, p_burn) * (1.0 - smoothstep(0.955, 0.996, p_burn));
  float coreD = abs(dBurn) - w * 0.24;
  float flameD = abs(dBurn - w * 0.12) - w * 0.56;
  float coalD = abs(dBurn + w * 0.72) - w * 0.72;

  float coreSoft = max(fillw(coreD, 0.22), halo(max(coreD, 0.0), w * 0.55) * 0.88);
  float flameSoft = max(fillw(flameD, 0.30), halo(max(flameD, 0.0), w * 0.95) * 0.78);
  float coalSoft = max(fillw(coalD, 0.35), halo(max(coalD, 0.0), w * 0.85) * 0.68) * (0.55 + 0.45 * flick);

  float coreCel = step(coreD, 0.0);
  float flameCel = step(flameD, 0.0);
  float coalCel = step(coalD, 0.0) * step(0.32, flick);

  float coreA = mix(coreSoft, coreCel, cel) * burnLive;
  float flameA = mix(flameSoft, flameCel, cel) * burnLive;
  float coalA = mix(coalSoft, coalCel, cel) * burnLive;

  float bAlpha = clamp(max(coreA, max(flameA, coalA)), 0.0, 1.0);
  vec3 bCol = c2;
  bCol = mix(bCol, c1, clamp(flameA / max(bAlpha, 0.001), 0.0, 1.0));
  bCol = mix(bCol, c0, clamp(coreA / max(bAlpha, 0.001), 0.0, 1.0));

  // Phase 2: cooler ember glow along the crumbling polygonal ash-flake edges.
  float crumLive = smoothstep(0.004, 0.045, p_crumble) * (1.0 - smoothstep(0.955, 0.996, p_crumble));
  float cw = w * 0.38;
  float crumD = abs(dCrumble) - cw * 0.48;
  float crumHotD = abs(dCrumble) - cw * 0.16;
  float crumSoft = max(fillw(crumD, 0.24), halo(max(crumD, 0.0), cw * 0.68) * 0.52);
  float crumCel = step(crumD, 0.0);
  float cAlpha = mix(crumSoft, crumCel, cel) * crumLive * 0.85;
  float cHot = mix(fillw(crumHotD, 0.20), step(crumHotD, 0.0), cel) * crumLive;
  vec3 cCol = mix(c2, c1, clamp(cHot, 0.0, 1.0));

  float outA = clamp(max(bAlpha, cAlpha), 0.0, 1.0);
  vec3 outCol = mix(cCol, bCol, step(cAlpha, bAlpha));
  if (cel < 0.5 && bAlpha + cAlpha > 0.001) {
    outCol = (bCol * bAlpha + cCol * cAlpha) / (bAlpha + cAlpha);
  }
  return vec4(outCol, outA);
}`,
});
