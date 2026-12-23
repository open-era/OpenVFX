import { defineShape } from '../core/define.ts';

export const openTome = defineShape({
  name: 'open-tome',
  about: 'An open leather-bound book with stacked pages, a shadowed gutter, glowing script and a foil rule.',
  params: { spread: 1, rows: 6, seed: 0, lean: 0, shine: 0.5, flare: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float sp = clamp(p_spread, 0.0, 1.0);
  if (sp < 0.012) return vec4(0.0);
  vec2 q = vec2(uv.x, uv.y + p_lean * uv.x);
  float ax = abs(q.x);
  float side = step(0.0, q.x);
  float inner = 0.05;
  float outer = 0.93;
  float halfH = 0.83;
  float pageMax = mix(inner + 0.003, outer, sp);
  float halfW = max(0.0015, (pageMax - inner) * 0.5);
  float pcx = inner + halfW;

  float coverMax = pageMax + 0.052 * sp;
  float coverH = halfH + 0.055;
  vec2 dcb = abs(vec2(ax - (0.012 + coverMax) * 0.5, q.y)) - vec2((coverMax - 0.012) * 0.5, coverH) + 0.058;
  float dCover = length(max(dcb, vec2(0.0))) + min(max(dcb.x, dcb.y), 0.0) - 0.058;

  vec2 dpb = abs(vec2(ax - pcx, q.y)) - vec2(halfW, halfH) + 0.032;
  float dPage = length(max(dpb, vec2(0.0))) + min(max(dpb.x, dpb.y), 0.0) - 0.032;

  vec2 dfb = abs(vec2(ax - pcx - 0.010 * sp, q.y + 0.036)) - vec2(halfW, halfH) + 0.030;
  float dFan = length(max(dfb, vec2(0.0))) + min(max(dfb.x, dfb.y), 0.0) - 0.030;

  float u = clamp((ax - inner) / max(0.001, pageMax - inner), 0.0, 1.0);
  float curve = 0.52 + 0.44 * smoothstep(0.0, 0.52, u) - 0.18 * smoothstep(0.74, 1.0, u);
  float gutter = 1.0 - smoothstep(0.0, 0.16, ax - inner);
  float paper = 0.10 + 0.14 * vnoise(vec2(ax * 17.0 + p_seed * 11.0, q.y * 13.0));
  vec3 pageCol = mix(c0, c1, paper);
  pageCol *= curve * (1.0 - 0.40 * gutter);

  float edgeLine = max(abs(u - 0.955) - 0.016, abs(q.y) - (halfH - 0.02));
  pageCol = mix(pageCol, c1 * 0.62, fillw(edgeLine, 0.05) * 0.82);
  float leafA = smoothstep(0.60, 0.72, abs(q.y) / halfH) * smoothstep(0.66, 0.86, u);
  pageCol *= 1.0 - 0.18 * leafA;

  float rows = max(2.0, p_rows);
  float script = 0.0;
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float on = step(fi + 0.5, rows);
    float trow = fi / max(1.0, rows - 1.0);
    float yrow = mix(0.53, -0.53, trow);
    float sx = (ax - 0.16) / 0.62;
    float inBlock = step(0.0, sx) * step(sx, 1.0);
    float cell = floor(sx * 7.0);
    float h1 = hash21(vec2(cell + side * 17.0 + fi * 3.0, p_seed * 23.0 + 4.0));
    float h2 = hash21(vec2(cell + side * 31.0 + fi * 5.0, p_seed * 11.0 + 9.0));
    float seg = abs(fract(sx * 7.0) - 0.5) * (0.62 / 7.0);
    float dLine = max(abs(q.y - yrow) - 0.023, seg - (0.15 + 0.28 * h1) * (0.62 / 7.0));
    script = max(script, fillw(dLine, 0.04) * step(0.22, h2) * inBlock * on);
  }

  vec2 mq = vec2(ax, q.y) - vec2(0.285, 0.585);
  float markD = abs(mq.x) * 1.35 + abs(mq.y) - 0.070;
  float mark = fillw(markD, 0.05) * step(0.04, sp);

  float fold = exp(-pow(abs((ax - inner * 0.45) / 0.05), 2.0));
  pageCol *= 1.0 - 0.44 * fold;

  vec3 lit = pageCol;
  lit = mix(lit, c2, 0.80 * script);
  lit = mix(lit, c2, 0.78 * mark);
  float glowAmt = p_shine * (0.24 + 0.60 * p_flare);
  lit += c2 * glowAmt * (0.34 * script + 0.42 * mark + 0.10 * fold);

  vec3 coverCol = c1 * (0.62 + 0.22 * smoothstep(0.0, 0.16, -dCover));
  coverCol = mix(coverCol, c2 * 0.75, stroke(dCover + 0.026, 0.014));

  float coverA = fillw(dCover, 0.13);
  float fanA = fillw(dFan, 0.11);
  float pageA = fillw(dPage, 0.11);

  vec3 col = inked(coverCol, dCover);
  col = mix(col, c1 * 0.74, fanA);
  col = mix(col, inked(lit, dPage), pageA);

  float haloA = halo(max(dPage, 0.0), 0.16) * (1.0 - pageA) * glowAmt;
  col += c2 * haloA * 0.38;
  float alpha = max(coverA, max(fanA, pageA));
  if (EDGE > 0.2) alpha = clamp(alpha + haloA * 0.30, 0.0, 1.0);
  return vec4(col, alpha);
}`,
});

export const bindingStitch = defineShape({
  name: 'binding-stitch',
  about: 'A row of crossed binding threads that light up and snap one by one into curled frayed ends.',
  params: { aspect: 0.8, rows: 7, unravel: 0, scale: 1, seed: 0, pulse: 0.7 },
  glsl: `float threadDist(vec2 p, vec2 a, vec2 b, float curl) {
  float t = clamp((p.x - a.x) / (b.x - a.x), 0.0, 1.0);
  float y = mix(a.y, b.y, t) + curl * sin(t * 3.14159265);
  return length(vec2(p.x - mix(a.x, b.x, t), p.y - y));
}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * p_aspect, uv.y);
  float rows = max(2.0, p_rows);
  float armX = 0.36 * p_scale;
  float armY = 0.082 * p_scale;
  float thick = max(0.032 * p_scale, PIXEL * 0.56);
  float cov = 0.0;
  vec3 cordCol = c0;
  float glow = 0.0;
  float flashAll = 0.0;
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    if (fi < rows - 0.5) {
      float y = mix(-0.72, 0.72, fi / max(1.0, rows - 1.0));
      vec2 p = q - vec2(0.0, y);
      float rnd = hash21(vec2(fi * 7.3 + 1.7, p_seed * 37.0 + 2.0));
      float s = smoothstep(0.0, 0.55, p_unravel * (rows + 0.18) - fi);
      float lift = 0.10 * p_scale * s;
      float curlAmt = (0.03 + 0.05 * rnd) * p_scale * s;
      float dmin = 9.0;
      for (int k = 0; k < 4; k++) {
        float sx = (k < 2) ? -1.0 : 1.0;
        float sy = (k == 0 || k == 2) ? -1.0 : 1.0;
        vec2 a = vec2(sx * armX, sy * armY * (0.82 + 0.34 * rnd));
        vec2 b = vec2(sx * armX * 0.34 * s, sy * armY * 0.86 + lift * (0.55 + 0.45 * rnd));
        float d = threadDist(p, a, b, curlAmt * (sy > 0.0 ? 1.0 : -0.8));
        dmin = min(dmin, d);
      }
      float line = stroke(dmin, thick);
      if (line > cov) {
        cov = line;
        float sfm = clamp(s, 0.0, 1.0);
        vec3 rowCol = mix(c0, c1, clamp(0.20 + 0.44 * p_pulse + 0.30 * sfm, 0.0, 0.92));
        rowCol = mix(rowCol, c2, 0.52 * sfm);
        rowCol *= 0.88 + 0.20 * p_pulse;
        cordCol = rowCol;
      }
      float brk = sin(clamp(s, 0.0, 1.0) * 3.14159265) * step(0.015, s);
      float burst = (EDGE < 0.2)
        ? fillw(length(p) - (0.05 + 0.10 * brk) * p_scale, 0.05) * step(0.015, s) * (1.0 - smoothstep(0.82, 1.0, s))
        : halo(length(p), (0.12 + 0.18 * brk) * p_scale) * brk;
      flashAll = max(flashAll, burst);
      if (EDGE > 0.2) {
        float g = halo(max(dmin - thick, 0.0), 0.13 * p_scale) * (0.55 + 0.45 * p_pulse) * (1.0 - 0.45 * s);
        glow = max(glow, g);
      }
    }
  }
  cordCol = mix(cordCol, c1, clamp(flashAll, 0.0, 1.0));
  float alpha = max(cov, flashAll);
  if (EDGE > 0.2) {
    alpha = clamp(max(alpha, glow * 0.48), 0.0, 1.0);
    cordCol += c1 * glow * 0.28;
  }
  return vec4(cordCol, alpha);
}`,
});

export const tomeAura = defineShape({
  name: 'tome-aura',
  about: 'A halo of escaping light that hugs the open book, drawn as a crisp band with glints in flat styles.',
  params: { fit: 0.76, heat: 0.7, flare: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 ab = abs(uv);
  vec2 boxH = vec2(p_fit * 0.99, p_fit * 0.90);
  vec2 q = ab - (boxH - vec2(0.075));
  float d = length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - 0.075;
  float heat = clamp(p_heat, 0.0, 1.5);
  vec2 gp = vec2(ab.x - (boxH.x + 0.085), ab.y - (boxH.y + 0.075));
  float glintD = min(abs(gp.x) * 1.4 + abs(gp.y), abs(gp.y) * 1.4 + abs(gp.x)) - (0.045 + 0.045 * p_flare) * (0.55 + 0.45 * clamp(heat, 0.0, 1.0));
  if (EDGE < 0.2) {
    float bandD = abs(d - 0.075) - 0.085;
    float band = fillw(bandD, 0.14);
    float glint = fillw(glintD, 0.05);
    float edgeHot = 1.0 - smoothstep(0.0, 0.16, d);
    vec3 col = mix(c0, c1, clamp(edgeHot * 0.85 + 0.20 * heat, 0.0, 1.0));
    col = mix(col, c1, glint);
    return vec4(col, max(band, glint));
  }
  float reach = 0.52 + 0.10 * heat;
  float g = halo(max(d, 0.0), reach);
  float inner = 1.0 - smoothstep(0.0, 0.12, max(d, 0.0));
  float gd = halo(length(gp), (0.11 + 0.10 * p_flare) * (0.7 + 0.3 * heat));
  float a = clamp((g * g * 0.75 + inner * 0.32) * (0.52 * heat + 0.30 * p_flare) + gd * 0.62 * (0.60 + 0.55 * p_flare), 0.0, 1.0);
  vec3 col = mix(c0, c1, clamp(inner * 0.9 + gd * 0.85 + p_flare * 0.2, 0.0, 1.0));
  return vec4(col, a);
}`,
});
