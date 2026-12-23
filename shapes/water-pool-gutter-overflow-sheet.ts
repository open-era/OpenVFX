// Shapes for water.pool-gutter-overflow-sheet: a rounded mosaic pool coping stone with refracted wobbling tile lines,
// a curved spilling water veil bending the mosaic tiles underneath and breaking into scalloped bead tongues,
// and a wet deck grout catch seam.
import { defineShape } from '../core/define.ts';

/**
 * Rounded pool coping stone rim with crisp stone bevel joints and wet bullnose crest sheen.
 * c0: secondary coping stone body, c1: core wet bullnose crest highlight, c2: accent stone joint seams.
 */
export const copingTileLip = defineShape({
  name: 'coping-tile-lip',
  about: 'A rounded pool coping stone rim with wet bullnose sheen and subtle stone joint lines.',
  params: { curve: 1, warp: 1, cycles: 2, phase: 0, open: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float oAmt = clamp(p_open, 0.0, 1.0);
  float vis = step(0.06, oAmt);
  float halfW = 0.88 * (0.2 + 0.8 * oAmt);
  float halfH = 0.62 * oAmt;
  float rCorner = clamp(0.16 + 0.2 * p_curve, 0.16, min(halfW, halfH) * 0.92);

  vec2 b = max(vec2(halfW - rCorner, halfH - rCorner), vec2(0.0));
  vec2 q = abs(uv) - b;
  float dSlab = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - rCorner;

  // Gentle water-film refraction along the wet stone coping joints (seamless over U).
  float ph = (U * p_cycles + p_phase) * 6.2831853;
  float wob = 0.045 * p_warp * sin(uv.x * 6.2831853 - ph);
  float gx = abs(fract((uv.x + wob) * 3.0 + 0.5) - 0.5);
  float joint = 1.0 - smoothstep(0.015, 0.036, gx / 3.0);

  // Curved bullnose lip highlight running horizontally across the rounded stone crest.
  float crestY = 0.18 - 0.14 * clamp(p_curve, 0.35, 1.85);
  float crest = exp(-pow(abs((uv.y - crestY) / (0.16 + 0.06 * p_curve)), 2.0));
  float wetLip = (1.0 - smoothstep(-0.52, -0.08, uv.y));

  vec3 stoneCol = mix(c0, c2, clamp(0.68 * joint + 0.55 * wetLip, 0.0, 1.0));
  stoneCol = mix(stoneCol, c1, clamp(0.66 * crest, 0.0, 1.0));

  if (EDGE < 0.2) {
    float cut = step(max(0.95 * px, 0.85 * PIXEL), halfH);
    float a = fill(dSlab) * vis * cut;
    vec3 flatCol = mix(c0, c2, step(0.36, max(joint, wetLip * 0.72)));
    flatCol = mix(flatCol, c1, step(0.56, crest));
    float inkD = dSlab * max(1.0, 0.14 / max(halfH, 1e-4));
    return vec4(inked(flatCol, inkD), a);
  }

  float a = max(fill(dSlab), EDGE * 0.34 * halo(max(dSlab, 0.0), 0.08)) * vis;
  return vec4(stoneCol, a);
}`,
});

/**
 * Curved translucent water sheet sliding over the rounded coping lip, bending the mosaic tile lines beneath it
 * into a wobbling pattern, then thinning downward into scalloped dripping meniscus tongues.
 * c0: primary glassy water veil, c1: core vertical flow streaks & crest sheen, c2: secondary refracted mosaic tile lines.
 */
export const overflowWaterSheet = defineShape({
  name: 'overflow-water-sheet',
  about: 'A spilling water sheet that bends mosaic tile lines beneath it and breaks into scalloped dripping tongues.',
  params: { thick: 1, curve: 1, warp: 1, cycles: 2, phase: 0, fill: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float fillAmt = clamp(p_fill, 0.0, 1.0);
  float vis = step(0.06, fillAmt);

  float ph = (U * p_cycles + p_phase) * 6.2831853;
  float curveCl = clamp(p_curve, 0.35, 1.85);
  float thickCl = clamp(p_thick, 0.4, 1.85);

  // Smooth bullnose arch over the top stone lip and scalloped meniscus teeth where beads detach at the bottom.
  float yTop = 0.88 - 0.11 * curveCl * uv.x * uv.x;
  float scallop = 0.14 * sin(uv.x * 15.70796 + ph) + 0.075 * cos(uv.x * 25.13274 - ph * 2.0);
  float targetBot = -0.44 - 0.15 * thickCl + scallop * (1.05 - 0.18 * thickCl);
  float yBot = mix(yTop - 0.04, targetBot, fillAmt);

  // Sheet narrows slightly as gravity accelerates and thins the falling curtain.
  float fallFrac = clamp((yTop - uv.y) / max(yTop - yBot, 0.05), 0.0, 1.0);
  float halfW = (0.86 - 0.08 * fallFrac * (1.25 - 0.22 * thickCl)) * (0.25 + 0.75 * fillAmt);

  float dX = abs(uv.x) - halfW;
  float dY = max(uv.y - yTop, yBot - uv.y);
  float dSheet = length(max(vec2(dX, dY), 0.0)) + min(max(dX, dY), 0.0);

  // Refracted wobbling mosaic tile grid visible through the upper and middle sheet (seamless integer U cycles).
  float wobX = 0.075 * p_warp * sin(uv.y * 5.5 + ph + uv.x * 3.14159);
  float wobY = 0.065 * p_warp * cos(uv.x * 6.2831853 - ph);
  float gx = abs(fract((uv.x + wobX) * 4.5 + 0.5) - 0.5) / 4.5;
  float gy = abs(fract((uv.y + wobY) * 2.6 + 0.5) - 0.5) / 2.6;
  float tileMask = (1.0 - smoothstep(0.28, 0.82, fallFrac));
  float tileSeam = (1.0 - smoothstep(0.014, 0.036, min(gx, gy))) * tileMask;

  // Vertical glassy flow streaks sliding downward over the curved coping lip.
  float ribA = 0.5 + 0.5 * sin(uv.x * 18.84956 + 0.75 * sin(uv.y * 3.8 + ph) * p_warp);
  float ribB = 0.5 + 0.5 * cos(uv.x * 12.56637 - 0.55 * cos(uv.y * 5.2 + ph * 2.0));
  float verticalStreak = smoothstep(0.68, 0.94, ribA * 0.68 + ribB * 0.32);

  float lipCrest = (1.0 - smoothstep(0.0, 0.24, abs(uv.y - (yTop - 0.1)))) * (0.55 + 0.32 * curveCl);
  float bottomMeniscus = (1.0 - smoothstep(0.0, 0.16, abs(uv.y - yBot)));

  vec3 col = mix(c0, c2, 0.74 * tileSeam);
  col = mix(col, c1, clamp(0.62 * verticalStreak + 0.62 * lipCrest + 0.58 * bottomMeniscus, 0.0, 1.0));

  if (EDGE < 0.2) {
    float cut = step(max(0.95 * px, 0.85 * PIXEL), (yTop - yBot) * 0.5);
    float a = fill(dSheet) * vis * cut;
    vec3 flatCol = mix(c0, c2, step(0.35, tileSeam));
    flatCol = mix(flatCol, c1, step(0.54, max(verticalStreak * 0.9, max(lipCrest, bottomMeniscus))));
    float inkD = dSheet * max(1.0, 0.14 / max(halfW, 1e-4));
    return vec4(inked(flatCol, inkD), a);
  }

  // Thinning translucency toward the bottom edge while keeping crisp refracted tiles, streaks and beading meniscus.
  float bodyAlpha = mix(0.92, 0.42 + 0.2 * thickCl, fallFrac * fallFrac);
  bodyAlpha = clamp(bodyAlpha + 0.28 * tileSeam + 0.3 * verticalStreak + 0.36 * bottomMeniscus, 0.0, 1.0);
  float a = max(fill(dSheet) * bodyAlpha, EDGE * 0.44 * halo(max(dSheet, 0.0), 0.1 * thickCl + 0.025)) * vis;
  return vec4(col, a);
}`,
});

/**
 * Tiled deck gutter & wet grout seam catching falling beads with shimmering micro-ripples.
 * c0: secondary damp deck tile rim, c1: core bead-impact glints, c2: accent wet grout shimmer & ripples.
 */
export const groutDrainSeam = defineShape({
  name: 'grout-drain-seam',
  about: 'A wet tiled deck lip and recessed grout seam shimmering with bead-landing micro-ripples.',
  params: { width: 0.88, cycles: 2, phase: 0, wet: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float wAmt = clamp(p_wet, 0.0, 1.0);
  float vis = step(0.06, wAmt);

  float halfW = p_width * (0.22 + 0.78 * wAmt);
  float halfH = 0.46 * wAmt;
  float rC = min(0.14, min(halfW, halfH) * 0.9);
  vec2 b = max(vec2(halfW - rC, halfH - rC), vec2(0.0));
  vec2 q = abs(uv) - b;
  float dDeck = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - rC;

  // Recessed central grout channel and tile cross-joints along the deck edge.
  float seamMask = (1.0 - smoothstep(0.05, 0.28, abs(uv.y)));
  float joint = 1.0 - smoothstep(0.02, 0.05, abs(fract(uv.x * 3.5 + 0.5) - 0.5) / 3.5);

  // Seamless periodic bead-impact micro-ripples shimmering along the grout seam.
  float ph = (U * p_cycles + p_phase) * 6.2831853;
  float rip1 = 0.5 + 0.5 * sin(uv.x * 18.84956 - ph * 2.0);
  float rip2 = 0.5 + 0.5 * cos(uv.x * 12.56637 + ph);
  float glint = smoothstep(0.64, 0.94, rip1 * rip2) * seamMask;
  float shimmer = clamp(seamMask * (0.62 + 0.38 * rip1) + 0.58 * joint, 0.0, 1.0);

  vec3 col = mix(c0, c2, shimmer);
  col = mix(col, c1, 0.82 * glint);

  if (EDGE < 0.2) {
    float cut = step(max(1.8 * px, 0.9 * PIXEL), halfH);
    float a = fill(dDeck) * vis * cut;
    vec3 flatCol = mix(c0, c2, step(0.42, shimmer));
    flatCol = mix(flatCol, c1, step(0.54, glint));
    float inkD = dDeck * max(1.0, 0.15 / max(halfH, 1e-4));
    return vec4(inked(flatCol, inkD), a);
  }

  float a = max(fill(dDeck) * (0.76 + 0.24 * seamMask), EDGE * 0.45 * halo(max(dDeck, 0.0), 0.12)) * vis;
  return vec4(col, a);
}`,
});
