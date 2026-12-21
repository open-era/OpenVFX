import { defineShape } from '../core/index.ts';

// Dew beads that rest on a letter's strokes and flash a four-point star gleam. The effect places each bead on a
// lit cell of the letter, so the quad is in the same letter-cell coordinates the effect lays its text out in.
// A bead is packed into three numbers: q = x,y in hundredths of a cell, r its radius in cells, f its phase.
export const dewBeads = defineShape({
  name: 'dew-beads',
  about: 'Up to four glistening dew beads with twinkling four-point star gleams, placed by the effect on letter strokes. c0 bead body, c1 shade, c2 highlight and star.',
  params: {
    q0: 0, r0: 0, f0: 0, q1: 0, r1: 0, f1: 0, q2: 0, r2: 0, f2: 0, q3: 0, r3: 0, f3: 0,
    glint: 0.9, cycles: 2,
  },
  glsl: `vec4 mergeBead(vec4 a, vec4 b) {
  return vec4(mix(a.rgb, b.rgb, b.a), max(a.a, b.a));
}
vec4 beadAt(vec2 q, float pk, float br, float f) {
  if (pk < 1.0 || br <= 0.0) return vec4(0.0);
  float ix = floor(pk / 2048.0);
  float iy = pk - ix * 2048.0;
  vec2 c = vec2(ix, iy) * 0.01 - 10.0;
  vec2 d = q - c;
  float db = length(d) - br;
  float duv = db / 4.8;
  float body = fillw(duv, 0.16);
  float k = max(1.0, floor(p_cycles + 0.5));
  float tw = pow(0.5 + 0.5 * cos(6.2831853 * (U * k + f)), 4.0);
  float L = br * (0.65 + 1.35 * p_glint * (0.35 + 0.65 * tw));
  float lx = min(L, max(0.0, 3.74 - abs(c.x)));
  float ly = min(L, max(0.0, 4.74 - abs(c.y)));
  float sx = 1.0 - abs(d.x) / max(lx, 1e-3) - abs(d.y) / max(br * 0.62, 1e-3);
  float sy = 1.0 - abs(d.y) / max(ly, 1e-3) - abs(d.x) / max(br * 0.62, 1e-3);
  float star = smoothstep(0.0, 0.80, max(sx, sy)) * smoothstep(0.04, 0.35, tw);
  vec2 dn = d / max(br, 1e-3);
  float lit = clamp(0.5 + 0.5 * (-dn.x * 0.7 + dn.y * 0.7), 0.0, 1.0);
  vec3 shade = mix(c1, c0, smoothstep(0.12, 0.88, lit));
  float spec = 1.0 - smoothstep(0.0, 0.40, length(dn - vec2(-0.30, 0.32)));
  float rim = (1.0 - smoothstep(0.0, 0.34, abs(db + br * 0.18))) * smoothstep(0.2, 0.85, lit);
  shade = mix(shade, c2, clamp(spec * 0.92 + rim * 0.45, 0.0, 1.0));
  float sa = star * 0.92;
  vec3 col = mix(shade, c2, sa);
  return vec4(col, max(body, sa));
}
vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(3.8, 4.8);
  vec4 a = beadAt(q, p_q0, p_r0, p_f0);
  a = mergeBead(a, beadAt(q, p_q1, p_r1, p_f1));
  a = mergeBead(a, beadAt(q, p_q2, p_r2, p_f2));
  a = mergeBead(a, beadAt(q, p_q3, p_r3, p_f3));
  return a;
}`,
});

// The wet letter itself: one 5 by 7 bitmap glyph built from its lit cells as a soft merged silhouette, shaded with a
// damp gradient, a bright upper-left rim and a slow moving sheen. No ink outline, so the body is pure role colour.
export const dewLetters = defineShape({
  name: 'dew-letters',
  about: 'One wet rounded letter from a 5 by 7 cell mask: primary upper body, secondary lower body and shade, accent rim and moving sheen.',
  params: { r0: 0, r1: 0, r2: 0, r3: 0, r4: 0, r5: 0, r6: 0 },
  glsl: `float sminp(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
float sdBox(vec2 p, vec2 b) {
  vec2 d = abs(p) - b;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}
float cbit(float mask, float col) {
  return mod(floor(mask / exp2(col)), 2.0);
}
float cell(float g, vec2 q, vec2 c, float on) {
  if (on < 0.5) return g;
  return sminp(g, sdBox(q - c, vec2(0.46)), 0.32);
}
float glyphD(vec2 q) {
  float g = 100.0;
  g = cell(g, q, vec2(-2.0, 3.0), cbit(p_r0, 0.0));
  g = cell(g, q, vec2(-1.0, 3.0), cbit(p_r0, 1.0));
  g = cell(g, q, vec2(0.0, 3.0), cbit(p_r0, 2.0));
  g = cell(g, q, vec2(1.0, 3.0), cbit(p_r0, 3.0));
  g = cell(g, q, vec2(2.0, 3.0), cbit(p_r0, 4.0));
  g = cell(g, q, vec2(-2.0, 2.0), cbit(p_r1, 0.0));
  g = cell(g, q, vec2(-1.0, 2.0), cbit(p_r1, 1.0));
  g = cell(g, q, vec2(0.0, 2.0), cbit(p_r1, 2.0));
  g = cell(g, q, vec2(1.0, 2.0), cbit(p_r1, 3.0));
  g = cell(g, q, vec2(2.0, 2.0), cbit(p_r1, 4.0));
  g = cell(g, q, vec2(-2.0, 1.0), cbit(p_r2, 0.0));
  g = cell(g, q, vec2(-1.0, 1.0), cbit(p_r2, 1.0));
  g = cell(g, q, vec2(0.0, 1.0), cbit(p_r2, 2.0));
  g = cell(g, q, vec2(1.0, 1.0), cbit(p_r2, 3.0));
  g = cell(g, q, vec2(2.0, 1.0), cbit(p_r2, 4.0));
  g = cell(g, q, vec2(-2.0, 0.0), cbit(p_r3, 0.0));
  g = cell(g, q, vec2(-1.0, 0.0), cbit(p_r3, 1.0));
  g = cell(g, q, vec2(0.0, 0.0), cbit(p_r3, 2.0));
  g = cell(g, q, vec2(1.0, 0.0), cbit(p_r3, 3.0));
  g = cell(g, q, vec2(2.0, 0.0), cbit(p_r3, 4.0));
  g = cell(g, q, vec2(-2.0, -1.0), cbit(p_r4, 0.0));
  g = cell(g, q, vec2(-1.0, -1.0), cbit(p_r4, 1.0));
  g = cell(g, q, vec2(0.0, -1.0), cbit(p_r4, 2.0));
  g = cell(g, q, vec2(1.0, -1.0), cbit(p_r4, 3.0));
  g = cell(g, q, vec2(2.0, -1.0), cbit(p_r4, 4.0));
  g = cell(g, q, vec2(-2.0, -2.0), cbit(p_r5, 0.0));
  g = cell(g, q, vec2(-1.0, -2.0), cbit(p_r5, 1.0));
  g = cell(g, q, vec2(0.0, -2.0), cbit(p_r5, 2.0));
  g = cell(g, q, vec2(1.0, -2.0), cbit(p_r5, 3.0));
  g = cell(g, q, vec2(2.0, -2.0), cbit(p_r5, 4.0));
  g = cell(g, q, vec2(-2.0, -3.0), cbit(p_r6, 0.0));
  g = cell(g, q, vec2(-1.0, -3.0), cbit(p_r6, 1.0));
  g = cell(g, q, vec2(0.0, -3.0), cbit(p_r6, 2.0));
  g = cell(g, q, vec2(1.0, -3.0), cbit(p_r6, 3.0));
  g = cell(g, q, vec2(2.0, -3.0), cbit(p_r6, 4.0));
  return g;
}
vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(3.8, 4.8);
  float g = glyphD(q);
  float a = fillw(g / 4.8, 0.10);
  float depth = clamp(-g, 0.0, 3.2);
  float gy = q.y + 0.45 * (vnoise(q * 1.2 + vec2(SEED * 7.0, -U * 0.6)) - 0.5);
  vec3 body = mix(c1, c0, smoothstep(-3.2, 3.2, gy));
  body *= 0.86 + 0.24 * vnoise(q * vec2(1.5, 0.8) + vec2(SEED * 5.0, U * 0.5));
  float gx = glyphD(q + vec2(0.10, 0.0)) - glyphD(q - vec2(0.10, 0.0));
  float gyv = glyphD(q + vec2(0.0, 0.10)) - glyphD(q - vec2(0.0, 0.10));
  vec2 n = normalize(vec2(gx, gyv) + vec2(1e-4, 1e-4));
  float light = clamp(0.5 + 0.5 * dot(n, normalize(vec2(-0.55, 0.83))), 0.0, 1.0);
  float rim = (1.0 - smoothstep(0.0, 0.26, depth)) * smoothstep(0.30, 0.92, light);
  body = mix(body, c1, (1.0 - smoothstep(0.0, 0.45, depth)) * 0.35 * (1.0 - light));
  float band = smoothstep(0.50, 0.92, vnoise(vec2(q.x * 0.8 + q.y * 0.3 - U * 0.7, q.y * 0.35 + SEED * 4.0)));
  float sheen = band * smoothstep(0.0, 0.5, depth) * 0.26;
  vec3 col = mix(body, c2, clamp(rim * 0.80 + sheen, 0.0, 1.0));
  return vec4(col, a);
}`,
});
