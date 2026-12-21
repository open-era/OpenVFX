import { defineShape } from '../core/define.ts';

// One quad carries three passes that share one coordinate system and one drape:
// the lit stage grid, the shadow the cloth throws on it, and the woven cloth itself.
export const slidingClothGrid = defineShape({
  name: 'sliding-cloth-grid',
  about: 'A lit stage grid panel, the sliding shadow of a woven mesh cloth and the cloth mesh itself.',
  params: {
    pass: 0, cells: 5, panelW: 0.58, panelH: 0.62, thread: 0.021, line: 0.016,
    slide: 0, castX: 0.118, castY: 0.105, sag: 0.05, fold: 2.4, phase: 0,
    spread: 0.019, softness: 0.065, depth: 0.7,
  },
  glsl: `vec2 clothWarp(vec2 l) {
  float w1 = sin(p_fold * l.y * 2.0 + p_phase + 0.62 * cos(l.x * 1.7));
  float w2 = cos(p_fold * l.x * 2.2 - p_phase * 0.8 + 0.9 * l.y);
  return vec2(l.x - p_sag * w1, l.y + p_sag * 0.5 * w2);
}

float panelSd(vec2 q) {
  vec2 h = vec2(0.88, 0.82);
  vec2 d = abs(q) - h + 0.05;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - 0.05;
}

vec3 gridBase(vec2 q, out float lineMask) {
  float px = 1.76 / p_cells;
  float rows = max(1.0, floor(0.82 * p_cells / 0.88 + 0.5));
  float py = 1.64 / rows;
  vec2 g = q + vec2(0.88, 0.82);
  float gx = abs(fract(g.x / px + 0.5) - 0.5) * px;
  float gy = abs(fract(g.y / py + 0.5) - 0.5) * py;
  float dl = min(gx, gy);
  vec2 cell = floor(vec2(g.x / px + 0.5, g.y / py + 0.5));
  float vary = 0.88 + 0.22 * hash21(cell + PLAY * 9.0);
  float lit = clamp(1.1 - 0.64 * length(q * vec2(0.94, 1.06)), 0.0, 1.0);
  vec3 base = mix(c1, c0, 0.18 + 0.76 * lit) * vary;
  float lw = max(p_line, 0.62 * PIXEL);
  lineMask = fillw(dl - lw, 0.035);
  base = mix(base, c2, lineMask);
  if (EDGE > 0.2) base += c2 * halo(max(dl - lw, 0.0), 0.08) * 0.32;
  return base;
}

vec4 shape(vec2 uv) {
  vec2 q = uv;
  if (p_pass < 0.5) {
    // Pass 0: the bright lit stage grid.
    float lm;
    vec3 col = gridBase(q, lm);
    float sd = panelSd(q);
    float cov = fillw(sd, 0.06);
    float sp = EDGE > 0.2 ? halo(max(sd, 0.0), 0.09) * 0.42 : 0.0;
    vec3 glowCol = mix(c0, c2, 0.55);
    vec3 outCol = mix(glowCol, col, cov);
    return vec4(outCol, max(cov, sp));
  }

  if (p_pass < 1.5) {
    // Pass 1: the sliding woven cloth mesh.
    vec2 l = q - vec2(p_slide, 0.0);
    vec2 d = clothWarp(l);
    float px = 2.0 * p_panelW / max(1.0, p_cells);
    float rows = max(1.0, floor(p_panelH / max(p_panelW, 0.001) * p_cells + 0.5));
    float py = 2.0 * p_panelH / rows;
    float w = max(p_thread, 0.58 * PIXEL);
    float tx = (d.x + p_panelW) / px;
    float ty = (d.y + p_panelH) / py;
    float ux = fract(tx + 0.5) - 0.5;
    float uy = fract(ty + 0.5) - 0.5;
    float dV = abs(ux) * px - w;
    float dH = abs(uy) * py - w;
    vec2 bd = abs(d) - vec2(p_panelW, p_panelH) - w;
    float panelMask = fillw(max(bd.x, bd.y), 0.045);
    float aV = fillw(dV, 0.05);
    float aH = fillw(dH, 0.05);
    float a = max(aV, aH) * panelMask;
    if (a <= 0.001) return vec4(c0, 0.0);
    float nV = clamp(ux * px / w, -1.0, 1.0);
    float nH = clamp(uy * py / w, -1.0, 1.0);
    float foldA = 0.5 + 0.5 * sin(p_fold * d.y * 2.0 + p_phase);
    float foldB = 0.5 + 0.5 * sin(p_fold * d.x * 2.2 - p_phase + 1.2);
    float k = floor(tx + 0.5);
    float lr = floor(ty + 0.5);
    bool hem = k < 0.5 || k > p_cells - 0.5 || lr < 0.5 || lr > rows - 0.5;
    bool vTop = mod(k + lr, 2.0) < 0.5;
    float nearV = exp(-max(dV, 0.0) / (w * 1.6 + 0.0001));
    float nearH = exp(-max(dH, 0.0) / (w * 1.6 + 0.0001));
    // Analogue thread shading: primary on the lit edge, secondary in the folds and under crossings.
    float shadeV = clamp(0.22 + 0.52 * (0.5 + 0.5 * nV) + 0.28 * foldA, 0.0, 1.0);
    float shadeH = clamp(0.18 + 0.52 * (0.5 + 0.5 * nH) + 0.28 * foldB, 0.0, 1.0);
    vec3 colV = mix(c1, c0, shadeV);
    vec3 colH = mix(c1, c0, shadeH);
    if (vTop) colH = mix(colH, c1, 0.42 * nearV);
    else colV = mix(colV, c1, 0.42 * nearH);
    colV *= 0.86 + 0.16 * foldA;
    colH *= 0.82 + 0.18 * foldB;
    // The hem threads framing the panel are accent, so the cloth edge reads as it slides.
    vec3 hemCol = c2 * (0.8 + 0.2 * foldA);
    if (hem) {
      if (aV >= aH) colV = hemCol;
      else colH = hemCol;
    }
    vec3 col;
    if (aV > 0.25 && aH > 0.25) col = vTop ? colV : colH;
    else col = aV >= aH ? colV : colH;
    return vec4(col, a);
  }

  // Pass 2: the grid shadow the cloth throws onto the lit panel.
  vec2 sc = vec2(p_slide + p_castX, -p_castY);
  vec2 l = q - sc;
  vec2 d = clothWarp(l);
  float px = 2.0 * p_panelW / max(1.0, p_cells);
  float rows = max(1.0, floor(p_panelH / max(p_panelW, 0.001) * p_cells + 0.5));
  float py = 2.0 * p_panelH / rows;
  float w = max(p_thread, 0.58 * PIXEL);
  float tx = (d.x + p_panelW) / px;
  float ty = (d.y + p_panelH) / py;
  float ux = fract(tx + 0.5) - 0.5;
  float uy = fract(ty + 0.5) - 0.5;
  float dV = abs(ux) * px - w;
  float dH = abs(uy) * py - w;
  vec2 bd = abs(d) - vec2(p_panelW, p_panelH) - w;
  float clothMask = fillw(max(bd.x, bd.y), 0.045);
  float td = min(dV, dH);
  float cov;
  if (EDGE > 0.2) {
    cov = halo(max(td - p_spread, 0.0), max(p_softness, 0.012));
  } else {
    cov = fillw(td - p_spread * 0.5, 0.05);
  }
  cov *= clothMask * fillw(panelSd(q), 0.06);
  if (cov <= 0.001) return vec4(c0, 0.0);
  float lm;
  vec3 base = gridBase(q, lm);
  vec3 shade = mix(base, c1 * 0.16, 0.58 * p_depth);
  shade *= 1.0 - 0.42 * p_depth;
  return vec4(shade, cov);
}`,
});
