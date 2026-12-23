// Custom WGSL-portable shapes for ambient.clean-linen-line-flutter:
// - linenSheet: hanging damp linen sheet pinned at three peg points along a catenary clothesline, drawing taut and bright in the sun.
// - woodenPegRow: three carved wooden clothes pegs clamped evenly along the catenary line to hold the cloth flat.
//
// Every animated phase uses U (0..1 per period) with integer turn counts so sustained loops close seamlessly.
import { defineShape } from '../core/define.ts';

/** Damp hanging linen sheet pinned along a catenary top edge with three peg dimples, gentle breeze ripples, and sun warmth. */
export const linenSheet = defineShape({
  name: 'linen-hanging-sheet',
  about: 'A damp linen sheet hanging from three pegged points on a clothesline: c0 cloth body, c1 sunlit fold highlights, c2 damp lower hem and pleats.',
  params: {
    /** Normalized catenary sag at the centre of the top edge in quad uv units, 0..0.35. */
    sag: 0.1,
    /** Pinch depth under the three wooden pegs, 0.4..1.8. */
    grip: 1,
    /** Cloth weight: lower values flutter strongly, higher values hang straight and heavy, 0.4..1.8. */
    weight: 1,
    /** Breeze strength rippling the lower sheet, 0.2..2.0. */
    breeze: 1,
    /** Sun warming intensity (0..1) rising as the line draws tighter. */
    sun: 0.6,
    /** Per-play random phase in 0..1. */
    phase: 0,
    /** 1 for reduced motion. */
    calm: 0,
    /** 1 for flat/pixel themes. */
    solid: 0,
  },
  glsl: `
vec4 linenOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float motion = 1.0 - clamp(p_calm, 0.0, 1.0);
  float sag = clamp(p_sag, 0.0, 0.4);
  float grip = clamp(p_grip, 0.4, 1.8);
  float wt = clamp(p_weight, 0.35, 2.0);
  float brz = clamp(p_breeze, 0.2, 2.0);
  float sunAmt = clamp(p_sun, 0.0, 1.2);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  // Sheet occupies x in [-0.74, 0.74] and hangs from catenary top edge near y = 0.62 down to y = -0.64.
  float halfW = 0.74;
  float xn = clamp(uv.x / halfW, -1.0, 1.0);
  float catY = 0.62 - sag * (1.0 - xn * xn);

  // Subtle upward tension pinch right under the three wooden pegs at xn = -0.74, 0.0, +0.74.
  float pL = exp(-pow(abs((xn + 0.74) * 5.0), 2.0));
  float pC = exp(-pow(abs(xn * 5.0), 2.0));
  float pR = exp(-pow(abs((xn - 0.74) * 5.0), 2.0));
  float pegPull = (pL + pC + pR) * 0.028 * grip;
  float yTop = catY + pegPull;

  // Vertical progress from pinned top (0) to free lower hem (1).
  float yBotBase = -0.62 - sag * 0.45 * (1.0 - xn * xn);
  float yn = clamp((yTop - uv.y) / max(yTop - yBotBase, 0.2), 0.0, 1.0);

  // Breeze flutter grows toward the free lower hem and inversely with clothWeight.
  float flutterAmp = (0.048 * brz / max(0.55 + 0.45 * wt, 0.4)) * yn * yn;
  float wavePhase = xn * 4.2 - TURN * U * motion + p_phase * TURN;
  float swayX = flutterAmp * (0.9 * sin(wavePhase) + 0.35 * sin(xn * 7.5 - TURN * U * 2.0 * motion));
  float hemWave = flutterAmp * 0.85 * cos(wavePhase * 1.15 + 0.5);
  float yBot = yBotBase + hemWave;

  float edgeHalfW = halfW * (1.0 + 0.045 * yn * sin(wavePhase * 0.7));
  float dx = abs(uv.x - swayX) - edgeHalfW;
  float dTop = uv.y - yTop;
  float dBot = yBot - uv.y;
  vec2 qOut = max(vec2(dx, max(dTop, dBot)), 0.0);
  float dSoft = length(qOut) + min(max(dx, max(dTop, dBot)), 0.0);

  // Soft sunlit aura behind the warming sheet in soft themes (kept cleanly inside quad edges).
  float haloA = (1.0 - S) * EDGE * (0.28 + 0.14 * sunAmt) * halo(max(dSoft, 0.0), 0.14);
  vec4 col = vec4(mix(c0, c1, 0.45), haloA);

  float bodyA = fill(dSoft);

  // Vertical tension pleats fanning down from the three wooden pegs + gentle travelling breeze ripples.
  float foldTrav = sin((uv.x - swayX * 0.6) * 10.5 - TURN * U * motion + yn * 2.2 + p_phase * TURN);
  float pegPleat = cos(xn * 9.42477) * (1.0 - 0.55 * yn) * (0.45 + 0.25 * grip);
  float fold = 0.5 + 0.5 * clamp(0.55 * foldTrav * (0.35 + 0.65 * yn) + 0.45 * pegPleat, -1.0, 1.0);
  float foldShade = mix(fold, step(0.52, fold), S * 0.72);

  float weave = 0.5 + 0.5 * sin(uv.x * 42.0) * sin(uv.y * 36.0);

  // Damp bottom hem shading (heavier clothWeight deepens the lower damp weight band c2).
  float dampBand = smoothstep(0.38, 0.94, yn) * clamp(0.55 + 0.32 * wt, 0.5, 0.98);
  // Warm diagonal sunlit wash blooming brighter as the line warms and pulls taut!
  float sunWash = (1.0 - smoothstep(-0.52, 0.72, xn * 0.65 + (yn - 0.35) * 0.85)) * (0.55 + 0.45 * sunAmt);

  vec3 clothC = mix(c0, c2, clamp(0.42 * (1.0 - foldShade) + 0.58 * dampBand, 0.0, 0.92));
  clothC = mix(clothC, c1, clamp(0.18 * foldShade + 0.28 * sunWash + 0.07 * weave * (1.0 - S), 0.0, 0.84));

  // Crisp tailored hem stitch border near the bottom edge.
  float dHemLine = abs(uv.y - (yBot + 0.09));
  float hemStitch = (1.0 - smoothstep(0.0, max(0.018, 1.1 * px), dHemLine)) * step(dx + 0.03, 0.0);
  clothC = mix(clothC, mix(c2, c1, 0.55), hemStitch * 0.55);

  // Bright top folded crease catching sunlight along the cotton line.
  float topEdge = (1.0 - smoothstep(0.0, max(0.04, 1.4 * px), abs(uv.y - yTop))) * step(dx, 0.0);
  clothC = mix(clothC, c1, topEdge * (0.45 + 0.2 * sunAmt));

  col = linenOver(vec4(inked(clothC, dSoft), bodyA), col);
  return col;
}`,
});

/** Three carved wooden pegs clamped evenly along the cotton line to hold the linen sheet flat. */
export const woodenPegRow = defineShape({
  name: 'linen-wooden-pegs',
  about: 'Three carved wooden clothes pegs spaced evenly along a sagging cotton line: c0 wooden peg body, c1 spring wire & sunlit cap, c2 jaw groove shadow.',
  params: {
    /** Normalized catenary sag matching linenSheet (in peg quad uv units). */
    sag: 0.16,
    /** Peg size and clamping prominence, 0.55..1.65. */
    grip: 1,
    /** 1 for flat/pixel themes. */
    solid: 0,
  },
  glsl: `
vec4 pegOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
float pegBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float sag = clamp(p_sag, 0.0, 0.65);
  float gp = clamp(p_grip, 0.5, 1.7);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  // Three bold evenly spaced wooden pegs along x = -0.55, 0.0, +0.55 (aligned with sheet xn = -0.74, 0, +0.74).
  float pw = 0.076 * (0.72 + 0.28 * gp);
  float ph = 0.38 * (0.72 + 0.28 * gp);

  vec4 col = vec4(0.0);
  for (int i = 0; i < 3; i++) {
    float fi = float(i) - 1.0;
    float pxPos = fi * 0.55;
    float xn = fi * 0.74;
    float pyPos = 0.18 - sag * (1.0 - xn * xn);
    float tilt = -fi * sag * 0.42;
    vec2 lp = rot2(tilt) * (uv - vec2(pxPos, pyPos));

    float waist = 1.0 - 0.18 * exp(-pow(abs((lp.y - 0.02 * ph) / max(ph * 0.35, 1e-4)), 2.0));
    float dPeg = pegBox(lp, vec2(pw * waist, ph), pw * 0.42);

    float hA = (1.0 - S) * EDGE * 0.35 * halo(max(dPeg, 0.0), 0.08);
    col = pegOver(vec4(mix(c0, c1, 0.45), hA), col);

    float pegA = fillw(dPeg, 0.45);
    float sideShade = clamp(lp.x / max(pw, 1e-4) * 0.5 + 0.5, 0.0, 1.0);
    vec3 pegC = mix(mix(c0, c1, 0.26), mix(c0, c2, 0.42), sideShade);

    // Center vertical split slot at the lower clamping jaw gripping the cloth.
    float slotMask = step(lp.y, -ph * 0.04) * (1.0 - smoothstep(0.0, max(pw * 0.20, px * 0.85), abs(lp.x)));
    pegC = mix(pegC, c2, slotMask * 0.72);

    // Metallic coiled spring band wrapping across the middle waist of the peg.
    float dSpring = pegBox(lp - vec2(0.0, 0.02 * ph), vec2(pw * 1.1, ph * 0.14), ph * 0.05);
    float springA = fillw(dSpring, 0.28);
    pegC = mix(pegC, c1, springA * 0.90);

    // Sunlit rounded head highlight at top of the peg.
    float topCap = smoothstep(ph * 0.45, ph * 0.92, lp.y);
    pegC = mix(pegC, c1, topCap * 0.45);

    col = pegOver(vec4(inked(pegC, dPeg), pegA), col);
  }
  return col;
}`,
});

/** Classic woven linen ticking border stripes riding locked to the fluttering lower hem of the sheet. */
export const linenHemBand = defineShape({
  name: 'linen-hem-stripe',
  about: 'Woven decorative ticking stripes riding along the lower hem of the linen sheet: c0 accent stripe, c1 sunlit fold crest, c2 fold trough.',
  params: {
    sag: 0.1,
    grip: 1,
    weight: 1,
    breeze: 1,
    sun: 0.6,
    phase: 0,
    calm: 0,
    solid: 0,
  },
  glsl: `
vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float motion = 1.0 - clamp(p_calm, 0.0, 1.0);
  float sag = clamp(p_sag, 0.0, 0.4);
  float grip = clamp(p_grip, 0.4, 1.8);
  float wt = clamp(p_weight, 0.35, 2.0);
  float brz = clamp(p_breeze, 0.2, 2.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  float halfW = 0.74;
  float xn = clamp(uv.x / halfW, -1.0, 1.0);
  float catY = 0.62 - sag * (1.0 - xn * xn);
  float pL = exp(-pow(abs((xn + 0.74) * 5.0), 2.0));
  float pC = exp(-pow(abs(xn * 5.0), 2.0));
  float pR = exp(-pow(abs((xn - 0.74) * 5.0), 2.0));
  float yTop = catY + (pL + pC + pR) * 0.028 * grip;
  float yBotBase = -0.62 - sag * 0.45 * (1.0 - xn * xn);
  float yn = clamp((yTop - uv.y) / max(yTop - yBotBase, 0.2), 0.0, 1.0);

  float flutterAmp = (0.048 * brz / max(0.55 + 0.45 * wt, 0.4)) * yn * yn;
  float wavePhase = xn * 4.2 - TURN * U * motion + p_phase * TURN;
  float swayX = flutterAmp * (0.9 * sin(wavePhase) + 0.35 * sin(xn * 7.5 - TURN * U * 2.0 * motion));
  float yBot = yBotBase + flutterAmp * 0.85 * cos(wavePhase * 1.15 + 0.5);

  float edgeHalfW = halfW * (1.0 + 0.045 * yn * sin(wavePhase * 0.7));
  float insideX = fillw(abs(uv.x - swayX) - (edgeHalfW - 0.015), 0.35);

  // Classic woven double ticking border along the lower hem of the linen sheet.
  float hFromBot = uv.y - yBot;
  float mainW = max(0.068, 1.6 * px);
  float subW = max(0.024, 1.1 * px);
  float dMain = abs(hFromBot - 0.16) - mainW;
  float dSub = abs(hFromBot - 0.295) - subW;
  float stripeA = max(fillw(dMain, 0.25), fillw(dSub, 0.22)) * insideX * step(0.02, hFromBot);

  float foldTrav = sin((uv.x - swayX * 0.6) * 10.5 - TURN * U * motion + yn * 2.2 + p_phase * TURN);
  float fold = 0.5 + 0.5 * foldTrav;
  float foldShade = mix(fold, step(0.52, fold), S * 0.72);

  vec3 col = mix(mix(c0, c2, 0.26 * (1.0 - foldShade)), c1, 0.20 * foldShade);
  return vec4(col, clamp(stripeA * mix(0.88, 0.96, S), 0.0, 1.0));
}`,
});
