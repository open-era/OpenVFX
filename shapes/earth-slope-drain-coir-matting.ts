import { defineShape } from '../core/index.ts';

/**
 * Woven coarse coconut-coir matting strip unrolling flat down a raw clay bank: crisscross warp/weft fibres,
 * clay bank underlay border, anchor staple ticks, and a gentle breeze lift at the far settled edge.
 * Paints `primary` (c0: woven coir fibre mesh), `secondary` (c1: raw clay bank underlay & dark weave recesses),
 * and `accent` (c2: sunlit golden coir strands, anchor staple ticks & fluttering far-edge highlight).
 */
export const coirMatStrip = defineShape({
  name: 'coir-mat-strip',
  about: 'Woven coarse coir matting strip unrolling along a bank with cross-hatch fibres, clay rim and staples.',
  thin: '',
  params: {
    unroll: 0.6,
    flutter: 0,
    weave: 1,
  },
  glsl: `
vec4 shape(vec2 uv) {
  if (abs(uv.x) > 0.96 || abs(uv.y) > 0.96) return vec4(0.0);

  float softK = smoothstep(0.15, 0.40, EDGE);
  float aa = max(PIXEL * 1.0, 0.015);
  float unroll = clamp(p_unroll, 0.02, 1.0);
  float weaveAmt = clamp(p_weave, 0.5, 1.5);

  // Mat runs from top anchor trench (x = -0.88) out to current unrolled front xEnd.
  float xStart = -0.88;
  float xEnd = mix(-0.74, 0.86, unroll);

  // Subtle breeze lift curling the far settled end (near xEnd) upward with a soft billow.
  float farFrac = smoothstep(xEnd - 0.46, xEnd, uv.x);
  float liftY = p_flutter * farFrac * farFrac * 0.48;
  float my = uv.y - liftY;

  // Loose slightly frayed coir edges along top/bottom of the strip.
  float fray = 0.048 * sin(uv.x * 24.0 + 1.3) + 0.028 * cos(uv.x * 41.0);
  float matHalfH = 0.58 + fray;

  // Raw clay bank shadow/bed peeking just outside the woven strip (half-height 0.72).
  float claySdf = max(max(xStart - 0.04 - uv.x, uv.x - (xEnd + 0.04)), abs(uv.y) - 0.72);
  float matSdf = max(max(xStart - uv.x, uv.x - xEnd), abs(my) - matHalfH);

  // Coarse crisscross woven coir fibre grid (warp along x, weft across y).
  float warp = 0.5 + 0.5 * sin(my * 28.0 * weaveAmt + 0.5 * sin(uv.x * 11.0));
  float weft = 0.5 + 0.5 * sin(uv.x * 22.0 * weaveAmt + 0.4 * sin(my * 9.0));
  float grid = max(smoothstep(0.45, 0.84, warp), smoothstep(0.48, 0.86, weft));
  float knot = smoothstep(0.62, 0.92, warp) * smoothstep(0.62, 0.92, weft);

  // U-shaped anchor staple pins driven along the centre-line every ~0.42 units.
  float stapleGrid = abs(fract((uv.x + 0.80) * 2.4) - 0.5) * 0.42;
  float stapleY = abs(abs(my) - 0.30);
  float stapleSdf = max(stapleGrid - max(0.032, PIXEL * 0.75), stapleY - max(0.035, PIXEL * 0.75));
  float stapleMask = (1.0 - smoothstep(-aa, aa, stapleSdf)) * step(xStart + 0.08, uv.x) * step(uv.x, xEnd - 0.08);

  // Bright far-edge breeze highlight band along the leading lip of the mat.
  float edgeRim = (1.0 - smoothstep(0.0, 0.12, abs(uv.x - xEnd))) * step(abs(my), matHalfH);

  // ---- Soft-theme textured coir strip over raw clay bank ----
  float inClay = 1.0 - smoothstep(-aa * 1.4, aa * 1.8, claySdf);
  float inMat = 1.0 - smoothstep(-aa, aa, matSdf);

  vec3 clayCol = c1 * (0.76 + 0.22 * smoothstep(-0.72, 0.55, uv.y));
  vec3 fibreBase = mix(c1 * 0.86, c0 * 1.06, grid);
  fibreBase = mix(fibreBase, c2 * 1.12, clamp(knot * 0.80 + edgeRim * 0.72 + stapleMask * 0.95, 0.0, 1.0));

  vec3 colSoft = mix(clayCol, fibreBase, inMat);
  float aSoft = clamp(max(inMat, inClay * 0.78), 0.0, 1.0);

  // ---- Flat-theme (toon / pixel) crisp woven strip & clay bed: solid alpha = 1 or 0 ----
  float fClay = step(claySdf, 0.0);
  float fMat = step(matSdf, 0.0);
  float fStaple = step(stapleSdf, 0.0) * fMat;

  vec3 colFlat = c1;
  if (fMat > 0.5) {
    colFlat = grid > 0.50 ? c0 : c1;
    if (knot > 0.45 || fStaple > 0.5 || edgeRim > 0.55) colFlat = c2;
  }
  if (PIXEL < 0.03 && fClay > 0.5) {
    colFlat = inked(colFlat, claySdf);
  }
  float aFlat = max(fMat, fClay);

  vec3 col = mix(colFlat, colSoft, softK);
  float a = mix(aFlat, aSoft, softK);
  a *= (1.0 - smoothstep(0.86, 0.96, max(abs(uv.x), abs(uv.y))));
  return vec4(col, clamp(a, 0.0, 1.0));
}
`,
});

/**
 * Rolling wooden drum and wound coir matting bale descending the clay slope and shrinking as it unspools.
 * Paints `primary` (c0: wound coir fibre wraps), `secondary` (c1: wooden drum end-cap & rim),
 * and `accent` (c2: sunlit outer coir ridges & wooden centre axle peg).
 */
export const coirRollDrum = defineShape({
  name: 'coir-roll-drum',
  about: 'Rotating wooden spool and wound coir bale that shrinks as the matting unrolls down the bank.',
  thin: '',
  params: {
    spin: 0,
    remain: 1,
  },
  glsl: `
vec4 shape(vec2 uv) {
  float r = length(uv);
  if (r > 0.96) return vec4(0.0);

  float softK = smoothstep(0.15, 0.40, EDGE);
  float aa = max(PIXEL * 1.0, 0.015);
  float rem = clamp(p_remain, 0.0, 1.0);

  // Outer bale radius shrinks smoothly down to the bare wooden core drum as coir unspools.
  float baleR = mix(0.38, 0.86, rem);
  float coreR = 0.34;
  float ang = atan(uv.y, uv.x + 1e-5) + p_spin;

  // Wound spiral coir layers wrapped tightly around the wooden drum.
  float spiral = 0.5 + 0.5 * cos((r / max(baleR, 0.2)) * 18.0 + ang);
  float spoke = 0.5 + 0.5 * cos(ang * 4.0);

  float inBale = 1.0 - smoothstep(baleR - aa, baleR + aa, r);
  float inCore = 1.0 - smoothstep(coreR - aa, coreR + aa, r);
  float inAxle = 1.0 - smoothstep(0.14 - aa, 0.14 + aa, r);

  // ---- Soft-theme rolling coir bale & wooden drum ----
  float rimLight = smoothstep(baleR * 0.58, baleR * 0.95, r) * (0.5 + 0.5 * sin(ang + 1.2));
  vec3 wrapCol = mix(c0 * 0.78, c0 * 1.12, spiral);
  wrapCol = mix(wrapCol, c2 * 1.14, clamp(rimLight * 0.72 + smoothstep(0.75, 0.96, spiral) * 0.55, 0.0, 1.0));
  vec3 coreCol = mix(c1 * 0.85, c1 * 1.15, spoke);
  coreCol = mix(coreCol, c2 * 1.12, inAxle);

  vec3 colSoft = mix(wrapCol, coreCol, inCore);
  float aSoft = inBale;

  // ---- Flat-theme (toon / pixel) crisp rotating drum & wound wraps ----
  float fBale = step(r, baleR);
  float fCore = step(r, coreR);
  float fAxle = step(r, 0.15);

  vec3 colFlat = spiral > 0.55 ? c0 : c1;
  if (spiral > 0.82 && fCore < 0.5) colFlat = c2;
  if (fCore > 0.5) {
    colFlat = c1;
    if (fAxle > 0.5) colFlat = c2;
  }
  if (PIXEL < 0.03 && fBale > 0.5) {
    colFlat = inked(colFlat, r - baleR);
  }
  float aFlat = fBale;

  vec3 col = mix(colFlat, colSoft, softK);
  float a = mix(aFlat, aSoft, softK);
  a *= (1.0 - smoothstep(0.86, 0.96, r));
  return vec4(col, clamp(a, 0.0, 1.0));
}
`,
});
