// Shapes for ui.throw-distance-tape: glowing measuring tape strip, graduated ruler ticks, throw-line bracket and landing beacon.
import { defineShape } from '../core/define.ts';

/**
 * Luminous ground-laid measuring tape strip spanning [startFrac, endFrac] across the quad.
 * Draws glowing edge rails, a luminous interior band, a centerline guide and a hot leading scan glow.
 */
export const glowingMeasureTape = defineShape({
  name: 'glowing-measure-tape',
  about: 'A glowing measuring tape ribbon with illuminated edge rails, rich body fill and a hot scan head.',
  params: {
    span: 0.84,
    startFrac: 0,
    endFrac: 1,
    halfH: 0.42,
    glowAmt: 1,
    headPos: 1,
    closeMode: 0,
    bloom: 1,
  },
  thin: 'halfH',
  glsl: `vec4 shape(vec2 uv) {
  float x0 = mix(-p_span, p_span, clamp(p_startFrac, 0.0, 1.0));
  float x1 = mix(-p_span, p_span, clamp(p_endFrac, 0.0, 1.0));
  float hx = 0.5 * (x1 - x0);
  if (hx <= 0.004 || p_halfH <= 0.004) return vec4(0.0);

  float cx = 0.5 * (x0 + x1);
  float hxS = hx * ASPECT;
  float r = min(p_halfH * 0.22, min(hxS * 0.35, 0.14));
  vec2 b = vec2(max(hxS - r, 0.001), max(p_halfH - r, 0.001));
  vec2 q = abs(vec2((uv.x - cx) * ASPECT, uv.y)) - b;
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;

  float px = max(PIXEL, 0.008);
  float flatMode = step(EDGE, 0.2);
  // Drop cleanly once thinner than a readable band in flat themes so toon never shows a 1px hairline sliver.
  float minThick = mix(0.004, max(px * 1.8, 0.052), flatMode);
  if (p_halfH <= minThick) return vec4(0.0);

  float bodyCov = fillw(d, max(p_halfH * 2.0, 0.14));
  float softHalo = EDGE * 0.62 * p_bloom * p_glowAmt * halo(max(d, 0.0), max(0.20, p_halfH * 0.72));

  // Crisp glowing edge rails along top, bottom and ends of the tape (capped so pixel mode preserves the c1 interior band).
  float railW = min(p_halfH * 0.32, max(p_halfH * 0.22, px * 0.92));
  float edgeDist = abs(d + railW * 0.38);
  float railMask = 1.0 - smoothstep(railW * 0.34, railW * 0.78, edgeDist);

  // Luminous centerline guide thread inside the tape body (skipped in coarse pixel mode so interior stays crisp).
  float centerW = min(p_halfH * 0.09, max(p_halfH * 0.075, px * 0.5));
  float centerLine = (1.0 - step(0.06, PIXEL)) * (1.0 - smoothstep(centerW * 0.45, centerW * 1.35, abs(uv.y))) * step(d, -railW * 0.35);

  // Leading scan highlight (or twin closing inner-edge flares when closeMode > 0).
  float headX = mix(-p_span, p_span, clamp(p_headPos, 0.0, 1.0));
  float dHead = abs(uv.x - headX) * ASPECT;
  float headGlow = exp(-dHead * dHead / max(0.10, p_halfH * 1.05));
  float dEnds = min(abs(uv.x - x0), abs(uv.x - x1)) * ASPECT;
  float closeGlow = exp(-dEnds * dEnds / max(0.07, p_halfH * 0.8));
  float activeHot = mix(headGlow, max(headGlow * 0.65, closeGlow), clamp(p_closeMode, 0.0, 1.0));

  // Colour composition: c1 (secondary) deep tape interior, c0 (primary) luminous rails & mid glow, c2 (core) hot scan head.
  float edgeT = clamp(abs(uv.y) / max(p_halfH, 0.01), 0.0, 1.0);
  vec3 fillCol = mix(c1, c0, 0.12 + 0.26 * edgeT * edgeT);
  fillCol = mix(fillCol, c0, clamp(railMask * 0.88 + centerLine * 0.40, 0.0, 1.0));
  fillCol = mix(fillCol, c2, clamp(railMask * (0.26 + 0.50 * activeHot) + centerLine * 0.35 + activeHot * 0.42 * p_glowAmt, 0.0, 1.0));

  float innerAlpha = mix(0.78 + 0.21 * clamp(railMask + activeHot * 0.65, 0.0, 1.0), 1.0, flatMode);
  float a = max(bodyCov * innerAlpha, (1.0 - flatMode) * softHalo);
  if (a <= 0.002) return vec4(0.0);

  // Keep toon ink outline crisp and proportional even as the tape thins out.
  float inkD = d * max(1.0, 0.14 / max(p_halfH, 0.01));
  vec3 haloCol = mix(c0, c2, 0.38 * activeHot);
  vec3 col = mix(haloCol, inked(fillCol, inkD), clamp(bodyCov, 0.0, 1.0));
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});

/**
 * Graduated measuring-tape ruler ticks (major, half, minor) and directional distance chevrons
 * drawn cleanly inside the active tape span [startFrac, endFrac].
 */
export const tapeDistanceTicks = defineShape({
  name: 'tape-distance-ticks',
  about: 'Graduated ruler tick marks and directional distance chevrons along a measuring tape.',
  params: {
    span: 0.84,
    startFrac: 0,
    endFrac: 1,
    halfH: 0.42,
    ticks: 12,
    headPos: 1,
    closeMode: 0,
    tickScale: 1,
  },
  thin: 'halfH',
  glsl: `vec4 shape(vec2 uv) {
  float x0 = mix(-p_span, p_span, clamp(p_startFrac, 0.0, 1.0));
  float x1 = mix(-p_span, p_span, clamp(p_endFrac, 0.0, 1.0));
  float hx = 0.5 * (x1 - x0);
  if (hx <= 0.012 || p_halfH <= 0.012) return vec4(0.0);

  // Clip strictly inside the active tape interior.
  float marginX = min(0.03 / max(ASPECT, 0.5), hx * 0.25);
  float clipX = max((x0 + marginX) - uv.x, uv.x - (x1 - marginX)) * ASPECT;
  float clipY = abs(uv.y) - p_halfH * 0.92;
  float dClip = max(clipX, clipY);
  if (dClip > 0.16) return vec4(0.0);

  float t = (uv.x + p_span) / max(2.0 * p_span, 0.001);
  float nTicks = max(4.0, floor(p_ticks + 0.5));
  float scaled = t * nTicks;
  float idx = floor(scaled + 0.5);
  float localX = (scaled - idx) / nTicks * (2.0 * p_span) * ASPECT;

  float isMajor = 1.0 - step(0.5, mod(abs(idx), 4.0));
  float isMid = (1.0 - isMajor) * (1.0 - step(0.5, mod(abs(idx), 2.0)));

  float px = max(PIXEL, 0.012);
  float flatMode = step(EDGE, 0.2);
  if (p_halfH <= mix(0.012, max(px * 1.8, 0.054), flatMode)) return vec4(0.0);

  float tickHalfW = max((0.048 + 0.028 * isMajor + 0.014 * isMid) * p_tickScale, px * 0.95);
  float tickLen = p_halfH * (0.30 + 0.30 * isMajor + 0.15 * isMid);

  // Paired ticks anchored to both top and bottom rails of the tape.
  float yFromEdge = p_halfH * 0.92 - abs(uv.y);
  float dTickX = abs(localX) - tickHalfW;
  float dTickY = max(-yFromEdge, yFromEdge - tickLen);
  float dTick = max(dTickX, dTickY);

  // Directional distance chevrons along the tape centre between major ticks.
  float chevStep = max(2.0, floor(nTicks * 0.25 + 0.5));
  float cScaled = t * chevStep;
  float cLocalX = (fract(cScaled) - 0.5) / chevStep * (2.0 * p_span) * ASPECT;
  float dirSign = mix(1.0, sign(0.5 - t + 0.0001), clamp(p_closeMode, 0.0, 1.0));
  float chevH = p_halfH * 0.38;
  float chevW = max(0.052 * p_tickScale, px * 1.05);
  float cX = cLocalX * dirSign;
  float dChev = max(abs(cX + abs(uv.y) * 0.85 - chevH * 0.38) - chevW, abs(uv.y) - chevH);

  float dRaw = min(dTick, dChev);
  float d = max(dRaw, dClip);

  float cov = fillw(d, max(tickHalfW * 3.0, 0.10));
  float glowA = (1.0 - flatMode) * EDGE * 0.55 * halo(max(d, 0.0), max(0.12, tickHalfW * 2.4)) * step(dClip, 0.08);
  float a = max(cov, glowA);
  if (a <= 0.002) return vec4(0.0);

  // Brighten ticks near the active scan head (or near closing inner ends).
  float headX = mix(-p_span, p_span, clamp(p_headPos, 0.0, 1.0));
  float nearHead = exp(-pow(abs((uv.x - headX) * ASPECT / max(0.32, p_halfH * 1.25)), 2.0));
  float chevSelect = step(dChev, dTick);
  vec3 col = mix(c0, c2, 0.16 * (1.0 - isMajor) + 0.22 * chevSelect);
  col = mix(col, c1, clamp(0.28 * isMajor + 0.62 * nearHead, 0.0, 1.0));

  float inkD = d * max(1.0, 0.15 / max(tickHalfW, 0.01));
  vec3 finalCol = mix(mix(c0, c1, 0.42 * nearHead), inked(col, inkD), clamp(cov, 0.0, 1.0));
  return vec4(finalCol, clamp(a, 0.0, 1.0));
}`,
});

/**
 * Throw-line anchor bracket / baseline gate bar at the start (or left closing jaw) of the distance tape.
 */
export const throwBracketMarker = defineShape({
  name: 'throw-bracket-marker',
  about: 'A glowing throw-line baseline bracket with perpendicular end caps and a centre anchor pip.',
  params: {
    size: 0.72,
    thickness: 0.14,
    flip: 0,
    pulse: 0.5,
    bloom: 1,
  },
  thin: 'thickness',
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.012);
  float flatMode = step(EDGE, 0.2);
  if (p_thickness <= mix(0.005, max(px * 1.8, 0.050), flatMode) || p_size <= 0.01) return vec4(0.0);
  float s = mix(1.0, -1.0, step(0.5, p_flip));
  vec2 p = vec2(uv.x * s, uv.y);

  float h = p_size;
  float w = p_thickness * 0.5;
  float armLen = p_size * 0.44;

  // Vertical baseline bar at x = 0.
  vec2 qBar = abs(p) - vec2(w, h);
  float dBar = length(max(qBar, 0.0)) + min(max(qBar.x, qBar.y), 0.0);

  // Top and bottom forward bracket arms pointing toward the tape.
  vec2 pArm = vec2(p.x - armLen * 0.5, abs(p.y) - (h - w));
  vec2 qArm = abs(pArm) - vec2(armLen * 0.5, w * 0.92);
  float dArm = length(max(qArm, 0.0)) + min(max(qArm.x, qArm.y), 0.0);

  // Centre anchor diamond pip.
  float pipR = p_thickness * (1.2 + 0.18 * p_pulse);
  float dPip = (abs(p.x) + abs(p.y)) * 0.7071 - pipR;

  float d = min(min(dBar, dArm), dPip);
  float cov = fillw(d, max(p_thickness * 2.2, 0.14));
  float glowA = (1.0 - flatMode) * EDGE * 0.55 * p_bloom * halo(max(d, 0.0), 0.24);
  float a = max(cov, glowA);
  if (a <= 0.002) return vec4(0.0);

  float isPip = 1.0 - smoothstep(-0.02, 0.03, dPip);
  float isArm = 1.0 - smoothstep(-0.02, 0.03, dArm);
  vec3 baseCol = mix(c0, c1, 0.45 * isArm);
  baseCol = mix(baseCol, c2, clamp(isPip * (0.65 + 0.3 * p_pulse) + 0.22 * p_pulse, 0.0, 1.0));

  float inkD = d * max(1.0, 0.13 / max(w, 0.01));
  vec3 col = mix(mix(c1, c2, 0.35), inked(baseCol, inkD), clamp(cov, 0.0, 1.0));
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});

/**
 * Glowing throw-distance landing beacon: notched target ring, cardinal crosshair ticks and luminous centre pin.
 */
export const throwLandingBeacon = defineShape({
  name: 'throw-landing-beacon',
  about: 'A glowing notched distance ring with crosshair ticks and a bright centre diamond pin.',
  params: {
    radius: 0.62,
    width: 0.13,
    diamond: 0.32,
    spin: 0,
    lock: 1,
    bloom: 1,
  },
  thin: 'width',
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.012);
  float flatMode = step(EDGE, 0.2);
  if (p_width <= mix(0.005, max(px * 1.8, 0.050), flatMode) || p_radius <= 0.01) return vec4(0.0);
  vec2 p = rot2(p_spin) * uv;
  float r = length(p);
  float w = p_width * 0.5;

  // Main glowing distance ring.
  float dRing = abs(r - p_radius) - w;

  // Four cardinal crosshair notches extending outward and slightly inward across the ring.
  vec2 ap = abs(p);
  float crossLen = p_radius * 0.32;
  float crossMid = p_radius + crossLen * 0.22;
  vec2 qH = abs(vec2(ap.x - crossMid, ap.y)) - vec2(crossLen * 0.55, w * 0.85);
  float dH = length(max(qH, 0.0)) + min(max(qH.x, qH.y), 0.0);
  vec2 qV = abs(vec2(ap.x, ap.y - crossMid)) - vec2(w * 0.85, crossLen * 0.55);
  float dV = length(max(qV, 0.0)) + min(max(qV.x, qV.y), 0.0);
  float dCross = min(dH, dV);

  // Luminous centre pin diamond.
  float diaR = p_diamond * (0.82 + 0.16 * p_lock);
  float dDia = (abs(uv.x) + abs(uv.y)) * 0.7071 - diaR;

  float d = min(min(dRing, dCross), dDia);
  float cov = fillw(d, max(p_width * 2.4, 0.15));
  float glowA = (1.0 - flatMode) * EDGE * 0.62 * p_bloom * halo(max(d, 0.0), 0.26);
  float a = max(cov, glowA);
  if (a <= 0.002) return vec4(0.0);

  float isDia = 1.0 - smoothstep(-0.02, 0.04, dDia);
  float isCross = 1.0 - smoothstep(-0.02, 0.04, dCross);
  vec3 bodyCol = mix(c0, c2, 0.3 * isCross);
  bodyCol = mix(bodyCol, c1, clamp(isDia * 0.85 + 0.28 * p_lock * (1.0 - smoothstep(0.0, w * 1.4, abs(r - p_radius))), 0.0, 1.0));

  float inkD = d * max(1.0, 0.13 / max(w, 0.01));
  vec3 col = mix(mix(c0, c1, 0.4), inked(bodyCol, inkD), clamp(cov, 0.0, 1.0));
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});
