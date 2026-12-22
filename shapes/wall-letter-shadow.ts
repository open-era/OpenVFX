import { defineShape } from '../core/define.ts';

// Shapes for a lamp-lit plaster wall with projected letter shadows sliding across it.
// c0, c1 and c2 are the layer's three colour roles; every colour comes from them, never a literal.

/** The lamp's pool of light falling across the wall face. c0 body, c1 hot centre, c2 edge tint. */
export const wallLampLight = defineShape({
  name: 'wall-lamp-light',
  about: 'A soft slanted pool of lamplight on a plaster wall, swaying gently with a grainy edge.',
  params: { sway: 0, soft: 0.5, grain: 0.65, solid: 0, seed: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv + vec2(p_seed * 0.137, p_seed * 0.291);
  float n = vnoise(p * 4.5) * 0.55 + vnoise(p * 12.0) * 0.30 + vnoise(p * 28.0) * 0.15;
  float flatMode = max(p_solid, step(EDGE, 0.2));
  vec2 q = uv - vec2(p_sway * 0.55, -0.02);
  q.x -= 0.08 * q.y;
  vec2 qq = abs(q) - vec2(0.64, 0.66);
  float d = length(max(qq, vec2(0.0))) + min(max(qq.x, qq.y), 0.0) - 0.08;
  d += (n - 0.5) * 0.12 * p_grain;
  float edgeMask = (1.0 - smoothstep(0.92, 1.0, abs(uv.x))) * (1.0 - smoothstep(0.92, 1.0, abs(uv.y)));
  float softCover = 1.0 - smoothstep(-0.16 - 0.16 * p_soft, 0.12 + 0.24 * p_soft, d);
  float cover = mix(softCover, step(d, 0.0), flatMode) * edgeMask;
  float core = 1.0 - smoothstep(-0.62, -0.22, d);
  float band = mix(core, step(d, -0.42), flatMode);
  vec3 col = mix(c0, c1, 0.12 + 0.56 * band);
  col = mix(col, c2, (1.0 - smoothstep(-0.28, 0.02, d)) * 0.45 * (1.0 - flatMode));
  col *= 0.84 + 0.14 * (n - 0.5) * p_grain;
  return vec4(col, cover);
}`,
});

/**
 * Legible capital letters (S H A D O W) cut as cast shadow silhouettes, scrolling across the wall face.
 * One param p_shift scrolls the row in effect units, wrapping on the six-letter word; p_letter, p_weight and
 * p_cell set the glyph size, stroke and cell width; p_slant shears; p_soft softens the penumbra; p_dilate grows.
 */
export const wallLetterShadow = defineShape({
  name: 'wall-letter-shadow',
  about: 'Sliding capital letter silhouettes cast as a shadow row across a wall, with an optional soft penumbra.',
  params: { shift: 0, letter: 0.58, weight: 0.16, cell: 0.58, baseY: 0.02, slant: 0.2, soft: 0.5, dilate: 0, solid: 0, seed: 1, pad: 0.14 },
  glsl: `float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b;
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
}
float sdSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
  return length(pa - ba * h);
}
float wallLetter(float idx, vec2 q, float hw, float ax, float ay) {
  float d = 1000.0;
  if (idx < 0.5) {
    d = min(d, sdSeg(q, vec2(-ax, ay), vec2(ax, ay)));
    d = min(d, sdSeg(q, vec2(-ax, ay), vec2(-ax, 0.0)));
    d = min(d, sdSeg(q, vec2(-ax, 0.0), vec2(ax, 0.0)));
    d = min(d, sdSeg(q, vec2(ax, 0.0), vec2(ax, -ay)));
    d = min(d, sdSeg(q, vec2(ax, -ay), vec2(-ax, -ay)));
  } else if (idx < 1.5) {
    d = min(d, sdSeg(q, vec2(-ax, ay), vec2(-ax, -ay)));
    d = min(d, sdSeg(q, vec2(ax, ay), vec2(ax, -ay)));
    d = min(d, sdSeg(q, vec2(-ax, 0.0), vec2(ax, 0.0)));
  } else if (idx < 2.5) {
    d = min(d, sdSeg(q, vec2(-ax, -ay), vec2(0.0, ay)));
    d = min(d, sdSeg(q, vec2(ax, -ay), vec2(0.0, ay)));
    d = min(d, sdSeg(q, vec2(-ax * 0.62, -ay * 0.30), vec2(ax * 0.62, -ay * 0.30)));
  } else if (idx < 3.5) {
    d = min(d, sdSeg(q, vec2(-ax, ay), vec2(-ax, -ay)));
    d = min(d, sdSeg(q, vec2(-ax, ay), vec2(ax * 0.18, ay)));
    d = min(d, sdSeg(q, vec2(-ax, -ay), vec2(ax * 0.18, -ay)));
    d = min(d, sdSeg(q, vec2(ax * 0.18, ay), vec2(ax, ay * 0.46)));
    d = min(d, sdSeg(q, vec2(ax, ay * 0.46), vec2(ax, -ay * 0.46)));
    d = min(d, sdSeg(q, vec2(ax, -ay * 0.46), vec2(ax * 0.18, -ay)));
  } else if (idx < 4.5) {
    float r = min(ax, ay) * 0.72;
    d = abs(sdRoundBox(q, vec2(max(ax - r, 0.02), max(ay - r, 0.02)), r));
  } else {
    d = min(d, sdSeg(q, vec2(-ax, ay), vec2(-ax * 0.55, -ay)));
    d = min(d, sdSeg(q, vec2(-ax * 0.55, -ay), vec2(0.0, -ay * 0.12)));
    d = min(d, sdSeg(q, vec2(0.0, -ay * 0.12), vec2(ax * 0.55, -ay)));
    d = min(d, sdSeg(q, vec2(ax * 0.55, -ay), vec2(ax, ay)));
  }
  return d - hw;
}
vec4 shape(vec2 uv) {
  vec2 w = uv * SIZE;
  float flatMode = max(p_solid, step(EDGE, 0.2));
  float pad = max(p_pad, 0.001);
  float wallX = max(SIZE.x - pad, 0.01);
  float wallY = max(SIZE.y - pad, 0.01);
  float letterH = max(p_letter, 0.05);
  float cell = max(p_cell, 0.05);
  float period = 6.0 * cell;
  float qx = w.x + wallX - p_shift;
  qx = qx - period * floor(qx / period);
  float idxF = floor(qx / cell);
  float idx = idxF - 6.0 * floor(idxF / 6.0);
  float cx = qx - (idx + 0.5) * cell;
  float cy = w.y - p_baseY;
  cx = cx - p_slant * cy;
  vec2 g = vec2(cx, cy) / letterH;
  float hw = p_weight / (2.0 * letterH);
  float ax = max(0.32 - hw, 0.04);
  float ay = max(0.48 - hw, 0.04);
  float du = wallLetter(idx, g, hw, ax, ay) * letterH - p_dilate * letterH;
  float pix = fwidth(du) * 0.75 + 0.0005;
  float sw = max(pix, p_soft * 0.05 * letterH);
  float covS = 1.0 - smoothstep(-sw, sw, du);
  float softMask = (1.0 - smoothstep(wallX - 0.04, wallX, abs(w.x))) * (1.0 - smoothstep(wallY - 0.04, wallY, abs(w.y)));
  float hardMask = step(abs(w.x), wallX) * step(abs(w.y), wallY);
  float inWall = mix(softMask, hardMask, flatMode);
  float cov = mix(covS, step(du, 0.0), flatMode) * inWall;
  float grain = vnoise(w * 8.0 + vec2(p_seed, 2.3)) * 0.55 + vnoise(w * 21.0) * 0.45;
  float inner = smoothstep(-0.07 * letterH, 0.07 * letterH, du);
  vec3 col = mix(c0, c1, inner * 0.3 * (1.0 - flatMode));
  col = mix(col, c2, 0.16 * (1.0 - flatMode) * smoothstep(0.55, 0.95, grain));
  col *= 0.82 + 0.14 * (grain - 0.5);
  return vec4(col, cov);
}`,
});

/** Lamplight spilling on the floor in front of the wall foot and the wall's contact shadow band. */
export const wallFloorSpill = defineShape({
  name: 'wall-floor-spill',
  about: 'A soft pool of lamp spill on the floor before a wall foot with a contact shadow band under it.',
  params: { soft: 0.5, solid: 0, seed: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 w = uv * SIZE;
  float hx = max(SIZE.x, 0.01);
  float hz = max(SIZE.y, 0.01);
  float nx = w.x / hx;
  float fz = -w.y / hz;
  float flatMode = max(p_solid, step(EDGE, 0.2));
  vec2 p = vec2(nx * 3.0, fz * 3.0) + vec2(p_seed * 0.71, p_seed * 1.93);
  float n = vnoise(p * 2.7) * 0.6 + vnoise(p * 6.1) * 0.4;
  vec2 c = vec2(nx * 0.92, (fz - 0.14) * 1.06);
  float r = length(c) + (n - 0.5) * 0.10 * p_soft;
  float poolS = 1.0 - smoothstep(0.22, 1.0, r);
  float poolF = step(r, 0.90);
  float pool = mix(poolS, poolF, flatMode);
  float bandD = abs(fz - 0.10) - 0.16 - 0.04 * (1.0 - abs(nx));
  float bandS = 1.0 - smoothstep(-0.08, 0.16 + 0.18 * p_soft, bandD);
  float bandF = step(bandD, 0.0);
  float band = mix(bandS, bandF, flatMode) * (1.0 - smoothstep(0.86, 1.0, abs(nx)));
  float edgeMask = (1.0 - smoothstep(0.94, 1.0, abs(uv.x))) * (1.0 - smoothstep(0.90, 1.0, abs(uv.y)));
  vec3 col = mix(c0, c1, pool * pool * 0.85);
  col = mix(col, c2, clamp(band * 0.9, 0.0, 1.0));
  col *= 0.92 + 0.15 * (n - 0.5);
  return vec4(col, mix(clamp(max(pool, band) * edgeMask, 0.0, 1.0), max(pool, band) * edgeMask, flatMode));
}`,
});
