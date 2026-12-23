// Shapes for ui.altimeter-dial-unwind: a round cockpit altimeter dial face with 10-division ticks,
// crisp altitude numeral markers and glass sheen; a cast needle shadow that stays sharp near the tip;
// and a sweeping long aviation needle with counterweight tail and short thousand-foot reference hand.
import { defineShape } from '../core/define.ts';

/** Round cockpit altimeter dial with machined bezel, 10 major + 50 fine ticks, altitude numeral bars and glass sheen. */
export const altimeterDialFace = defineShape({
  name: 'altimeter-dial-face',
  about: 'A round aviation altimeter dial with machined bezel, 10-division ticks, numeral markers, pressure window and glass sheen.',
  params: { bezelW: 0.085, tickBold: 1.0, backGlow: 0.65, glassGlint: 0.65, closeRim: 1.0 },
  thin: '',
  glsl: `float sdBox2(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  float soft = smoothstep(0.15, 0.45, EDGE);
  float r = length(uv);
  float outerR = 0.78 * clamp(p_closeRim, 0.0, 1.08);
  if (outerR < 0.02) return vec4(0.0);

  float bezelW = max(p_bezelW * outerR, PIXEL * 1.15);
  float innerR = outerR - bezelW;
  float dOuter = r - outerR;
  float dBezel = abs(r - (outerR - bezelW * 0.5)) - bezelW * 0.5;
  float dInner = r - innerR;

  // Polar angle measured clockwise from 12 o'clock (0 at top, TAU full lap).
  float ang = mod(atan(uv.x, uv.y) + 6.2831853, 6.2831853);

  // 10 major altitude divisions (0..9) and 50 fine graduation ticks around the outer track.
  float sector10 = 6.2831853 / 10.0;
  float a10 = abs(mod(ang + sector10 * 0.5, sector10) - sector10 * 0.5);
  float arcDist10 = a10 * max(r, 0.05);

  float sector50 = 6.2831853 / 50.0;
  float a50 = abs(mod(ang + sector50 * 0.5, sector50) - sector50 * 0.5);
  float arcDist50 = a50 * max(r, 0.05);

  float tb = clamp(p_tickBold, 0.5, 1.7);
  float dMajTick = max(arcDist10 - 0.017 * tb, max(r - (innerR - 0.018), (innerR - 0.135) - r));
  float dMinTick = max(arcDist50 - 0.0075 * tb, max(r - (innerR - 0.018), (innerR - 0.078) - r));

  // Stylized bold altitude numeral glyphs sitting cleanly inside each of the 10 major divisions (r ~ 0.48).
  float numR = innerR * 0.70;
  float idx10 = floor(mod(ang + sector10 * 0.5, 6.2831853) / sector10);
  float isTop = step(idx10, 0.5) + step(9.5, idx10);
  float dNumBar = max(arcDist10 - 0.032 * tb, abs(r - numR) - 0.04);
  float numInnerCut = max(arcDist10 - 0.012 * tb, abs(r - numR) - 0.017);
  float dNumeral = max(dNumBar, -numInnerCut * (1.0 - step(0.5, isTop)));

  // Crisp top index triangle at 12 o'clock (zero mark).
  float dTopMark = max(abs(uv.x) - max(0.0, (uv.y - (innerR - 0.15)) * 0.48 + 0.018), max(uv.y - (innerR - 0.015), (innerR - 0.15) - uv.y));

  // Small Kollsman barometric pressure window at 3 o'clock.
  float dWindow = sdBox2(uv - vec2(innerR * 0.44, 0.0), vec2(0.115, 0.058), 0.016);
  float dWinBorder = abs(dWindow) - 0.014;

  // Fine inner compass ring and crisp anodized inner bezel accent ring around the dial perimeter.
  float dSubRing = abs(r - innerR * 0.34) - 0.015;
  float dInnerAccent = abs(r - (innerR + 0.012)) - 0.022;

  // Deep recessed instrument face using c1 (secondary) for high-contrast aviation legibility.
  float bglow = clamp(p_backGlow, 0.0, 1.4);
  float radialShade = smoothstep(innerR, 0.04, r);
  float faceDark = soft > 0.2 ? 0.38 : 0.62;
  vec3 faceCol = mix(c1 * faceDark, mix(c1, c0, 0.28), clamp(radialShade * (0.28 + 0.36 * bglow), 0.0, 1.0));

  // Machined metallic bezel ring: c1 body with crisp c0 rim sheen.
  float bezelSheen = smoothstep(-0.7, 0.75, uv.y - uv.x * 0.55);
  vec3 bezelCol = mix(c1, c0, clamp(0.32 + 0.54 * bezelSheen, 0.0, 1.0));

  vec3 rgb = mix(faceCol, bezelCol, fillw(dBezel, 0.2));

  // Tighter edge width so ticks and numeral markers stay razor-sharp in soft neon as well as toon/pixel.
  float minMask = fillw(dMinTick, 0.09) * (soft > 0.2 ? 0.76 : 1.0);
  float majMask = fillw(dMajTick, 0.10);
  float numMask = fillw(dNumeral, 0.11);
  float topMask = fillw(dTopMark, 0.10);
  float winMask = fillw(dWinBorder, 0.11);
  float subMask = fillw(dSubRing, 0.11) * 0.72;
  float innerAccentMask = fillw(dInnerAccent, 0.14);

  // Bright scale ticks in c0 (primary); anodized inner bezel ring, numeral markers, 12-o'clock chevron & pressure window in c2 (accent).
  rgb = mix(rgb, c0, clamp(max(minMask * 0.72, majMask), 0.0, 1.0));
  rgb = mix(rgb, c2, clamp(max(max(innerAccentMask * 0.9, numMask * 0.96), max(subMask, max(topMask, winMask))), 0.0, 1.0));

  // Subtle curved cabin glass reflection arc across the upper-left face.
  vec2 gq = rot2(0.55) * (uv - vec2(-0.18, 0.24));
  float dGlass = length(vec2(gq.x * 0.72, gq.y * 2.4)) - 0.34;
  float glassMask = fillw(dGlass, 0.28) * (1.0 - smoothstep(-0.05, 0.02, dInner));
  float glassAmp = clamp(p_glassGlint, 0.0, 1.0) * (soft > 0.2 ? 0.34 : 0.28);
  rgb = mix(rgb, c2, glassMask * glassAmp);

  float body = fill(dOuter);
  float haloA = soft * (0.28 + 0.34 * bglow) * halo(max(dOuter, 0.0), 0.18);
  float a = max(body, haloA);
  vec3 outCol = body > 0.01 ? inked(rgb, dOuter) : mix(c0, c2, 0.5);
  return vec4(outCol, a);
}`,
});

/** Thin cast shadow of the long altimeter needle traveling across the numerals beneath, staying sharp near the tip. */
export const altimeterShadow = defineShape({
  name: 'altimeter-shadow',
  about: 'A thin cast needle shadow falling across the dial numerals that stays sharp toward the tip.',
  params: { angle: 0.0, handLen: 0.76, soft: 0.5, scale: 1.0 },
  thin: '',
  glsl: `float sdSeg2(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
  return length(pa - ba * h);
}

vec4 shape(vec2 uv) {
  float softTheme = smoothstep(0.15, 0.45, EDGE);
  float sc = clamp(p_scale, 0.0, 1.05);
  if (sc < 0.04) return vec4(0.0);

  // Clip shadow strictly inside the recessed dial face.
  float innerR = 0.68 * sc;
  float faceClip = smoothstep(innerR + 0.015, innerR - 0.015, length(uv));
  if (faceClip <= 0.001) return vec4(0.0);

  // Overhead cockpit light casts the needle shadow down-right across the numerals beneath.
  vec2 offset = vec2(0.06, -0.07) * sc;
  vec2 p = rot2(-p_angle) * (uv - offset);

  float tipY = clamp(p_handLen, 0.35, 0.95) * 0.74 * sc;
  float tailY = -0.21 * sc;
  float along = clamp((p.y - tailY) / max(tipY - tailY, 0.05), 0.0, 1.0);

  // Taper shadow width from softer shaft near pivot to a razor-sharp point near the needle tip.
  float s = clamp(p_soft, 0.08, 1.0);
  float baseW = (0.028 + 0.03 * s) * sc;
  float tipW = 0.009 * sc;
  float w = mix(baseW, tipW, along * along);
  float d = sdSeg2(p, vec2(0.0, tailY), vec2(0.0, tipY)) - max(w, PIXEL * 0.7);

  // Penumbra is softer near the pivot and stays crisp & sharp right near the tip.
  float penumbra = mix(0.058 * s, 0.007, smoothstep(0.25, 0.95, along));
  float cov = softTheme > 0.2
    ? (1.0 - smoothstep(-penumbra, penumbra, d)) * 0.78
    : fillw(d, 0.14);
  float a = cov * faceClip;
  vec3 col = c0 * (softTheme > 0.2 ? 0.22 : 0.34);
  return vec4(col, a);
}`,
});

/** Sweeping long aviation altimeter needle with counterweight tail, short reference hand, and central pivot cap. */
export const altimeterNeedle = defineShape({
  name: 'altimeter-needle',
  about: 'A long tapered altimeter needle with counterweight tail, short thousand-foot hand and central pivot cap.',
  params: { angle: 0.0, shortAngle: 0.6, handLen: 0.76, scale: 1.0 },
  thin: '',
  glsl: `float sdSeg3(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
  return length(pa - ba * h);
}

vec4 shape(vec2 uv) {
  float soft = smoothstep(0.15, 0.45, EDGE);
  float sc = clamp(p_scale, 0.0, 1.05);
  if (sc < 0.04) return vec4(0.0);

  // Short thousand-foot reference hand sitting beneath the long sweeping needle.
  vec2 ps = rot2(-p_shortAngle) * uv;
  float shortTip = 0.38 * sc;
  float sAlong = clamp(ps.y / max(shortTip, 0.05), 0.0, 1.0);
  float shortW = mix(0.044, 0.014, sAlong * sAlong) * sc;
  float dShort = sdSeg3(ps, vec2(0.0, -0.06 * sc), vec2(0.0, shortTip)) - max(shortW, PIXEL * 0.8);

  // Hero long sweeping altimeter needle: luminous spear tip + slender shaft + diamond counterweight tail.
  vec2 p = rot2(-p_angle) * uv;
  float tipY = clamp(p_handLen, 0.35, 0.95) * 0.74 * sc;
  float tailY = -0.23 * sc;
  float along = clamp(p.y / max(tipY, 0.05), 0.0, 1.0);
  float shaftW = mix(0.032, 0.011, smoothstep(0.15, 1.0, along)) * sc;
  float dShaft = sdSeg3(p, vec2(0.0, tailY), vec2(0.0, tipY)) - max(shaftW, PIXEL * 0.85);

  // Classic aviation diamond counterweight near the tail end.
  vec2 tw = p - vec2(0.0, -0.17 * sc);
  float dTail = length(vec2(tw.x * 1.4, tw.y * 0.88)) - 0.048 * sc;
  float dLong = min(dShaft, dTail);

  // Central machined pivot cap and crisp jewel centre pin.
  float dHub = length(uv) - 0.076 * sc;
  float dPin = length(uv) - 0.03 * sc;

  float shortCov = fillw(dShort, 0.12);
  float longCov = fillw(dLong, 0.10);
  float hubCov = fillw(dHub, 0.14);
  float pinCov = fillw(dPin, 0.12);

  // Bright, crisp colours that pop against the recessed dial and cast shadow in every theme:
  // short hand in c1 (primary), long needle bright c0 (accent) with c2 (core) luminous spear tip & pivot pin.
  vec3 rgb = c1;
  vec3 longCol = mix(c1, c0, smoothstep(-0.08 * sc, tipY * 0.35, p.y));
  longCol = mix(longCol, c2, smoothstep(tipY * 0.6, tipY * 0.95, p.y) * 0.72);

  rgb = mix(rgb, longCol, longCov);
  // Crisp inked hub rim only on the central pivot cap so slender needle blades never turn dark in toon!
  vec3 hubCol = inked(mix(c1, c0, 0.5), dHub);
  rgb = mix(rgb, hubCol, hubCov);
  rgb = mix(rgb, c2, pinCov);

  float solidCov = max(max(shortCov, longCov), hubCov);
  float glowA = soft * 0.44 * halo(max(dLong, 0.0), 0.1);
  float a = max(solidCov, glowA);
  vec3 outCol = solidCov > 0.01 ? rgb : mix(c0, c2, 0.5);
  return vec4(outCol, a);
}`,
});
