import { defineShape } from '../core/define.ts';

/**
 * A wooden pallet of parallel deck slats in three-quarter view, bowing over crushed support blocks, with the
 * middle slat snapped open and its neighbours hairline-cracked.
 */
export const palletDeck = defineShape({
  name: 'buckling-pallet',
  about: 'A wooden pallet of bowing slats over crushed blocks, its middle slat snapped open with jagged ends.',
  params: { bow: 0.27, crack: 0, rows: 5, breakX: 0.06 },
  glsl: `float psBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec3 psWood(vec2 st, float id) {
  float g1 = vnoise(vec2(st.x * 3.6 + id * 3.7 + PLAY * 17.0, st.y * 15.0 + id * 5.1));
  float g2 = vnoise(vec2(st.x * 8.0 + id * 1.9 + PLAY * 7.0, st.y * 42.0 + id * 2.3));
  float g = 0.62 * g1 + 0.38 * g2;
  float streak = 0.5 + 0.5 * sin(st.y * 24.0 + sin(st.x * 4.2 + id * 2.3 + PLAY * 8.0) * 1.9);
  float shade = clamp(0.02 + 0.40 * g + 0.18 * streak + 0.46 * (0.5 - st.y), 0.0, 1.0);
  vec3 col = mix(c0, c1, shade);
  col = mix(col, c2, 0.55 * smoothstep(0.26, 0.46, st.y) * (0.55 + 0.45 * g));
  col *= mix(1.0, 0.66, (1.0 - smoothstep(-0.46, -0.20, st.y)));
  col *= 0.93 + 0.12 * fract(id * 0.6180339 + PLAY);
  return col;
}
vec4 shape(vec2 uv) {
  int n = int(clamp(floor(p_rows + 0.5), 3.0, 7.0));
  int midK = 0;
  float bow = p_bow;
  vec3 acc = vec3(0.0);
  float aa = 0.0;

  // Soft floor shadow under the pallet footprint.
  vec2 sp = (uv - vec2(0.0, -0.652)) / vec2(0.97, 0.075);
  float dS = (length(sp) - 1.0) * 0.09;
  float aS = fillw(dS, 0.7);
  vec3 cS = mix(c1, c0, 0.12) * 0.46;
  acc = cS * aS;
  aa = aS;

  // Straight bottom deck board.
  {
    float d = psBox(uv - vec2(0.0, -0.612), vec2(0.915, 0.048), 0.014);
    vec3 col = psWood(vec2(uv.x * 0.6, (uv.y + 0.612) / 0.096), 0.42) * 0.82;
    col = inked(col, d);
    float a = fillw(d, 0.4);
    acc = acc * (1.0 - a) + col * a;
    aa = aa * (1.0 - a) + a;
  }

  // Rigid end blocks supporting the deck, with nail heads.
  for (int i = 0; i < 2; i++) {
    float sx = i == 0 ? -0.80 : 0.80;
    vec2 p = uv - vec2(sx, -0.4225);
    float d = psBox(p, vec2(0.078, 0.1775), 0.012);
    float gv = vnoise(vec2(p.x * 36.0, p.y * 7.0 + PLAY * 13.0 + sx * 5.0));
    vec3 col = mix(c1, c0, 0.36 + 0.34 * gv);
    col = mix(col, c2, 0.42 * smoothstep(0.09, 0.17, p.y));
    col *= mix(0.70, 1.0, smoothstep(-0.17, -0.09, p.y));
    col = mix(col, c1 * 0.35, fillw(length(p - vec2(0.0, 0.10)) - 0.016, 0.06));
    col = inked(col, d);
    float a = fillw(d, 0.36);
    acc = acc * (1.0 - a) + col * a;
    aa = aa * (1.0 - a) + a;
  }

  // Centre support block: crushed down by the bow and splitting in two as it buckles.
  {
    float top = -0.17 - bow * 0.78 - 0.075;
    float bot = -0.56;
    float cy = 0.5 * (top + bot);
    float hh = max(0.02, 0.5 * (top - bot));
    float split = 0.11 * p_crack;
    float ang = 0.34 * p_crack;
    for (int i = 0; i < 2; i++) {
      float sgn = i == 0 ? -1.0 : 1.0;
      vec2 cP = vec2(sgn * (0.064 + split * 0.5), cy);
      vec2 p = rot2(sgn * ang) * (uv - cP);
      float d = psBox(p, vec2(0.064, hh), 0.01);
      float gv = vnoise(vec2(p.x * 42.0 + sgn * 7.0, p.y * 8.0 + PLAY * 17.0));
      vec3 col = mix(c1, c0, 0.28 + 0.4 * gv);
      col = mix(col, c2, 0.45 * smoothstep(hh - 0.03, hh - 0.004, p.y));
      col *= mix(0.68, 1.0, smoothstep(-hh, -hh + 0.06, p.y));
      col = inked(col, d);
      float a = fillw(d, 0.32);
      acc = acc * (1.0 - a) + col * a;
      aa = aa * (1.0 - a) + a;
    }
  }

  // Top deck slats, drawn from the back row forward so nearer slats overlap farther ones.
  for (int j = 0; j < 7; j++) {
    if (j < n) {
      int k = n - 1 - j;
      float kf = float(k);
      float t = kf / max(1.0, float(n - 1));
      float baseY = -0.17 + 0.515 * t;
      float th = mix(0.150, 0.100, t);
      float span = mix(0.95, 0.87, t);
      float w = 0.78 + 0.22 * sin(3.14159265 * t);
      bool isMid = (k == midK);
      float xs = uv.x;
      float drop = 0.0;
      if (isMid) {
        float side = sign(p_breakX - uv.x);
        xs = uv.x + side * 0.065 * p_crack;
        float rel = clamp(abs(uv.x - p_breakX) / span, 0.0, 1.0);
        drop = 0.095 * p_crack * (1.0 - rel);
      }
      float xr = clamp(xs / span, -1.0, 1.0);
      float yc = baseY - bow * w * (1.0 - xr * xr) - drop;
      float py = uv.y - yc;
      float d = psBox(vec2(xs, py), vec2(span - 0.012, th * 0.5 - 0.012), 0.012);
      if (isMid && p_crack > 0.001) {
        float jag = 0.030 + 0.046 * (0.5 + 0.5 * sin(py * 78.0 + PLAY * 11.0));
        d = max(d, p_crack * jag - abs(uv.x - p_breakX));
      }
      vec3 col = psWood(vec2(xs / span, py / th), kf * 0.37);
      // Two nail heads where each slat crosses the stringers.
      for (int m = 0; m < 2; m++) {
        float nx = m == 0 ? -0.80 : 0.80;
        float nd = length(vec2(uv.x - nx, py + 0.006)) - 0.015;
        col = mix(col, c1 * 0.34, fillw(nd, 0.06));
      }
      if (isMid && p_crack > 0.001) {
        float near = 1.0 - smoothstep(0.0, 0.07, abs(uv.x - p_breakX) - p_crack * 0.026);
        col = mix(col, c2, 0.62 * near * p_crack);
      }
      if (!isMid && p_crack > 0.001 && abs(kf - float(midK)) > 0.5 && abs(kf - float(midK)) < 2.5) {
        float cx = p_breakX + 0.055 * (kf - float(midK)) + 0.026 * sin(py * 46.0 + kf * 2.0);
        float hair = 1.0 - smoothstep(0.0, 0.012, abs(uv.x - cx));
        col = mix(col, mix(c1, c0, 0.1) * 0.34, hair * smoothstep(0.08, 0.55, p_crack));
      }
      col = inked(col, d);
      float a = fillw(d, 0.30);
      acc = acc * (1.0 - a) + col * a;
      aa = aa * (1.0 - a) + a;
    }
  }
  if (aa < 0.002) return vec4(0.0);
  return vec4(acc / aa, aa);
}`,
});

/**
 * A heap of scrap metal resting on a pallet: a leaning corrugated sheet, bent plates, a cogwheel, a pipe, a bent rod
 * and loose nuts, with the topmost plate sliding off the right side as the pallet gives way.
 */
export const scrapHeap = defineShape({
  name: 'scrap-heap',
  about: 'A heap of scrap metal: corrugated sheet, bent plates, cogwheel, pipe and rod, with a loose plate sliding off.',
  params: { dip: 0.2, slip: 0, tilt: 0, scale: 1 },
  glsl: `float psBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
float psSeg(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - r;
}
vec4 shape(vec2 uv) {
  float sc = max(0.2, p_scale);
  float xr = clamp(uv.x / 0.9, -1.0, 1.0);
  float y0 = 0.08 - p_dip * (1.0 - xr * xr);
  vec2 q = rot2(-p_tilt) * vec2(uv.x, uv.y - y0) / sc;
  vec3 acc = vec3(0.0);
  float aa = 0.0;

  // Leaning corrugated sheet at the back left.
  {
    vec2 c = vec2(-0.20, 0.50);
    vec2 a = rot2(0.30) * (q - c);
    float d = psBox(a, vec2(0.34, 0.22), 0.012);
    float du = d * sc;
    float rib = 0.5 + 0.5 * sin(a.y * 58.0 + a.x * 3.0);
    vec3 col = mix(c2, c1, clamp(0.20 + 0.50 * (0.5 - a.y / 0.44) + 0.16 * rib, 0.0, 1.0));
    col = mix(col, c1 * 0.58, 0.45 * (1.0 - smoothstep(0.0, 0.35, rib)));
    col = mix(col, c0, 0.36 * smoothstep(0.66, 0.94, rib));
    col *= mix(0.74, 1.0, smoothstep(-0.22, -0.10, a.y));
    col = inked(col, du);
    float al = fillw(du, 0.45);
    acc = acc * (1.0 - al) + col * al;
    aa = aa * (1.0 - al) + al;
  }

  // Bent plate leaning upper right, with one corner cut away.
  {
    vec2 c = vec2(0.27, 0.40);
    vec2 a = rot2(0.44) * (q - c);
    float d = psBox(a, vec2(0.30, 0.17), 0.01);
    d = max(d, dot(a, vec2(0.74, -0.67)) - 0.19);
    float du = d * sc;
    vec3 col = mix(c2, c1, clamp(0.14 + 0.46 * (a.x / 0.60 + 0.5) + 0.18 * (a.y / 0.34 + 0.5), 0.0, 1.0));
    col = mix(col, c0, 0.5 * (1.0 - smoothstep(0.0, 0.022, abs(a.x + 0.06))));
    col *= mix(0.76, 1.0, smoothstep(-0.17, -0.08, a.y));
    col = inked(col, du);
    float al = fillw(du, 0.4);
    acc = acc * (1.0 - al) + col * al;
    aa = aa * (1.0 - al) + al;
  }

  // Lower left plate.
  {
    vec2 c = vec2(-0.40, 0.16);
    vec2 a = rot2(-0.56) * (q - c);
    float d = psBox(a, vec2(0.24, 0.15), 0.01);
    d = max(d, -(dot(a, vec2(0.8, 0.6)) + 0.16));
    float du = d * sc;
    vec3 col = mix(c1, c0, clamp(0.30 + 0.48 * (a.y / 0.30 + 0.5) + 0.14 * (a.x / 0.48), 0.0, 1.0));
    col = mix(col, c2, 0.5 * (1.0 - smoothstep(0.0, 0.045, -d)));
    col *= mix(0.74, 1.0, smoothstep(-0.15, -0.06, a.y));
    col = inked(col, du);
    float al = fillw(du, 0.4);
    acc = acc * (1.0 - al) + col * al;
    aa = aa * (1.0 - al) + al;
  }

  // Bent rod hooking out of the heap at the left.
  {
    float d = psSeg(q, vec2(-0.55, 0.26), vec2(-0.40, 0.62), 0.022);
    d = min(d, psSeg(q, vec2(-0.40, 0.62), vec2(-0.26, 0.70), 0.022));
    float du = d * sc;
    vec3 col = mix(c1, c2, clamp(0.42 + 0.48 * smoothstep(-0.56, -0.26, q.x), 0.0, 1.0));
    col = inked(col, du);
    float al = fillw(du, 0.28);
    acc = acc * (1.0 - al) + col * al;
    aa = aa * (1.0 - al) + al;
  }

  // Cogwheel at the front centre.
  {
    vec2 c = vec2(0.04, 0.27);
    vec2 a = q - c;
    float r = length(a);
    float ang = atan(a.y, a.x) + PLAY * 6.2831853;
    float teeth = 0.5 + 0.5 * cos(ang * 12.0);
    float outer = 0.155 + 0.045 * smoothstep(0.08, 0.30, teeth);
    float d = r - outer;
    float du = d * sc;
    vec3 col = mix(c0, c1, clamp(0.20 + 0.55 * (a.y / 0.40 + 0.5), 0.0, 1.0));
    col = mix(col, c2, 0.62 * smoothstep(outer - 0.036, outer - 0.006, r));
    col = mix(col, c1 * 0.52, 1.0 - smoothstep(0.008, 0.019, abs(r - 0.092)));
    col = mix(col, c1 * 0.40, fillw((r - 0.050) * sc, 0.1));
    col = inked(col, du);
    float al = fillw(du, 0.36);
    acc = acc * (1.0 - al) + col * al;
    aa = aa * (1.0 - al) + al;
  }

  // Short length of pipe protruding to the right with an open end.
  {
    vec2 pa = vec2(0.14, 0.11);
    vec2 pb = vec2(0.62, 0.24);
    float d = psSeg(q, pa, pb, 0.06);
    float du = d * sc;
    vec2 dirv = normalize(pb - pa);
    vec2 nrm = vec2(-dirv.y, dirv.x);
    float off = dot(q - pa, nrm) / 0.06;
    vec3 col = mix(c1, c2, clamp(0.35 + 0.55 * off, 0.0, 1.0));
    col = mix(col, c0, 0.7 * (1.0 - smoothstep(0.0, 0.26, abs(off - 0.42))));
    col *= mix(0.70, 1.0, smoothstep(-0.9, -0.25, off));
    col = mix(col, c1 * 0.36, fillw((length(q - pa) - 0.036) * sc, 0.1));
    col = inked(col, du);
    float al = fillw(du, 0.36);
    acc = acc * (1.0 - al) + col * al;
    aa = aa * (1.0 - al) + al;
  }

  // Loose nuts sitting on the slats.
  for (int i = 0; i < 2; i++) {
    vec2 c = i == 0 ? vec2(-0.17, 0.055) : vec2(0.36, 0.06);
    vec2 a = q - c;
    float r = length(a);
    float ang = atan(a.y, a.x) + float(i) * 1.3;
    float rr = 0.033 + 0.006 * cos(ang * 6.0);
    float d = r - rr;
    float du = d * sc;
    vec3 col = mix(c0, c2, 0.35 + 0.4 * (a.y / rr * 0.5 + 0.5));
    col = mix(col, c1 * 0.4, fillw((r - 0.013) * sc, 0.08));
    col = inked(col, du);
    float al = fillw(du, 0.2);
    acc = acc * (1.0 - al) + col * al;
    aa = aa * (1.0 - al) + al;
  }

  // The loose top plate: slides right and turns over the edge with p_slip.
  {
    vec2 c = vec2(0.10, 0.64) + vec2(0.34, -0.32) * p_slip;
    float ang = 0.15 + 1.0 * p_slip;
    vec2 a = rot2(-ang) * (q - c);
    float d = psBox(a, vec2(0.25, 0.12), 0.01);
    d = max(d, -(dot(a, vec2(0.70, -0.71)) + 0.125));
    float du = d * sc;
    vec3 col = mix(c2, c1, clamp(0.20 + 0.5 * (0.5 - a.y / 0.24), 0.0, 1.0));
    col = mix(col, c0, 0.55 * (1.0 - smoothstep(0.0, 0.032, -d)));
    col *= mix(0.76, 1.0, smoothstep(-0.12, -0.06, a.y));
    col = inked(col, du);
    float al = fillw(du, 0.36);
    acc = acc * (1.0 - al) + col * al;
    aa = aa * (1.0 - al) + al;
  }

  if (aa < 0.002) return vec4(0.0);
  return vec4(acc / aa, aa);
}`,
});
