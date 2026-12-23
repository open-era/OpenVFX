// Shapes for a shiny wax line traced around an eggshell: the matte shell, the raised glossy ribbon and its glints.
import { defineShape } from '../core/define.ts';

// Egg silhouette shared by every layer. Each layer's quad is a little larger than the egg: the egg fills
// 1/1.12 of the quad's half-width and 1/1.08 of its half-height, leaving a margin for the theme's ink rim.
const EGG_SD = `
float eggSD(vec2 q) {
  float eh = SIZE.y / 1.08;
  float ew = SIZE.x / 1.12;
  float sx = max(ew * (1.0 - p_taper * clamp(q.y / eh, -1.0, 1.0)), 0.05);
  vec2 e = vec2(q.x / sx, q.y / eh);
  float len = max(length(e), 1e-3);
  float g = max(length(vec2(e.x / sx, e.y / eh)) / len, 1e-4);
  return (len - 1.0) / g;
}
`;

/** The eggshell itself: a pale matte oval with soft key light, bounce, fine pores and a broad window sheen. */
export const waxEgg = defineShape({
  name: 'wax-eggshell',
  about: 'An eggshell oval with taper, soft upper-left shading, chalk pores and a broad glossy window reflection.',
  params: { taper: 0.16, gloss: 1 },
  glsl: `${EGG_SD}vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float sd = eggSD(q);
  float d = sd / SIZE.y;
  float eh = SIZE.y / 1.08;
  float ew = SIZE.x / 1.12;
  float ty = clamp(q.y / eh, -1.0, 1.0);
  float sx = max(ew * (1.0 - p_taper * ty), 0.05);
  vec2 e = vec2(q.x / sx, q.y / eh);
  float rr = min(length(e), 1.0);
  float z = sqrt(max(0.0, 1.0 - rr * rr));
  vec3 n = normalize(vec3(e.x, e.y * 0.94, z + 0.22));
  float ndl = max(dot(n, normalize(vec3(-0.54, 0.60, 0.59))), 0.0);
  float ramp = smoothstep(0.07, 0.74, ndl);
  if (EDGE < 0.2) ramp = 0.55 * step(0.28, ramp) + 0.45 * step(0.66, ramp);
  vec3 paint = mix(c1, c0, ramp);
  float bounce = max(dot(n, normalize(vec3(0.55, -0.62, 0.38))), 0.0);
  paint = mix(paint, c0, 0.32 * smoothstep(0.18, 0.92, bounce));
  float pore = vnoise(q * 10.5 + vec2(PLAY * 17.0, PLAY * 9.0));
  float mottle = fbm(q * 2.6 + vec2(PLAY * 5.0, 3.7));
  if (EDGE > 0.2) {
    paint = mix(paint, c1, 0.07 * smoothstep(0.62, 0.84, pore));
    paint = mix(paint, c1, 0.06 * smoothstep(0.45, 0.78, mottle));
  }
  float win = max(dot(n, normalize(vec3(-0.42, 0.50, 0.76))), 0.0);
  float shine = clamp(smoothstep(0.84, 0.96, win) * (0.35 + 0.55 * p_gloss), 0.0, 1.0);
  paint = mix(paint, c2, 0.52 * shine);
  return vec4(inked(paint, d), fillw(d, 1.0));
}`,
});

/**
 * The wax line looped around the egg, clipped to the shell silhouette and drawn from a seeded start angle.
 * `cut` 0 draws the ribbed wax body with its leading bead and start dab; `cut` 1 draws only the wet gloss.
 */
export const waxRibbon = defineShape({
  name: 'wax-eggshell-ribbon',
  about: 'A raised glossy wax line wrapped diagonally around an egg, drawn progressively with a bead at its head.',
  params: {
    taper: 0.16, width: 0.105, tilt: 0.34, opening: 0.42, wobble: 0.045, phase: 0, start: 0,
    draw: 1, gloss: 1, bead: 1, glint: 0, cut: 0,
  },
  glsl: `${EGG_SD}vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float eh = SIZE.y / 1.08;
  float ew = SIZE.x / 1.12;
  float sdEgg = eggSD(q);
  float halfW = 0.5 * p_width * eh;
  float ct = cos(p_tilt), st = sin(p_tilt);
  vec2 lq = vec2(ct * q.x + st * q.y, -st * q.x + ct * q.y);
  float a = 1.05 * ew;
  float b = max(p_opening, 0.05) * eh;
  vec2 uu = vec2(lq.x / a, lq.y / b);
  float r = max(length(uu), 1e-3);
  float th = atan(uu.y, uu.x);
  float wave = p_wobble * (sin(3.0 * th + p_phase) + 0.45 * sin(5.0 * th - 1.6 * p_phase));
  float g = max(length(vec2(uu.x / (a * r), uu.y / (b * r))), 1e-4);
  float sdC = (r - 1.0 - wave) / g;
  vec2 nrm = normalize(vec2(ct * uu.x / (a * r) - st * uu.y / (b * r),
                           st * uu.x / (a * r) + ct * uu.y / (b * r)) + vec2(1e-5, 0.0));
  vec2 L2 = normalize(vec2(-0.52, 0.78));
  float lit = dot(nrm, L2);
  float ldir = lit < 0.0 ? -1.0 : 1.0;
  float span = clamp(p_draw, 0.0, 1.0) * 6.2831853;
  float da = mod(th - p_start, 6.2831853);
  float onArc = da <= span ? abs(sdC) - halfW : 1e3;
  float cs = cos(p_start), sn = sin(p_start);
  vec2 p0 = vec2(ct * a * cs - st * b * sn, st * a * cs + ct * b * sn);
  float thH = p_start + span;
  float ch = cos(thH), sh = sin(thH);
  vec2 ph = vec2(ct * a * ch - st * b * sh, st * a * ch + ct * b * sh);
  float capR = halfW * 1.18;
  float cap = length(q - p0) - capR;
  vec2 tg = vec2(-ct * a * sh - st * b * ch, -st * a * sh + ct * b * ch);
  float tl = max(length(tg), 1e-4);
  tg /= tl;
  vec2 nr = vec2(-tg.y, tg.x);
  vec2 hd = q - ph;
  vec2 hv = vec2(dot(hd, tg), dot(hd, nr));
  float br = halfW * (0.35 + 0.95 * p_bead);
  float bead = length(vec2(hv.x / 1.38, hv.y)) - br;
  float dW = max(min(min(onArc, cap), bead), sdEgg);
  float ga = p_start + p_glint * 6.2831853;
  float dga = atan(sin(th - ga), cos(th - ga));
  float spot = exp(-dga * dga / (0.20 * 0.20));
  // Band shading across the rounded rib: the light-facing side is pale, the underside deep.
  float xb = clamp(sdC / max(halfW, 1e-4), -1.0, 1.0);
  float sideB = 0.5 + 0.5 * ldir * xb;
  float shB = smoothstep(0.06, 0.9, sideB * (0.55 + 0.45 * abs(lit)) + 0.15 * spot);
  float hiB = exp(-pow(abs((xb - 0.38 * ldir) / (0.34 + 0.10 * p_gloss)), 2.0)) * (0.45 + 0.55 * abs(lit));
  // Start dab and head bead: round blobs lit from the same upper-left key.
  vec2 cv = q - p0;
  float cl = max(length(cv), 1e-4);
  float litC = dot(cv / cl, L2);
  float shC = smoothstep(-0.55, 0.8, litC);
  float hiC = exp(-pow(abs(length(cv - L2 * capR * 0.42) / (capR * 0.34)), 2.0));
  vec2 L2v = vec2(dot(L2, tg), dot(L2, nr));
  vec2 hdir = normalize(hv + vec2(1e-5, 0.0));
  float litH = dot(hdir, L2v);
  float shH = smoothstep(-0.55, 0.8, litH);
  float hiH = exp(-pow(abs(length(hv - L2v * br * 0.40) / (br * 0.32)), 2.0));
  float useCap = 1.0 - step(onArc, cap);
  float dBC = min(onArc, cap);
  float useHead = 1.0 - step(dBC, bead);
  float pCap = useCap * (1.0 - useHead);
  float pBand = (1.0 - useCap) * (1.0 - useHead);
  float shade = shB * pBand + shC * pCap + shH * useHead;
  float hi = hiB * pBand + hiC * pCap + hiH * useHead;
  if (p_cut < 0.5) {
    float sh = clamp(shade, 0.0, 1.0);
    if (EDGE < 0.2) sh = 0.42 * step(0.32, sh) + 0.58 * step(0.68, sh);
    vec3 paint = mix(c0 * 0.42, c0, sh);
    paint = mix(paint, c2, 0.24 * clamp(hi, 0.0, 1.0));
    paint = mix(paint, c2, 0.45 * spot * pBand);
    float d = dW / SIZE.y;
    float inkD = d * max(1.0, 0.14 / max(halfW / SIZE.y, 1e-4));
    return vec4(inked(paint, inkD), fillw(d, 0.14));
  }
  // Cut 1: the wet gloss stripe and the small highlight on the bead and start dab.
  float hiW = halfW * (0.11 + 0.10 * p_gloss);
  float hiOff = ldir * 0.36 * halfW * (0.65 + 0.35 * abs(lit));
  float sdHi = abs(sdC - hiOff) - hiW * (0.55 + 0.45 * abs(lit)) - halfW * 0.24 * spot;
  float dBandHi = da <= span ? sdHi : 1e3;
  float hiCap = length(cv - L2 * capR * 0.42) - capR * (0.13 + 0.09 * p_gloss);
  float hiBead = length(hv - L2v * br * 0.40) - br * (0.13 + 0.09 * p_gloss);
  float dG = min(min(dBandHi, hiCap), hiBead);
  dG = max(dG, sdEgg);
  float dUv = dG / SIZE.y;
  float cov = fillw(dUv, 0.16);
  vec3 paint = mix(c1, c0, 0.30 + 0.55 * clamp(max(spot, hi * 0.8), 0.0, 1.0));
  return vec4(paint, cov);
}`,
});

/** Four-point sparkles that pop and twinkle along the freshly laid wax line. */
export const waxGlints = defineShape({
  name: 'wax-eggshell-glints',
  about: 'Four-point sparkles twinkling along the drawn section of the wax line, with a soft halo in soft themes.',
  params: {
    taper: 0.16, width: 0.105, tilt: 0.34, opening: 0.42, wobble: 0.045, phase: 0, start: 0,
    draw: 1, gloss: 1, count: 5,
  },
  glsl: `${EGG_SD}vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float eh = SIZE.y / 1.08;
  float ew = SIZE.x / 1.12;
  float sdEgg = eggSD(q);
  float halfW = 0.5 * p_width * eh;
  float ct = cos(p_tilt), st = sin(p_tilt);
  float a = 1.05 * ew;
  float b = max(p_opening, 0.05) * eh;
  float cov = 0.0;
  float best = 1e3;
  vec3 paint = c0;
  vec2 L2 = normalize(vec2(-0.52, 0.78));
  for (int i = 0; i < 7; i++) {
    float fi = float(i);
    if (fi < p_count) {
      float hsel = hash21(vec2(fi + 3.1, p_start * 2.7 + 1.3));
      float frac = (fi + 0.45 + 0.30 * hsel) / max(p_count, 1.0);
      float ang = p_start + frac * 6.2831853;
      float wv = p_wobble * (sin(3.0 * ang + p_phase) + 0.45 * sin(5.0 * ang - 1.6 * p_phase));
      float rr = 1.0 + wv;
      vec2 lp = vec2(a * rr * cos(ang), b * rr * sin(ang));
      vec2 pos = vec2(ct * lp.x - st * lp.y, st * lp.x + ct * lp.y);
      vec2 nrm = vec2(ct * (lp.x / (a * a)) - st * (lp.y / (b * b)),
                      st * (lp.x / (a * a)) + ct * (lp.y / (b * b)));
      pos += normalize(nrm + vec2(1e-5, 0.0)) * halfW * 0.30;
      float passed = smoothstep(frac, frac + 0.10, p_draw);
      float beat = sin(T * (2.4 + 0.55 * fi) + fi * 1.9 + p_phase * 2.0 + hsel * 4.0);
      float tw = 0.30 + 0.70 * max(beat, 0.0) * max(beat, 0.0);
      float rad = halfW * (1.45 + 1.05 * p_gloss) * passed * tw * (EDGE < 0.2 ? 1.3 : 1.0);
      vec2 sg = q - pos;
      sg = rot2(0.34 * fi + 0.2 * p_phase + 0.55 * sin(T * 0.7 + fi)) * sg;
      float sl = max(length(sg), 1e-4);
      float pa = atan(sg.y, sg.x);
      float edge = max(rad * (0.20 + 0.80 * pow(abs(cos(2.0 * pa)), 2.6)), 1e-4);
      float ds = sl - edge;
      float ci = fillw(ds / SIZE.y, 0.10);
      if (EDGE > 0.2) {
        ci = max(ci, EDGE * 0.55 * halo(max(ds, 0.0) / SIZE.y, 0.14) * (0.35 + 0.65 * tw));
      }
      if (ds < best && ci > 0.0) {
        best = ds;
        paint = mix(c1, c0, clamp(1.0 - sl / edge, 0.0, 1.0));
      }
      cov = max(cov, ci);
    }
  }
  float mask = fillw(sdEgg / SIZE.y, 1.0);
  return vec4(paint, clamp(cov * mask, 0.0, 1.0));
}`,
});
