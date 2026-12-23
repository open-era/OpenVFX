// Custom SDF shapes for ui.taxi-meter-fare-roll: a recessed mechanical cab fare meter bezel,
// rolling cylindrical 7-segment digit drums with spring overshoot and curved glass gloss,
// a bezel click-pulse ring, and specular catch-glints.
import { defineShape } from '../core/define.ts';

/**
 * Rounded-rectangle mechanical taxi meter housing with bold outer accent trim, recessed display bay,
 * vertical drum dividers, highlighted rightmost tenths-slot collar, corner rivets, and glass sheen.
 * c0: meter bezel casing (secondary), c1: illuminated outer chrome trim & tenths collar (accent), c2: glass gloss (core).
 */
export const meterBezel = defineShape({
  name: 'meter-bezel',
  about: 'A rounded-rectangle mechanical fare meter bezel with recessed window, drum dividers and glass sheen.',
  params: { hx: 0.84, hy: 0.48, digits: 4, gloss: 1, glow: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float hx = max(p_hx, 0.2);
  float hy = max(p_hy, 0.15);
  float rOut = hy * 0.28;
  vec2 qOut = abs(uv) - vec2(hx - rOut, hy - rOut);
  float dOut = length(max(qOut, 0.0)) + min(max(qOut.x, qOut.y), 0.0) - rOut;

  // Inner recessed window bay framing the rolling digit drums.
  float padX = hx * 0.11;
  float padY = hy * 0.22;
  float rIn = hy * 0.14;
  vec2 qIn = abs(uv) - vec2(max(hx - padX - rIn, 0.02), max(hy - padY - rIn, 0.02));
  float dIn = length(max(qIn, 0.0)) + min(max(qIn.x, qIn.y), 0.0) - rIn;

  // Bold outer illuminated accent trim band hugging the meter bezel silhouette.
  float trimW = hy * 0.145;
  float dTrim = abs(dOut + trimW * 0.72) - trimW * 0.7;
  // Four corner mounting screws.
  vec2 rv = abs(uv) - vec2(hx - padX * 0.46, hy - padY * 0.46);
  float rivet = 1.0 - smoothstep(hy * 0.035, hy * 0.06, length(rv));

  // Vertical metallic dividers between the mechanical drums inside the window.
  float cnt = clamp(floor(p_digits + 0.5), 3.0, 6.0);
  float winW = max(hx - padX, 0.1);
  float uWin = (uv.x + winW) / (2.0 * winW);
  float divCoord = abs(fract(uWin * cnt + 0.5) - 0.5) * (2.0 * winW / cnt);
  float inBay = step(dIn, 0.0) * step(0.02, uWin) * step(uWin, 0.98);
  float dDiv = max(divCoord - hy * 0.042, dIn);

  // Subtle accent highlight collar framing the rightmost tenths drum window (like a classic cab odometer).
  float tenthsLeft = 1.0 - 1.0 / cnt;
  float tenthsZone = step(tenthsLeft - 0.02, uWin) * step(dOut, 0.0);

  // Frame shell = outer body minus inner recessed window, plus the vertical drum dividers.
  float dShell = max(dOut, -dIn);
  float dFrame = min(dShell, dDiv);

  float soft = step(0.2, EDGE);
  float frameCov = fillw(dFrame, max(hy * 0.85, 0.08));
  float trimCov = fillw(dTrim, max(trimW * 2.0, 0.05)) * step(dOut, 0.01);

  // Crisp upper curved glass highlight along the top bezel lip.
  float glossBand = exp(-pow(abs((uv.y - hy * 0.78) / max(hy * 0.16, 0.02)), 2.0)) * step(dOut, 0.0) * clamp(p_gloss * 0.42, 0.0, 0.78);
  float edgeFade = 1.0 - smoothstep(0.76, 0.98, max(abs(uv.x), abs(uv.y)));
  float outerGlow = EDGE * halo(max(dOut, 0.0), hy * (0.24 + 0.14 * p_glow)) * 0.46 * edgeFade;

  float accentMask = clamp(max(trimCov, max(inBay * 0.65, tenthsZone * 0.55)), 0.0, 1.0);
  vec3 softCol = mix(c0, c1, accentMask);
  softCol = mix(softCol, c2, clamp(rivet * 0.7 + glossBand * 0.65, 0.0, 0.88));
  softCol = inked(softCol, dFrame * max(1.0, 0.1 / max(hy * 0.35, 0.01)));
  float aSoft = max(frameCov, outerGlow);
  softCol = mix(c1, softCol, clamp(frameCov / max(aSoft, 0.001), 0.0, 1.0));

  vec3 flatCol = mix(c0, c1, step(0.45, max(trimCov, max(inBay, tenthsZone * 0.65))));
  flatCol = mix(flatCol, c2, step(0.5, rivet));
  flatCol = inked(flatCol, dFrame * max(1.0, 0.12 / max(hy * 0.35, 0.01)));

  return vec4(mix(flatCol, softCol, soft), mix(frameCov, aSoft, soft));
}`,
});

/**
 * Row of cylindrical mechanical fare drums rolling vertically with crisp 7-segment numerals,
 * spring overshoot, curved glass gloss, and warm backlit glow settling on newly caught digits.
 * c0: illuminated numerals & backlit figure glow (primary), c1: shaded mechanical drum surface (secondary), c2: fresh catch highlight & gloss (core).
 */
export const meterDrums = defineShape({
  name: 'meter-drums',
  about: 'A row of cylindrical numbered fare drums rolling vertically with crisp digits, gloss and warm backlit glow.',
  params: { hx: 0.74, hy: 0.38, digits: 4, roll: 0, speed: 1, gloss: 1, catchGlow: 1, seed: 0 },
  glsl: `const int SEG_MASK[10] = int[10](119, 36, 93, 109, 46, 107, 123, 37, 127, 111);

float segBox(vec2 p, vec2 c, vec2 b) {
  vec2 q = abs(p - c) - b;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
}

float digitSdf(vec2 p, int d) {
  int mask = SEG_MASK[d];
  float t = 0.105;
  float w = 0.29;
  float h = 0.25;
  float res = 1e4;
  // bit 0: top, 1: top-left, 2: top-right, 3: mid, 4: bot-left, 5: bot-right, 6: bot
  if ((mask & 1) != 0)  res = min(res, segBox(p, vec2(0.0,  0.54), vec2(w, t)));
  if ((mask & 2) != 0)  res = min(res, segBox(p, vec2(-0.3, 0.27), vec2(t, h)));
  if ((mask & 4) != 0)  res = min(res, segBox(p, vec2( 0.3, 0.27), vec2(t, h)));
  if ((mask & 8) != 0)  res = min(res, segBox(p, vec2(0.0,  0.0),  vec2(w, t)));
  if ((mask & 16) != 0) res = min(res, segBox(p, vec2(-0.3,-0.27), vec2(t, h)));
  if ((mask & 32) != 0) res = min(res, segBox(p, vec2( 0.3,-0.27), vec2(t, h)));
  if ((mask & 64) != 0) res = min(res, segBox(p, vec2(0.0, -0.54), vec2(w, t)));
  return res;
}

vec4 shape(vec2 uv) {
  float hx = max(p_hx, 0.16);
  float hy = max(p_hy, 0.12);
  float rWin = hy * 0.14;
  vec2 qWin = abs(uv) - vec2(max(hx - rWin, 0.02), max(hy - rWin, 0.02));
  float dWin = length(max(qWin, 0.0)) + min(max(qWin.x, qWin.y), 0.0) - rWin;
  float winCov = fillw(dWin, max(hy * 0.9, 0.08));

  float cnt = clamp(floor(p_digits + 0.5), 3.0, 6.0);
  float uX = clamp((uv.x + hx) / (2.0 * hx), 0.0, 0.9999);
  float colF = floor(uX * cnt);
  float cellX = fract(uX * cnt) * 2.0 - 1.0;
  float cellY = clamp(uv.y / hy, -1.0, 1.0);

  // Rightmost drum rolls farthest (tenths/units), next drum rolls one click, leftmost drums carry subtle sympathetic jolt.
  float fromRight = (cnt - 1.0) - colF;
  float colRolls = fromRight < 0.5 ? (1.0 + floor(p_speed * 2.0)) : (fromRight < 1.5 ? 1.0 : 0.0);
  float jolt = fromRight >= 1.5 ? 0.12 * sin(clamp(p_roll, 0.0, 1.0) * 3.1415926) : 0.0;
  float scroll = p_roll * colRolls + jolt;

  // Cylindrical wrap: map vertical position on the curved wheel into scrolling digit bands.
  float curvedY = asin(clamp(cellY * 0.88, -0.98, 0.98)) / 1.1;
  float wheelPos = curvedY * 0.52 + scroll;
  float bandIdx = floor(wheelPos + 0.5);
  float localY = (wheelPos - bandIdx) * 2.12;

  float baseNum = floor(fract(p_seed * 13.7 + colF * 0.37) * 10.0);
  int num = int(mod(bandIdx + baseNum + 40.0, 10.0));

  // Aspect-correct digit coords so numerals keep crisp legible proportions for 3..6 drums.
  float cellAspect = (hx / cnt) / hy;
  vec2 dp = vec2(cellX * max(cellAspect * 1.32, 0.84), localY);
  float dNum = digitSdf(dp, num);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float numCov = fillw(dNum, max(0.18, px * 2.0)) * step(abs(cellX), 0.85) * step(abs(localY), 0.92);

  // Cylindrical drum shading: deep mechanical cylinder recess with crisp specular glass ribbon near the top edge.
  float cylShade = clamp(cos(cellY * 1.3), 0.2, 1.0);
  float glossStreak = exp(-pow(abs((cellY - 0.66) * 6.5), 2.0)) * clamp(p_gloss * 0.5, 0.0, 0.85);
  float activeDrum = fromRight < 1.5 ? 1.0 : 0.4;
  float backGlow = clamp(p_catchGlow * activeDrum * cylShade, 0.0, 1.15);

  float soft = step(0.2, EDGE);
  float numHalo = EDGE * halo(max(dNum, 0.0), 0.22) * 0.42 * clamp(p_catchGlow, 0.2, 1.3) * activeDrum;

  // Soft themes: deep shaded cylinder c1 so high-contrast numerals (c0 -> c2) pop crisply on BOTH dark and light backdrops.
  vec3 softDrum = mix(c1 * (0.28 + 0.42 * cylShade), c0, clamp(0.08 + 0.16 * backGlow, 0.0, 0.38));
  softDrum = mix(softDrum, c0, clamp(numHalo, 0.0, 0.62));
  vec3 softNum = mix(c0, c2, clamp(0.55 + 0.38 * backGlow, 0.0, 0.95));
  vec3 softCol = mix(softDrum, softNum, numCov);
  softCol = mix(softCol, c2, clamp(glossStreak * (1.0 - numCov * 0.75), 0.0, 0.68));

  // Flat themes: crisp shaded cylinder (c1), high-contrast solid numerals (c0 with c2 highlight on caught drums), sleek top gloss.
  vec3 flatDrum = mix(c1, c0, step(0.88, backGlow * 0.5 + glossStreak * 0.45));
  vec3 flatNum = mix(c0, c2, step(0.58, backGlow) * activeDrum);
  vec3 flatCol = mix(flatDrum, flatNum, numCov);
  flatCol = mix(flatCol, c2, step(0.56, glossStreak) * (1.0 - numCov));

  return vec4(mix(flatCol, softCol, soft), winCov);
}`,
});

/**
 * Rounded-rectangle click-pulse ring expanding cleanly around the fare meter bezel on digit catch.
 * c0: click pulse band (accent), c1: bright inner rim (core).
 */
export const meterClickRing = defineShape({
  name: 'meter-click-ring',
  about: 'A rounded-rectangle click-pulse ring expanding around a fare meter bezel and thinning cleanly away.',
  params: { hx: 0.78, hy: 0.45, width: 0.065, bloom: 0.1 },
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float hx = max(p_hx, 0.12);
  float hy = max(p_hy, 0.08);
  float rad = hy * 0.28;
  vec2 q = abs(uv) - vec2(max(hx - rad, 0.01), max(hy - rad, 0.01));
  float sd = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - rad;

  float hw = p_width * 0.5;
  float on = step(max(0.004, 1.35 * px), hw);
  float drawHw = max(hw, 0.72 * PIXEL);
  float d = abs(sd) - drawHw;

  float soft = step(0.2, EDGE);
  float edgeFade = 1.0 - smoothstep(0.76, 0.98, max(abs(uv.x), abs(uv.y)));

  float bodySoft = fillw(d, max(drawHw * 2.4, 0.06));
  float haloSoft = EDGE * halo(max(d, 0.0), max(p_bloom, 0.02)) * 0.58 * edgeFade;
  float aSoft = max(bodySoft, haloSoft) * step(0.0015, hw);
  float inner = 1.0 - smoothstep(-drawHw, drawHw, sd);
  vec3 softCol = mix(c0, c1, inner * 0.5 * bodySoft);

  float aFlat = stroke(sd, max(hw, 0.72 * PIXEL)) * on;
  vec3 flatCol = mix(c1, c0, step(-hw * 0.32, sd));
  flatCol = inked(flatCol, d * max(1.0, 0.16 / max(drawHw, 0.0001)));

  return vec4(mix(flatCol, softCol, soft), mix(aFlat, aSoft, soft));
}`,
});

/**
 * Crisp four-point specular catch-glints popping on the upper glass corner and newly landed digit drum.
 * c0: crisp glint rays (accent), c1: bright star centre (core), c2: soft outer glow (primary).
 */
export const meterGlints = defineShape({
  name: 'meter-glints',
  about: 'Two crisp four-point specular click glints flashing over the newly caught fare drum and glass corner.',
  params: { x0: 0.45, y0: 0.22, x1: -0.58, y1: 0.34, size: 0.24 },
  glsl: `float starSdf(vec2 g, float sr) {
  vec2 ag = abs(g);
  float coreDia = (ag.x + ag.y) * 0.7071 - sr * 0.3;
  float rayH = max(ag.x - sr, ag.y - sr * 0.2 * (1.0 - clamp(ag.x / max(sr, 0.001), 0.0, 1.0)));
  float rayV = max(ag.y - sr, ag.x - sr * 0.2 * (1.0 - clamp(ag.y / max(sr, 0.001), 0.0, 1.0)));
  return min(min(rayH, rayV), coreDia);
}

vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float sr0 = max(p_size, 0.0);
  float sr1 = sr0 * 0.68;
  float on = step(max(0.015, 1.4 * px), sr0);

  vec2 g0 = uv - vec2(p_x0, p_y0);
  vec2 g1 = uv - vec2(p_x1, p_y1);
  float d0 = starSdf(g0, max(sr0, 0.001));
  float d1 = starSdf(g1, max(sr1, 0.001));
  float dMin = min(d0, d1);

  float soft = step(0.2, EDGE);
  float edgeFade = 1.0 - smoothstep(0.78, 0.98, max(abs(uv.x), abs(uv.y)));

  float c0Cov = fillw(d0, max(sr0 * 1.05, 0.04)) * on;
  float c1Cov = fillw(d1, max(sr1 * 1.05, 0.04)) * on;
  float cov = max(c0Cov, c1Cov);

  float h0 = EDGE * halo(max(length(g0) - sr0 * 0.12, 0.0), max(sr0 * 1.1, 0.03)) * 0.65 * edgeFade * on;
  float h1 = EDGE * halo(max(length(g1) - sr1 * 0.12, 0.0), max(sr1 * 1.1, 0.03)) * 0.55 * edgeFade * on;
  float haloSoft = max(h0, h1);
  float aSoft = max(cov, haloSoft);

  float hot0 = (1.0 - smoothstep(0.0, max(sr0 * 0.45, 0.01), length(g0))) * c0Cov;
  float hot1 = (1.0 - smoothstep(0.0, max(sr1 * 0.45, 0.01), length(g1))) * c1Cov;
  vec3 softCol = mix(c2, c0, clamp(cov / max(aSoft, 0.001), 0.0, 1.0));
  softCol = mix(softCol, c1, max(hot0, hot1));

  float flatHot = max(step(length(g0), sr0 * 0.36) * c0Cov, step(length(g1), sr1 * 0.36) * c1Cov);
  vec3 flatCol = mix(c0, c1, flatHot);
  flatCol = inked(flatCol, dMin * max(1.0, 0.12 / max(sr0 * 0.3, 0.001)));

  return vec4(mix(flatCol, softCol, soft), mix(cov, aSoft, soft));
}`,
});
