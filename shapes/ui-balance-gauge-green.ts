// Custom shapes for ui.balance-gauge-green: a horizontal balance gauge housing with fulcrum & ticks,
// an illuminating fill bar that sweeps from off-balance amber into vibrant green upon lock-on,
// a vertical equilibrium slider pointer, and a stadium-shaped green lock-on confirmation pulse.
// Every shader uses only c0/c1/c2 for colour, stays well inside the quad, and converts cleanly to WGSL.
import { defineShape } from '../core/define.ts';

export const balanceGaugeHousing = defineShape({
  name: 'balance-gauge-housing',
  about:
    'A horizontal rounded balance gauge housing with recessed meter track, graduated ticks, center sweet-spot brackets, bottom fulcrum wedge and top equilibrium notch.',
  params: {
    /** Half-width of the inner meter track in UV units (kept <= 0.70 for quad margin). */
    barW: 0.69,
    /** Half-height of the inner meter track in UV units (kept <= 0.32 for fulcrum & notch margin). */
    barH: 0.165,
    /** Fraction of the track width marked as the center balance sweet spot (0.14..0.50). */
    zone: 0.28,
    /** Number of graduated balance division ticks across the bar (4..18). */
    ticks: 10.0,
    /** 0 when off-balance, 1 when centered and locked green. */
    locked: 0.0,
    /** Ambient bezel glow intensity (0.25..1.8). */
    glow: 1.0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float bw = clamp(p_barW, 0.30, 0.72);
  float bh = clamp(p_barH, 0.10, 0.34);
  float bezel = clamp(bh * 0.34, 0.045, 0.09);
  float rIn = bh * 0.55;
  float rOut = rIn + bezel;

  // Rounded-box SDFs for outer metallic bezel and inner recessed meter trough.
  vec2 qOut = abs(uv) - vec2(bw + bezel - rOut, bh + bezel - rOut);
  float dBoxOut = length(max(qOut, vec2(0.0))) + min(max(qOut.x, qOut.y), 0.0) - rOut;

  vec2 qIn = abs(uv) - vec2(bw - rIn, bh - rIn);
  float dBoxIn = length(max(qIn, vec2(0.0))) + min(max(qIn.x, qIn.y), 0.0) - rIn;

  // Bottom balance fulcrum pedestal triangle pointing up into the exact center of the gauge.
  float fTop = -(bh + bezel * 0.72);
  float fH = clamp(bh * 0.96, 0.13, 0.22);
  float fW = fH * 1.05;
  float fy = clamp((fTop - uv.y) / max(fH, 0.01), 0.0, 1.0);
  float dFulcrum = max(abs(uv.x) - fW * fy, max(uv.y - fTop, (fTop - fH) - uv.y));

  // Top center equilibrium chevron notch pointing down toward the sweet spot.
  float tBot = bh + bezel * 0.72;
  float tH = clamp(bh * 0.74, 0.10, 0.17);
  float tW = tH * 1.1;
  float ty = clamp((uv.y - tBot) / max(tH, 0.01), 0.0, 1.0);
  float dTopNotch = max(abs(uv.x) - tW * ty, max(tBot - uv.y, uv.y - (tBot + tH)));

  float dBody = min(dBoxOut, min(dFulcrum, dTopNotch));
  float dBezel = max(dBoxOut, -dBoxIn);

  // Graduated scale tick marks along the top and bottom walls of the inner track (analytic, zero loops).
  float nTicks = clamp(floor(p_ticks + 0.5), 4.0, 18.0);
  float span = bw * 0.84;
  float stepX = (2.0 * span) / nTicks;
  float normX = clamp(uv.x, -span, span);
  float idx = floor((normX + span) / stepX + 0.5);
  float tickX = -span + idx * stepX;
  float isCenter = 1.0 - step(0.15, abs(tickX));
  float isMajor = max(isCenter, step(0.5, 1.0 - mod(idx, 2.0)));
  float tickHW = clamp(stepX * (isMajor > 0.5 ? 0.14 : 0.09), 0.009, 0.026);
  float tickDepth = bh * (isMajor > 0.5 ? 0.44 : 0.28);
  float dTickTop = max(abs(uv.x - tickX) - tickHW, max((bh - tickDepth) - uv.y, uv.y - bh));
  float dTickBot = max(abs(uv.x - tickX) - tickHW, max(-bh - uv.y, uv.y - (-bh + tickDepth)));
  float dTicks = max(min(dTickTop, dTickBot), dBoxIn);

  // Sweet-spot bracket rails marking the center target zone (x = +/- bw * p_zone).
  float zoneX = bw * clamp(p_zone, 0.14, 0.50);
  float brkW = clamp(bw * 0.042, 0.022, 0.036);
  float dBracket = max(abs(abs(uv.x) - zoneX) - brkW, abs(uv.y) - (bh + bezel * 0.85));
  float inSweetBand = step(abs(uv.x), zoneX);

  // Outer danger end-caps at left and right ends of the bezel.
  float endCapMask = smoothstep(bw * 0.72, bw * 0.86, abs(uv.x));

  float bodyA = fillw(dBody, 0.18);
  float wellA = fillw(dBoxIn, 0.14);
  float bezelA = fillw(dBezel, 0.14);
  float tickA = fillw(dTicks, 0.08);
  float bracketA = fillw(dBracket, 0.10);
  float notchA = fillw(min(dFulcrum, dTopNotch), 0.12);

  float lockK = clamp(p_locked, 0.0, 1.0);
  float edgeGuard = (1.0 - smoothstep(0.84, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.76, 0.96, abs(uv.y)));
  float haloA = EDGE * (0.24 + 0.34 * clamp(p_glow, 0.25, 1.8) * (0.45 + 0.55 * lockK)) * halo(max(dBody, 0.0), 0.13) * edgeGuard;
  float a = max(bodyA, haloA);

  // Three-role palette:
  // c0 = secondary (metallic housing, recessed well, fulcrum), c1 = accent (ticks, rim highlight, danger end-caps), c2 = good (sweet-spot lock trim).
  vec3 housingCol = mix(c0 * 0.92, mix(c0, c1, 0.32), 0.5 + 0.5 * clamp(uv.y / max(bh + bezel, 0.01), -1.0, 1.0));
  vec3 wellCol = c0 * (0.42 + 0.14 * (1.0 - abs(uv.y) / max(bh, 0.01)));
  vec3 sweetWellTint = mix(wellCol, c2 * 0.65, inSweetBand * (0.22 + 0.35 * lockK));

  vec3 col = mix(housingCol, sweetWellTint, clamp(wellA * 0.96, 0.0, 1.0));
  col = mix(col, mix(c0, c1, 0.65), clamp(bezelA * endCapMask * 0.72, 0.0, 1.0));
  col = mix(col, mix(c1, c2, lockK * 0.85), clamp(notchA * 0.78, 0.0, 1.0));
  col = mix(col, mix(c1, c2, isCenter * lockK), clamp(tickA * 0.95, 0.0, 1.0));
  col = mix(col, mix(c1, c2, 0.35 + 0.65 * lockK), clamp(bracketA * 0.96, 0.0, 1.0));

  vec3 haloCol = mix(c1, c2, lockK);
  vec3 finalRgb = mix(haloCol, inked(col, dBody), clamp(bodyA / max(a, 1e-4), 0.0, 1.0));
  return vec4(finalRgb, a);
}`,
});

export const balanceGaugeFill = defineShape({
  name: 'balance-gauge-fill',
  about:
    'The luminous meter fill inside a balance gauge: glows amber off-center while unbalanced, then sweeps outward from the sweet spot to fill the entire bar vibrant green.',
  params: {
    /** Half-width of the inner fill bar in UV units. */
    barW: 0.65,
    /** Half-height of the inner fill bar in UV units. */
    barH: 0.125,
    /** Sweet-spot fraction (0.14..0.50). */
    zone: 0.28,
    /** Current balance needle normalized position (-1..+1). */
    pos: -0.65,
    /** Green balance lock-on wave progress (0 = off-balance, 1 = full green lock). */
    locked: 0.0,
    /** Luminous bloom intensity (0.25..1.8). */
    glow: 1.0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float bw = clamp(p_barW, 0.28, 0.69);
  float bh = clamp(p_barH, 0.08, 0.28);
  float r = bh * 0.52;
  float lockK = clamp(p_locked, 0.0, 1.0);
  float zoneX = bw * clamp(p_zone, 0.14, 0.50);

  // Full inner bar pill SDF.
  vec2 qBar = abs(uv) - vec2(bw - r, bh - r);
  float dBar = length(max(qBar, vec2(0.0))) + min(max(qBar.x, qBar.y), 0.0) - r;

  // Off-balance active segment spanning from center (0) out to needle position.
  float needleX = clamp(p_pos, -0.96, 0.96) * bw;
  float segLo = min(0.0, needleX) - bh * 0.28;
  float segHi = max(0.0, needleX) + bh * 0.28;
  float dSegX = max(segLo - uv.x, uv.x - segHi);
  float dUnbal = max(dBar, dSegX);

  // Center sweet-spot target pad (always visible as the green equilibrium goal).
  float dSweet = max(dBar, abs(uv.x) - zoneX);

  // Green lock-on wave expanding symmetrically from the sweet spot across the entire bar.
  float waveX = mix(zoneX, bw + 0.02, lockK);
  float dGreenWave = max(dBar, abs(uv.x) - waveX);

  // Combined active fill region: sweet spot + off-balance meter segment + expanding green wave.
  float dActive = min(dSweet, min(dUnbal, dGreenWave));

  float activeA = fillw(dActive, 0.14);
  float greenA = fillw(dGreenWave, 0.14);
  float sweetA = fillw(dSweet, 0.14);
  float unbalA = fillw(dUnbal, 0.14);

  // Crisp luminous sweep front riding the expanding green wave edge.
  float frontBand = exp(-pow(abs((abs(uv.x) - waveX) / max(bw * 0.11, 0.03)), 2.0)) * sin(lockK * 3.14159265);
  // Subtle LED bar-segment grooves and top glossy highlight strip.
  float segWave = 0.5 + 0.5 * cos(uv.x / max(bw * 0.075, 0.02) * 3.14159265);
  float sheen = smoothstep(0.05, 0.72, uv.y / max(bh, 0.01)) * (1.0 - smoothstep(0.72, 0.98, uv.y / max(bh, 0.01)));
  float centerHot = 1.0 - smoothstep(0.0, zoneX * 1.15, abs(uv.x));

  float edgeGuard = (1.0 - smoothstep(0.84, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.76, 0.96, abs(uv.y)));
  float haloStrength = 0.22 + 0.30 * clamp(p_glow, 0.25, 1.8) * (0.30 + 0.70 * lockK);
  float haloA = EDGE * haloStrength * halo(max(dActive, 0.0), 0.13) * edgeGuard;
  float a = max(activeA, haloA);

  // Three-role palette:
  // c0 = good (vivid green balanced fill), c1 = accent (bright sheen / highlight / off-balance rim), c2 = gold (warm amber off-balance fill).
  vec3 offBalCol = mix(c2, c1, 0.22 + 0.25 * sheen);
  vec3 greenCol = mix(c0, mix(c0, c1, 0.34), clamp(sheen * 0.36 + frontBand * 0.52 + centerHot * 0.15 * lockK, 0.0, 1.0));
  greenCol *= 0.90 + 0.10 * segWave;

  // Before lock, center sweet spot shows a steady green target while the skewed bar glows warm amber.
  // Once locked, the green wave washes over the entire gauge bar.
  vec3 col = offBalCol;
  float showGreen = clamp(max(greenA * lockK, sweetA * (0.55 + 0.45 * lockK) * (1.0 - unbalA * (1.0 - lockK) * 0.78)), 0.0, 1.0);
  col = mix(col, greenCol, showGreen);

  vec3 haloCol = mix(c2, c0, 0.30 + 0.70 * lockK);
  vec3 finalRgb = mix(haloCol, inked(col, dActive), clamp(activeA / max(a, 1e-4), 0.0, 1.0));
  return vec4(finalRgb, a);
}`,
});

export const balancePointer = defineShape({
  name: 'balance-pointer',
  about:
    'A sharp vertical diamond-chevron balance gauge indicator pointer with top/bottom index arrows and a glowing center equilibrium jewel.',
  params: {
    /** Half-height of the vertical pointer body in UV units (kept <= 0.72). */
    height: 0.68,
    /** Half-width of the pointer chevron head in UV units (kept <= 0.38). */
    width: 0.24,
    /** 0 off-balance, 1 centered and locked green. */
    locked: 0.0,
    /** Glow strength (0.25..1.8). */
    glow: 1.0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float h = clamp(p_height, 0.30, 0.74);
  float w = clamp(p_width, 0.10, 0.38);
  float lockK = clamp(p_locked, 0.0, 1.0);

  // Vertical spine bar crossing the gauge track.
  float spineW = w * 0.34;
  float dSpine = max(abs(uv.x) - spineW, abs(uv.y) - h * 0.86);

  // Top and bottom inward-pointing equilibrium chevron arrowheads.
  float tipY = abs(uv.y);
  float arrowT = clamp((tipY - h * 0.42) / max(h * 0.52, 0.01), 0.0, 1.0);
  float arrowW = w * (0.28 + 0.78 * arrowT);
  float dArrow = max(abs(uv.x) - arrowW, max(h * 0.44 - tipY, tipY - h));

  // Center equilibrium diamond jewel.
  float dDiamond = (abs(uv.x) / max(w * 0.82, 0.02) + abs(uv.y) / max(h * 0.36, 0.02) - 1.0) * min(w * 0.82, h * 0.36);

  float dBody = min(dSpine, min(dArrow, dDiamond));
  float dInner = (abs(uv.x) / max(w * 0.42, 0.02) + abs(uv.y) / max(h * 0.18, 0.02) - 1.0) * min(w * 0.42, h * 0.18);

  float bodyA = fillw(dBody, 0.18);
  float innerA = fillw(dInner, 0.14);
  float edgeGuard = 1.0 - smoothstep(0.78, 0.96, length(uv));
  float haloA = EDGE * (0.35 + 0.40 * clamp(p_glow, 0.25, 1.8) * (0.4 + 0.6 * lockK)) * halo(max(dBody, 0.0), 0.15) * edgeGuard;
  float a = max(bodyA, haloA);

  // c0 = good (green locked), c1 = accent (off-balance), c2 = core (hot center jewel & spine).
  vec3 mainCol = mix(c1, c0, lockK);
  float spineGlow = 1.0 - smoothstep(0.0, spineW * 1.1, abs(uv.x));
  vec3 col = mix(mainCol, c2, clamp(spineGlow * 0.42 + innerA * 0.85, 0.0, 1.0));

  vec3 finalRgb = mix(mainCol, inked(col, dBody), clamp(bodyA / max(a, 1e-4), 0.0, 1.0));
  return vec4(finalRgb, a);
}`,
});

export const balanceLockRing = defineShape({
  name: 'balance-lock-ring',
  about:
    'An expanding stadium-shaped green confirmation shockwave ring and center lock-on star flash around the balance gauge.',
  params: {
    /** Base half-width of the stadium ring in UV units. */
    barW: 0.52,
    /** Base half-height of the stadium ring in UV units. */
    barH: 0.15,
    /** Outward expansion offset in UV units (0..0.28). */
    expand: 0.12,
    /** Ring half-width in UV units; 0 hides cleanly with zero ghost. */
    width: 0.045,
    /** Center confirmation star burst size in UV units; 0 hides cleanly. */
    star: 0.24,
  },
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float bw = clamp(p_barW, 0.24, 0.62) + clamp(p_expand, 0.0, 0.30);
  float bh = clamp(p_barH, 0.08, 0.28) + clamp(p_expand, 0.0, 0.30);
  float r = bh * 0.62;

  // Expanding rounded-stadium confirmation shockwave ring.
  vec2 q = abs(uv) - vec2(max(bw - r, 0.01), max(bh - r, 0.01));
  float dStadium = length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
  float ringVis = step(0.55 * px, p_width);
  float dRing = abs(dStadium) - p_width;
  float ringA = fillw(dRing, 0.12) * ringVis;

  // Crisp 4-point confirmation star flare at the centered sweet spot.
  float starVis = step(0.55 * px, p_star);
  float s = max(p_star, 0.001);
  vec2 au = abs(uv);
  float dHoriz = max(au.y - s * 0.16 * max(0.0, 1.0 - au.x / (s * 1.15)), au.x - s * 1.15);
  float dVert = max(au.x - s * 0.16 * max(0.0, 1.0 - au.y / (s * 0.95)), au.y - s * 0.95);
  float dStar = min(dHoriz, dVert);
  float starA = fillw(dStar, 0.12) * starVis;

  float bodyA = max(ringA, starA);
  float edgeGuard = (1.0 - smoothstep(0.84, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.80, 0.96, abs(uv.y)));
  float haloRing = EDGE * 0.65 * halo(max(dRing, 0.0), p_width * 2.2 + 0.03) * ringVis * edgeGuard;
  float haloStar = EDGE * 0.55 * halo(max(dStar, 0.0), 0.12) * starVis * edgeGuard;
  float a = max(bodyA, max(haloRing, haloStar));

  // c0 = good (vivid green confirmation wave), c1 = core (hot center star & inner edge), c2 = accent (outer trim).
  float innerHot = 1.0 - smoothstep(0.0, max(p_width * 1.1, 0.01), abs(dStadium));
  vec3 ringCol = mix(c2, mix(c0, c1, innerHot * 0.22), 0.84);
  vec3 starCol = mix(c0, c1, 0.28);
  vec3 col = mix(ringCol, starCol, clamp(starA, 0.0, 1.0));
  vec3 haloCol = mix(c0, c2, 0.18);
  vec3 finalRgb = mix(haloCol, col, clamp(bodyA / max(a, 1e-4), 0.0, 1.0));
  return vec4(finalRgb, a);
}`,
});
