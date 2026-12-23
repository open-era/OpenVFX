import { defineShape } from '../core/define.ts';

/**
 * Single folded craft sheet that opens like an accordion cover along its central vertical crease.
 * c0: sheet paper cover (secondary), c1: cut-out stencil & inner fold (primary), c2: crease gleam (core / accent).
 */
export const foldedPaperSheet = defineShape({
  name: 'folded-paper-sheet',
  about: 'A folded craft paper booklet with a half-doll stencil edge and glowing central crease that opens outward.',
  params: { open: 0.0, crease: 1.0, glow: 0.7 },
  glsl: `vec4 shape(vec2 uv) {
  float op = clamp(p_open, 0.0, 1.0);
  // Two hinged accordion cover pages swing outward from the central vertical crease with slight perspective slant.
  float leafW = mix(0.46, 0.30, op);
  float sep = op * 0.30;
  float tiltH = 0.72 - 0.08 * op * clamp((abs(uv.x) - sep) / max(leafW, 0.05), 0.0, 1.0);

  vec2 lp = vec2(abs(uv.x) - (sep + leafW * 0.5), uv.y);
  vec2 bq = abs(lp) - vec2(leafW * 0.5, tiltH);
  float dLeaf = length(max(bq, vec2(0.0))) + min(max(bq.x, bq.y), 0.0) - 0.025;

  // Pencilled scissor-cut half-doll outline visible on the folded cover pages.
  float sx = lp.x + leafW * 0.36;
  float sy = (uv.y + tiltH) / max(2.0 * tiltH, 0.1);
  float dStencilHead = abs(length(vec2(sx, sy - 0.78)) - 0.11) - 0.018;
  float dStencilSkirt = abs(sx - mix(0.08, 0.22, clamp((0.60 - sy) / 0.38, 0.0, 1.0))) - 0.018;
  float dStencil = min(dStencilHead, max(dStencilSkirt, max(0.22 - sy, sy - 0.60)));
  float dash = smoothstep(-0.15, 0.20, sin((uv.y + uv.x * 0.5) * 26.0 + SEED * 6.2831853));
  float stencilMask = fillw(dStencil, 0.16) * dash * step(abs(lp.x), leafW * 0.48);

  // Glowing vertical crease opening at the centre.
  float dCrease = max(abs(uv.x) - (0.04 + 0.05 * (1.0 - op)), abs(uv.y) - tiltH * 0.96);
  float creaseMask = fillw(dCrease, 0.16) * (1.0 - op * 0.45);

  vec3 col = mix(c0, c1, 0.28 + 0.35 * (1.0 - smoothstep(-0.45, 0.45, uv.x)));
  col = mix(col, c1, stencilMask * 0.90);
  col = mix(col, c2, creaseMask * clamp(p_crease * 0.9, 0.35, 1.0));
  col = inked(col, dLeaf);

  float aLeaf = fillw(dLeaf, 0.34);
  float aCrease = creaseMask * clamp(p_crease, 0.4, 1.0) * (1.0 - op * 0.6);
  float aBody = max(aLeaf, aCrease);
  float softHalo = EDGE * 0.45 * p_glow * halo(max(min(dLeaf, dCrease), 0.0), 0.16);
  float a = max(aBody, softHalo);
  vec3 finalCol = mix(c1, col, clamp(aBody / max(a, 1e-4), 0.0, 1.0));
  return vec4(finalCol, a);
}`,
});

/**
 * Unfolding row of linked paper dolls holding hands, snapping upright in turn along the line.
 * Uses isotropic world units (uv * SIZE) so heads stay round and figures stay crisp at any chain count.
 * c0: bright paper doll body (primary), c1: accordion fold shade (secondary), c2: dress trim, motif & crease highlight (accent).
 */
export const paperDollChain = defineShape({
  name: 'paper-doll-chain',
  about: 'A row of linked paper dolls holding hands that unfold from a crease and snap upright in turn.',
  params: {
    count: 5.0,
    open: 1.0,
    wave: 1.0,
    bounce: 0.25,
    dollH: 1.45,
    step: 0.72,
    baseY: -0.68,
    crease: 1.0,
    glow: 0.75,
  },
  glsl: `float dollPop(float k, float n, float w, float b) {
  float delayK = (n > 1.5) ? (k / (n - 1.0)) * 0.62 : 0.0;
  float rawP = clamp((w - delayK) / 0.34, 0.0, 1.0);
  float basePop = 1.0 - pow(1.0 - rawP, 3.0);
  return basePop + b * 0.36 * sin(rawP * 3.1415926) * (1.0 - rawP * 0.25);
}

vec4 shape(vec2 uv) {
  if (p_wave <= 0.002 || p_dollH <= 0.02) {
    return vec4(0.0);
  }
  float H = max(p_dollH, 0.02);
  float N = clamp(floor(p_count + 0.5), 1.0, 8.0);
  float op = clamp(p_open, 0.10, 1.0);

  vec2 wp = uv * SIZE;
  float stepW = max(p_step * op, 0.05);
  float chainW = N * stepW;
  float leftEdge = -0.5 * chainW;

  // Domain-repeated cell index for the nearest doll along the chain.
  float idx = clamp(floor((wp.x - leftEdge) / stepW), 0.0, N - 1.0);
  float centerX = leftEdge + (idx + 0.5) * stepW;
  float lx = wp.x - centerX;
  float ly = wp.y - p_baseY;

  // Normalised doll coordinates (height = 1.0 from feet at q.y = 0 to head crown at q.y = 1).
  vec2 q = vec2(lx / H, ly / H);
  float halfCell = (0.5 * stepW) / H;

  // Per-doll upright snap wave, blended smoothly at hand seams so adjacent dolls stay physically linked.
  float popSelf = dollPop(idx, N, p_wave, p_bounce);
  float nIdx = clamp(idx + (lx >= 0.0 ? 1.0 : -1.0), 0.0, N - 1.0);
  float popNeigh = dollPop(nIdx, N, p_wave, p_bounce);
  float tEdge = smoothstep(halfCell * 0.54, max(halfCell, 1e-4), abs(q.x));
  float popLocal = mix(popSelf, 0.5 * (popSelf + popNeigh), tEdge);

  // Dolls start crouched/folded flat near the tabletop crease, then snap upright one by one along the line.
  float heightScale = max(0.06, popLocal);
  float foldWidth = max(0.24, op);

  // Lively paper-hinge rock during each doll's snap upright (torso/head only so linked hands stay locked).
  float delayS = (N > 1.5) ? (idx / (N - 1.0)) * 0.62 : 0.0;
  float rawS = clamp((p_wave - delayS) / 0.34, 0.0, 1.0);
  float altSign = mod(idx, 2.0) * 2.0 - 1.0;
  float tilt = p_bounce * 0.28 * sin(rawS * 6.2831853) * (1.0 - rawS) * altSign;

  float dy = q.y / heightScale;
  float dx = (q.x - tilt * clamp(dy, 0.0, 1.1) * 0.26 * (1.0 - tEdge)) / foldWidth;

  // Canonical arm reach to the exact hand-join crease seam.
  float armReach = (0.5 * p_step) / H;
  float leftLim = (idx < 0.5) ? -armReach * 0.80 : -armReach - 0.04;
  float rightLim = (idx > N - 1.5) ? armReach * 0.80 : armReach + 0.04;

  // 1. Round storybook paper doll head.
  float dHead = length(vec2(dx, dy - 0.855)) - 0.142;
  // 2. Neck connecting head to shoulders.
  float dNeck = length(vec2(dx, dy - clamp(dy, 0.64, 0.72))) - 0.048;
  // 3. Outstretched linked paper arms meeting at the hand-tab crease.
  float ax = clamp(dx, leftLim, rightLim);
  float armY = 0.595 + 0.032 * clamp(abs(ax) / max(armReach, 0.1), 0.0, 1.0);
  float dArms = length(vec2(dx - ax, dy - armY)) - 0.048;
  // 4. Tapered A-line paper dress.
  float dt = clamp((0.64 - dy) / 0.43, 0.0, 1.0);
  float skirtW = mix(0.094, 0.222, dt);
  float dDressX = abs(dx) - skirtW;
  float dDressY = max(0.21 - dy, dy - 0.64);
  float dDress = length(max(vec2(dDressX, dDressY), vec2(0.0))) + min(max(dDressX, dDressY), 0.0) - 0.015;
  // 5. Standing paper legs/feet planted cleanly on the tabletop baseline.
  float legX = abs(dx) - 0.084;
  float legY = dy - clamp(dy, 0.038, 0.23);
  float dLegs = length(vec2(legX, legY)) - 0.038;

  float dDoll = min(min(dHead, dNeck), min(dArms, min(dDress, dLegs)));
  // Convert distance to UV-space scale so fill() and inked() keep uniform theme edge & ink weight.
  float uvScale = H / max(SIZE.y, 1e-4);
  float dUV = dDoll * uvScale;

  // Bright primary paper body with gentle accordion pleat shading in secondary (c1).
  float pleat = mod(idx, 2.0);
  vec3 col = mix(c0, c1, 0.14 * pleat + 0.18 * smoothstep(-0.10, 0.22, dx));

  // Crisp decorative dress hem band & chest diamond motif in accent (c2).
  float hemBand = abs(dy - 0.275) - 0.042;
  float hemMask = fillw(max(hemBand, dDress + 0.016) * uvScale, 0.14);
  float dDiamond = (abs(dx) + abs(dy - 0.475)) * 0.7071 - 0.056;
  float motifMask = fillw(dDiamond * uvScale, 0.12);
  float dCollar = abs(dy - 0.625) - 0.020;
  float collarMask = fillw(max(dCollar, abs(dx) - 0.088) * uvScale, 0.12);

  // Vertical accordion fold crease highlight right where linked hands meet.
  float seamDist = abs(abs(q.x) - halfCell) * uvScale;
  float isInnerSeam = ((lx < 0.0 && idx > 0.5) || (lx >= 0.0 && idx < N - 1.5)) ? 1.0 : 0.0;
  float seamHighlight = fillw(seamDist - 0.018, 0.14) * isInnerSeam * clamp(p_crease * 0.85, 0.3, 1.0);

  float accentMask = max(max(hemMask * 0.90, motifMask * 0.92), max(collarMask * 0.72, seamHighlight * 0.85));
  col = mix(col, c2, accentMask);
  col = inked(col, dUV);

  // Each doll is a crisp figure inside the full chain quad: fillw keeps its edges sharp even in soft neon themes.
  float aBody = fillw(dUV, 0.20);
  // Use primary (c0) for the paper edge glow so bright paper figures pop clearly on dark & light scenes.
  float softHalo = EDGE * 0.42 * p_glow * halo(max(dUV, 0.0), 0.11);
  float a = max(aBody, softHalo);
  vec3 finalCol = mix(c0, col, clamp(aBody / max(a, 1e-4), 0.0, 1.0));
  return vec4(finalCol, a);
}`,
});

/**
 * Craft tabletop cutting mat & standing chain base shadow beneath the paper dolls.
 * c0: tabletop mat body (secondary), c1: ruled craft border & tick marks (accent), c2: lamp highlight (primary).
 */
export const dollTabletopBase = defineShape({
  name: 'doll-tabletop-base',
  about: 'A ruled craft tabletop strip that catches the standing paper doll chain shadow.',
  params: { span: 0.72, depth: 0.52, ticks: 10.0, sheen: 0.4 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 bq = abs(uv) - vec2(p_span, p_depth);
  float dMat = length(max(bq, vec2(0.0))) + min(max(bq.x, bq.y), 0.0) - 0.08;

  // Inner ruled border line & evenly spaced craft-mat measurement ticks in c1 (accent).
  vec2 iq = abs(uv) - vec2(p_span * 0.88, p_depth * 0.70);
  float dInner = abs(length(max(iq, vec2(0.0))) + min(max(iq.x, iq.y), 0.0) - 0.04) - 0.045;
  float tickWave = smoothstep(0.15, 0.55, cos(uv.x * p_ticks * 3.1415926));
  float dTickBand = abs(uv.y + p_depth * 0.18) - p_depth * 0.22;
  float tickMask = fillw(max(dTickBand, abs(uv.x) - p_span * 0.82), 0.18) * tickWave * 0.78;
  float borderMask = fillw(dInner, 0.16);

  vec3 col = mix(c0, c2, clamp(p_sheen * (1.0 - abs(uv.x) / max(p_span, 0.1)) * 0.45, 0.0, 0.45));
  col = mix(col, c1, max(borderMask * 0.88, tickMask));
  col = inked(col, dMat);

  float aMat = fill(dMat);
  // Solid in flat themes (EDGE < 0.2) to avoid grey smudges or pixel checkerboards.
  float baseAlpha = mix(1.0, 0.62, smoothstep(0.15, 0.35, EDGE));
  float a = aMat * mix(baseAlpha, 1.0, max(borderMask * 0.85, tickMask));
  float softHalo = EDGE * 0.28 * halo(max(dMat, 0.0), 0.14);
  float finalA = max(a, softHalo);
  vec3 finalCol = mix(c1, col, clamp(a / max(finalA, 1e-4), 0.0, 1.0));
  return vec4(finalCol, finalA);
}`,
});
