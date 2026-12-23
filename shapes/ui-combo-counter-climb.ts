// Custom shapes for ui.combo-counter-climb (Vernier Odometer Carry):
//  - odometerHousing: machined brass vernier odometer casing with corner rivets, beveled window,
//    calibrated top vernier graduation strip, and drum bay dividers.
//  - odometerDrums: cylindrical numbered digit reels (0..9) that physically roll upward and carry
//    from right to left with staggered carry-delay and vernier sub-ticks on the rightmost drum.
//  - odometerRatchet: protruding 8-tooth machined ratchet gear wheel on the right edge, locking pawl,
//    and top vernier index pointer that ticks sharply with every drum carry.
//  - odometerCarryWave: right-to-left sliding vernier carry beacon along the bezel tracks and
//    metallic lock-in polish gleam glancing across the brass casing (never obscuring the digits).
//
// All colours come strictly from c0, c1, c2; all GLSL is WGSL-portable (no discard, loops <= 8).
import { defineShape } from '../core/define.ts';

/** Machined brass vernier odometer casing with beveled digit window, rivets, and vernier ticks. */
export const odometerHousing = defineShape({
  name: 'odometer-housing',
  about:
    'Machined brass odometer housing: c0 main metal frame, c1 recessed bezel groove and end caps, ' +
    'c2 specular bevel, rivets and top vernier graduation ticks.',
  params: {
    /** Number of digit bays across the row (2..6). */
    digits: 4,
    /** Prominence of the vernier scale ticks and rivets (0.2..2.2). */
    ticks: 1,
    /** Overall quad fill width of the casing (0.5..0.82). */
    spanX: 0.58,
    /** Overall quad fill height of the casing (0.45..0.78). */
    spanY: 0.54,
  },
  glsl: `float sdOdoBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  float flatMode = step(EDGE, 0.2);
  float px = max(PIXEL, 0.004);
  // Shift casing slightly left (-0.05) to balance the protruding ratchet gear on the right.
  vec2 cOff = vec2(-0.05, 0.0);
  vec2 p = uv - cOff;
  vec2 outer = vec2(p_spanX, p_spanY);
  // Shift the digit window slightly down to leave a clear calibrated vernier strip along the top.
  vec2 winCenter = vec2(0.0, -0.05);
  vec2 winHalf = vec2(p_spanX * 0.80, p_spanY * 0.55);

  float dOuter = sdOdoBox(p, outer, 0.085);
  float dWin = sdOdoBox(p - winCenter, winHalf, 0.038);
  float dRim = sdOdoBox(p - winCenter, winHalf + vec2(0.055, 0.055), 0.055);

  // Solid bezel surrounding the recessed digit window (outer minus inner cutout).
  float dCasing = max(dOuter, -dWin);
  // Thin vertical drum-bay divider bars spanning the window height.
  float nd = max(2.0, floor(p_digits + 0.5));
  float relX = (p.x - (winCenter.x - winHalf.x)) / max(winHalf.x * 2.0, 0.1);
  float cellX = relX * nd;
  float divDist = abs(fract(cellX + 0.5) - 0.5) * (winHalf.x * 2.0 / nd);
  float inMidCols = step(0.5 / nd, relX) * step(relX, 1.0 - 0.5 / nd);
  float dDiv = max(divDist - max(0.011, 0.9 * px), dWin);
  float dFrame = inMidCols > 0.5 ? min(dCasing, dDiv) : dCasing;

  float cover = fillw(dFrame, 0.24);

  // Brushed metallic brass sheen across the housing.
  float brush = vnoise(vec2(p.x * 7.5 + PLAY * 6.0, p.y * 34.0));
  float metalGrad = 0.78 + 0.34 * smoothstep(-outer.y, outer.y, p.y) + 0.12 * (brush - 0.5);
  float metalStyled = mix(metalGrad, 0.86 + 0.22 * step(0.0, p.y), flatMode);

  // Recessed bevel ring around the digit aperture and side end-cap bands.
  float inBevel = fillw(dRim, 0.18) * (1.0 - fillw(dWin, 0.18));
  float sideBand = smoothstep(p_spanX * 0.78, p_spanX * 0.92, abs(p.x));
  vec3 col = c0 * metalStyled;
  col = mix(col, c1 * 0.85, clamp(inBevel * 0.70 + sideBand * 0.42, 0.0, 0.85));

  // Specular highlight along top rim chamfer and bottom lip of the digit window.
  float topChamfer = exp(-pow(abs((p.y - (outer.y - 0.055)) / 0.04), 2.0)) * step(abs(p.x), outer.x - 0.05);
  float winLip = exp(-pow(abs((p.y - (winCenter.y - winHalf.y - 0.022)) / 0.025), 2.0)) * step(abs(p.x - winCenter.x), winHalf.x);
  col = mix(col, c2, clamp((topChamfer * 0.52 + winLip * 0.38) * (1.0 - flatMode * 0.35), 0.0, 0.75));

  // Calibrated vernier graduation ticks etched along the top bezel strip.
  float tickBandY = outer.y - (outer.y - (winCenter.y + winHalf.y)) * 0.48;
  float tickCount = nd * 5.0;
  float tx = (p.x - (winCenter.x - winHalf.x)) / max(winHalf.x * 2.0, 0.1) * tickCount;
  float isMajor = step(0.85, cos(3.1415926 * floor(tx + 0.5) * 0.4));
  float tickH = (0.028 + 0.024 * isMajor) * clamp(p_ticks, 0.25, 2.0) * 0.78;
  float tickW = max(0.0075 * clamp(p_ticks, 0.5, 1.8), 0.7 * px);
  float dTick = max(abs(fract(tx + 0.5) - 0.5) * (winHalf.x * 2.0 / tickCount) - tickW, abs(p.y - tickBandY) - tickH);
  float tickMask = fillw(dTick, 0.12) * step(abs(p.x - winCenter.x), winHalf.x * 0.96);
  col = mix(col, c2, clamp(tickMask * 0.88, 0.0, 0.92));

  // Four machined brass corner rivets.
  vec2 rivPos = abs(p) - vec2(outer.x - 0.075, outer.y - 0.078);
  float rivR = 0.032 * (0.7 + 0.25 * clamp(p_ticks, 0.3, 2.0));
  float rivMask = 1.0 - smoothstep(rivR * 0.65, rivR, length(rivPos));
  float rivRing = 1.0 - smoothstep(rivR, rivR * 1.35, length(rivPos));
  col = mix(col, c1 * 0.55, (rivRing - rivMask) * 0.7);
  col = mix(col, c2, rivMask * 0.78);

  // Divider bars take c1 shadow tint.
  float onDiv = (1.0 - fillw(dCasing, 0.15)) * fillw(dFrame, 0.15);
  col = mix(col, c1 * 0.72, onDiv * 0.85);

  return vec4(inked(col, dFrame), cover);
}`,
});

/** Cylindrical mechanical digit drums rolling upward and carrying right-to-left with staggered delay. */
export const odometerDrums = defineShape({
  name: 'odometer-drums',
  about:
    'Rolling cylindrical digit drums (0..9) behind an odometer window: c0 drum cylinder body, ' +
    'c1 engraved numerals and vernier ticks, c2 active carrying drum highlight.',
  params: {
    /** Number of digit drums (2..6). */
    digits: 4,
    /** How many rightmost drums roll over in the carry cascade (1..5). */
    cascade: 3,
    /** Normalized time when the rightmost drum begins rolling (0..0.5). */
    startU: 0.09,
    /** Duration of a single drum's roll in normalized U units (0.08..0.45). */
    rollU: 0.22,
    /** Stagger delay between adjacent carrying drums in normalized U units (0.03..0.24). */
    delayU: 0.10,
    /** Vernier sub-tick prominence on the rightmost drum (0.2..2.0). */
    ticks: 1,
    /** Window width matching odometerHousing (0.5..0.82). */
    spanX: 0.58,
    /** Window height matching odometerHousing (0.45..0.78). */
    spanY: 0.54,
    /** 0 on dark backdrop (deep recessed drums behind bright numerals), 1 on light backdrop (bright drum behind dark numerals). */
    lightBg: 0,
  },
  glsl: `float sdSegH(vec2 p, vec2 c, float hl, float th) {
  vec2 q = abs(p - c) - vec2(hl, 0.0);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - th;
}
float sdSegV(vec2 p, vec2 c, float hl, float th) {
  vec2 q = abs(p - c) - vec2(0.0, hl);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - th;
}

int digitBits(int d) {
  if (d == 0) return 119;
  if (d == 1) return 36;
  if (d == 2) return 93;
  if (d == 3) return 109;
  if (d == 4) return 46;
  if (d == 5) return 107;
  if (d == 6) return 123;
  if (d == 7) return 37;
  if (d == 8) return 127;
  return 111;
}

float sdDigit7(vec2 p, int d, float th) {
  int m = digitBits(d);
  float hw = 0.25;
  float hh = 0.23;
  float dist = 10.0;
  if ((m & 1) != 0) dist = min(dist, sdSegH(p, vec2(0.0, hh * 2.0), hw, th));
  if ((m & 2) != 0) dist = min(dist, sdSegV(p, vec2(-hw, hh), hh * 0.82, th));
  if ((m & 4) != 0) dist = min(dist, sdSegV(p, vec2(hw, hh), hh * 0.82, th));
  if ((m & 8) != 0) dist = min(dist, sdSegH(p, vec2(0.0, 0.0), hw * 0.92, th));
  if ((m & 16) != 0) dist = min(dist, sdSegV(p, vec2(-hw, -hh), hh * 0.82, th));
  if ((m & 32) != 0) dist = min(dist, sdSegV(p, vec2(hw, -hh), hh * 0.82, th));
  if ((m & 64) != 0) dist = min(dist, sdSegH(p, vec2(0.0, -hh * 2.0), hw, th));
  return dist;
}

float easeRoll(float x) {
  float c = clamp(x, 0.0, 1.0);
  float s = c * c * (3.0 - 2.0 * c);
  float snap = 1.0 - pow(1.0 - c, 3.0);
  return mix(s, snap, 0.45);
}

vec4 shape(vec2 uv) {
  float flatMode = step(EDGE, 0.2);
  float px = max(PIXEL, 0.004);
  vec2 p = uv - vec2(-0.05, 0.0);
  vec2 winCenter = vec2(0.0, -0.05);
  vec2 winHalf = vec2(p_spanX * 0.80, p_spanY * 0.55);
  vec2 qWin = abs(p - winCenter) - (winHalf - vec2(0.006));
  float dWin = length(max(qWin, 0.0)) + min(max(qWin.x, qWin.y), 0.0);
  float inWin = fillw(dWin, 0.16);
  if (inWin < 0.002) return vec4(0.0);

  // Locate which drum column (0 = rightmost, nd-1 = leftmost) this fragment belongs to.
  float nd = max(2.0, floor(p_digits + 0.5));
  float normX = clamp((p.x - (winCenter.x - winHalf.x)) / max(winHalf.x * 2.0, 0.1), 0.0, 0.9999);
  float colFromLeft = floor(normX * nd);
  float colFromRight = (nd - 1.0) - colFromLeft;
  float localX = fract(normX * nd) * 2.0 - 1.0;
  float localY = clamp((p.y - winCenter.y) / max(winHalf.y, 0.1), -1.0, 1.0);

  // Determine how many drums cascade (at least 1, at most nd).
  float casc = min(nd, max(1.0, floor(p_cascade + 0.5)));
  float isLowerCarry = step(colFromRight, casc - 1.5);
  float isTopCarry = step(abs(colFromRight - (casc - 1.0)), 0.25);
  float isCarryingCol = step(colFromRight, casc - 0.5);

  int seedBase = int(mod(floor(PLAY * 97.0 + colFromRight * 3.0), 8.0)) + 1;
  int startDigit = isLowerCarry > 0.5 ? 9 : (isTopCarry > 0.5 ? seedBase : int(mod(floor(PLAY * 53.0 + colFromRight * 5.0), 9.0)));
  int nextDigit = int(mod(float(startDigit + 1), 10.0));

  // Staggered carry roll progress per drum column.
  float tStart = p_startU + colFromRight * p_delayU;
  float rawProg = clamp((U - tStart) / max(p_rollU, 0.04), 0.0, 1.0);
  float prog = isCarryingCol > 0.5 ? easeRoll(rawProg) : 0.0;
  float activeGlow = isCarryingCol * exp(-pow(abs((rawProg - 0.50) / 0.40), 2.0)) * step(0.001, rawProg);

  // Cylindrical drum shading: deeper recessed well on dark backdrop, brighter luminous drum on light backdrop so core numerals pop!
  float cylBase = sqrt(max(0.05, 1.0 - localY * localY * 0.78));
  float darkCyl = 0.36 + 0.38 * cylBase;
  float lightCyl = 0.84 + 0.24 * cylBase;
  float cylShade = mix(darkCyl, lightCyl, p_lightBg);
  float cylStyled = mix(cylShade, mix(0.62 + 0.32 * step(abs(localY), 0.68), 0.90 + 0.14 * step(abs(localY), 0.68), p_lightBg), flatMode);

  // Drum surface colour: c0 base cylinder, subtly lit toward c2 while actively carrying.
  vec3 drumCol = c0 * cylStyled;
  float edgeShadow = 1.0 - 0.24 * smoothstep(0.68, 0.98, abs(localX));
  drumCol *= edgeShadow;
  drumCol = mix(drumCol, mix(c0, c2, 0.62), clamp(activeGlow * (0.48 - 0.16 * p_lightBg), 0.0, 0.62));

  // Draw outgoing and incoming engraved 7-segment numerals scrolling upward along the cylinder.
  float pitch = 1.56;
  float digScaleX = 1.12;
  float digScaleY = 1.04;
  float th = max(0.098, 1.15 * px * nd * 0.65);

  vec2 pOut = vec2(localX * digScaleX, (localY - prog * pitch) * digScaleY);
  vec2 pIn = vec2(localX * digScaleX, (localY + (1.0 - prog) * pitch) * digScaleY);
  float dOut = sdDigit7(pOut, startDigit, th);
  float dIn = prog > 0.001 ? sdDigit7(pIn, nextDigit, th) : 10.0;
  float dNum = min(dOut, dIn);

  float numMask = fillw(dNum, 0.15) * (1.0 - smoothstep(0.76, 1.0, abs(localY)));
  float numGlow = EDGE * 0.38 * (1.0 - 0.5 * p_lightBg) * halo(max(dNum, 0.0), 0.15) * (1.0 - smoothstep(0.70, 1.0, abs(localY)));

  // Fine vernier sub-graduation marks along the right margin of the rightmost drum.
  float isRightmost = step(colFromRight, 0.25);
  float vY = (localY - prog * pitch) * 5.0;
  float dVern = max(abs(fract(vY + 0.5) - 0.5) * 0.2 - max(0.026 * p_ticks, 0.8 * px), abs(localX - 0.76) - 0.14);
  float vernMask = isRightmost * fillw(dVern, 0.12) * (1.0 - smoothstep(0.75, 1.0, abs(localY)));

  vec3 numCol = mix(c1, mix(c1, c2, 0.22), activeGlow * (1.0 - p_lightBg));
  vec3 col = mix(drumCol, numCol, clamp(max(numMask, numGlow * 0.55), 0.0, 1.0));
  col = mix(col, c2, clamp(vernMask * 0.85, 0.0, 0.9));

  return vec4(col, inWin);
}`,
});

/** Protruding 8-tooth machined ratchet gear wheel, locking pawl, and top vernier index pointer. */
export const odometerRatchet = defineShape({
  name: 'odometer-ratchet',
  about:
    'Toothed ratchet gear wheel, locking pawl and vernier index needle: c0 gear rim and pointer, ' +
    'c1 hub and pawl arm, c2 specular tooth gleam.',
  params: {
    /** Number of digit drums (positions the top index needle over the rightmost drum). */
    digits: 4,
    /** How many carry clicks occur (1..5). */
    cascade: 3,
    /** Normalized U when the first click happens. */
    startU: 0.09,
    /** Normalized roll duration per click. */
    rollU: 0.22,
    /** Stagger delay between clicks. */
    delayU: 0.10,
    /** Prominence of vernier pointer and teeth (0.25..2.0). */
    ticks: 1,
    /** Housing spanX so the ratchet wheel sits flush on the right side. */
    spanX: 0.58,
    /** Housing spanY so the index pointer sits flush on the top edge. */
    spanY: 0.54,
  },
  glsl: `float sdTriDown(vec2 p, float w, float h) {
  vec2 q = vec2(abs(p.x), p.y);
  float d1 = max(q.y - h, -q.y - h);
  float slope = dot(vec2(q.x, q.y + h), normalize(vec2(h * 2.0, w)));
  return max(d1, slope - w * h * 2.0 / length(vec2(h * 2.0, w)));
}

vec4 shape(vec2 uv) {
  float flatMode = step(EDGE, 0.2);
  vec2 p = uv - vec2(-0.05, 0.0);

  // Sum the stepping notch rotations from the carry clicks so the ratchet gear visibly ticks.
  float step0 = smoothstep(p_startU, p_startU + p_rollU, U);
  float step1 = step(1.5, p_cascade) * smoothstep(p_startU + p_delayU, p_startU + p_delayU + p_rollU, U);
  float step2 = step(2.5, p_cascade) * smoothstep(p_startU + p_delayU * 2.0, p_startU + p_delayU * 2.0 + p_rollU, U);
  float totalNotches = step0 + step1 + step2;

  // Bold 8-tooth machined ratchet wheel protruding cleanly on the right side (x < 0.87 in uv).
  vec2 gearCenter = vec2(p_spanX - 0.01, -0.05);
  vec2 gp = p - gearCenter;
  float gr = length(gp);
  float gAng = atan(gp.y, gp.x) - totalNotches * 0.785398 + PLAY * 0.785;
  float teeth = 8.0;
  float toothPhase = fract(gAng * teeth / 6.2831853);
  // Crisp squared-sawtooth ratchet cog profile that reads cleanly even in pixel art!
  float cog = smoothstep(0.08, 0.22, toothPhase) * (1.0 - smoothstep(0.62, 0.78, toothPhase));
  float toothAmp = (0.052 + 0.018 * clamp(p_ticks, 0.25, 2.0)) * cog;
  float gearR = p_spanY * 0.44 + toothAmp;
  float dGear = max(gr - gearR, (p_spanX - 0.06) - p.x);
  float hubR = p_spanY * 0.22;
  float dHub = gr - hubR;
  float pinR = p_spanY * 0.085;
  float dPin = gr - pinR;

  // Small ratchet pawl catching the top shoulder of the gear wheel, kicking on each notch.
  float clickKick = sin(fract(totalNotches) * 3.1415926);
  vec2 pawlPos = p - vec2(p_spanX + 0.05, p_spanY * 0.44 + 0.04 * clickKick);
  vec2 pawlQ = abs(rot2(-0.35 + 0.22 * clickKick) * pawlPos) - vec2(0.09, 0.032);
  float dPawl = length(max(pawlQ, 0.0)) + min(max(pawlQ.x, pawlQ.y), 0.0);

  // Top vernier index pointer needle sitting above the rightmost drum.
  float nd = max(2.0, floor(p_digits + 0.5));
  float winLeft = -p_spanX * 0.80;
  float winW = p_spanX * 1.60;
  float rightDrumX = winLeft + winW * (1.0 - 0.5 / nd);
  vec2 ptrCenter = vec2(rightDrumX, p_spanY + 0.045 + 0.032 * clickKick);
  float ptrW = 0.066 + 0.022 * clamp(p_ticks, 0.25, 2.0);
  float ptrH = 0.068 + 0.022 * clamp(p_ticks, 0.25, 2.0);
  float dPtr = sdTriDown(p - ptrCenter, ptrW, ptrH);

  // Calibrated top vernier rail along the upper rim of the casing.
  vec2 barP = abs(p - vec2(0.0, p_spanY + 0.028)) - vec2(p_spanX * 0.58, 0.025);
  float dBar = length(max(barP, 0.0)) + min(max(barP.x, barP.y), 0.0);

  float dAll = min(min(dGear, dPawl), min(dPtr, dBar));
  float cover = fillw(dAll, 0.20);
  float softGlow = EDGE * 0.24 * halo(max(dAll, 0.0), 0.075);
  float alpha = mix(max(cover, softGlow), cover, flatMode);

  // Colour: c0 vivid accent on gear rim, pawl & pointer; c1 machined hub; c2 bright tooth gleam & axle pin.
  float inHub = fillw(dHub, 0.16) * fillw(dGear, 0.16);
  float inPin = fillw(dPin, 0.16) * fillw(dGear, 0.16);
  float gleam = smoothstep(0.05, 0.85, gp.y / max(gearR, 0.1)) * 0.42 + cog * 0.22;
  vec3 col = mix(c0, c2, clamp(gleam * (1.0 - flatMode * 0.4), 0.0, 0.62));
  col = mix(col, c1, inHub * 0.85);
  col = mix(col, c2, inPin * 0.85);
  float onPtr = fillw(dPtr, 0.16);
  col = mix(col, mix(c0, c2, 0.30 + 0.45 * clickKick), onPtr);

  return vec4(inked(col, dAll), clamp(alpha, 0.0, 1.0));
}`,
});

/** Right-to-left sliding vernier carry beacon and brass bezel polish gleam (keeps digits unobstructed!). */
export const odometerCarryWave = defineShape({
  name: 'odometer-carry-wave',
  about:
    'Sliding vernier carry beacon along the top/bottom bezel and diagonal brass polish gleam across the casing ' +
    '(never obscuring the digits): c0 carry beacon, c1 metallic polish gleam, c2 trailing tint.',
  params: {
    /** Progress of the right-to-left carry wave (0 at right edge, 1 at left edge). */
    sweep: 0.5,
    /** Progress of the diagonal final lock-in polish gleam (0..1). */
    gleam: 0,
    /** Width of the casing to mask the sweep inside. */
    spanX: 0.58,
    /** Height of the casing to mask the sweep inside. */
    spanY: 0.54,
    /** Strength of the carry highlight (0.3..2.0). */
    strength: 1,
  },
  glsl: `float sdSweepBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  float flatMode = step(EDGE, 0.2);
  vec2 p = uv - vec2(-0.05, 0.0);
  vec2 outer = vec2(p_spanX, p_spanY);
  vec2 winCenter = vec2(0.0, -0.05);
  vec2 winHalf = vec2(p_spanX * 0.80, p_spanY * 0.55);

  float dOuter = sdSweepBox(p, outer, 0.085);
  float dWin = sdSweepBox(p - winCenter, winHalf, 0.038);
  // Mask exclusively to the brass bezel frame (outside the digit window) so numerals stay 100% crisp!
  float dBezel = max(dOuter, -dWin);
  float onBezel = fillw(dBezel, 0.18);
  float inCasing = fillw(dOuter, 0.18);
  if (inCasing < 0.002) return vec4(0.0);

  // Right-to-left vernier carry beacon gliding smoothly inside the top calibrated vernier track.
  float topTrackY = outer.y - (outer.y - (winCenter.y + winHalf.y)) * 0.48;
  float topTrackHalf = (outer.y - (winCenter.y + winHalf.y)) * 0.38;
  float inTopTrack = fillw(abs(p.y - topTrackY) - topTrackHalf, 0.14) * onBezel;
  float waveX = mix(p_spanX * 0.76, -p_spanX * 0.76, clamp(p_sweep, 0.0, 1.0));
  float waveEnv = sin(clamp(p_sweep, 0.0, 1.0) * 3.1415926);
  float dWave = abs(p.x - waveX) - (0.068 + 0.028 * min(p_strength, 1.8));
  float aWaveFlat = fillw(dWave, 0.14) * inTopTrack * step(0.12, waveEnv);
  float aWaveSoft = exp(-pow(abs((p.x - waveX) / 0.14), 2.0)) * waveEnv * max(onBezel, 0.22 * inCasing);
  float aWave = mix(aWaveSoft, aWaveFlat, flatMode);

  // Diagonal lock-in brass polish gleam gliding cleanly across the metal bezel (never hiding the digits!).
  float gPos = mix(-1.05, 1.05, clamp(p_gleam, 0.0, 1.0));
  float diag = (p.x * 0.78 + p.y * 0.58) - gPos;
  float gleamEnv = sin(clamp(p_gleam, 0.0, 1.0) * 3.1415926);
  float dGleam = abs(diag) - 0.055;
  float aGleamFlat = fillw(dGleam, 0.14) * onBezel * step(0.15, gleamEnv) * step(winCenter.y - winHalf.y * 0.1, p.y);
  float aGleamSoft = exp(-pow(abs(diag / 0.11), 2.0)) * gleamEnv * max(onBezel, 0.24 * inCasing);
  float aGleam = mix(aGleamSoft, aGleamFlat, flatMode);

  float cover = clamp(max(aWave * 0.85, aGleam * 0.95), 0.0, 1.0);
  float alpha = mix(cover * (0.60 + 0.28 * min(p_strength, 1.6)), step(0.40, cover), flatMode);
  vec3 col = mix(mix(c2, c0, 0.78), c1, clamp(aGleam / max(aWave + aGleam, 1e-4), 0.0, 1.0));
  return vec4(col, alpha);
}`,
});
