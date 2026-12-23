import { defineShape } from '../core/define.ts';

// A side view of a low heap of fallen pine needles. One quad holds both the body of the heap (pass 0) and the loose
// needles that stand up along the crown and flanks and lie at its foot (pass 1); both read the same breath.
export const pineNeedleMound = defineShape({
  name: 'pine-needle-mound',
  about: 'A rounded heap of layered pine needles that swells and settles with a slow breath.',
  params: {
    pass: 0, height: 0.7, breath: 0.2, fan: 12, needleLen: 2.6, lag: 1.5, inhale: 0.3, bristle: 0.55, shine: 0.55,
  },
  glsl: `float needleStroke(vec2 q, vec2 v, float w) {
  float tt = clamp(dot(q, v) / max(dot(v, v), 1e-4), 0.0, 1.0);
  return length(q - v * tt) - w * (1.0 - 0.9 * tt);
}
vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y;
  float baseY = -0.6;
  float halfW = 0.66;
  float cyc = 6.2831853 * U;
  float ph = cyc + p_inhale * (1.0 - cos(cyc));
  float xr = x / halfW;
  float xr2 = clamp(xr * xr, 0.0, 1.0);
  float rise = 0.5 - 0.5 * cos(ph - p_lag * xr2);
  float upC = 0.5 - 0.5 * cos(ph);
  float W = halfW * (1.0 + 0.05 * upC);
  float H = p_height + p_breath * rise * (1.0 - 0.3 * xr2);
  float Hc = max(H, 0.15);
  if (p_pass < 0.5) {
    vec2 e = vec2(x / W, (y - baseY) / Hc);
    float r = length(e);
    vec2 dirp = e / max(r, 1e-4);
    float topness = 0.55 + 0.75 * max(dirp.y, 0.0);
    float rough = topness * (0.038 * sin(dirp.x * 5.0 + dirp.y * 4.0 + PLAY * 31.0)
      + 0.022 * sin(dirp.x * 9.0 - dirp.y * 7.0 + 1.3 + PLAY * 60.0)
      + 0.012 * sin(dirp.x * 15.0 + dirp.y * 12.0 + 2.4));
    float dEll = (r - (1.0 + rough)) * min(W, Hc);
    float dBase = (baseY - 0.1 - 0.03 * sin(x * 9.0 + PLAY * 21.0)) - y;
    float hb = clamp(0.5 + 0.5 * (dBase - dEll) / 0.09, 0.0, 1.0);
    float dBody = mix(dEll, dBase, hb) + 0.09 * hb * (1.0 - hb);
    float hgt = clamp((y - baseY) / Hc, 0.0, 1.3);
    float light = clamp(0.5 - 0.36 * xr + 0.5 * (hgt - 0.35), 0.0, 1.0);
    float lv = EDGE > 0.2 ? light : floor(light * 4.0 + 0.5) * 0.25;
    float grain = vnoise(uv * 9.0 + vec2(PLAY * 17.0, 3.0));
    vec3 rgb = mix(c1 * 0.55, c0 * 0.34, clamp(0.12 + 0.55 * lv, 0.0, 1.0));
    rgb *= 0.9 + 0.16 * grain;
    float stepX = 1.55 / max(p_fan, 4.0);
    float baseCell = floor(x / stepX);
    for (int i = 0; i < 5; i++) {
      float row = float(i);
      float uR = 1.0 - (row + 0.5) / 5.0;
      float rowFrac = 0.14 + 0.84 * uR;
      for (int d = 0; d < 5; d++) {
        float cell = baseCell - float(d);
        float h = hash21(vec2(cell + PLAY * 97.0 + row * 17.0, row + 5.0));
        float h2 = hash21(vec2(cell * 1.7 + PLAY * 41.0 + row * 9.0, row + 19.0));
        float rootX = (cell + 0.5 + 0.3 * (h - 0.5)) * stepX;
        float inside = step(abs(rootX), W * 0.93);
        float nx = clamp(rootX / W, -0.97, 0.97);
        float nd = sqrt(max(0.0, 1.0 - nx * nx));
        float ry = baseY + H * nd * rowFrac + (h2 - 0.5) * 0.07 * H;
        float slope = -nx * H / max(W * max(nd, 0.22), 1e-4);
        float tilt = clamp(atan(slope * 0.45), -0.8, 0.8) + (h - 0.5) * 1.25;
        float len = min(p_needleLen * stepX * (0.7 + 0.5 * h) * (0.55 + 0.45 * nd), 0.4);
        vec2 q = vec2(x - rootX, y - ry);
        vec2 tip1 = vec2(cos(tilt), sin(tilt)) * len;
        float a2 = tilt - 0.12 - 0.14 * h2;
        vec2 tip2 = vec2(cos(a2), sin(a2)) * len * (0.7 + 0.3 * h2);
        float w1 = 0.0125 * (0.85 + 0.35 * h2);
        float wd = min(needleStroke(q, tip1, w1), needleStroke(q - vec2(0.0, 0.008), tip2, w1 * 0.9));
        float coat = fillw(wd, 0.05) * inside;
        float nl = clamp(lv + (h2 - 0.5) * 0.5 + 0.12 * (0.5 - 0.5 * xr), 0.0, 1.0);
        if (EDGE <= 0.2) nl = floor(nl * 3.0 + 0.5) / 3.0;
        float depth = 1.0 - 0.06 * row;
        vec3 ncol = mix(c1, c0, 0.48 + 0.52 * nl);
        ncol = mix(ncol, c2, smoothstep(0.72, 1.02, h2 + 0.45 * lv) * (0.6 + 0.4 * p_shine));
        ncol = mix(ncol, c0, 0.18);
        ncol *= depth;
        rgb = mix(rgb, ncol, coat);
      }
    }
    float rim = (1.0 - smoothstep(0.0, 0.18, abs(dBody))) * smoothstep(0.48, 0.88, lv) * (0.45 + 0.5 * p_shine);
    rgb = mix(rgb, c2, rim);
    return vec4(inked(rgb, dBody), fillw(dBody, 0.14));
  }
  vec3 rgb = vec3(0.0);
  float a = 0.0;
  for (int j = 0; j < 8; j++) {
    float f = float(j);
    float h = hash21(vec2(f + 2.0, PLAY * 53.0 + 7.0));
    float h2 = hash21(vec2(f + 11.0, PLAY * 29.0 + 3.0));
    float t = (f + 0.25 + 0.5 * h) / 8.0;
    float side = t * 2.0 - 1.0;
    float fx = side * (0.42 + 0.32 * h);
    float nx = clamp(fx / halfW, -0.94, 0.94);
    float nd = sqrt(max(0.0, 1.0 - nx * nx));
    float rx = fx * W;
    float Hn = p_height + p_breath * rise * (1.0 - 0.3 * nx * nx);
    float ry = baseY + Hn * nd * (0.70 + 0.20 * h);
    float upR = 0.5 - 0.5 * cos(ph - p_lag * nx * nx);
    float ang = 1.5707963 - side * (0.85 + 0.45 * h2) + (h - 0.5) * 0.6;
    float len = min((0.18 + 0.22 * h) * (0.6 + 0.8 * p_bristle) * (0.78 + 0.22 * p_needleLen / 2.6), 0.42);
    float lift = p_bristle * (0.25 + 0.45 * h) * upR * 0.14;
    float sway = 0.02 * upR * sin(ph * 0.5 + f * 1.7);
    vec2 root = vec2(rx, ry);
    vec2 tipA = root + vec2(cos(ang) * len + sway, sin(ang) * len + lift);
    float ang2 = ang + (h2 > 0.5 ? 0.17 : -0.17);
    vec2 tipB = root + vec2(cos(ang2) * len * 0.82 + sway, sin(ang2) * len * 0.82 + lift * 0.8);
    vec2 q = vec2(x, y) - root;
    float w = 0.018 + 0.008 * h2;
    float d = min(needleStroke(q, tipA - root, w), needleStroke(q, tipB - root, w * 0.9));
    float tp = clamp(dot(q, tipA - root) / max(dot(tipA - root, tipA - root), 1e-4), 0.0, 1.0);
    float coat = fillw(d, 0.05);
    vec3 col = mix(c1, c2, smoothstep(0.25, 0.72, tp) * (0.5 + 0.5 * p_shine));
    col = mix(col, c0, smoothstep(0.8, 1.0, tp));
    rgb = mix(rgb, col, coat);
    a = max(a, coat);
  }
  for (int l = 0; l < 6; l++) {
    float fl = float(l);
    float side = l < 3 ? -1.0 : 1.0;
    float k = mod(fl, 3.0);
    float hk = hash21(vec2(fl + 3.0, PLAY * 47.0 + 11.0));
    float hk2 = hash21(vec2(fl * 1.7 + 5.0, PLAY * 23.0 + 9.0));
    float rx = side * W * (0.74 + 0.05 * k);
    float nx = clamp(rx / W, -0.95, 0.95);
    float nd = sqrt(max(0.0, 1.0 - nx * nx));
    float Hn = p_height + p_breath * rise * (1.0 - 0.3 * nx * nx);
    float ry = baseY + Hn * nd * (0.28 + 0.2 * k + 0.1 * hk);
    float upR = 0.5 - 0.5 * cos(ph - p_lag * nx * nx);
    float tilt = 0.14 + 0.24 * hk + 0.08 * k;
    float ang = side > 0.0 ? tilt : 3.1415927 - tilt;
    float len = 0.18 + 0.12 * hk2;
    vec2 root = vec2(rx, ry);
    vec2 tip = root + vec2(cos(ang) * len, sin(ang) * len + 0.03 * p_bristle * upR);
    vec2 q = vec2(x, y) - root;
    float d = needleStroke(q, tip - root, 0.014 + 0.006 * hk);
    float tp = clamp(dot(q, tip - root) / max(dot(tip - root, tip - root), 1e-4), 0.0, 1.0);
    float coat = fillw(d, 0.05);
    vec3 col = mix(c1, c2, smoothstep(0.22, 0.72, tp) * (0.55 + 0.45 * p_shine));
    col = mix(col, c0, smoothstep(0.82, 1.0, tp));
    rgb = mix(rgb, col, coat);
    a = max(a, coat);
  }
  for (int k = 0; k < 4; k++) {
    float sgn = k < 2 ? -1.0 : 1.0;
    float fk = float(k);
    float hk = hash21(vec2(fk + 7.0, PLAY * 37.0));
    float hk2 = hash21(vec2(fk * 1.6 + 3.0, PLAY * 61.0 + 5.0));
    vec2 root = vec2(sgn * W * (0.66 + 0.12 * hk), baseY - 0.05 - 0.05 * hk2);
    float tilt = 0.08 + 0.28 * hk;
    float ang = sgn > 0.0 ? tilt : 3.1415927 - tilt;
    float len = 0.22 + 0.12 * hk2;
    vec2 tip = root + vec2(cos(ang), sin(ang)) * len;
    vec2 q = vec2(x, y) - root;
    float d = needleStroke(q, tip - root, 0.014 + 0.006 * hk);
    float tp = clamp(dot(q, tip - root) / max(dot(tip - root, tip - root), 1e-4), 0.0, 1.0);
    float coat = fillw(d, 0.05);
    vec3 col = mix(c1, c2, smoothstep(0.15, 0.65, tp) * (0.55 + 0.4 * p_shine));
    col = mix(col, c0, smoothstep(0.82, 1.0, tp));
    rgb = mix(rgb, col, coat);
    a = max(a, coat);
  }
  return vec4(rgb, a);
}`,
});
