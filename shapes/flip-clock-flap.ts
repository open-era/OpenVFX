import { defineShape } from '../core/define.ts';

/**
 * A split-flap clock tile. Two rounded leaves meet at a horizontal seam with a hinge pin at each end; a big
 * seven-segment digit sits on both halves, and a hinged leaf carrying the old digit's top swings down over the seam
 * to rest on the next digit's bottom. p_old and p_next are the digits (0..9), p_flip runs 0 (leaf flat up) to 1
 * (leaf landed), p_inset is the margin of the tile inside its quad. c0 the upper leaf, c1 the lower leaf and shade,
 * c2 the inner frame, hinge seam, pins and digit.
 */
export const flipClockFlap = defineShape({
  name: 'flip-clock-flap',
  about: 'A split-flap clock tile with a hinged centre seam whose upper leaf flips down to the next digit.',
  params: { old: 0, next: 1, flip: 0, inset: 0.04 },
  glsl: `
const int SEG_CODE[10] = int[10](63, 6, 91, 79, 102, 109, 125, 7, 127, 111);
float sdRound(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
float segDist(vec2 p, vec2 a, vec2 b, float ht) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h) - ht;
}
float digitDist(vec2 p, int dg) {
  int m = SEG_CODE[dg];
  float ht = 0.09;
  float d = 1.0;
  if ((m & 1) != 0) d = min(d, segDist(p, vec2(-0.25, 0.62), vec2(0.25, 0.62), ht));
  if ((m & 2) != 0) d = min(d, segDist(p, vec2(0.36, 0.48), vec2(0.36, 0.09), ht));
  if ((m & 4) != 0) d = min(d, segDist(p, vec2(0.36, -0.09), vec2(0.36, -0.48), ht));
  if ((m & 8) != 0) d = min(d, segDist(p, vec2(-0.25, -0.62), vec2(0.25, -0.62), ht));
  if ((m & 16) != 0) d = min(d, segDist(p, vec2(-0.36, -0.48), vec2(-0.36, -0.09), ht));
  if ((m & 32) != 0) d = min(d, segDist(p, vec2(-0.36, 0.09), vec2(-0.36, 0.48), ht));
  if ((m & 64) != 0) d = min(d, segDist(p, vec2(-0.25, 0.0), vec2(0.25, 0.0), ht));
  return d;
}
vec4 shape(vec2 uv) {
  vec2 S = SIZE;
  float big = max(S.x, S.y);
  vec2 pos = uv * S;
  vec2 hs = S * (1.0 - p_inset);
  float rr = 0.14 * S.x;
  float dTile = sdRound(pos, hs, rr);
  float cov = fillw(dTile / big, 0.3);

  int dOld = int(floor(clamp(p_old, 0.0, 9.0) + 0.5));
  int dNext = int(floor(clamp(p_next, 0.0, 9.0) + 0.5));
  float k = cos(3.14159265 * p_flip);

  // Pick which digit and which height the pixel shows: the falling leaf covers the top half first, then hangs on the
  // bottom half, so the old digit leaves from the outer edge and the new one arrives from the seam.
  float ys = pos.y;
  int shown = dOld;
  float dim = 0.0;
  float onLeaf = 0.0;
  bool top = pos.y > 0.0;
  if (top) {
    if (k > 0.002) {
      if (pos.y < hs.y * k) {
        ys = pos.y / k;
        shown = dOld;
        dim = 1.0 - k;
        onLeaf = 1.0;
      } else {
        shown = dNext;
      }
    } else {
      shown = dNext;
    }
  } else {
    if (k < -0.002) {
      float k2 = -k;
      if (-pos.y < hs.y * k2) {
        ys = pos.y / k2;
        shown = dNext;
        dim = 1.0 - k2;
        onLeaf = 1.0;
      } else {
        shown = dOld;
      }
    } else {
      shown = dOld;
    }
  }

  // Split-flap lighting: the upper leaf catches the light (c0), the lower leaf rests in shade (c1).
  vec3 col = top ? c0 : mix(c1, c0, 0.32);
  // Inner frame just inside the rounded edge.
  float bevel = stroke((dTile + 0.075 * hs.y) / big, 0.034);
  col = mix(col, c2, 0.92 * bevel * cov);
  // The turning leaf darkens toward the shade as it swings past edge-on.
  col = mix(col, c1, 0.62 * dim);
  // Free edge of the leaf catches a thin bright highlight.
  float edge = stroke((pos.y - hs.y * k) / big, 0.016);
  col = mix(col, c2, 0.62 * edge);

  // The digit, centred on its own half leaf.
  float hh = hs.y * 0.5;
  float cy = top ? hh : -hh;
  vec2 dp = vec2(pos.x * 1.3 / hh, (ys - cy) / hh);
  float dd = digitDist(dp, shown) * hh / big;
  vec3 digCol = mix(c2, c0, 0.12);
  digCol = mix(digCol, c1, 0.45 * dim);
  // Thin ink outline keeps the digit legible on every tile and backdrop.
  float digRing = stroke(dd, 0.034);
  col = mix(col, INK, 0.8 * digRing * cov);
  col = mix(col, digCol, fillw(dd, 0.07) * cov);

  // Seam groove across the middle, and a hinge pin at each end of it.
  float seam = stroke(pos.y / big, 0.036);
  col = mix(col, c2, 0.9 * seam * cov);
  vec2 pp = vec2(abs(pos.x) - hs.x * 0.86, pos.y);
  float pin = length(pp) - 0.095 * hs.y;
  col = mix(col, c1, fillw(pin / big, 0.08));
  col = mix(col, c2, fillw((pin + 0.038 * hs.y) / big, 0.05));

  return vec4(inked(col, dTile / big), cov);
}`,
});
