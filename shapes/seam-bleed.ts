// Shapes for text.seam-bleed: torn paper slabs of a collage (flat fallback for its solid meshes) and the wet ink
// that wicks along the torn seam and soaks into the paper before the lettering bleeds through.
// Written in WGSL-portable GLSL ES 3.00: no textures, no loops, no discard.
import { defineShape } from '../core/index.ts';

/**
 * One torn sheet of paper filling a quad: a torn edge along the seam (edge 0: bottom, 1: top) with a torn-off
 * outer corner, or a scrap torn on every side (edge 2); mottled pulp grain, a light fibrous rim, a soft inner
 * shadow and faint printed halftone dots. c0 paper body, c1 mottled shade and print, c2 lit deckle fibre rim.
 */
export const paperSlab = defineShape({
  name: 'paper-slab',
  about: 'A torn sheet of collage paper with deckle edges, a torn-off corner, pulp grain, a lit fibre rim and faint halftone print.',
  params: { edge: 0, tear: 0.8, seed: 1, seamV: 0.8, waveA: 0.05, waveB: 0.02, grain: 0.8 },
  glsl: `vec4 shape(vec2 uv) {
  float ph = p_seed * 7.3;
  float tear = clamp(p_tear, 0.0, 1.4);
  float d = 0.0;
  if (p_edge < 0.5) {
    // Torn bottom edge that follows the collage seam, torn-off top-right corner, outer edge at the top.
    float edgeY = p_seamV + p_waveA * sin(uv.x * 2.1875 + 0.35) + p_waveB * sin(uv.x * 5.425 + 1.4);
    float rag = (fbm(vec2(uv.x * 4.6 + ph, 1.7)) - 0.5) * 0.15 * tear + (vnoise(vec2(uv.x * 13.0 + ph, 4.3)) - 0.5) * 0.05 * tear;
    float deckle = (vnoise(vec2(uv.y * 8.0 + ph, 2.1)) - 0.5) * 0.035 * tear;
    float dx = abs(uv.x + deckle) - 0.986;
    float dy = max(edgeY + rag - uv.y, uv.y - 0.982);
    float cut = uv.x + uv.y - 1.62 + (fbm(vec2(uv.y * 5.0 + ph, 7.7)) - 0.5) * 0.12 * tear;
    d = max(max(dx, dy), cut);
  } else if (p_edge < 1.5) {
    // Torn top edge along the seam, torn-off bottom-left corner, outer edge at the bottom.
    float edgeY = p_seamV + p_waveA * sin(uv.x * 2.1875 + 0.35) + p_waveB * sin(uv.x * 5.425 + 1.4);
    float rag = (fbm(vec2(uv.x * 4.6 + ph, 1.7)) - 0.5) * 0.15 * tear + (vnoise(vec2(uv.x * 13.0 + ph, 4.3)) - 0.5) * 0.05 * tear;
    float deckle = (vnoise(vec2(uv.y * 8.0 + ph, 2.1)) - 0.5) * 0.035 * tear;
    float dx = abs(uv.x + deckle) - 0.986;
    float dy = max(uv.y - (edgeY - rag), -0.982 - uv.y);
    float cut = -(uv.x + uv.y) - 1.62 + (fbm(vec2(uv.y * 5.0 + ph, 9.1)) - 0.5) * 0.12 * tear;
    d = max(max(dx, dy), cut);
  } else {
    // A scrap pasted over the collage, torn on every side.
    float nx = (fbm(vec2(uv.y * 4.2 + ph, 3.1)) - 0.5) * 0.16 * tear + (vnoise(vec2(uv.y * 11.0 + ph, 6.4)) - 0.5) * 0.06 * tear;
    float ny = (fbm(vec2(uv.x * 5.0 + ph, 8.7)) - 0.5) * 0.2 * tear + (vnoise(vec2(uv.x * 12.0 + ph, 2.2)) - 0.5) * 0.06 * tear;
    float dx = abs(uv.x) - (0.9 + nx);
    float dy = abs(uv.y) - (0.82 + ny);
    float cr = 0.1;
    vec2 q = max(vec2(dx, dy) + cr, 0.0);
    d = length(q) - cr;
  }
  if (d > 0.14) return vec4(0.0);
  // Paper pulp: long fibres, soft mottling and a fine tooth.
  float fib = fbm(vec2(uv.x * 3.2 + ph, uv.y * 17.0 + ph * 1.7));
  float mott = fbm(uv * 2.6 + ph * 2.3);
  float speck = vnoise(uv * 42.0 + ph);
  float tone = clamp(0.42 + 0.34 * (mott - 0.5) + 0.22 * (fib - 0.5) + 0.12 * (speck - 0.5), 0.0, 1.0);
  vec3 col = mix(c0, c1, clamp(0.04 + 0.42 * p_grain * tone, 0.0, 1.0));
  col *= 0.86 + 0.28 * fbm(vec2(uv.x * 5.0 + ph * 0.3, uv.y * 14.0 + ph));
  // Torn deckle rim catches the light, a soft shadow sits just inside it.
  float rim = smoothstep(-0.11, -0.015, d) * (1.0 - smoothstep(-0.015, 0.0, d));
  col = mix(col, c2, 0.52 * rim);
  col *= 1.0 - 0.22 * (1.0 - smoothstep(-0.18, -0.02, d));
  // Faint printed halftone on the paper.
  vec2 g = fract(uv * vec2(12.0, 12.0) + vec2(0.25, 0.25)) - 0.5;
  float dotM = (1.0 - smoothstep(0.15, 0.24, length(g)));
  col = mix(col, c1, 0.25 * dotM * (0.4 + 0.6 * tone));
  return vec4(inked(col, d * 1.5), fill(d));
}`,
});

/**
 * Wet ink bleeding through the torn seam: a thin wet line that runs along the seam curve from a seed point,
 * then soaks outward in a lobed ragged band with capillary fingers that follow the paper fibres. `along` runs
 * the head along the seam, `fill` widens the soak, `dry` pulls it back into a faint seam as it dries.
 * c0 ink body, c1 damp paper halo, c2 wet core glint.
 */
export const seamBleed = defineShape({
  name: 'seam-bleed',
  about: 'Ink that runs along a torn paper seam from a seed point, soaks outward in lobed ragged fingers and dries back.',
  params: { halfW: 1.9, halfH: 1, seed: 0.3, x0: 0, reach: 0, along: 0, fill: 0, ragged: 0.65, wick: 0.85, dry: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float dryK = clamp(p_dry, 0.0, 1.0);
  if (dryK > 0.965 || p_along < 0.008 || p_fill < 0.004) return vec4(0.0);
  vec2 q = uv * vec2(p_halfW, p_halfH);
  float seam = 0.085 * sin(q.x * 1.25 + 0.35) + 0.035 * sin(q.x * 3.1 + 1.4);
  float sy = q.y - seam;
  float d = abs(sy);
  float seed = p_seed * 9.0;
  float distAlong = abs(q.x - p_x0);
  float nAlong = (fbm(vec2(q.x * 2.7 + seed, 3.1)) - 0.5) * 0.55 * p_ragged;
  float frontR = p_along * p_reach * (1.0 - 0.92 * dryK);
  float reach = frontR - nAlong;
  float inside = EDGE > 0.2 ? smoothstep(reach + 0.16, reach - 0.06, distAlong) : step(distAlong, reach);
  if (inside <= 0.001) return vec4(0.0);
  float n1 = fbm(vec2(q.x * 2.2 + seed * 0.7, sy * 2.4 + 1.7));
  float n2 = fbm(vec2(q.x * 5.2 - seed, sy * 4.6 + 8.2));
  float fib = fbm(vec2(q.x * 12.0 + seed, sy * 2.0 + 3.0));
  float lobe = 0.5 + 0.95 * fbm(vec2(q.x * 1.9 - seed * 0.4, 2.2));
  float pool = exp(-pow(abs((q.x - p_x0) / 0.46), 2.0));
  float finger = max(0.0, fbm(vec2(q.x * 4.1 + 2.7, sy * 6.8 + seed)) - 0.52) * 2.6;
  float fillK = clamp(p_fill, 0.0, 1.0);
  float wBand = (0.012 + fillK * (0.112 * (0.45 + 0.75 * p_wick) * lobe + 0.17 * pool * (0.5 + 0.5 * p_wick))) * (1.0 - 0.88 * dryK);
  float wEdge = wBand * (1.0 + 0.3 * fillK)
    + fillK * ((n1 - 0.5) * 0.18 * p_ragged + (n2 - 0.5) * 0.11 * p_ragged + (fib - 0.5) * 0.075 * p_ragged);
  wEdge += fillK * finger * 0.28 * p_ragged * p_wick * (1.0 - dryK);
  wEdge = min(wEdge, 0.72);
  // The wet seam line still threading along the tear, then deepening into dense ink.
  float coreW = mix(0.03, 0.011, fillK) * (1.0 - 0.7 * dryK);
  float core = smoothstep(coreW * 1.8, coreW * 0.4, d) * (0.55 + 0.6 * n2);
  float deep = smoothstep(wEdge + 0.002, wEdge * 0.30, d);
  vec3 ink = c0 * (0.68 + 0.34 * deep + 0.16 * (n2 - 0.5));
  ink = mix(ink, c2, clamp(core * 0.62 + deep * 0.08, 0.0, 1.0));
  float dUv = (d - wEdge) / p_halfH;
  float bodyCov = EDGE > 0.2 ? smoothstep(wEdge + 0.022, wEdge - 0.020, d) * inside : fillw(dUv, 0.35) * inside;
  float haloCov = 0.0;
  if (EDGE > 0.2) {
    float wHalo = min(wEdge * (1.5 + 0.5 * p_wick) + 0.045 + (n1 - 0.5) * 0.2 * p_ragged, 0.84);
    haloCov = smoothstep(wHalo + 0.09, wEdge - 0.01, d) * inside * 0.42 * fillK * (1.0 - dryK);
  }
  vec3 col = mix(mix(c1, c0, 0.45), ink, clamp(bodyCov, 0.0, 1.0));
  return vec4(inked(col, dUv * 1.8), max(bodyCov, haloCov));
}`,
});
