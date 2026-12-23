// Shapes for ambient.medicine: a sheet of film that darkens in from its edges, and the ribs that appear on it.
import { defineShape } from '../core/define.ts';

/**
 * A rounded film sheet. `dark` is how far the darkening has crept in from the edges (0 none, 1.2 all the way to the
 * middle); `tone` settles the two lung fields darker and the middle of the chest lighter. halfW, halfH and round are
 * fractions of the quad's half-size. c0 is the deep tone, c1 the pale one, c2 the border line near the edge. The sheet
 * is solid, with a faint grain, so it reads the same in every theme.
 */
export const filmSheet = defineShape({
  name: 'film-sheet',
  about: 'A film sheet that darkens from its edges inward: c0 deep tone, c1 pale tone, c2 the border line.',
  params: { halfW: 0.6, halfH: 0.8, round: 0.05, dark: 0, tone: 0, contrast: 0.8, border: 0.02, grain: 0.04 },
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float rr = min(p_round, min(p_halfW, p_halfH));
  vec2 b = vec2(p_halfW, p_halfH) - rr;
  vec2 e = abs(uv) - b;
  float s = length(max(e, 0.0)) + min(max(e.x, e.y), 0.0) - rr;
  // How deep inside the sheet this point is, 0 at the edge and 1 in the middle.
  float depth = clamp(-s / max(min(p_halfW, p_halfH), 0.01), 0.0, 1.0);
  float front = p_dark * 1.2;
  float darkness = smoothstep(0.0, 0.3, front - depth);
  vec2 f = uv / vec2(p_halfW, p_halfH);
  vec2 lung = vec2(abs(f.x) - 0.42, (f.y - 0.1) * 0.75) / vec2(0.32, 0.4);
  float lungs = 1.0 - smoothstep(0.55, 1.0, length(lung));
  float centre = (1.0 - smoothstep(0.0, 0.22, abs(f.x))) * smoothstep(-0.55, 0.0, f.y) * (1.0 - smoothstep(0.35, 0.8, f.y));
  float g = hash21(floor(uv * 90.0) + SEED * 7.0) - 0.5;
  vec3 col = mix(c1, c0, darkness * 0.7 * p_contrast);
  col = mix(col, c2, lungs * (0.35 + 0.5 * p_tone) * p_contrast * darkness);
  col = mix(col, c1, centre * p_tone * 0.35 * darkness);
  col += g * p_grain * darkness;
  float bw = max(p_border, 0.75 * px);
  float edgeLine = stroke(abs(s + 0.04) - bw * 0.5, bw) * smoothstep(0.0, 0.5, p_dark);
  col = mix(col, c2, edgeLine);
  return vec4(inked(col, s), fill(s));
}`,
});

/**
 * The bones on a chest film: ribs that arc out from a column of vertebrae and sag toward the outside, with a pair of
 * collarbones above. Everything is a fraction of the quad's half-size. `reveal` runs 0..1: the ribs come in from the
 * top down, each growing out from the spine and thickening, so the outline appears slowly. c0 is the line, c1 its
 * soft edge. A line is never thinner than a pixel and a half once it has started to appear.
 */
export const ribCage = defineShape({
  name: 'rib-cage',
  about: 'Ribs, vertebrae and collarbones that grow in from the spine, top ribs first: c0 line, c1 its soft edge.',
  params: { count: 7, top: 0.35, gap: 0.12, reach: 0.5, slope: 0.35, curve: 0.5, width: 0.02, reveal: 0, fade: 1 },
  glsl: `float segDist(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
  return length(pa - ba * h);
}
vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  vec2 q = vec2(abs(uv.x), uv.y);
  float n = max(p_count, 1.0);
  float x = q.x;
  float v = q.y + p_slope * x + p_curve * x * x;
  float kf = (p_top - v) / max(p_gap, 0.01);
  float k = clamp(floor(kf + 0.5), 0.0, n - 1.0);
  float shrink = 1.0 / sqrt(1.0 + pow(abs(p_slope + 2.0 * p_curve * x), 2.0));
  float dLine = abs(v - (p_top - k * p_gap)) * shrink;
  // Each rib: reveal comes in from the top down, and the rib grows out from the spine as it does.
  float r = clamp(p_reveal * 1.7 - (k / n) * 0.7, 0.0, 1.0);
  float span = p_reach * (0.65 + 0.35 * sin(3.14159 * (k + 0.5) / n)) * r;
  float dEnd = x - span;
  float dIn = 0.07 - x;
  float w = max(p_width * 0.5 * (1.0 - 0.55 * x / max(span, 0.05)) * p_fade, 0.0);
  float live = step(0.0005, p_width * p_fade);
  w = max(w, 0.75 * px);
  float dRib = max(dLine, max(dEnd, dIn)) - w;
  dRib = mix(1.0, dRib, step(0.001, r));
  // Collarbones: from the top of the spine out and slightly up.
  float dClav = segDist(q, vec2(0.07, p_top + p_gap * 0.9), vec2(p_reach * 0.8, p_top + p_gap * 1.5)) - w;
  float rc = clamp(p_reveal * 3.0, 0.0, 1.0);
  dClav = mix(1.0, dClav, step(0.001, rc));
  // Vertebrae: a column of small rounded blocks down the middle.
  float period = p_gap * 0.95;
  float bottom = p_top - (n - 1.0) * p_gap - p_gap * 0.5;
  float lv = mod(uv.y - bottom, period) - period * 0.5;
  vec2 vb = abs(vec2(uv.x, lv)) - vec2(0.03, period * 0.3);
  float dSp = length(max(vb, 0.0)) + min(max(vb.x, vb.y), 0.0) - 0.012;
  float inSpine = step(bottom, uv.y) * step(uv.y, p_top + p_gap * 0.5);
  float rs = clamp(p_reveal * 2.0, 0.0, 1.0);
  dSp = mix(1.0, dSp, inSpine * step(0.001, rs));
  float d = min(min(dRib, dClav), dSp);
  float line = max(fill(d), EDGE * 0.35 * halo(max(d, 0.0), 0.03 + w)) * live;
  vec3 col = mix(c0, c1, smoothstep(-w, w * 0.3 + 0.002, d));
  return vec4(col, line);
}`,
});
