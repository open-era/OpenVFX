// Custom shapes for earth.cloth-off-stone: a chiseled weathered stone block and a pleated cloth shroud that peels, falls and folds.
import { defineShape } from '../core/define.ts';

/** Sculpted weathered stone block/monolith with flat chiseled crown, angular rock notches, bevel facets and mineral seams. */
export const weatheredStone = defineShape({
  name: 'weathered-stone',
  about: 'A chiseled weathered stone monolith with angular notched corners, faceted rock planes and mineral fracture seams.',
  thin: '',
  params: {
    width: 0.78,
    height: 0.82,
    bevel: 0.42,
    reveal: 0.5,
    seed: 0.4,
  },
  glsl: `vec4 shape(vec2 uv) {
  float h = max(p_height, 0.14);
  float w = max(p_width, 0.14);
  float yNorm = clamp((uv.y + h) / (2.0 * h), 0.0, 1.0);
  float s0 = fract(p_seed) * 6.2831853;

  // Slightly wider plinth base, stepped weathered masonry profile, angular flat-topped rock block.
  float plinth = 0.07 * (1.0 - smoothstep(0.15, 0.24, yNorm));
  float halfW = mix(w * 0.96, w * 0.84, yNorm) + plinth;
  float edgeChip = p_bevel * (0.036 * sin(uv.y * 9.2 + s0) + 0.018 * cos(uv.y * 19.0 - s0 * 1.6));
  float topChip = p_bevel * (0.022 * sin(uv.x * 8.4 + s0 * 1.3) + 0.012 * cos(uv.x * 16.5 + s0));
  float r = 0.038 + 0.014 * p_bevel;

  vec2 q = vec2(abs(uv.x) - (halfW + edgeChip - r), abs(uv.y) - (h + topChip - r));
  float dBox = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;

  // Crisp asymmetric chiseled rock corner notches (wider chip on upper-right, sharp bevel on upper-left) so top reads flat & rocky.
  float notchL = (-uv.x * 0.78 + uv.y - (halfW * 0.78 + h * 0.76)) * 0.7071;
  float notchR = (uv.x * 0.86 + uv.y - (halfW * 0.66 + h * 0.72)) * 0.7071;
  float d = max(dBox, max(notchL, notchR));

  float flatMode = step(EDGE, 0.2);
  float grain = vnoise(uv * 8.5 + vec2(fract(p_seed) * 13.0, 2.9));
  float strata = sin(uv.y * 16.0 + uv.x * 1.2 + grain * 1.5);

  // Main weathered rock body in c0 (secondary), angular lit bevels in c1 (primary), chiseled fracture & cornice seams in c2 (accent).
  float topEdgeBand = smoothstep(h * 0.66, h * 0.82, uv.y + topChip);
  float leftBevel = smoothstep(-halfW * 0.22, -halfW * 0.64, uv.x) * smoothstep(-h * 0.78, h * 0.72, uv.y);
  float facetPlane = smoothstep(-0.15, 0.55, -uv.x * 0.55 + uv.y * 0.45) * 0.32;
  float litAmt = clamp(topEdgeBand * (0.62 + 0.28 * p_reveal) + leftBevel * 0.45 + facetPlane + (grain - 0.5) * 0.18, 0.0, 1.0);
  litAmt = mix(litAmt, smoothstep(0.36, 0.66, litAmt), flatMode);
  vec3 col = mix(c0, c1, litAmt * 0.74);

  // Carved horizontal stone block seam, plinth ledge line and jagged weathered rock crack in c2 (accent).
  float seamTop = 1.0 - smoothstep(0.018, 0.048, abs(uv.y - h * 0.56 + 0.015 * sin(uv.x * 7.0 + s0)));
  float seamBase = 1.0 - smoothstep(0.018, 0.048, abs(uv.y + h * 0.54 - 0.015 * cos(uv.x * 6.0 - s0)));
  float crack1 = (1.0 - smoothstep(0.014, 0.044, abs(uv.x * 0.68 - uv.y * 0.56 + 0.09 * sin(uv.y * 9.5 + s0) - 0.1)))
    * smoothstep(-h * 0.25, h * 0.62, uv.y);
  float crack2 = (1.0 - smoothstep(0.012, 0.038, abs(uv.x * 0.8 + uv.y * 0.42 + 0.06 * cos(uv.y * 11.0 - s0) + 0.24)))
    * smoothstep(-h * 0.5, h * 0.22, uv.y);
  float trim = clamp(max(max(seamTop * 0.72, seamBase * 0.65), max(crack1, crack2 * 0.75) * (0.55 + 0.35 * p_reveal)), 0.0, 1.0);
  col = mix(col, c2, trim * 0.84);

  // Chiseled shadow on right rock flank and plinth under-step for solid 3D masonry weight.
  float rightShadow = smoothstep(halfW * 0.16, halfW * 0.68, uv.x) * 0.32;
  float baseShadow = smoothstep(-h * 0.38, -h * 0.88, uv.y) * 0.24;
  col = mix(col, c0 * 0.64, clamp((rightShadow + baseShadow) * (0.76 + 0.24 * strata), 0.0, 0.52));

  float a = max(fill(d), EDGE * 0.28 * halo(max(d, 0.0), 0.1));
  return vec4(inked(col, d), a);
}`,
});

/** Draped woven cloth shroud that starts over the stone crown, peels diagonally off the shoulder with billowing pleats, and folds into a soft heap. */
export const drapedCloth = defineShape({
  name: 'draped-cloth',
  about: 'A pleated woven cloth sheet that drapes over a stone shoulder, billows into S-folds as it slips off, and gathers into folded fabric at the base.',
  thin: '',
  params: {
    slip: 0.35,
    pool: 0,
    flutter: 0.65,
    curl: 0.45,
    dir: 1,
    phase: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float pad = 1.26;
  vec2 qUv = uv * pad;
  float side = p_dir >= 0.0 ? 1.0 : -1.0;
  float lx = qUv.x * side;
  float ly = qUv.y;

  // Height compresses gracefully as the cloth pools into folds on the ground beside the stone (p_pool: 0 -> 1).
  float topBase = mix(0.68, 0.1, p_pool);
  float botBase = mix(-0.62, -0.66, p_pool);
  float span = max(0.32, topBase - botBase);
  float vNorm = clamp((ly - botBase) / span, 0.0, 1.0);

  // Flowing billowing S-wave as the cloth peels & falls; trailing upper corner catches behind while leading lower hem swings out.
  float midFall = sin(clamp(p_slip, 0.0, 1.0) * 3.14159265) * (1.0 - 0.65 * p_pool);
  float wave = sin(vNorm * 4.8 - p_phase * 5.6) * p_flutter * (0.055 + 0.14 * (1.0 - vNorm)) * (0.35 + 0.65 * midFall);
  float drapeSway = (0.45 - vNorm) * 0.34 * midFall - 0.12 * vNorm * vNorm * midFall;
  float cx = lx - wave - drapeSway;

  // Width drapes broadly over top when resting, narrows slightly mid-slip, and flares into bunched pleats when pooled.
  float restFlare = mix(0.76, 0.68, vNorm);
  float fallFlare = mix(0.72, 0.44, vNorm);
  float poolFlare = mix(0.88, 0.54, vNorm);
  float baseW = mix(mix(restFlare, fallFlare, midFall), poolFlare, p_pool);
  float edgeRipple = 0.05 * p_flutter * sin(vNorm * 7.5 + p_phase * 6.2) * (1.0 - 0.5 * p_pool);
  float halfW = max(0.12, baseW + edgeRipple);

  // Asymmetric diagonal peel across top edge: trailing corner drags off the stone last while leading side drops ahead.
  float diagPeel = -0.26 * clamp(cx, -0.8, 0.8) * midFall;
  float poolBunch = 0.075 * sin(cx * 8.5 + p_phase * 1.4) * p_pool;
  float topEdge = topBase + diagPeel + poolBunch + 0.032 * sin(cx * 5.2 + p_phase * 3.4) * p_flutter;

  // Scalloped pleated bottom hem hanging in rich drapery waves.
  float pleatFreq = mix(8.5, 11.5, p_pool);
  float pleat = sin(cx * pleatFreq + ly * (1.5 * midFall) + p_phase * 2.2);
  float botTilt = -0.14 * clamp(cx, -0.8, 0.8) * midFall;
  float botEdge = botBase + botTilt + 0.085 * pleat * (0.55 + 0.45 * p_flutter) + 0.08 * cx * cx;

  float dx = abs(cx) - halfW;
  float dy = max(ly - topEdge, botEdge - ly);
  float d = (length(max(vec2(dx, dy), 0.0)) + min(max(dx, dy), 0.0) - 0.04) / pad;

  float flatMode = step(EDGE, 0.2);

  // Deep pleated cloth folds: c0 (primary) lit fabric face, c1 (secondary) fold valleys & underside, c2 (accent) woven trim & highlights.
  float foldWave = sin(cx * pleatFreq + ly * (1.8 * midFall) + p_phase * 2.2);
  float foldShade = 0.5 + 0.5 * foldWave;
  // Horizontal bunched crease waves appear when cloth gathers into a heap at the base.
  float poolFold = 0.5 + 0.5 * sin(vNorm * 10.0 + cx * 3.5);
  foldShade = mix(foldShade, foldShade * 0.55 + poolFold * 0.45, p_pool * 0.72);
  foldShade = mix(foldShade, smoothstep(0.3, 0.7, foldShade), flatMode);
  float weave = 0.94 + 0.06 * sin(cx * 32.0) * sin(ly * 32.0);
  vec3 col = mix(c1, c0, 0.32 + 0.68 * foldShade) * weave;

  // Bold woven decorative border along bottom scalloped hem & vertical side trim in c2 (accent).
  float hemDist = ly - botEdge;
  float hemBand = smoothstep(0.03, 0.06, hemDist) * (1.0 - smoothstep(0.16, 0.195, hemDist));
  float sideDist = halfW - abs(cx);
  float sideBand = smoothstep(0.02, 0.045, sideDist) * (1.0 - smoothstep(0.11, 0.135, sideDist));
  float borderMask = clamp(max(hemBand, sideBand * 0.85), 0.0, 1.0);
  col = mix(col, c2, borderMask * 0.94);

  // Rolled peeling upper lip showing underside (c1) + luminous folded crest (c2/c0) driven by curlRadius.
  float curlDist = topEdge - ly;
  float curlBand = (0.09 + 0.24 * p_curl * (0.35 + 0.65 * clamp(p_slip, 0.0, 1.0))) * (1.0 - 0.35 * p_pool);
  float curlInside = 1.0 - smoothstep(curlBand - 0.022, curlBand + 0.022, curlDist);
  float curlShadow = smoothstep(curlBand - 0.01, curlBand + 0.035, curlDist)
    * (1.0 - smoothstep(curlBand + 0.035, curlBand + 0.12, curlDist));
  float rollCrest = smoothstep(curlBand * 0.15, curlBand * 0.6, curlDist) * curlInside;
  vec3 underCol = mix(c1, mix(c0, c2, 0.58), rollCrest * 0.82);
  col = mix(col, underCol, curlInside * 0.92);
  col = mix(col, c1 * 0.68, curlShadow * 0.55);

  // Bright sheen on lit drapery ridges.
  float crest = smoothstep(0.72, 0.95, foldShade) * (1.0 - curlInside);
  col = mix(col, c2, crest * 0.26);

  float a = max(fill(d), EDGE * 0.34 * halo(max(d, 0.0), 0.11));
  return vec4(inked(col, d), a);
}`,
});
