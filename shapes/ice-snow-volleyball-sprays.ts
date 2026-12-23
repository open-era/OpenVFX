// Shapes for ice.snow-volleyball-sprays: a 3/4 perspective packed-snow volleyball court pad with pressed chalk
// sidelines, baselines, attack lines and horizontal centre line (`space: 'ground'`), plus an upright frosted
// volleyball net planted directly on the centre-line posts.
import { defineShape } from '../core/define.ts';

/**
 * Packed snow volleyball court footprint in 3/4 court-end perspective (`space: 'ground'`). Bright chalk-coloured
 * sidelines, baselines, horizontal centre line, two attack lines and corner pips press into wet powder (`p_reveal`),
 * catch a sweeping low-winter-sun edge glint (`p_glint`, `p_brightness`), and soften as frost crusts over (`p_crust`).
 */
export const snowCourt = defineShape({
  name: 'snow-court',
  about: 'A 3/4 perspective packed snow volleyball court pad with pressed chalk lines, low-sun edge gleam and frost crust-over.',
  params: {
    lineWidth: 0.044,
    brightness: 1.0,
    reveal: 1.0,
    glint: 0.0,
    crust: 0.0,
    bloom: 0.8,
  },
  glsl: `vec4 shape(vec2 uv) {
  float lw = clamp(p_lineWidth, 0.02, 0.085);
  float bright = clamp(p_brightness, 0.35, 1.9);
  float rev = clamp(p_reveal, 0.05, 1.0);
  float cr = clamp(p_crust, 0.0, 1.0);

  // 3/4 perspective foreshortening: wider at near baseline (y < 0), narrower toward far baseline (y > 0).
  float py = clamp((uv.y + 0.56) / 1.12, 0.0, 1.0);
  float persp = mix(1.08, 0.78, py);
  vec2 cuv = vec2(uv.x / persp, uv.y);

  // Packed-snow apron pad around the court with gentle wind-sculpted snowbank edge undulation.
  float drift = 0.022 * sin(uv.x * 11.0 + uv.y * 7.0) + 0.014 * cos(uv.y * 15.0 - uv.x * 5.0);
  vec2 padHalf = vec2(0.73, 0.54);
  vec2 qPad = abs(cuv) - padHalf;
  float dPad = length(max(qPad, 0.0)) + min(max(qPad.x, qPad.y), 0.0) - 0.055 + drift;
  float padA = fill(dPad);

  // Volleyball court chalk markings:
  // Outer rectangle (left/right sidelines, near/far baselines) expanding from centre line outward as rev rises.
  float halfW = 0.6;
  float halfH = 0.44 * rev;
  vec2 qCourt = abs(cuv) - vec2(halfW, halfH);
  float dBox = length(max(qCourt, 0.0)) + min(max(qCourt.x, qCourt.y), 0.0);
  float dBorder = abs(dBox) - lw;

  // Horizontal centre line (y = 0) right beneath the volleyball net posts.
  float inX = max(abs(cuv.x) - halfW, 0.0);
  float dCentre = length(vec2(inX, abs(cuv.y))) - lw * 0.98;

  // Two horizontal 3-metre attack lines parallel to the centre line.
  float atkY = 0.19;
  float atkShow = step(atkY, halfH + 0.02);
  float dAtk = length(vec2(inX, abs(abs(cuv.y) - atkY))) - lw * 0.72 + (1.0 - atkShow) * 2.0;

  // Four chalk corner stake pips + two centre-line post anchors.
  float dCorner = length(abs(cuv) - vec2(halfW, halfH)) - lw * 1.55;
  float dPostMark = length(vec2(abs(cuv.x) - halfW, cuv.y)) - lw * 1.65;

  float dLines = min(min(dBorder, dCentre), min(dAtk, min(dCorner, dPostMark)));
  float lineSoft = 1.0 - 0.4 * cr;
  float lineA = fill(dLines + cr * lw * 0.28) * padA;

  // Raised wet-powder chalk ridge along each line edge that catches the low winter sun.
  float dRim = abs(dLines - lw * 0.48) - lw * (0.45 + 0.15 * bright);
  float rimA = fill(dRim / max(lw * 2.1, 0.04)) * padA;

  // Sweeping diagonal low winter sun beam across the court.
  float diag = uv.x * 0.72 - uv.y * 0.64;
  float sweepPos = mix(-1.05, 1.05, clamp(p_glint, 0.0, 1.0));
  float sunBand = exp(-pow(abs((diag - sweepPos) / 0.25), 2.0));
  float sunEdge = sunBand * clamp(0.45 + 0.55 * bright, 0.0, 1.55);

  // Wind-swept snow crust ripples across the packed snow bed.
  float snowRipple = 0.5 + 0.5 * sin(cuv.x * 14.0 + cuv.y * 10.0 + cr * 4.5) * cos(cuv.y * 12.0 - cuv.x * 7.0);
  float crustMask = smoothstep(0.35, 0.85, snowRipple) * (0.25 + 0.6 * cr) * padA;

  float edgeFade = (1.0 - smoothstep(0.84, 0.96, abs(uv.x))) * (1.0 - smoothstep(0.8, 0.96, abs(uv.y)));
  float glowA = EDGE * p_bloom * (0.4 + 0.26 * bright) * halo(max(dLines, 0.0), 0.14) * edgeFade;

  // In soft themes (neon), keep the packed snow bed subtly semi-translucent (0.52) so the crisp bright chalk lines
  // (alpha 1.0) pop dramatically off the court; in flat themes (toon/pixel), keep padA 100% solid (zero ghosting).
  float bedAlpha = EDGE < 0.2 ? padA : padA * (0.52 + 0.48 * clamp(lineA + rimA * 0.65 + sunBand * 0.35, 0.0, 1.0));
  float cover = max(bedAlpha, glowA);

  vec3 bedCol = mix(c1, c0, crustMask * (EDGE < 0.2 ? 0.32 : 0.24));
  float padSheen = sunBand * padA * (EDGE < 0.2 ? step(0.45, sunBand) * 0.58 : 0.52);
  bedCol = mix(bedCol, c2, padSheen * clamp(0.45 + 0.38 * bright, 0.0, 0.95));

  float markerBoost = max(fill(dCorner), fill(dPostMark)) * 0.8;
  float lineGlint = clamp(rimA * (0.42 + 0.58 * sunEdge) + markerBoost + sunBand * lineA * 0.6, 0.0, 1.0);
  vec3 chalkCol = mix(c0, c2, EDGE < 0.2 ? step(0.46, lineGlint) * 0.92 : lineGlint * clamp(0.62 + 0.28 * bright, 0.0, 1.0));
  vec3 surface = mix(bedCol, chalkCol, clamp(lineA * lineSoft + rimA * 0.35, 0.0, 1.0));

  vec3 solidRgb = inked(surface, dPad * 1.15);
  if (EDGE < 0.2) {
    solidRgb = mix(solidRgb, mix(c0, c2, step(0.46, lineGlint)), lineA * 0.9);
  }
  vec3 rgb = mix(c0, solidRgb, clamp(bedAlpha / max(cover, 0.0001), 0.0, 1.0));
  return vec4(rgb, cover);
}`,
});

/**
 * Upright frosted winter volleyball net planted on the left and right sidelines of the court's horizontal centre
 * line, with twin steel posts, crisp net mesh and a bright top tape catching the low winter sun glint.
 */
export const courtNet = defineShape({
  name: 'court-net',
  about: 'A frosted winter volleyball net and twin posts spanning the court centre line with a sun-lit top tape band.',
  params: {
    glint: 0.5,
    brightness: 1.0,
    bloom: 0.72,
  },
  glsl: `vec4 shape(vec2 uv) {
  float bright = clamp(p_brightness, 0.35, 1.9);
  float postX = 0.78;
  float topY = 0.46;
  float botY = -0.74;
  float meshBotY = -0.1;

  // Twin frosted steel posts anchored at the left and right sidelines of the centre line, with snow-dusted caps.
  float postDx = abs(abs(uv.x) - postX) - 0.044;
  float postDy = abs(uv.y - 0.5 * (topY + botY)) - 0.5 * (topY - botY);
  float dPost = length(max(vec2(postDx, postDy), 0.0)) + min(max(postDx, postDy), 0.0) - 0.012;
  float dCap = length(vec2(abs(uv.x) - postX, uv.y - topY)) - 0.068;

  // Taut top net tape band with subtle catenary sag catching the low sun.
  float sag = 0.042 * (1.0 - (uv.x / postX) * (uv.x / postX));
  float tapeY = topY - 0.06 - sag;
  float inSpan = max(abs(uv.x) - postX, 0.0);
  float dTape = length(vec2(inSpan, abs(uv.y - tapeY) - 0.048)) - 0.012;
  float dBottomCord = length(vec2(inSpan, abs(uv.y - (meshBotY - sag * 0.45)) - 0.022)) - 0.008;

  // Crisp snow-dusted net mesh squares between top tape and bottom cord.
  float meshMidY = 0.5 * (tapeY + meshBotY);
  float meshHalfH = max(0.05, 0.5 * (tapeY - meshBotY));
  float inMesh = fill(max(abs(uv.x) - (postX - 0.03), abs(uv.y - meshMidY) - meshHalfH));
  float gx = abs(fract((uv.x + postX) * 6.0) - 0.5);
  float gy = abs(fract((uv.y - meshBotY) * 6.5) - 0.5);
  float gridLine = max(1.0 - smoothstep(0.06, 0.14, gx), 1.0 - smoothstep(0.06, 0.14, gy));
  float meshA = inMesh * gridLine * (EDGE < 0.2 ? 0.92 : 0.76);

  float postA = max(fill(dPost), fill(dCap));
  float tapeA = fill(dTape);
  float cordA = fill(dBottomCord);
  float solidA = max(max(postA, max(tapeA, cordA)), meshA);

  float dMain = min(min(dPost, dCap), min(dTape, dBottomCord));
  float edgeFade = (1.0 - smoothstep(0.86, 0.96, abs(uv.x))) * (1.0 - smoothstep(0.84, 0.96, abs(uv.y)));
  float glowA = EDGE * p_bloom * (0.36 + 0.22 * bright) * halo(max(dMain, 0.0), 0.13) * edgeFade;
  float cover = max(solidA, glowA);

  // Moving low-sun glint sweeping along the top net tape.
  float glintX = mix(-0.82, 0.82, clamp(p_glint, 0.0, 1.0));
  float tapeShine = exp(-pow(abs((uv.x - glintX) / 0.24), 2.0));

  vec3 postCol = inked(mix(c1, c0, smoothstep(-0.5, 0.45, uv.y) * 0.7), min(dPost, dCap) * 1.15);
  vec3 tapeCol = inked(mix(c2, c0, clamp(0.32 - 0.25 * tapeShine * bright, 0.0, 0.4)), dTape * 1.15);
  vec3 meshCol = mix(c0, c2, 0.28 + 0.55 * tapeShine);

  vec3 col = meshCol;
  col = mix(col, postCol, postA);
  col = mix(col, tapeCol, max(tapeA, cordA * 0.85));
  vec3 rgb = mix(c2, col, clamp(solidA / max(cover, 0.0001), 0.0, 1.0));
  return vec4(rgb, cover);
}`,
});
