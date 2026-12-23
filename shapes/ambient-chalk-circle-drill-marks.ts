// Shapes for ambient.chalk-circle-drill-marks: progressive traced line (circle, arc, S-curve route, straight groove)
// and interior drill stance / waypoint marks.
import { defineShape } from '../core/define.ts';

const TRACE_PT_GLSL = `vec2 tracePt(float t, float mode, float rad) {
  vec2 q2 = vec2(mix(-rad * 1.04, rad * 1.04, t), rad * 0.42 * sin(t * 6.2831853));
  if (mode >= 2.0) {
    vec2 q3 = vec2(mix(-rad * 1.06, rad * 1.06, t), rad * 0.05 * sin(t * 3.14159265));
    return mix(q2, q3, clamp(mode - 2.0, 0.0, 1.0));
  }
  float a1 = t * 3.7699112;
  vec2 q1 = vec2(cos(a1), sin(a1)) * rad;
  return mix(q1, q2, clamp(mode - 1.0, 0.0, 1.0));
}
`;

/**
 * A progressive ground trace: defaults to a hand-drawn chalk drill circle on packed clay, and widens across the full
 * `trace` kind (closed circle, calligraphic open arc, winding S-curve route, parallel scratch grooves, dashes/stitches,
 * ink spread, glowing leading head, and fading tail).
 */
export const chalkDrillRing = defineShape({
  name: 'chalk-drill-ring',
  about: 'A progressive traced stroke with textured powder or ink spread, optional dashes, glowing tip, fading tail and parallel lanes.',
  params: {
    radius: 0.7,
    width: 0.085,
    sweep: 1,
    start: 0,
    grain: 0.55,
    shoulder: 0.06,
    bloom: 0.7,
    path: 0,
    dash: 0,
    spread: 0.4,
    glowHead: 0.35,
    fadeTail: 0,
    count: 1,
  },
  thin: 'width',
  glsl: `${TRACE_PT_GLSL}vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float w = p_width * 0.5;
  float flatCut = PIXEL > 0.0 ? 0.6 * PIXEL : max(1.05 * px, 0.016);
  if (w < flatCut && EDGE < 0.2) {
    return vec4(0.0);
  }
  float r = length(uv);
  float seedOff = fract(SEED) * 11.0;
  float nFine = vnoise(uv * 11.0 + vec2(seedOff * 1.3, 4.1));
  float bleedNoise = vnoise(uv * 8.5 + vec2(seedOff * 1.7, 3.3)) * 0.6 + vnoise(uv * 17.0 + vec2(2.1, seedOff)) * 0.4;
  float grainSafe = mix(smoothstep(flatCut, max(3.0 * px, 0.035), w), 1.0, step(0.2, EDGE));

  float pMode = clamp(p_path, 0.0, 3.0);
  float nLines = clamp(floor(p_count + 0.5), 1.0, 5.0);
  float spreadAmt = clamp(p_spread, 0.0, 1.0);
  float fadeAmt = clamp(p_fadeTail, 0.0, 1.0);
  float dashAmt = clamp(p_dash, 0.0, 1.0);
  float headAmt = clamp(p_glowHead, 0.0, 1.0);

  float dCenter = 1.0;
  float dOutCenter = 1.0;
  float sAlong = 0.0;
  float lineSweep = clamp(p_sweep, 0.0, 1.0);
  float pathArcLen = 1.0;
  float widthMod = 1.0;
  float laneIdx = 0.0;
  float nDust = nFine;
  float dHead = 10.0;
  float rMod = p_radius;
  float absRel = 0.0;
  float halfSpan = 3.14159265;
  float drawnSpan = 6.2831853;

  if (pMode <= 1.0) {
    float a = atan(uv.y, uv.x);
    float ca = cos(a);
    float sa = sin(a);
    float laneStep = min(0.115, 0.34 / max(nLines - 1.0, 1.0));
    float halfSpanLines = 0.5 * (nLines - 1.0) * laneStep;
    float rBaseCenter = p_radius - halfSpanLines * 0.45;
    laneIdx = nLines > 1.5 ? clamp(floor((r - (rBaseCenter - halfSpanLines)) / laneStep + 0.5), 0.0, nLines - 1.0) : 0.0;
    float rLane = rBaseCenter + (laneIdx - 0.5 * (nLines - 1.0)) * laneStep;

    float stagger = nLines > 1.5 ? (laneIdx / max(nLines - 1.0, 1.0)) * 0.18 : 0.0;
    lineSweep = clamp((p_sweep - stagger) / max(1.0 - stagger, 0.1), 0.0, 1.0);
    float nAngle = vnoise(vec2(ca * 3.8 + seedOff + laneIdx * 1.7, sa * 3.8 + 1.7));
    nDust = vnoise(vec2(ca * 9.0 + 2.1, sa * 9.0 + seedOff));
    rMod = rLane + (nAngle - 0.5) * 0.056 * p_grain * grainSafe;

    float span = mix(6.2831853, 3.7699112, pMode);
    drawnSpan = lineSweep * span;
    halfSpan = drawnSpan * 0.5;
    float ang = mod(a - p_start, 6.2831853);
    float rel = mod(ang - halfSpan + 3.14159265, 6.2831853) - 3.14159265;
    absRel = abs(rel);
    sAlong = clamp((rel + halfSpan) / max(span, 0.001), 0.0, lineSweep);
    dCenter = abs(r - rMod);
    if (drawnSpan < 6.27 && absRel > halfSpan) {
      vec2 q = vec2(r * cos(absRel), r * sin(absRel));
      vec2 tip = vec2(rMod * cos(halfSpan), rMod * sin(halfSpan));
      dCenter = length(q - tip);
    }
    float headAng = p_start + drawnSpan;
    dHead = length(uv - vec2(cos(headAng), sin(headAng)) * rMod);
    pathArcLen = max(rLane * span, 0.2);
    widthMod = mix(1.0, 0.44 + 0.56 * sin(clamp(sAlong, 0.0, 1.0) * 3.14159265), pMode);
  } else {
    vec2 luv = rot2(p_start) * uv;
    float dMin = 1e5;
    float dSign = 1.0;
    float sBest = 0.0;
    vec2 prevP = tracePt(0.0, pMode, p_radius);
    for (int i = 0; i < 8; i++) {
      float t1 = float(i + 1) * 0.125;
      vec2 nextP = tracePt(t1, pMode, p_radius);
      vec2 seg = nextP - prevP;
      float segLen2 = max(dot(seg, seg), 1e-6);
      float h = clamp(dot(luv - prevP, seg) / segLen2, 0.0, 1.0);
      vec2 diff = luv - (prevP + seg * h);
      float d = length(diff);
      if (d < dMin) {
        dMin = d;
        float cr = seg.x * diff.y - seg.y * diff.x;
        dSign = cr >= 0.0 ? 1.0 : -1.0;
        sBest = (float(i) + h) * 0.125;
      }
      prevP = nextP;
    }

    vec2 pStart = tracePt(0.0, pMode, p_radius);
    vec2 tanStart = normalize(tracePt(0.125, pMode, p_radius) - pStart);
    vec2 normStart = vec2(-tanStart.y, tanStart.x);
    float past0 = max(0.0, -dot(luv - pStart, tanStart));

    vec2 pFinish = tracePt(1.0, pMode, p_radius);
    vec2 tanFinish = normalize(pFinish - tracePt(0.875, pMode, p_radius));
    vec2 normFinish = vec2(-tanFinish.y, tanFinish.x);
    float past1 = max(0.0, dot(luv - pFinish, tanFinish));

    float dSigned = dMin * dSign;
    if (past0 > 0.0) {
      dSigned = dot(luv - pStart, normStart);
    } else if (past1 > 0.0) {
      dSigned = dot(luv - pFinish, normFinish);
    }

    float laneStep = min(0.135, 0.44 / max(nLines - 1.0, 1.0));
    float halfSpanLines = 0.5 * (nLines - 1.0) * laneStep;
    laneIdx = nLines > 1.5 ? clamp(floor((dSigned + halfSpanLines) / laneStep + 0.5), 0.0, nLines - 1.0) : 0.0;
    float laneOff = (laneIdx - 0.5 * (nLines - 1.0)) * laneStep;

    float laneHash = hash21(vec2(laneIdx + 3.1, floor(fract(SEED) * 73.0)));
    float stagger = nLines > 1.5 ? (laneIdx / max(nLines - 1.0, 1.0)) * 0.2 : 0.0;
    lineSweep = clamp((p_sweep - stagger) / max(1.0 - stagger, 0.1), 0.0, 1.0);
    float startTrim = nLines > 1.5 ? (laneHash - 0.5) * 0.07 * p_grain : 0.0;
    float sStart = clamp(max(startTrim, 0.0), 0.0, 0.12);
    float sEnd = clamp(lineSweep - max(-startTrim, 0.0), sStart + 0.001, 1.0);

    pathArcLen = mix(p_radius * 2.55, p_radius * 2.12, clamp(pMode - 2.0, 0.0, 1.0));
    float nWob = vnoise(vec2(sBest * 7.5 + laneIdx * 2.3 + seedOff, laneIdx * 1.9 + 1.3));
    nDust = nWob;
    float perp = abs(dSigned - laneOff + (nWob - 0.5) * 0.048 * p_grain * grainSafe);
    float overEnd = max(sBest - sEnd, 0.0) * pathArcLen;
    float underStart = max(sStart - sBest, 0.0) * pathArcLen;
    float endExcess = max(max(overEnd, underStart), max(past0, past1));
    dCenter = length(vec2(perp, endExcess));
    dOutCenter = dCenter;
    sAlong = clamp(sBest, sStart, sEnd);

    vec2 headBase = tracePt(sEnd, pMode, p_radius);
    vec2 headT = normalize(tracePt(min(1.0, sEnd + 0.05), pMode, p_radius) - tracePt(max(0.0, sEnd - 0.05), pMode, p_radius));
    vec2 headN = vec2(-headT.y, headT.x);
    dHead = length(luv - (headBase + headN * laneOff));

    float localS = clamp((sAlong - sStart) / max(1.0 - sStart, 0.1), 0.0, 1.0);
    float scratchWeight = clamp(pMode - 2.0, 0.0, 1.0);
    widthMod = mix(0.62 + 0.38 * sin(localS * 3.14159265), 0.24 + 0.76 * sin(localS * 3.14159265), scratchWeight);
  }

  // Fading tail wake behind the advancing head: tapers width cleanly to 0 (no flat-theme ghosts).
  float behind = clamp(lineSweep - sAlong, 0.0, 1.0);
  float wakeLen = mix(1.0, 0.34, fadeAmt);
  float tailMask = 1.0 - smoothstep(wakeLen * 0.18, wakeLen, behind);
  float tailFactor = mix(1.0, tailMask, fadeAmt);

  float rawHalfW = w * widthMod * tailFactor * (1.0 + (nFine - 0.5) * 0.55 * p_grain * grainSafe);
  float halfW = tailFactor > 0.12 ? max(rawHalfW, 0.75 * PIXEL) : rawHalfW;
  float dRing = dCenter - halfW;

  // Dash / stitch pattern with exact rounded capsule SDF.
  float dashOn = smoothstep(0.01, 0.08, dashAmt);
  float dDashAlong = -1.0;
  if (dashAmt > 0.01) {
    float dashFreq = mix(6.0, 13.0, dashAmt);
    float segLen = max(pathArcLen / dashFreq, 0.06);
    float along = mod(sAlong * pathArcLen + laneIdx * segLen * 0.35, segLen) - 0.5 * segLen;
    float duty = mix(0.76, 0.48, dashAmt);
    dDashAlong = abs(along) - 0.5 * segLen * duty;
    float dDashed = length(vec2(max(dDashAlong, 0.0), dCenter)) - halfW;
    dRing = mix(dRing, dDashed, dashOn);
  }
  if (rawHalfW < flatCut * 0.5 && EDGE < 0.2) {
    dRing = 1.0;
  }

  // Outer powder shoulder / ink spread bleed.
  float shCut = PIXEL > 0.0 ? 0.55 * PIXEL : max(1.0 * px, 0.014);
  float bleedBoost = 1.0 + max(0.0, spreadAmt - 0.4) * 1.45 * bleedNoise;
  float shoulderW = p_shoulder * (0.45 + 0.75 * p_grain * (0.45 + 0.55 * nDust)) * bleedBoost * tailFactor;
  float shoulderHalf = (tailFactor > 0.18 && shoulderW > shCut * 1.4) ? max(shoulderW * 0.5, 0.75 * PIXEL) : shoulderW * 0.5;
  if (pMode <= 1.0) {
    float rOut = rMod + halfW + shoulderHalf * 0.8;
    dOutCenter = abs(r - rOut);
    if (drawnSpan < 6.27 && absRel > halfSpan) {
      vec2 q2 = vec2(r * cos(absRel), r * sin(absRel));
      vec2 tip2 = vec2(rOut * cos(halfSpan), rOut * sin(halfSpan));
      dOutCenter = length(q2 - tip2);
    }
  }
  float dShoulder = pMode <= 1.0 ? (dOutCenter - shoulderHalf) : (dOutCenter - halfW - shoulderHalf * 1.35);
  if (dashAmt > 0.01) {
    dShoulder = mix(dShoulder, max(dShoulder, dDashAlong), dashOn);
  }

  float ringCover = fill(dRing) * step(0.002, lineSweep);
  float hasSpread = smoothstep(0.02, 0.09, spreadAmt);
  float flatTailAlive = mix(step(0.18, tailFactor) * step(flatCut * 0.5, rawHalfW), 1.0, step(0.2, EDGE));
  float shoulderSolid = fill(dShoulder) * step(shCut, shoulderHalf) * hasSpread * step(0.002, lineSweep) * flatTailAlive;

  float dustFade = 1.0 - smoothstep(0.84, 0.99, r);
  float softPowder = EDGE * halo(max(dRing, 0.0), halfW * (1.2 + 1.2 * spreadAmt) + p_shoulder * (0.85 + 1.15 * p_grain) * bleedBoost)
    * (0.48 + 0.42 * bleedNoise) * p_bloom * dustFade * hasSpread * (0.35 + 1.15 * spreadAmt) * tailFactor * step(0.002, lineSweep);
  float shoulderCover = mix(shoulderSolid, max(shoulderSolid * 0.74, softPowder), step(0.2, EDGE));

  // Luminous leading tip beacon controlled by glowHead.
  float headOn = smoothstep(0.02, 0.09, lineSweep) * headAmt;
  float headR = max(w * (0.95 + 1.65 * headAmt), 1.35 * PIXEL);
  float headSolid = fill(dHead - headR * 0.72) * step(0.14, headOn);
  float headHalo = EDGE * halo(max(dHead - headR * 0.32, 0.0), headR * 2.7) * headOn * 1.15 * dustFade;
  float headCover = mix(headSolid, max(headSolid, headHalo), step(0.2, EDGE)) * step(0.02, headOn);

  float cover = max(max(ringCover, shoulderCover), headCover);
  float grainBreak = mix(1.0, 0.88 + 0.12 * nFine, step(0.2, EDGE) * p_grain);
  float softTail = mix(1.0, 0.25 + 0.75 * tailFactor, step(0.2, EDGE) * fadeAmt);
  cover = clamp(max(cover * grainBreak * softTail, headCover), 0.0, 1.0);

  // Colouring: c0 primary line, c2 core bright inner crest & glowing head, c1 secondary powder/ink spread.
  float centreHot = (1.0 - clamp(dCenter / max(halfW, 0.001), 0.0, 1.0)) * (0.35 + 0.45 * EDGE);
  float inkScale = max(1.0, 0.09 / max(halfW, 0.0001));
  vec3 ringRgb = inked(mix(c0, c2, centreHot), dRing * inkScale);
  vec3 shoulderRgb = inked(c1, dShoulder * max(1.0, 0.09 / max(shoulderHalf, 0.0001)));

  float isMain = clamp(ringCover / max(max(ringCover, shoulderCover), 0.0001), 0.0, 1.0);
  vec3 rgb = mix(shoulderRgb, ringRgb, smoothstep(0.16, 0.58, isMain));
  vec3 headRgb = inked(mix(c0, c2, 0.75 + 0.25 * EDGE), dHead - headR * 0.72);
  rgb = mix(rgb, headRgb, smoothstep(0.12, 0.65, headCover));
  return vec4(rgb, cover);
}`,
});

/**
 * Interior chalk drill marks and path waypoints: alternating bold heel dots and radial/perpendicular stance ticks,
 * outer alignment notches, and a centre pivot cross on circular traces, revealed progressively as the trace sweeps past.
 */
export const chalkDrillMarks = defineShape({
  name: 'chalk-drill-marks',
  about: 'Heel dots, radial or perpendicular stance ticks and a centre pivot mark drawn along a progressive trace.',
  params: {
    radius: 0.52,
    marks: 8,
    markSize: 0.058,
    sweep: 1,
    start: 0,
    grain: 0.55,
    outerTick: 0.8,
    path: 0,
    fadeTail: 0,
  },
  thin: 'markSize',
  glsl: `${TRACE_PT_GLSL}vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float flatCut = PIXEL > 0.0 ? 0.55 * PIXEL : max(1.0 * px, 0.016);
  if (p_markSize < flatCut && EDGE < 0.2) {
    return vec4(0.0);
  }
  float nMarks = max(floor(p_marks + 0.5), 1.0);
  float pMode = clamp(p_path, 0.0, 3.0);
  float fadeAmt = clamp(p_fadeTail, 0.0, 1.0);
  float wakeLen = mix(1.0, 0.38, fadeAmt);

  float dInner = 1.0;
  float dOuter = 1.0;
  float dPivot = 1.0;
  float isTick = 0.0;
  float dotCore = 0.0;
  float pivotReveal = 0.0;
  float pSize = 0.0;

  if (pMode <= 1.0) {
    float span = mix(6.2831853, 3.7699112, pMode);
    float cell = span / nMarks;
    float ang = mod(atan(uv.y, uv.x) - p_start, 6.2831853);
    float inSpan = step(ang, span);
    float idx = clamp(floor(ang / cell), 0.0, nMarks - 1.0);
    float midAng = (idx + 0.5) * cell;

    float markFrac = (idx + 0.5) / nMarks;
    float reveal = smoothstep(markFrac - 0.05, markFrac + 0.03, p_sweep) * inSpan;
    float behind = clamp(p_sweep - markFrac, 0.0, 1.0);
    float tailFactor = mix(1.0, 1.0 - smoothstep(wakeLen * 0.2, wakeLen, behind), fadeAmt);
    float mRaw = p_markSize * reveal * tailFactor;
    float mSize = max(mRaw, 0.8 * PIXEL);

    float worldAng = p_start + midAng;
    vec2 dir = vec2(cos(worldAng), sin(worldAng));
    vec2 perp = vec2(-dir.y, dir.x);

    float j = (hash21(vec2(idx + 1.0, floor(fract(SEED) * 89.0))) - 0.5) * 0.036 * p_grain;
    vec2 dotPos = dir * (p_radius + j);
    vec2 relDot = uv - dotPos;

    isTick = mod(idx, 2.0);
    float radDist = abs(dot(relDot, dir));
    float tanDist = abs(dot(relDot, perp));
    float dDot = length(relDot) - mSize * 1.12;
    float dTick = max(radDist - mSize * 1.58, tanDist - max(mSize * 0.62, 0.8 * PIXEL));
    dInner = mix(dDot, dTick, isTick);
    if (reveal <= 0.02 || tailFactor <= 0.05 || (mRaw < flatCut && EDGE < 0.2)) {
      dInner = 1.0;
    }

    vec2 notchPos = dir * p_outerTick;
    vec2 relNotch = uv - notchPos;
    float dNotch = max(abs(dot(relNotch, dir)) - mSize * 0.84, abs(dot(relNotch, perp)) - max(mSize * 0.52, 0.75 * PIXEL));
    float hasNotch = (1.0 - isTick) * step(0.02, reveal) * step(0.05, tailFactor) * mix(step(flatCut, mRaw), 1.0, step(0.2, EDGE));
    dOuter = mix(1.0, dNotch, hasNotch);

    float pivotMask = 1.0 - smoothstep(0.15, 0.65, pMode);
    pivotReveal = smoothstep(0.45, 0.75, p_sweep) * pivotMask;
    pSize = p_markSize * pivotReveal;
    vec2 cUv = rot2(p_start) * uv;
    float barLen = max(pSize * 2.35, 2.2 * PIXEL);
    float barHalf = max(pSize * 0.58, 0.9 * PIXEL);
    dPivot = min(max(abs(cUv.x) - barLen, abs(cUv.y) - barHalf), max(abs(cUv.y) - barLen, abs(cUv.x) - barHalf));
    if (pivotReveal <= 0.02 || (pSize < flatCut && EDGE < 0.2)) {
      dPivot = 1.0;
    }
    dotCore = (1.0 - isTick) * (1.0 - smoothstep(0.0, max(mSize * 0.52, 0.001), length(relDot))) * (0.35 + 0.35 * EDGE);
  } else {
    // Waypoint dots and perpendicular stitch/stance ticks spaced along the S-curve or straight trace.
    vec2 luv = rot2(p_start) * uv;
    float pathRad = p_radius / 0.74;
    float tEst = clamp((luv.x / max(pathRad * 1.05, 0.1) + 1.0) * 0.5, 0.0, 1.0);
    float baseIdx = clamp(floor(tEst * nMarks), 0.0, nMarks - 1.0);
    float bestDotDist = 10.0;
    float bestSize = p_markSize;
    for (int k = -1; k <= 1; k++) {
      float idx = clamp(baseIdx + float(k), 0.0, nMarks - 1.0);
      float markFrac = (idx + 0.5) / nMarks;
      float reveal = smoothstep(markFrac - 0.05, markFrac + 0.03, p_sweep);
      float behind = clamp(p_sweep - markFrac, 0.0, 1.0);
      float tailFactor = mix(1.0, 1.0 - smoothstep(wakeLen * 0.2, wakeLen, behind), fadeAmt);
      float mRaw = p_markSize * reveal * tailFactor;
      if (reveal > 0.02 && tailFactor > 0.05 && (mRaw >= flatCut || EDGE >= 0.2)) {
        float mSize = max(mRaw, 0.8 * PIXEL);
        vec2 pt = tracePt(markFrac, pMode, pathRad);
        vec2 tDir = normalize(tracePt(min(1.0, markFrac + 0.04), pMode, pathRad) - tracePt(max(0.0, markFrac - 0.04), pMode, pathRad));
        vec2 nDir = vec2(-tDir.y, tDir.x);
        float side = mod(idx, 2.0) < 0.5 ? 1.0 : -1.0;
        float j = (hash21(vec2(idx + 1.0, floor(fract(SEED) * 89.0))) - 0.5) * 0.03 * p_grain;
        vec2 markPos = pt + nDir * (side * (0.14 + j));
        vec2 rel = luv - markPos;
        float tickFlag = mod(idx, 2.0);
        float dDot = length(rel) - mSize * 1.05;
        float dTick = max(abs(dot(rel, nDir)) - mSize * 1.45, abs(dot(rel, tDir)) - max(mSize * 0.55, 0.8 * PIXEL));
        float dCand = mix(dDot, dTick, tickFlag);
        if (dCand < dInner) {
          dInner = dCand;
          isTick = tickFlag;
          bestDotDist = length(rel);
          bestSize = mSize;
        }
      }
    }
    dotCore = (1.0 - isTick) * (1.0 - smoothstep(0.0, max(bestSize * 0.52, 0.001), bestDotDist)) * (0.35 + 0.35 * EDGE);
  }

  float dAccent = min(dInner, dPivot);
  float coverAccent = fillw(dAccent, max(p_markSize * 2.2, 0.05));
  float coverOuter = fillw(dOuter, max(p_markSize * 1.8, 0.05));
  float haloAccent = EDGE * 0.45 * halo(max(dAccent, 0.0), p_markSize * 1.5 + 0.02);
  float cover = max(max(coverAccent, coverOuter), haloAccent);

  float pivotCore = (1.0 - smoothstep(0.0, max(pSize * 0.55, 0.001), length(uv))) * 0.35 * pivotReveal * EDGE;
  vec3 accentRgb = mix(c0, c1, clamp(max(dotCore, pivotCore), 0.0, 1.0));
  vec3 rgb = mix(c2, accentRgb, smoothstep(0.0, 0.5, coverAccent + haloAccent));
  return vec4(rgb, cover);
}`,
});
