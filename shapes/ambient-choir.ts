// A choir standing in rows on risers, every singer a robe that sways, drawn in four modes of one shape so the layers
// agree on where every robe is at every moment:
//   mode 0  the robes: a bell of cloth per singer, rows alternating c0 and c1;
//   mode 1  the risers: the steps the rows stand on, c0 the face, c1 its lit top edge;
//   mode 2  the hems: a band of trim round the bottom of every robe, c2;
//   mode 3  the heads: a round head above each robe, c0.
// A singer's shoulders sway by `amp`; the hem swings the same way a fraction `lag` of a turn later, so the cloth
// trails behind the body; each row sways `wave` of a turn after the one in front of it, so a ripple runs back through
// the rows. The sway repeats `sways` times in a layer's period, read from U, so a whole number closes the loop.
// Sizes are in half-widths of the quad (the quad is wide and low, so the y axis uses the same unit).
import { defineShape } from '../core/define.ts';

export const choirRows = defineShape({
  name: 'choir-rows',
  about:
    'Rows of swaying robed singers on risers. mode 0 draws the robes (c0 and c1 on alternate rows), mode 1 the risers ' +
    '(c0 face, c1 top edge), mode 2 the hem trim (c2), mode 3 the heads (c0). Sizes are in half-widths of the quad; sways is a whole number per period.',
  params: {
    mode: 0,
    rows: 4,
    cols: 6,
    gap: 0.2,
    rowh: 0.12,
    robeh: 0.26,
    amp: 0.06,
    lag: 0.18,
    wave: 0.1,
    sways: 2,
    stagger: 0.5,
    trim: 0.2,
    head: 0.04,
    base: 0,
    life: 1,
    /** First and last row (0 is the back row) this layer draws, as first * 8 + last; the default draws every row. */
    band: 4,
  },
  thin: '',
  glsl: `const float TAUV = 6.2831853;
float h2(float a, float b, float s) { return hash21(vec2(a * 3.17 + b * 1.31 + s * 0.57, fract(PLAY * 7.13) * 23.0 + s * 5.0)); }
float rowTop(float fi, float rows) { return (rows - 1.0) * 0.5 * p_rowh - fi * p_rowh + p_base; }
vec4 risers(vec2 q) {
  float rows = floor(p_rows + 0.5);
  float cols = floor(p_cols + 0.5);
  vec3 col = c0;
  float al = 0.0;
  float xw = (0.5 * cols + 0.25 + 0.25 * p_stagger) * p_gap * p_life;
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    if (fi < rows && fi > floor(p_band / 8.0 + 0.001) - 0.5 && fi < mod(p_band, 8.0) + 0.5) {
      float yb = rowTop(fi, rows);
      float depth = 1.0 - 0.3 * (1.0 - fi / max(rows - 1.0, 1.0));
      float dx = abs(q.x) - xw;
      float dy = max(q.y - yb, yb - p_rowh * p_life - q.y);
      float d = max(dx, dy);
      float a = fillw(d, 0.05);
      float lit = fillw(max(d, q.y - yb + p_rowh * 0.22), 0.04);
      vec3 face = c0 * depth * 0.6;
      col = mix(col, mix(face, c1, step(0.5, lit)), a);
      al = al + a * (1.0 - al);
    }
  }
  return vec4(col, al);
}
vec4 choir(vec2 q) {
  float rows = floor(p_rows + 0.5);
  float cols = floor(p_cols + 0.5);
  float mode = p_mode;
  vec3 col = c0;
  float al = 0.0;
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    if (fi < rows && fi > floor(p_band / 8.0 + 0.001) - 0.5 && fi < mod(p_band, 8.0) + 0.5) {
      float yb = rowTop(fi, rows);
      float xo = (mod(fi, 2.0) - 0.5) * 0.5 * p_gap * p_stagger;
      float cc = floor((q.x - xo) / p_gap + 0.5 * cols);
      float turn = p_sways * U - p_wave * fi;
      float depth = 1.0 - 0.25 * (1.0 - fi / max(rows - 1.0, 1.0));
      for (int k = 0; k < 3; k++) {
        float c = cc - 1.0 + float(k);
        if (c >= 0.0 && c < cols) {
          float xc0 = (c + 0.5 - 0.5 * cols) * p_gap + xo;
          float j = h2(fi, c, 1.0);
          float h = p_robeh * (0.93 + 0.14 * j) * p_life;
          float ph = TAUV * (turn + 0.05 * j);
          float xs = p_amp * 0.45 * sin(ph);
          float xh = p_amp * sin(ph - TAUV * p_lag);
          float ty = (q.y - yb) / max(h, 0.0001);
          float t = clamp(ty, 0.0, 1.0);
          float hw = 0.44 * p_gap * p_life;
          float w = mix(hw, hw * 0.5, pow(t, 0.7));
          float xcn = xc0 + mix(xh, xs, smoothstep(0.0, 1.0, t));
          vec2 dd = vec2(abs(q.x - xcn) - w, max(-ty, ty - 1.0) * h);
          float db = length(max(dd, 0.0)) + min(max(dd.x, dd.y), 0.0);
          float ab = fillw(db, 0.05);
          vec2 hc = vec2(xc0 + xs, yb + h + p_head * 0.8 * p_life);
          float ah = fillw(length(q - hc) - p_head * p_life, 0.04);
          if (mode < 0.5) {
            vec3 rc = mix(c0, c1, mod(fi, 2.0)) * (depth * (0.85 + 0.15 * t));
            col = mix(col, rc, ab);
            al = al + ab * (1.0 - al);
          } else if (mode < 2.5) {
            al = al * (1.0 - max(ab, ah));
            float at = fillw(max(db, (ty - p_trim) * h), 0.04) * ab;
            al = al + at * (1.0 - al);
            col = c2;
          } else {
            al = al * (1.0 - ab);
            al = al + ah * (1.0 - al);
            col = c0;
          }
        }
      }
    }
  }
  return vec4(col, al);
}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x, uv.y * SIZE.y / SIZE.x);
  if (p_mode > 0.5 && p_mode < 1.5) return risers(q);
  return choir(q);
}`,
});
