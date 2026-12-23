import { defineShape } from '../core/define.ts';

// Shapes for wet clay compressed into a brick: the mass itself, drawn three-quarter on in oblique
// projection from a lit front face, a shaded right side and a wet top face, morphing from a rounded
// lump into a rectangular brick; and the glossy clay apron squeezed out onto the ground around its foot.

const HELPERS = `
float clayRBox(vec2 q, vec2 h, float r) {
  r = min(r, min(h.x, h.y) * 0.98);
  vec2 d = abs(q) - h + vec2(r);
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
float clayHeight(vec2 q, float sd) {
  return fbm(q * 3.1 + vec2(sd, sd * 0.63));
}
float clayBump(vec2 q, vec2 ldir, float sd, float amt) {
  float e = 0.09;
  float h0 = clayHeight(q, sd);
  float hx = clayHeight(q + vec2(e, 0.0), sd);
  float hy = clayHeight(q + vec2(0.0, e), sd);
  vec2 g = vec2(hx - h0, hy - h0) / e;
  return clamp(dot(g, ldir) * 0.30 * amt, -0.5, 0.5);
}
float clayWet(vec2 q, float sd) {
  float a = fbm(vec2(q.x * 1.7 + q.y * 0.8, q.y * 5.2 - q.x * 1.1) + sd);
  float b = fbm(vec2(q.x * 4.4 - q.y * 1.5, q.y * 1.9 + 5.1) + sd * 1.4);
  return smoothstep(0.44, 0.88, 0.72 * a + 0.28 * b);
}
float clayGrain(vec2 q, float sd) {
  return clamp((vnoise(q * 10.0 + sd) - 0.5) * 0.07 + (fbm(q * 4.5 - sd) - 0.5) * 0.09, -0.14, 0.14);
}
`;

export const clayBrick = defineShape({
  name: 'wet-clay-brick',
  about: 'A heap of wet clay pressed into a rectangular brick, seen three-quarter on: a lit front face, a shaded right side and a wet glossy top. Raise press from 0 to 1 to morph the rounded heap into the brick.',
  params: { press: 1, tall: 1, span: 1, deep: 1, edge: 0.36, lump: 0.48, gloss: 0.9, phase: 0 },
  glsl: `
${HELPERS}
vec4 shape(vec2 uv) {
  float pr = clamp(p_press, 0.0, 1.0);
  float sm = pr * pr * (3.0 - 2.0 * pr);
  float tall = max(p_tall, 0.2);
  float span = max(p_span, 0.2);
  float deep = max(p_deep, 0.2);
  float H = mix(0.720 * tall, 0.380 * tall, sm);
  float L = mix(0.360 * span, 0.640 * span, sm);
  float D = mix(0.340 * deep, 0.600 * deep, sm);
  const float kx = 0.46;
  const float ky = 0.40;
  const float gy = -0.31;
  float lump = clamp(p_lump, 0.0, 1.0);
  float gloss = clamp(p_gloss, 0.0, 1.4);
  float edgeR = clamp(p_edge, 0.0, 1.0);
  float ph = p_phase * 6.2831853 + PLAY * 13.0;

  // Shift so the projected footprint sits across the quad centre, then build the three faces.
  vec2 uvc = uv - vec2(kx * D * 0.5, 0.0);
  float round0 = H * 0.5;
  float round1 = 0.012 + 0.105 * edgeR;
  float rad = mix(round0, round1, sm);
  float wob = ((clayHeight(uv * 2.4, ph) - 0.5) * 0.058 + (vnoise(uv * 7.5 - ph) - 0.5) * 0.024) * lump;

  // Front face: Z = 0, X in [-L, L], Y in [0, H].
  float Xf = uvc.x + kx * D * 0.5;
  float Yf = uv.y - gy;
  float dF = clayRBox(vec2(Xf, Yf - H * 0.5), vec2(L, H * 0.5), rad) + wob;

  // Right side: X = +L, Z in [0, D], Y in [0, H].
  float Zr = (uvc.x - L + kx * D * 0.5) / kx;
  float Yr = uv.y - gy - ky * Zr;
  float dR = clayRBox(vec2(Zr - D * 0.5, Yr - H * 0.5), vec2(D * 0.5, H * 0.5), rad) * 0.8 + wob;

  // Top face: Y = H, X in [-L, L], Z in [0, D].
  float Zt = (uv.y - gy - H) / ky;
  float Xt = uvc.x - kx * Zt + kx * D * 0.5;
  float dT = clayRBox(vec2(Xt, Zt - D * 0.5), vec2(L, D * 0.5), rad) + wob;
  float dBrick = min(dF, min(dR, dT));

  // The starting heap: one continuous rounded mound of wet clay sitting on the ground.
  float wH = max(0.44 * span, 0.08);
  float hH = max(0.66 * tall, 0.1);
  vec2 hq = vec2(uv.x / wH, (uv.y - gy - hH * 0.5) / max(hH * 0.5, 0.03));
  float hr = pow(pow(abs(hq.x) + 1e-4, 2.5) + pow(abs(hq.y) + 1e-4, 2.5), 1.0 / 2.5);
  float dHeap = max((hr - 1.0) * min(wH, hH) * 0.82, gy - uv.y) + wob;

  // Front face shading: lit from the upper left, finger-smeared grain and wet glints.
  vec2 qf = vec2(Xf, Yf);
  float litF = 0.72 - 0.34 * (Xf / max(L, 0.06)) - 0.10 * (Yf / max(H, 0.06) - 0.5);
  litF += clayBump(qf * 1.4, vec2(-0.72, 0.69), ph, lump) * 0.45;
  litF = clamp(litF, 0.0, 1.0);
  vec3 colF = mix(c1, c0, 0.16 + 0.84 * litF);
  colF *= 1.0 + clayGrain(qf * 1.7, ph);
  colF = mix(colF, c2, clamp(gloss, 0.0, 1.0) * clayWet(qf * 1.15, ph) * (0.35 + 0.25 * litF) * 0.5);
  colF = mix(colF, c1 * 0.82, 0.40 * (1.0 - smoothstep(0.0, 0.05, Yf)));

  // Right side: mostly shade, a little light along the top and wet streaks.
  vec2 qr = vec2(Zr, Yr);
  float litR = 0.28 + 0.28 * (1.0 - Yr / max(H, 0.06)) + clayBump(qr * 1.4, vec2(0.50, 0.86), ph + 3.1, lump) * 0.35;
  litR = clamp(litR, 0.0, 1.0);
  vec3 colR = mix(c1 * 0.74, c1, litR);
  colR = mix(colR, c0, 0.10 + 0.16 * litR);
  colR *= 1.0 + clayGrain(qr * 1.8, ph + 2.0);
  colR = mix(colR, c2, clamp(gloss, 0.0, 1.0) * clayWet(qr * 1.25 + vec2(2.7, 0.4), ph + 4.0) * 0.36);

  // Top face: bright wet clay, mainly the third colour with a glossy highlight sweep.
  vec2 qt = vec2(Xt, Zt);
  float litT = 0.62 - 0.26 * (Xt / max(L, 0.06)) + 0.14 * (Zt / max(D, 0.06) - 0.5);
  litT += clayBump(qt * 1.35, vec2(-0.62, 0.78), ph + 5.2, lump) * 0.4;
  litT = clamp(litT, 0.0, 1.0);
  vec3 colT = mix(c2, c0, 0.14 + 0.34 * litT);
  float tEdge = min(L - abs(Xt), min(Zt, max(D - Zt, 0.0)));
  colT = mix(colT, c1, 0.24 * (1.0 - smoothstep(0.0, 0.07, tEdge)));
  colT = mix(colT, c0, clamp(gloss, 0.0, 1.0) * clayWet(vec2(qt.x * 0.65, qt.y * 1.35), ph + 7.0) * 0.28);
  colT *= 1.0 + clayGrain(qt * 1.7, ph + 1.4) * 0.85;

  // Blend the faces; at the heap stage the joins soften with the rounding.
  float eR = 0.010 + 0.045 * (1.0 - sm) + 0.020 * EDGE;
  float wR = 1.0 - smoothstep(-eR, eR, dR);
  float wT = 1.0 - smoothstep(-eR, eR, dT);
  vec3 col = mix(colF, colR, wR);
  col = mix(col, colT, wT);

  // Shading of the starting heap: one rounded wet mound, lit from the upper left.
  vec2 hc = vec2(uv.x, uv.y - gy);
  float litH = clamp(0.70 - 0.36 * (uv.x / wH) - 0.30 * ((uv.y - gy - hH * 0.5) / max(hH * 0.5, 0.03)), 0.0, 1.0);
  litH += clayBump(hc * 1.5, vec2(-0.68, 0.73), ph + 1.0, lump) * 0.5;
  litH = clamp(litH, 0.0, 1.0);
  vec3 colHeap = mix(c1, c0, 0.12 + 0.88 * litH);
  colHeap *= 1.0 + clayGrain(hc * 1.8, ph + 0.7);
  colHeap = mix(colHeap, c2, clamp(gloss, 0.0, 1.0) * clayWet(hc * 1.2, ph + 2.2) * 0.55);
  colHeap = mix(colHeap, c1 * 0.8, 0.38 * (1.0 - smoothstep(0.0, 0.05, uv.y - gy)));

  // Morph the mound's silhouette and shading into the three brick faces.
  float dAll = mix(dHeap, dBrick, sm);
  col = mix(colHeap, col, sm);

  // Flat art styles get a firm edge line along the top and side seams so the brick reads as a block.
  float seamW = (1.0 - smoothstep(0.06, 0.30, EDGE)) * smoothstep(0.25, 0.85, sm);
  float seam = max(stroke(dT, 0.012), stroke(dR, 0.012));
  col = mix(col, c1 * 0.52, seam * seamW * 0.72);

  float cov = fillw(dAll, 0.55);
  col = inked(col, dAll);
  return vec4(col, cov);
}`,
});

export const clayPad = defineShape({
  name: 'wet-clay-apron',
  about: 'The wet clay squeezed out around the brick foot on the ground: an uneven glossy apron with a bright wet meniscus and squeeze ripples, spreading as grow rises.',
  params: { grow: 0.25, gloss: 0.9, lumps: 0.48, phase: 0 },
  glsl: `
${HELPERS}
vec4 shape(vec2 uv) {
  float g = clamp(p_grow, 0.0, 1.0);
  float gloss = clamp(p_gloss, 0.0, 1.4);
  float lump = clamp(p_lumps, 0.0, 1.0);
  float ph = p_phase * 6.2831853 + PLAY * 11.0;
  vec2 an = uv;
  float n = 2.7;
  vec2 aa = vec2(abs(an.x) + 1e-4, abs(an.y * 1.85) + 1e-4);
  float se = pow(pow(aa.x, n) + pow(aa.y, n), 1.0 / n);
  float th = atan(an.y * 1.85, an.x);
  float edgeWob = (vnoise(vec2(cos(th), sin(th)) * 2.3 + ph) - 0.5) * 0.13
    + (vnoise(vec2(an.x * 7.0 + 2.0, an.y * 11.0 - 3.0) + ph * 1.7) - 0.5) * 0.075;
  float base = mix(0.34, 0.88, g);
  float d = (se - base - edgeWob * lump * (0.35 + 0.65 * g)) * 0.72;

  float bump = clayBump(an * 2.4, vec2(-0.70, 0.70), ph * 1.3, lump) * 0.7;
  float lit = clamp(0.58 - 0.30 * an.x - 0.20 * an.y * 1.85 + bump, 0.0, 1.0);
  vec3 col = mix(c1, c0, 0.18 + 0.82 * lit);
  float rip = sin(se * 11.0 - g * 5.0 + ph);
  col = mix(col, c1 * 0.88, 0.14 * (0.5 + 0.5 * rip));
  float wet = clayWet(an * vec2(1.6, 2.0), ph + 3.0);
  col = mix(col, c2, clamp(gloss, 0.0, 1.0) * (0.46 * wet + 0.20 * smoothstep(0.55, 0.95, vnoise(an * 14.0 + ph))));
  col *= 1.0 + clayGrain(an * 3.0, ph) * 0.8;
  float rim = smoothstep(-0.11, -0.015, d);
  col = mix(col, c2, (0.34 + 0.36 * gloss) * rim);
  col = mix(col, c1, 0.42 * (1.0 - smoothstep(-0.035, 0.0, d)));

  float cov = fillw(d, 0.55);
  col = inked(col, d);
  return vec4(col, cov);
}`,
});
