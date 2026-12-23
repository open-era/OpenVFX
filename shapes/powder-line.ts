// Granular powder line shape: a heaped, crumbly trail of fine powder along a gentle curve,
// with progressive head reveal, organic grain breakup erosion, and scattered margin grit.
import { defineShape } from '../core/define.ts';

export const powderLine = defineShape({
  name: 'powder-line',
  about: 'A crumbly, granular heaped powder line with irregular edges and scattered margin grit.',
  thin: 'width',
  params: {
    span: 0.85,
    width: 0.54,
    curve: 0.32,
    yBias: 0.14,
    head: 1,
    tail: 0,
    rough: 0.62,
    erode: 0,
    shadeLo: 0.34,
    shadeHi: 0.74,
  },
  glsl: `vec4 shape(vec2 uv) {
  if (p_width <= 0.002 || p_head <= p_tail + 0.002) {
    return vec4(0.0);
  }
  vec2 wpos = uv * SIZE;
  float halfLen = max(0.05, p_span * SIZE.x);
  float s = clamp((wpos.x + halfLen) / (2.0 * halfLen), 0.0, 1.0);
  float endDist = abs(wpos.x) - halfLen;

  float cy = p_curve * sin(s * 3.14159265) * (0.65 + 0.35 * sin(s * 4.71238898)) - p_yBias;
  float dy = wpos.y - cy;

  float ph = fract(PLAY) * 19.0;
  float gCoarse = vnoise(wpos * 3.8 + vec2(ph, 2.3));
  float gMid = vnoise(wpos * 10.5 + vec2(5.7, ph * 1.3));
  float gFine = vnoise(wpos * 23.0 + vec2(ph * 1.7, 9.1));
  float grain = gCoarse * 0.42 + gMid * 0.36 + gFine * 0.22;

  float roughAmt = clamp(p_rough, 0.1, 1.0);
  float spanHead = p_head - s + (grain - 0.5) * 0.065 * roughAmt;
  float spanTail = s - p_tail + (grain - 0.5) * 0.095 * roughAmt;

  float endTaper = smoothstep(0.0, 0.09, s) * (1.0 - smoothstep(0.91, 1.0, s));
  float headMask = smoothstep(-0.025, 0.05, spanHead);
  float tailMask = smoothstep(-0.025, 0.07, spanTail);
  float erodeMask = mix(1.0, smoothstep(p_erode * 0.75, p_erode * 0.75 + 0.25, grain), p_erode);
  float moundLump = 0.76 + 0.48 * gCoarse;
  float localW = p_width * (0.38 + 0.62 * endTaper) * headMask * tailMask * erodeMask * mix(1.0, moundLump, roughAmt * 0.65);

  float edgeVar = (gCoarse - 0.5) * 0.68 + (gMid - 0.5) * 0.42 + (gFine - 0.5) * 0.28;
  float halfW = max(0.0, localW * 0.5 * (1.0 + edgeVar * roughAmt * 1.3));
  float xCap = max(-spanTail, -spanHead) * (2.0 * halfLen);
  float dMoundW = max(max(abs(dy) - halfW, endDist), xCap);

  float marginSpan = halfW * (1.55 + 0.95 * roughAmt) + 0.06 * roughAmt;
  float marginZone = max(abs(dy) - marginSpan, max(endDist - 0.08, xCap - 0.05));
  float grit = gFine * 0.62 + gMid * 0.38;
  float distRatio = clamp((abs(dy) - halfW) / max(p_width * 0.75, 0.08), 0.0, 1.0);
  float gritThresh = 0.74 - 0.17 * roughAmt + 0.20 * distRatio;
  float dGritW = max(marginZone, (gritThresh - grit) * 0.19);

  float dWorld = localW > 0.012 ? min(dMoundW, dGritW) : 1.0;
  float unitScale = max(min(SIZE.x, SIZE.y), 0.01);
  float d = dWorld / unitScale;

  float detailScale = clamp(p_width / unitScale, 0.08, 0.48);
  float a = fillw(d, detailScale);
  if (a <= 0.001) {
    return vec4(0.0);
  }

  float centerFrac = clamp(1.0 - abs(dy) / max(halfW, 0.02), 0.0, 1.0);
  float isGrit = step(dGritW, dMoundW - 0.002);
  vec3 baseCol = mix(c0, c1, smoothstep(0.22, 0.78, gMid * 0.55 + centerFrac * 0.50));
  float accFactor = clamp(
    smoothstep(0.46, 0.78, gFine * 0.54 + (1.0 - centerFrac) * 0.46 + gCoarse * 0.24) * 0.68 + isGrit * 0.58,
    0.0,
    0.92
  );
  vec3 col = mix(baseCol, c2, accFactor);

  float slope = clamp(dy / max(halfW, 0.02), -1.0, 1.0);
  float ridgePeak = pow(centerFrac, 0.75);
  float relief = clamp(0.32 + 0.34 * ridgePeak + 0.20 * slope + 0.42 * (gFine - 0.5) + 0.28 * (gMid - 0.5), 0.0, 1.0);
  col *= mix(p_shadeLo, p_shadeHi, relief);

  float inkD = d * max(1.0, 0.12 / max(detailScale, 0.02));
  vec3 finalCol = mix(inked(col, inkD), col, isGrit * 0.7);
  return vec4(finalCol, a);
}`,
});
