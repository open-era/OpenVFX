// Custom shapes for ui.diagram-wipe: a HUD schematic panel (drafting grid, frame, connector arrows, flow nodes, caption
// bars and the bright wipe edge) that is revealed by a left-to-right wipe. Every layer shares the same panel coordinates
// and the same `wipe` position; `feather` fades the reveal in soft themes and is a crisp cut in flat themes.
import { defineShape } from '../core/define.ts';

// Shared distance helpers and the node layout, so all six layers draw one coherent diagram.
const COMMON = `
float boxSd(vec2 p, vec2 b) {
  vec2 q = abs(p) - b;
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0);
}
vec2 segInfo(vec2 p, vec2 a, vec2 b, float from) {
  vec2 pa = p - a; vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return vec2(length(pa - ba * h), from + h * length(ba));
}
float isFlat() { return step(EDGE, 0.2); }
float revealed(float x, float wx, float feather) {
  float soft = 1.0 - smoothstep(wx - feather, wx + 0.003, x);
  float hard = step(x, wx);
  return mix(soft, hard, isFlat());
}
vec2 nodePos(float i, float n, float stagger) {
  float gap = 1.28 / max(n - 1.0, 1.0);
  return vec2(-0.64 + i * gap, 0.09 + 0.07 * stagger * sin(i * 2.1 + 0.9));
}
float nodeEdge(float i, float n) {
  return i > n - 1.5 ? 0.135 : 0.158;
}
float nodeHalfH(float i, float n) {
  return i > n - 1.5 ? 0.135 : 0.118;
}
float arrowSd(vec2 p, vec2 tip, vec2 dir, float len, float halfW) {
  vec2 q = p - tip;
  float al = dot(q, dir);
  float ac = dot(q, vec2(-dir.y, dir.x));
  float hyp = length(vec2(len, halfW));
  return max(max(-(al + len), (halfW * al + len * ac) / hyp), (halfW * al - len * ac) / hyp);
}
`;

/** Faint drafting grid: minor cells in c0 and every fourth line in c1, clipped inside the frame and title block. */
export const diagramGrid = defineShape({
  name: 'diagram-grid',
  about: 'Drafting grid behind the schematic: minor lines in c0, every fourth line in c1, revealed left to right.',
  params: { wipe: 0, feather: 0.12, cells: 8, line: 0.032, shift: 0.5 },
  glsl: `${COMMON}
vec4 shape(vec2 uv) {
  float flatT = isFlat();
  float pitch = 1.72 / max(floor(p_cells + 0.5), 2.0);
  vec2 off = vec2(p_shift - 0.5, (0.37 - p_shift) * 0.6) * pitch * 0.35;
  vec2 g = (uv - off) / pitch;
  vec2 nearId = floor(g + vec2(0.5));
  vec2 delta = (g - nearId) * pitch;
  float dx = abs(delta.x);
  float dy = abs(delta.y);
  float gw = max(p_line * 0.12, 0.0032);
  float inside = boxSd(uv, vec2(0.85, 0.57));
  float titleArea = boxSd(uv - vec2(0.695, -0.475), vec2(0.14, 0.077));
  float clipIn = fillw(inside, 0.12) * (1.0 - fillw(titleArea, 0.1));
  float majorX = 1.0 - step(0.5, mod(abs(nearId.x), 4.0));
  float majorY = 1.0 - step(0.5, mod(abs(nearId.y), 4.0));
  float mask = revealed(uv.x, p_wipe, p_feather) * clipIn;
  if (flatT > 0.5) {
    // Flat themes: solid dots at the grid intersections (one art pixel in pixel themes), never a heavy line lattice.
    float majorDot = max(majorX, majorY);
    float dotR = max(0.0085, PIXEL * 0.5) * mix(1.0, 1.8, majorDot);
    float covDot = fillw(boxSd(vec2(dx, dy), vec2(dotR)), 0.09);
    return vec4(mix(c0, c1, majorDot), covDot * mask);
  }
  float covX = stroke(dx, gw);
  float covY = stroke(dy, gw);
  float useX = step(dy, dx);
  float cov = max(covX, covY);
  float major = mix(majorY, majorX, useX);
  vec3 rgb = mix(c0, c1, major);
  float lvl = mix(0.48, 0.95, major);
  return vec4(rgb, cov * lvl * mask);
}`,
});

/** Drafting panel frame: thin border (c0), bold corner brackets (c2), ruler ticks and title block (c1). */
export const diagramFrame = defineShape({
  name: 'diagram-frame',
  about: 'Panel border, corner brackets, ruler ticks and title block of the schematic, revealed left to right.',
  params: { wipe: 0, feather: 0.12, line: 0.032 },
  glsl: `${COMMON}
vec4 shape(vec2 uv) {
  float hw = p_line * 0.5;
  float outer = boxSd(uv, vec2(0.845, 0.565)) - 0.035;
  float covBorder = stroke(outer, max(hw * 0.7, 0.006));
  float bw = max(hw * 1.7, 0.012);
  float arm = 0.13;
  float dBr = 1e5;
  for (int i = 0; i < 4; i++) {
    float sx = mod(float(i), 2.0) * 2.0 - 1.0;
    float sy = floor(float(i) * 0.5) * 2.0 - 1.0;
    float bh = boxSd(uv - vec2(sx * (0.88 - arm * 0.5), sy * 0.60), vec2(arm * 0.5, bw));
    float bv = boxSd(uv - vec2(sx * 0.88, sy * (0.60 - arm * 0.42)), vec2(bw, arm * 0.42));
    dBr = min(dBr, min(bh, bv));
  }
  float covBr = fillw(dBr, 0.06);
  float tx = floor((uv.x + 0.78) / 0.065 + 0.5);
  float tix = -0.78 + tx * 0.065;
  float tlong = 1.0 - step(0.5, mod(abs(tx), 2.0));
  float tlen = mix(0.026, 0.05, tlong);
  float tickTop = boxSd(uv - vec2(tix, 0.575 - tlen * 0.5), vec2(max(hw * 0.6, 0.004), tlen * 0.5));
  float topMask = fillw(boxSd(uv, vec2(0.785, 1.2)), 0.1);
  float ty = floor((uv.y + 0.48) / 0.08 + 0.5);
  float tiy = -0.48 + ty * 0.08;
  float tlenY = mix(0.022, 0.042, 1.0 - step(0.5, mod(abs(ty), 2.0)));
  float tickLeft = boxSd(uv - vec2(-0.845 + tlenY * 0.5, tiy), vec2(tlenY * 0.5, max(hw * 0.6, 0.004)));
  float leftMask = fillw(boxSd(uv, vec2(1.2, 0.50)), 0.1);
  vec2 tq = uv - vec2(0.695, -0.475);
  float blockD = boxSd(tq, vec2(0.135, 0.072));
  float blockCov = stroke(blockD, max(hw * 0.65, 0.005));
  float divCov = fillw(boxSd(tq - vec2(0.0, 0.028), vec2(0.135, max(hw * 0.5, 0.004))), 0.06);
  float tickCov = max(max(fillw(tickTop, 0.05) * topMask, fillw(tickLeft, 0.05) * leftMask), max(blockCov, divCov));
  vec3 prem = c0 * covBorder;
  float a = covBorder;
  prem = c1 * tickCov + prem * (1.0 - tickCov);
  a = tickCov + a * (1.0 - tickCov);
  prem = c2 * covBr + prem * (1.0 - covBr);
  a = covBr + a * (1.0 - covBr);
  vec3 rgb = a > 1e-4 ? prem / a : c0;
  return vec4(rgb, clamp(a, 0.0, 1.0) * revealed(uv.x, p_wipe, p_feather));
}`,
});

/** Connector arrows linking the flow nodes (c0 lines, c2 arrowheads) and a dashed return loop (c1). */
export const diagramLinks = defineShape({
  name: 'diagram-links',
  about: 'Arrows joining the flow nodes and a dashed return loop underneath, revealed left to right.',
  params: { wipe: 0, feather: 0.12, nodes: 3, line: 0.032, dash: 0.55, stagger: 0, shift: 0.5 },
  glsl: `${COMMON}
vec4 shape(vec2 uv) {
  float n = max(floor(p_nodes + 0.5), 2.0);
  float hw = max(p_line * 0.32, 0.006);
  float lw = max(p_line * 0.55, 0.009);
  vec3 prem = vec3(0.0);
  float a = 0.0;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    if (fi < n - 0.5) {
      vec2 c = nodePos(fi, n, p_stagger);
      float rad = nodeEdge(fi, n);
      float halfH = nodeHalfH(fi, n);
      if (fi < n - 1.5) {
        vec2 cNext = nodePos(fi + 1.0, n, p_stagger);
        float rad2 = nodeEdge(fi + 1.0, n);
        vec2 a0 = vec2(c.x + rad, c.y);
        vec2 tip = vec2(cNext.x - rad2 - 0.012, cNext.y);
        vec2 dir = normalize(tip - a0);
        vec2 lineEnd = tip - dir * 0.055;
        float dLine = segInfo(uv, a0, lineEnd, 0.0).x;
        float covLine = stroke(dLine, lw);
        float dArrow = arrowSd(uv, tip, dir, 0.062, 0.032);
        float covArrow = fillw(dArrow, 0.07);
        vec3 lp = c0 * covLine;
        float la = covLine;
        lp = c2 * covArrow + lp * (1.0 - covArrow);
        la = covArrow + la * (1.0 - covArrow);
        prem = lp + prem * (1.0 - la);
        a = la + a * (1.0 - la);
      }
      if (fi < 0.5) {
        vec2 cLast = nodePos(n - 1.0, n, p_stagger);
        float hLast = nodeHalfH(n - 1.0, n);
        float yRail = -0.36;
        vec2 s0 = vec2(cLast.x, cLast.y - hLast - 0.008);
        vec2 s1 = vec2(cLast.x, yRail);
        vec2 s2 = vec2(c.x, yRail);
        vec2 tipUp = vec2(c.x, c.y - halfH - 0.010);
        vec2 s3 = vec2(c.x, tipUp.y - 0.050);
        vec2 i1 = segInfo(uv, s0, s1, 0.0);
        vec2 i2 = segInfo(uv, s1, s2, length(s1 - s0));
        vec2 i3 = segInfo(uv, s2, s3, length(s1 - s0) + length(s2 - s1));
        float dLoop = min(i1.x, min(i2.x, i3.x));
        float arc = i1.x <= min(i2.x, i3.x) ? i1.y : (i2.x <= i3.x ? i2.y : i3.y);
        float freq = mix(16.0, 58.0, p_dash);
        float dm = p_dash < 0.015 ? 1.0 : step(0.46, fract(arc * freq + p_shift));
        float covLoop = stroke(dLoop, hw) * dm;
        float dUp = arrowSd(uv, tipUp, vec2(0.0, 1.0), 0.058, 0.030);
        float covUp = fillw(dUp, 0.07);
        vec3 lp2 = c1 * covLoop;
        float la2 = covLoop;
        lp2 = c2 * covUp + lp2 * (1.0 - covUp);
        la2 = covUp + la2 * (1.0 - covUp);
        prem = lp2 + prem * (1.0 - la2);
        a = la2 + a * (1.0 - la2);
      }
    }
  }
  vec3 rgb = a > 1e-4 ? prem / a : c0;
  return vec4(rgb, clamp(a, 0.0, 1.0) * revealed(uv.x, p_wipe, p_feather));
}`,
});

/** Flow nodes: rounded boxes ending in a circle, c1 fill, c2 icon and c0 outline, swelling as the wipe passes. */
export const diagramNodes = defineShape({
  name: 'diagram-nodes',
  about: 'Flow-chain nodes with a core icon and primary outline, each swelling slightly as the wipe crosses it.',
  params: { wipe: 0, feather: 0.12, nodes: 3, line: 0.032, pop: 0.45, stagger: 0 },
  glsl: `${COMMON}
vec4 shape(vec2 uv) {
  float flatT = isFlat();
  float n = max(floor(p_nodes + 0.5), 2.0);
  float hw = max(p_line * 0.5, 0.010);
  float fillA = mix(0.24, 1.0, flatT);
  vec3 prem = vec3(0.0);
  float a = 0.0;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    if (fi < n - 0.5) {
      vec2 c = nodePos(fi, n, p_stagger);
      float pass = clamp((p_wipe - c.x) / 0.16, 0.0, 1.0);
      float s = mix(0.80, 1.0, smoothstep(0.0, 0.45, pass)) + p_pop * 0.16 * sin(min(pass, 1.0) * 3.141593);
      vec2 q = (uv - c) / max(s, 0.4);
      float last = fi > n - 1.5 ? 1.0 : 0.0;
      float dShape;
      if (last > 0.5) {
        dShape = length(q) - 0.135;
      } else {
        dShape = boxSd(q, vec2(0.136, 0.096)) - 0.022;
      }
      float covFill = fillw(dShape, 0.14) * fillA;
      float dIcon;
      if (last > 0.5) {
        dIcon = length(q) - 0.048;
      } else if (fi < 0.5) {
        dIcon = boxSd(q, vec2(0.046, 0.046));
      } else {
        float b1 = boxSd(q - vec2(0.0, 0.028), vec2(0.082, 0.012));
        float b2 = boxSd(q + vec2(0.012, 0.028), vec2(0.070, 0.012));
        dIcon = min(b1, b2);
      }
      float covIcon = fillw(dIcon, 0.1);
      float covLine = stroke(dShape, hw);
      vec3 np = c1 * covFill;
      float na = covFill;
      np = c2 * covIcon + np * (1.0 - covIcon);
      na = covIcon + na * (1.0 - covIcon);
      np = c0 * covLine + np * (1.0 - covLine);
      na = covLine + na * (1.0 - covLine);
      prem = np + prem * (1.0 - na);
      a = na + a * (1.0 - na);
    }
  }
  vec3 rgb = a > 1e-4 ? prem / a : c0;
  return vec4(rgb, clamp(a, 0.0, 1.0) * revealed(uv.x, p_wipe, p_feather));
}`,
});

/** Caption bars and bullet ticks under each node plus the key bars in the title block (c0 bars, c1 bullets). */
export const diagramLabels = defineShape({
  name: 'diagram-labels',
  about: 'Caption bars and bullet ticks under each node and the key bars in the title block, revealed left to right.',
  params: { wipe: 0, feather: 0.12, nodes: 3, stagger: 0 },
  glsl: `${COMMON}
vec4 shape(vec2 uv) {
  float n = max(floor(p_nodes + 0.5), 2.0);
  vec3 prem = vec3(0.0);
  float a = 0.0;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    if (fi < n - 0.5) {
      vec2 c = nodePos(fi, n, p_stagger);
      float hh = nodeHalfH(fi, n);
      vec2 p1 = vec2(c.x - 0.010, c.y - hh - 0.048);
      vec2 p2 = vec2(c.x - 0.040, c.y - hh - 0.078);
      float bar1 = boxSd(uv - p1, vec2(0.084, 0.013));
      float bar2 = boxSd(uv - p2, vec2(0.056, 0.011));
      float cov = max(fillw(bar1, 0.08), fillw(bar2, 0.08));
      vec2 bp = vec2(c.x - 0.118, c.y - hh - 0.048);
      float covB = fillw(boxSd(uv - bp, vec2(0.014, 0.014)), 0.07);
      vec3 lp = c0 * cov;
      float la = cov;
      lp = c1 * covB + lp * (1.0 - covB);
      la = covB + la * (1.0 - covB);
      prem = lp + prem * (1.0 - la);
      a = la + a * (1.0 - la);
    }
  }
  vec2 tq = uv - vec2(0.695, -0.475);
  float b1 = boxSd(tq - vec2(-0.010, -0.040), vec2(0.100, 0.011));
  float b2 = boxSd(tq - vec2(-0.026, -0.012), vec2(0.082, 0.010));
  float tb = max(fillw(b1, 0.08), fillw(b2, 0.08));
  float tbBullet = fillw(boxSd(tq - vec2(-0.092, 0.050), vec2(0.026, 0.014)), 0.07);
  vec3 tp = c0 * tb;
  float ta = tb;
  tp = c1 * tbBullet + tp * (1.0 - tbBullet);
  ta = tbBullet + ta * (1.0 - tbBullet);
  prem = tp + prem * (1.0 - ta);
  a = ta + a * (1.0 - ta);
  vec3 rgb = a > 1e-4 ? prem / a : c0;
  return vec4(rgb, clamp(a, 0.0, 1.0) * revealed(uv.x, p_wipe, p_feather));
}`,
});

/** The bright wipe edge: hot core line (c0), trailing accent band and soft glow (c1/c2), with bracket caps. */
export const diagramEdge = defineShape({
  name: 'diagram-edge',
  about: 'Vertical scan bar riding the reveal: hot core line, trailing accent band, soft glow and end caps.',
  params: { wipe: 0, feather: 0.12, line: 0.032 },
  glsl: `${COMMON}
vec4 shape(vec2 uv) {
  float flatT = isFlat();
  float x = uv.x - p_wipe;
  float span = abs(uv.y) - 0.66;
  float onSoft = smoothstep(-1.0, -0.93, p_wipe) * (1.0 - smoothstep(0.92, 0.99, p_wipe));
  float onFlat = step(-0.92, p_wipe) * step(p_wipe, 0.92);
  float on = mix(onSoft, onFlat, flatT);
  if (on < 0.001) return vec4(c0, 0.0);
  float coreW = 0.010 + p_line * 0.22;
  float coreD = max(abs(x) - coreW, span);
  float covCore = fillw(coreD, 0.09);
  float tail = clamp(1.0 - (p_wipe - uv.x) / max(p_feather, 0.02), 0.0, 1.0);
  tail = tail * tail * step(uv.x, p_wipe) * step(span, 0.02);
  float glow = halo(abs(x), 0.16 + p_feather * 0.5) * step(span, 0.02);
  float bandFlat = fillw(max(abs(x + 0.056) - 0.040, span), 0.09);
  float softCov = clamp(tail * 0.55 + glow * 0.38, 0.0, 1.0);
  float band = mix(softCov, bandFlat, flatT);
  vec3 bandCol = mix(mix(c1, c2, glow * 0.7), c1, flatT);
  float cap = fillw(max(abs(abs(uv.y) - 0.66) - 0.016, abs(x) - 0.060), 0.09);
  vec3 prem = bandCol * band;
  float a = band;
  prem = c0 * covCore + prem * (1.0 - covCore);
  a = covCore + a * (1.0 - covCore);
  prem = c0 * cap + prem * (1.0 - cap);
  a = cap + a * (1.0 - cap);
  vec3 rgb = a > 1e-4 ? prem / a : c0;
  return vec4(rgb, clamp(a, 0.0, 1.0) * on);
}`,
});
