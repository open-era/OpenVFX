import { defineShape } from '../core/define.ts';

export const glassPane = defineShape({
  name: 'polish-glass-pane',
  about: 'A framed pane of glass with a bevel, diagonal reflections and cloudy smudges.',
  params: { height: 0.86, film: 0.72, salt: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float rad = 0.085;
  vec2 halfSize = vec2(0.93, p_height);
  vec2 q = abs(uv) - halfSize + rad;
  float outer = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - rad;
  float frameW = 0.062;
  float glassD = outer + frameW;
  float hh = max(p_height, 0.05);
  float lightSide = clamp(0.5 + 0.5 * (uv.y / hh - 0.62 * uv.x), 0.0, 1.0);
  vec3 frameCol = mix(c1, mix(c1, c0, 0.45), lightSide);
  frameCol = mix(frameCol, c2, fillw(abs(outer + frameW * 0.3) - 0.011, 0.035) * 0.55);
  vec2 g = uv / vec2(0.93 - frameW, hh - frameW);
  float haze = vnoise(uv * vec2(4.6, 5.4) + p_salt * 9.0);
  float cloud = haze * 0.4 + vnoise(uv * vec2(9.5, 6.5) + 5.7 + p_salt * 4.0) * 0.34
    + vnoise(uv * vec2(3.2, 10.0) + vec2(p_salt * 6.0, 2.1)) * 0.26;
  float diag = uv.x * 0.68 + uv.y * 0.74;
  float streak = 1.0 - smoothstep(0.035, 0.145, abs(diag + 0.16 + p_salt * 0.22));
  streak += (1.0 - smoothstep(0.012, 0.055, abs(diag + 0.44 + p_salt * 0.18))) * 0.7;
  float grad = clamp(0.52 + 0.34 * g.y - 0.22 * g.x + (haze - 0.5) * 0.2, 0.0, 1.0);
  vec3 glass = mix(c1, c0, clamp(0.24 + grad * 0.86, 0.0, 1.0));
  float edgeShade = 1.0 - smoothstep(-0.085, 0.0, glassD);
  glass = mix(glass, c1, edgeShade * 0.38);
  float smear = smoothstep(0.5 - p_film * 0.16, 0.76 - p_film * 0.13, cloud + 0.1 * (haze - 0.5));
  smear *= p_film;
  glass = mix(glass, mix(c1, c0, 0.22), clamp(smear * 0.86, 0.0, 1.0));
  glass = mix(glass, c2, clamp(streak * (1.0 - smear * 0.35), 0.0, 1.0) * 0.58);
  glass = mix(glass, c2, (1.0 - smoothstep(0.0, 0.018, abs(diag + 0.52 + p_salt * 0.22))) * 0.5);
  float inside = fillw(glassD, 0.14);
  vec3 col = mix(frameCol, glass, inside);
  col = mix(col, c1, fillw(abs(glassD + 0.013) - 0.008, 0.03) * 0.45);
  col = mix(col, c2, fillw(length(uv - vec2(-0.68, hh - 0.18)) - 0.06, 0.09) * 0.6);
  return vec4(inked(col, outer), fill(outer));
}`,
});

export const sleeve = defineShape({
  name: 'polish-sleeve',
  about: 'A rounded arm sleeve with a shaded underside, highlight, folds and a rolled cuff.',
  params: { r0: 0.88, r1: 0.76, cuff: 0, fold: 1, salt: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float asp = SIZE.x / max(SIZE.y, 0.0001);
  vec2 q = vec2(uv.x * asp, uv.y);
  float hl = max(asp - 1.35, 0.05);
  float t = clamp((q.x + hl) / max(2.0 * hl, 0.0001), 0.0, 1.0);
  float rad = mix(p_r0, p_r1, t);
  float on = step(0.01, p_cuff);
  float cx = mix(-hl, hl, p_cuff);
  float cw = 0.15;
  float bump = on * (1.0 - smoothstep(cw, cw + 0.13, abs(q.x - cx)));
  rad += 0.07 * bump;
  float dx = max(abs(q.x) - hl, 0.0);
  float d = length(vec2(dx, q.y)) - rad;
  float ty = q.y / max(rad, 0.001);
  vec3 col = mix(c1, c0, smoothstep(-0.9, 0.42, ty));
  col = mix(col, c2, fillw(abs(ty - 0.36) - 0.15, 0.22) * 0.42);
  float folds = vnoise(vec2(q.x * 2.6 + p_salt * 5.0, ty * 1.7 + 1.3));
  col = mix(col, c1, smoothstep(0.56, 0.8, folds) * 0.34 * p_fold);
  float cuff = fillw(abs(q.x - cx) - cw, 0.34) * on;
  col = mix(col, mix(c1, c0, 0.22), cuff * 0.78);
  float seam = fillw(abs(abs(q.x - cx) - cw) - 0.025, 0.08) * on;
  col = mix(col, c2, seam * 0.5);
  col = mix(col, c1, (1.0 - smoothstep(-0.3, 0.0, d + 0.16)) * 0.22);
  return vec4(inked(col, d), fill(d));
}`,
});

export const polishCloth = defineShape({
  name: 'polish-cloth',
  about: 'A bunched cloth pressed flat against the pane, with folds and a bright pressed rim.',
  params: { salt: 0, fold: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float ang = atan(uv.y, uv.x);
  float r = length(uv);
  float wob = 1.0 + 0.1 * sin(ang * 4.0 + p_salt * 6.2) + 0.07 * sin(ang * 2.0 + 1.1 + p_fold * 1.6) + 0.045 * sin(ang * 7.0 + p_fold * 2.4);
  float d1 = r - 0.66 * wob;
  float d2 = length((uv - vec2(0.21, -0.16)) * vec2(0.95, 1.12)) - 0.39;
  float dd = min(d1, d2);
  float lit = clamp(0.52 + 0.48 * (uv.y * 0.82 - uv.x * 0.52), 0.0, 1.0);
  float grain = vnoise(uv * 4.6 + p_salt * 8.0);
  vec3 col = mix(c1, c0, clamp(lit * 0.8 + (grain - 0.5) * 0.42 + 0.1, 0.0, 1.0));
  float crease = smoothstep(0.55, 0.82, vnoise(vec2(ang * 1.6 + p_fold * 2.0, r * 3.2 + p_salt * 5.0)));
  col = mix(col, c1, crease * 0.6);
  col = mix(col, c2, (1.0 - smoothstep(0.2, 0.42, vnoise(vec2(r * 4.2 - p_fold * 1.7, ang * 1.3 + p_salt * 5.0)))) * 0.3);
  float rim = fillw(abs(dd + 0.055) - 0.048, 0.22);
  col = mix(col, c2, rim * 0.55);
  col = mix(col, c2, fillw(length(uv - vec2(-0.16, 0.2)) - 0.19, 0.34) * 0.58);
  col = mix(col, c1, fillw(abs(dd + 0.19) - 0.022, 0.08) * 0.34);
  return vec4(inked(col, dd), fill(dd));
}`,
});
