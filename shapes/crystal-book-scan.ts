import { defineShape } from '../core/define.ts';

export const crystalBooks = defineShape({
  name: 'crystal-book-row',
  about: 'A row of faceted crystal books with gemmed spines and inset covers, lit where a scan beam passes.',
  params: { count: 5, scan: 1.7, beam: 0.11, wake: 0.7 },
  glsl: `vec4 shape(vec2 uv) {
  float n = max(1.0, floor(p_count + 0.5));
  float slotU = 1.886 / n;
  float fi = clamp(floor((uv.x + 0.943) / slotU), 0.0, n - 1.0);
  float cx = -0.943 + (fi + 0.5) * slotU;
  float r1 = hash21(vec2(fi + 1.7, floor(PLAY * 91.0)));
  float r2 = hash21(vec2(fi + 5.3, floor(PLAY * 53.0)));
  float hw = slotU * mix(0.36, 0.46, r2);
  float lx = (uv.x - cx) / hw;
  float baseY = -0.80;
  float topY = mix(0.46, 0.80, r1) + 0.10 * (r2 * 2.0 - 1.0) * lx;
  float qy = (uv.y - baseY) / (topY - baseY) * 2.0 - 1.0;
  vec2 a = vec2(abs(lx), abs(qy));
  float d = max(max(a.x - 0.94, a.y - 0.94), (a.x + a.y) - 1.74);

  float cover = smoothstep(-0.48, -0.42, lx);
  vec2 fu = vec2((lx + 0.42) * 2.0 + qy * 1.6, (lx + 0.42) * 2.0 - qy * 1.6);
  vec2 fc = floor(fu);
  float fh = hash21(fc + vec2(fi * 7.0 + floor(PLAY * 37.0)));
  vec3 coverCol = fh < 0.34 ? c1 : (fh < 0.67 ? c0 : c2);
  vec2 ff = abs(fract(fu) - 0.5);
  float seam = smoothstep(0.40, 0.49, max(ff.x, ff.y));
  coverCol = mix(coverCol, mix(c0, c2, 0.45), 0.5 * seam);
  coverCol = mix(coverCol, c2, 0.14 * smoothstep(-0.3, 0.9, qy));
  coverCol = mix(coverCol, c0, 0.32 * fillw(abs(lx - 0.08 - 0.3 * qy) - 0.06, 0.08));

  vec3 spineCol = mix(c1, c2, clamp(0.35 + 0.3 * qy, 0.0, 1.0));
  float bandY = min(min(abs(qy - 0.52), abs(qy - 0.02)), abs(qy + 0.5));
  spineCol = mix(spineCol, c0, 0.75 * fillw(bandY - 0.065, 0.08));
  spineCol = mix(spineCol, c0, 0.3 * fillw(-lx - 0.86, 0.06));
  float gx = lx + 0.68;
  float gy = qy - 0.76;
  float gd = abs(gx) * 1.5 + abs(gy);
  spineCol = mix(spineCol, mix(c2, c0, 0.3), fillw(gd - 0.2, 0.07));
  spineCol = mix(spineCol, c0, fillw(abs(gd - 0.23) - 0.04, 0.06));

  float dx0 = lx - 0.22;
  float dy0 = qy - 0.16;
  float dia = abs(dx0) * 1.05 + abs(dy0);
  coverCol = mix(coverCol, mix(c2, c0, 0.25), fillw(dia - 0.5, 0.07));
  coverCol = mix(coverCol, c0, fillw(abs(dia - 0.54) - 0.05, 0.06));
  coverCol = mix(coverCol, c0, 0.55 * fillw(abs(dx0 + 0.07) * 1.4 + abs(dy0 + 0.06) - 0.17, 0.06));

  vec3 col = mix(spineCol, coverCol, cover);
  col = mix(col, c0, 0.55 * fillw(abs(lx + 0.45) - 0.02, 0.05));
  float edgeY = fillw(0.88 - abs(qy), 0.06);
  col = mix(col, c0, 0.35 * edgeY);

  float dxs = p_scan - cx;
  float inv = max(1e-4, p_beam * p_beam * 2.0);
  float near = exp(-(dxs * dxs) / inv);
  float wake = dxs > 0.0 ? exp(-dxs / max(0.02, p_wake)) : 0.0;
  float lit = clamp(max(near, wake), 0.0, 1.0);
  float crossD = (p_scan - uv.x) / max(0.015, p_beam * 0.65);
  float cross = exp(-(crossD * crossD));
  vec3 hot = mix(c0, mix(c0, c2, 0.35), 0.3);
  col = mix(col, hot, 0.6 * lit);
  col = mix(col, c0, 0.72 * cross * step(-1.0, lx) * step(lx, 1.0));
  col = mix(col, c0, 0.3 * lit * seam * cover);
  col = mix(col, c0, 0.45 * lit * edgeY);
  return vec4(inked(col, d * 0.75), fillw(d, 0.08));
}`,
});

export const crystalScan = defineShape({
  name: 'crystal-scan-bar',
  about: 'A travelling vertical scan band with a bright leading line and a trailing gradient.',
  params: { lead: 0.54 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float d = max(max(-0.70 - x, x - p_lead), abs(uv.y) - 0.68);
  vec3 col = mix(c2, c1, smoothstep(-0.66, 0.0, x));
  col = mix(col, c0, smoothstep(0.34, 0.52, x));
  float line = 1.0 - smoothstep(0.0, 0.055, abs(x - 0.2));
  col = mix(col, c0, 0.85 * line);
  float tailLine = 1.0 - smoothstep(0.0, 0.04, abs(x + 0.3));
  col = mix(col, c1, 0.45 * tailLine);
  float alpha = max(fillw(d, 0.08), EDGE * 0.45 * halo(max(d, 0.0), 0.1));
  return vec4(inked(col, d * 1.2), alpha);
}`,
});

export const crystalFlash = defineShape({
  name: 'crystal-flash',
  about: 'An eight-point crystal glint with a diamond core, short diagonal sparks and a thin ring.',
  params: { sharp: 0.85 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 a = abs(uv);
  float arms = min(a.x + p_sharp * 6.0 * a.y, a.y + p_sharp * 6.0 * a.x) - 0.82;
  vec2 r = vec2(uv.x - uv.y, uv.x + uv.y) * 0.70710678;
  vec2 ra = abs(r);
  float diag = min(ra.x + p_sharp * 9.0 * ra.y, ra.y + p_sharp * 9.0 * ra.x) - 0.44;
  float core = (a.x + a.y) * 1.28 - 0.46;
  float ringD = abs(length(uv) - 0.58) - 0.026;
  float d = min(min(arms, diag), min(core, ringD));
  float rad = length(uv);
  vec3 col = mix(c2, c1, smoothstep(0.0, 0.72, rad));
  float hot = 1.0 - smoothstep(0.0, 0.36, a.x + a.y);
  col = mix(col, c0, smoothstep(0.0, 0.75, hot));
  float alpha = max(fillw(d, 0.07), EDGE * 0.5 * halo(max(d, 0.0), 0.18));
  return vec4(inked(col, min(min(arms, diag), core) * 1.8), alpha);
}`,
});
