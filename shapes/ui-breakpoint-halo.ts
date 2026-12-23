// Custom shapes for ui.breakpoint-halo: a gutter breakpoint pin, segmented glowing script lines and a step chevron.
import { defineShape } from '../core/define.ts';

/**
 * A debugger breakpoint pin seated in the left gutter: a solid circular medallion (c0) with a warm inner jewel (c1),
 * an accent precision ring and crisp twin pause bars (c2). Soft themes add a bounded radial corona.
 */
export const breakpointPin = defineShape({
  name: 'breakpoint-pin',
  about: 'A circular gutter breakpoint pin with a glowing core (c1), primary body (c0) and accent rim with pause bars (c2).',
  params: { radius: 0.68, coreFrac: 0.44, rim: 0.13, warmth: 0.72, bloom: 1 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float r = length(uv);
  float bodyR = p_radius * 0.86;
  float rimR = p_radius * 0.94;
  float rimHalf = max(p_rim * 0.45, 0.7 * PIXEL);

  float dBody = r - bodyR;
  float dRim = abs(r - rimR) - rimHalf;
  float dAll = min(dBody, dRim);

  float bodyCov = fill(dBody);
  float rimCov = fillw(dRim, max(p_rim * 2.0, 0.12));
  float solidCov = max(bodyCov, rimCov);

  float edgeFade = 1.0 - smoothstep(0.82, 1.0, r);
  float bloomCov = EDGE * (0.35 + 0.38 * p_warmth) * p_bloom * halo(max(dAll, 0.0), 0.26) * edgeFade;
  float cover = max(solidCov, bloomCov) * step(1.1 * px, p_radius);

  // Warm inner core modulated by amberWarmth, plus crisp twin vertical pause bars (||) inside the pin.
  float coreR = bodyR * (0.34 + 0.3 * p_coreFrac);
  float coreMix = fillw(r - coreR, max(coreR * 1.4, 0.1));

  vec2 pa = abs(uv);
  float barSep = bodyR * 0.24;
  float barW = max(bodyR * 0.11, 0.7 * PIXEL);
  float barH = bodyR * 0.38;
  float dBars = max(abs(pa.x - barSep) - barW, pa.y - barH);
  float barMask = fillw(dBars, max(barW * 2.4, 0.08)) * bodyCov;

  vec3 discRgb = mix(c0, c1, clamp(coreMix * (0.55 + 0.45 * p_warmth), 0.0, 1.0));
  discRgb = mix(discRgb, c2, barMask * 0.78);
  float rimPick = clamp(rimCov * (1.0 - bodyCov * 0.78), 0.0, 1.0);
  vec3 solidRgb = mix(discRgb, c2, rimPick);

  float inkScale = max(1.0, 0.08 / max(rimHalf, 1e-4));
  float inkD = dAll * mix(1.0, inkScale, rimPick);
  vec3 inkedRgb = inked(solidRgb, inkD);
  vec3 finalRgb = mix(mix(c0, c1, 0.48 * p_warmth), inkedRgb, clamp(solidCov / max(cover, 1e-4), 0.0, 1.0));
  return vec4(finalRgb, cover);
}`,
});

/**
 * A row of segmented glowing script lines beside a crisp vertical gutter rule, with the centre paused row highlighted
 * and a soft scan gleam synced to the breathing halo. Uses a fixed 5-step loop (WGSL-portable).
 */
export const scriptLines = defineShape({
  name: 'script-lines',
  about: 'A vertical gutter divider and 1 to 5 segmented glowing script lines with the active centre row highlighted.',
  params: { lines: 3, activeGlow: 0.75, scan: 0.5, warmth: 0.72, bloom: 1 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float count = clamp(floor(p_lines + 0.5), 1.0, 5.0);
  float activeIdx = floor((count - 1.0) * 0.5 + 0.01);
  float rowPitch = mix(0.42, 0.32, clamp((count - 3.0) * 0.5, 0.0, 1.0));
  float barH = 0.082;

  // Crisp vertical gutter divider bar spanning from the lowest line to the highest line.
  float gutterX = -0.88;
  float yTop = activeIdx * rowPitch + 0.24;
  float yBot = (activeIdx - (count - 1.0)) * rowPitch - 0.24;
  float ruleCy = (yTop + yBot) * 0.5;
  float ruleHy = max(0.3, (yTop - yBot) * 0.5);
  float dRule = max(abs(uv.x - gutterX) - max(0.024, 0.75 * PIXEL), abs(uv.y - ruleCy) - ruleHy);

  // Active row highlight band centered on the paused row at y = 0.
  float dBand = max(abs(uv.x - 0.06) - 0.8, abs(uv.y) - 0.16);
  float dBandRim = abs(dBand) - max(0.017, 0.65 * PIXEL);

  float dActiveLine = 10.0;
  float dOtherLine = 10.0;
  float dToken = 10.0;

  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    if (fi < count) {
      float ry = (activeIdx - fi) * rowPitch;
      float isMid = 1.0 - step(0.25, abs(fi - activeIdx));
      float indent = mix(0.06, 0.2, fract(fi * 0.618 + 0.22));
      float totalLen = mix(0.96, 1.44, fract(fi * 0.37 + 0.58));
      if (isMid > 0.5) {
        indent = 0.02;
        totalLen = 1.48;
      }

      // Split each script line into two syntax token segments with a crisp code gap.
      float x0 = -0.72 + indent;
      float gapPos = x0 + mix(0.34, 0.46, fract(fi * 0.43 + 0.15));
      float gapHalf = 0.045;
      float x1 = min(0.84, x0 + totalLen);

      float rad = barH * 0.42;
      float seg1Cx = (x0 + gapPos - gapHalf) * 0.5;
      float seg1Hx = max((gapPos - gapHalf - x0) * 0.5, 0.05);
      vec2 b1 = abs(vec2(uv.x - seg1Cx, uv.y - ry)) - vec2(max(seg1Hx - rad, 0.01), max(barH - rad, 0.008));
      float dSeg1 = length(max(b1, 0.0)) + min(max(b1.x, b1.y), 0.0) - rad;

      float seg2Cx = (gapPos + gapHalf + x1) * 0.5;
      float seg2Hx = max((x1 - (gapPos + gapHalf)) * 0.5, 0.05);
      vec2 b2 = abs(vec2(uv.x - seg2Cx, uv.y - ry)) - vec2(max(seg2Hx - rad, 0.01), max(barH - rad, 0.008));
      float dSeg2 = length(max(b2, 0.0)) + min(max(b2.x, b2.y), 0.0) - rad;

      float dRow = min(dSeg1, dSeg2);
      if (isMid > 0.5) {
        dActiveLine = min(dActiveLine, dRow);
        dToken = min(dToken, dSeg1);
      } else {
        dOtherLine = min(dOtherLine, dRow);
      }
    }
  }

  float ruleCov = fillw(dRule, 0.08);
  float activeCov = fillw(dActiveLine, 0.13);
  float otherCov = fillw(dOtherLine, 0.13);
  float bandRimCov = fillw(dBandRim, 0.07) * (0.42 + 0.58 * p_activeGlow);
  float solidCov = max(max(activeCov, otherCov), max(ruleCov, bandRimCov));

  // Soft-theme warm highlight wash across the paused row and gentle glow around the active line.
  float boxEdge = 1.0 - smoothstep(0.86, 1.0, max(abs(uv.x), abs(uv.y)));
  float washCov = EDGE * (0.16 + 0.18 * p_activeGlow * p_warmth) * fillw(dBand, 0.16) * boxEdge;
  float glowCov = EDGE * (0.34 + 0.26 * p_activeGlow) * p_bloom * halo(max(dActiveLine, 0.0), 0.16) * boxEdge;
  float cover = max(solidCov, max(washCov, glowCov));

  // Colour roles: context lines & gutter rule in c1 (secondary), active paused line in c0 (primary),
  // leading keyword chip, breathing scan gleam and frame rim in c2 (accent).
  float tokenMask = fillw(dToken, 0.1) * activeCov;
  float scanPos = mix(-0.72, 0.82, p_scan);
  float scanBand = exp(-pow(abs((uv.x - scanPos) / 0.22), 2.0)) * activeCov * p_activeGlow;

  vec3 lineRgb = c1;
  lineRgb = mix(lineRgb, c0, activeCov);
  lineRgb = mix(lineRgb, c2, clamp(max(tokenMask * 0.88, max(scanBand * 0.72, bandRimCov * 0.82)), 0.0, 1.0));

  float dSolid = min(min(dActiveLine, dOtherLine), dRule);
  float inkD = dSolid * max(1.0, 0.1 / max(barH, 1e-4));
  vec3 inkedRgb = inked(lineRgb, inkD);
  vec3 softBg = mix(c0, c2, 0.35);
  vec3 finalRgb = mix(softBg, inkedRgb, clamp(solidCov / max(cover, 1e-4), 0.0, 1.0));
  return vec4(finalRgb, cover);
}`,
});

/**
 * A crisp rightward step-execution chevron pointing from the gutter pin onto the active paused row.
 */
export const stepChevron = defineShape({
  name: 'step-chevron',
  about: 'A rightward execution step chevron with an accent body (c0), secondary tail bevel (c1) and bright tip (c2).',
  params: { scale: 0.76, thick: 0.26, bloom: 1 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float s = max(p_scale, 0.001);
  vec2 q = uv / s;

  // Right-pointing chevron formed by two diagonal arms meeting at (+0.45, 0).
  vec2 p = vec2(q.x, abs(q.y));
  vec2 a = vec2(-0.42, 0.66);
  vec2 b = vec2(0.46, 0.0);
  vec2 ba = b - a;
  float h = clamp(dot(p - a, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
  float dArm = length((p - a) - ba * h) - max(p_thick * 0.5, 0.75 * PIXEL);
  float d = dArm * s;

  float solidCov = fillw(d, max(p_thick * s * 1.6, 0.14));
  float edgeFade = 1.0 - smoothstep(0.84, 1.0, length(uv));
  float bloomCov = EDGE * 0.48 * p_bloom * halo(max(d, 0.0), 0.22) * edgeFade;
  float cover = max(solidCov, bloomCov) * step(1.1 * px, s);

  float tipMix = smoothstep(-0.1, 0.45, q.x);
  vec3 bodyRgb = mix(c1, c0, smoothstep(-0.45, 0.1, q.x));
  bodyRgb = mix(bodyRgb, c2, tipMix * 0.75);
  float inkD = d * max(1.0, 0.1 / max(p_thick * s, 1e-4));
  vec3 inkedRgb = inked(bodyRgb, inkD);
  vec3 finalRgb = mix(c0, inkedRgb, clamp(solidCov / max(cover, 1e-4), 0.0, 1.0));
  return vec4(finalRgb, cover);
}`,
});
