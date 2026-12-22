import { defineShape } from '../core/define.ts';

// Shapes for ambient.ink-roller-glass: a glass pane lying flat, a wet translucent ink coat rolled across it, the
// glossy highlights riding that coat, and the two-dimensional drawing of the roller used by flat hosts.
// Distances are in effect units (q = uv * SIZE); coverage helpers take distances divided by the quad's half-height.

const common = `
float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
float sdSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
  return length(pa - ba * h);
}
`;

export const glassPane = defineShape({
  name: 'ink-glass-pane',
  about: 'A rectangular pane of glass seen nearly flat on: thick bright rim, diagonal gleam bands, a corner sparkle and fine dust.',
  params: { hw: 0.95, hh: 0.92, rad: 0.16, seed: 1 },
  glsl: common + `
vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float sy = max(SIZE.y, 1e-4);
  float hx = p_hw * SIZE.x;
  float hy = p_hh * SIZE.y;
  float r = min(p_rad * SIZE.y, min(hx, hy) * 0.72);
  float d = sdRoundBox(q, vec2(hx, hy), r);
  float dn = d / sy;
  float k = p_seed;
  float gx = clamp(q.x / max(hx, 1e-4), -1.0, 1.0);
  float gy = clamp(q.y / max(hy, 1e-4), -1.0, 1.0);
  float diag = q.x * 0.78 + q.y * 0.62;
  float span = max(hx * 0.78 + hy * 0.62, 0.2);
  float phase = (diag + (k - 5.0) * 0.1) / (span * 1.9) + 0.5;
  float b1 = smoothstep(0.17, 0.21, phase) * (1.0 - smoothstep(0.31, 0.35, phase));
  float b2 = smoothstep(0.44, 0.47, phase) * (1.0 - smoothstep(0.52, 0.545, phase));
  float core1 = smoothstep(0.215, 0.235, phase) * (1.0 - smoothstep(0.27, 0.29, phase));
  float shine = max(b1, b2 * 0.72);
  float shineCore = core1 * 0.85;
  float rimW = min(0.085, hy * 0.24);
  float rim = smoothstep(-rimW, 0.0, d);
  float inner = stroke((d + rimW * 1.35) / sy, 0.011);
  vec2 sp = q - vec2(-hx * 0.60, hy * 0.44);
  float star = exp(-abs(sp.x) * 20.0) * exp(-abs(sp.y) * 75.0) + exp(-abs(sp.y) * 20.0) * exp(-abs(sp.x) * 75.0);
  star = clamp(star + 0.55 * exp(-length(sp) * 24.0), 0.0, 1.0) * (1.0 - smoothstep(-rimW * 0.9, -rimW * 0.5, d));
  float specks = smoothstep(0.86, 0.93, vnoise(q * 26.0 + k * 5.0)) * 0.7 * (1.0 - rim);
  if (EDGE > 0.2) {
    vec3 col = mix(c0, c1, 0.30 + 0.20 * gy + 0.10 * gx);
    col = mix(col, c2, clamp(rim * 0.88 + shine * 1.0 + shineCore + inner * 0.85 + star + specks * 0.4, 0.0, 1.0));
    float a = 0.13 + 0.08 * (gy * 0.5 + 0.5);
    a = mix(a, 0.86, rim);
    a = mix(a, 0.62, shine * 0.9);
    a = max(a, shineCore * 0.55);
    a = mix(a, 0.82, inner * 0.85);
    a = max(a, star * 0.95);
    a = max(a, specks * 0.5);
    float body = fillw(dn, 0.55);
    a *= body;
    a += 0.14 * halo(max(dn, 0.0), 0.07) * (1.0 - body);
    return vec4(col, clamp(a, 0.0, 1.0));
  }
  float field = 1.0 - smoothstep(-rimW, -rimW * 0.75, d);
  vec3 frame = mix(c1, c0, 0.35);
  vec3 glass = mix(c2, c0, 0.20 + 0.20 * gy + 0.08 * gx);
  vec3 col = mix(frame, glass, field);
  col = mix(col, mix(c0, c2, 0.25), clamp(shine * 0.85, 0.0, 1.0));
  col = mix(col, mix(c0, c2, 0.55), clamp(shineCore * 0.9, 0.0, 1.0));
  col = mix(col, c0, clamp(inner * 0.8 + star + specks * 0.6, 0.0, 1.0));
  return vec4(inked(col, dn), fillw(dn, 0.55));
}
`,
});

export const inkFilm = defineShape({
  name: 'ink-ink-film',
  about: 'A wet ink coat rolled across the pane: drag lanes, a pooled ridge at the wet front, dry patches and a see-through coat that lets the glass show.',
  params: { hw: 0.95, hh: 0.92, rad: 0.16, front: 0.4, streaks: 7, cover: 0.8, seed: 1 },
  glsl: common + `
vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float sy = max(SIZE.y, 1e-4);
  float hx = p_hw * SIZE.x;
  float hy = p_hh * SIZE.y;
  float edge = min(0.06, hy * 0.14);
  float r = max(min(p_rad * SIZE.y - edge, min(hx, hy) * 0.5), 0.02);
  vec2 hb = vec2(hx - edge, hy - edge);
  float dBox = sdRoundBox(q, hb, r);
  float k = p_seed;
  float front = p_front * SIZE.x;
  float across = clamp(q.y / max(hb.y, 1e-4), -1.0, 1.0);
  float along = q.x;
  float finger = 0.028 * sin(q.y * 5.1 + k) + 0.016 * sin(q.y * 13.3 - k * 2.0)
               + 0.05 * (vnoise(vec2(q.y * 6.2 + k, 2.7)) - 0.5);
  float frontEdge = front + finger;
  float eFront = q.x - frontEdge;
  float dFilm = max(dBox, eFront);
  float dn = dFilm / sy;
  float lanes = 2.6 + 0.8 * p_streaks;
  float lane = (across + 0.05 * sin(along * 1.4 + across * 2.3 + k)) * lanes + k * 3.0;
  float drag = vnoise(vec2(lane, along * 0.34 + k * 0.7));
  float drag2 = fbm(vec2(lane * 0.65 + 1.3, along * 0.16 - k));
  float bristle = vnoise(vec2(lane * 3.1, along * 0.72 + k * 2.1));
  float grain = 0.42 * drag + 0.34 * drag2 + 0.24 * bristle;
  float back = frontEdge - q.x;
  float ahead = clamp(back, 0.0, 1.0);
  float ridge = exp(-ahead / 0.10) * step(-0.02, back);
  float edgePool = clamp(1.0 + dBox / 0.16, 0.0, 1.0);
  float thick = clamp(0.5 + 0.9 * (grain - 0.5) + 0.55 * ridge + 0.30 * edgePool * (0.5 + grain), 0.0, 1.4);
  float hl = smoothstep(0.60, 0.82, vnoise(vec2(lane * 1.9 + 4.0, along * 0.48 - k))) * (0.5 + 0.5 * p_cover);
  float dry = smoothstep(0.55, 0.80, 1.0 - grain);
  float op = fillw(dn, 0.35);
  if (EDGE > 0.2) {
    vec3 ink = mix(c0, c1, clamp(0.20 + 0.85 * grain, 0.0, 1.0));
    ink = mix(ink, c2, clamp(0.42 * hl + 0.62 * ridge + 0.25 * edgePool, 0.0, 1.0));
    ink = mix(ink, c0, 0.35 * (1.0 - smoothstep(0.0, 0.35, back)));
    float dens = clamp(p_cover * (0.40 + 0.88 * thick) + 0.28 * ridge + 0.10 * edgePool, 0.0, 1.0);
    float a = mix(0.14, 0.94, dens);
    a = mix(a, 0.30, 0.55 * dry);
    a *= op;
    return vec4(ink, clamp(a, 0.0, 1.0));
  }
  vec3 ink = mix(c0, c1, clamp(0.15 + 0.55 * step(0.35, grain) + 0.25 * step(0.62, grain), 0.0, 1.0));
  ink = mix(ink, c2, step(0.72, grain) * 0.55);
  float ridgeFlat = step(0.0, back) * step(back, 0.11);
  ink = mix(ink, c2, clamp(0.7 * step(0.78, hl) + 0.85 * ridgeFlat, 0.0, 1.0));
  float groove = step(0.64, vnoise(vec2(lane * 1.4 + 100.0, along * 0.30 + k)));
  float crest = step(0.68, vnoise(vec2(lane * 2.2 + 37.0, along * 0.52 - k)));
  ink = mix(ink, c1, 0.55 * groove);
  ink = mix(ink, c2, 0.6 * crest);
  return vec4(inked(ink, dn), op);
}
`,
});

export const wetSheen = defineShape({
  name: 'ink-wet-sheen',
  about: 'Glossy highlights on the wet coat: a bright lip along the wet front, a slick band behind the roller, a diagonal gleam crossing the glass and twinkling stars.',
  params: { hw: 0.95, hh: 0.92, rad: 0.16, front: 0.4, drum: 0.29, gloss: 0.7, sweep: 0.5, seed: 1 },
  glsl: common + `
float starPair(vec2 d, float r) {
  float a = 1.0 - smoothstep(0.0, r, abs(d.x) * 0.85 + abs(d.y) * 3.6);
  float b = 1.0 - smoothstep(0.0, r, abs(d.y) * 0.85 + abs(d.x) * 3.6);
  return max(a, b);
}
vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float sy = max(SIZE.y, 1e-4);
  float hx = p_hw * SIZE.x;
  float hy = p_hh * SIZE.y;
  float pad = min(0.06, hy * 0.14);
  vec2 hb = vec2(hx - pad, hy - pad);
  float r = max(min(p_rad * SIZE.y - pad, min(hx, hy) * 0.5), 0.02);
  float dBox = sdRoundBox(q, hb, r);
  float k = p_seed;
  float front = p_front * SIZE.x;
  float drumS = p_drum * SIZE.y;
  float soft = EDGE > 0.2 ? 1.0 : 0.0;
  float inside = soft > 0.5 ? fillw(dBox / sy, 0.6) : step(dBox, 0.0);
  float wet = 1.0 - smoothstep(0.0, 0.08, q.x - front);
  float g = clamp(p_gloss, 0.0, 1.0);
  float wob = 0.018 * sin(q.y * 5.1 + k) + 0.012 * sin(q.y * 13.3 - k * 2.0);
  float lipX = q.x - (front - 0.030) + wob;
  float dlip = abs(lipX) / sy;
  float lip = stroke(dlip, 0.028);
  float lipGlow = halo(dlip, 0.20) * EDGE;
  float lickX = q.x - (front - 0.17 - 0.34 * drumS);
  float slickW = 0.055 + 0.12 * drumS;
  float slick = exp(-(lickX / slickW) * (lickX / slickW)) * wet;
  float span = hx * 0.78 + hy * 0.62;
  float diag = q.x * 0.78 + q.y * 0.62;
  float g0 = mix(-span * 1.12, span * 1.12, clamp(p_sweep, 0.0, 1.0));
  float dg = (diag - g0) / (0.10 + 0.08 * span);
  float sweep = exp(-dg * dg) * g;
  float spark = 0.0;
  float sparkFlat = 0.0;
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    vec2 pos = vec2((hash21(vec2(k + fi * 1.7, 3.1)) * 2.0 - 1.0) * hb.x * 0.84,
                    (hash21(vec2(k + fi * 1.7, 9.7)) * 2.0 - 1.0) * hb.y * 0.80);
    vec2 d2 = q - pos;
    float ph = hash21(vec2(fi * 2.3, k)) * 6.2831;
    float tw = 0.5 + 0.5 * sin(T * (2.4 + 0.55 * fi) + ph);
    float gate = step(pos.x, front - 0.07);
    float s = exp(-abs(d2.x) * 34.0) * exp(-abs(d2.y) * 110.0)
            + exp(-abs(d2.y) * 34.0) * exp(-abs(d2.x) * 110.0) + 0.5 * exp(-length(d2) * 34.0);
    spark += s * tw * gate;
    sparkFlat += step(0.42, tw) * gate * starPair(d2, 0.026 + 0.014 * tw);
  }
  spark = clamp(spark * g, 0.0, 1.4);
  if (soft > 0.5) {
    vec3 col = mix(c1, c0, clamp(lip * 0.9 + spark, 0.0, 1.0));
    col = mix(col, c1, clamp(sweep * 0.8 + slick * 0.5, 0.0, 1.0));
    float a = inside * (lip * 0.95 + lipGlow * 0.6 * g + slick * 0.45 * g + sweep * 0.5 + spark);
    return vec4(col, clamp(a, 0.0, 1.0));
  }
  float lipFlat = step(dlip, 0.030);
  float slickFlat = step(abs(lickX), slickW * 0.72) * wet;
  float sweepFlat = step(abs(dg), 1.25) * step(0.35, g);
  vec3 col = c0;
  float mask = 0.0;
  if (sweepFlat > 0.5) { col = mix(c1, c0, 0.5); mask = 1.0; }
  if (slickFlat > 0.5) { col = mix(c1, c0, 0.35); mask = 1.0; }
  if (lipFlat > 0.5) { col = c0; mask = 1.0; }
  float spF = clamp(sparkFlat, 0.0, 1.0);
  col = mix(col, c0, spF);
  mask = max(mask, spF);
  return vec4(col, mask * inside);
}
`,
});

export const rollerDrum2d = defineShape({
  name: 'ink-roller-drum',
  about: 'A ribbed rubber ink roller seen from above: a capsule across the pane with cylinder shading, groove rings and a bright wet highlight.',
  params: { hr: 0.34, hd: 0.9, seed: 1 },
  glsl: common + `
vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float sy = max(SIZE.y, 1e-4);
  float hr = p_hr * SIZE.x;
  float hd = p_hd * SIZE.y;
  float rr = min(hr, hd);
  float d = sdRoundBox(q, vec2(hr, hd), rr);
  float dn = d / sy;
  float t = clamp(q.x / max(hr, 1e-4), -1.0, 1.0);
  float depth = sqrt(max(0.0, 1.0 - t * t));
  float litv = 0.20 + 0.62 * depth - 0.18 * t;
  float he = (t + 0.36) / 0.13;
  float hl = exp(-he * he);
  float groove = stroke((abs(q.y) - 0.34 * hd) / sy, 0.022);
  float endcap = stroke((abs(q.y) - hd * 0.90) / sy, 0.011);
  if (EDGE > 0.2) {
    vec3 col = mix(c1, c0, clamp(litv, 0.0, 1.0));
    col = mix(col, c1, clamp(groove * 0.85 + 0.45 * smoothstep(0.3, 0.95, t), 0.0, 1.0));
    col = mix(col, c2, clamp(hl * 0.8 + endcap * 0.5, 0.0, 1.0));
    return vec4(col, fillw(dn, 0.5));
  }
  vec3 col = c0;
  if (t > -0.62 && t < 0.42) col = mix(c0, c1, 0.35);
  if (t >= 0.42) col = mix(c1, c0, 0.15);
  float hlBand = step(-0.58, t) * step(t, -0.34);
  col = mix(col, c2, hlBand * 0.9);
  col = mix(col, c1, clamp(groove, 0.0, 1.0) * 0.9);
  col = mix(col, c2, clamp(endcap, 0.0, 1.0) * 0.8);
  return vec4(inked(col, dn), fillw(dn, 0.55));
}
`,
});

export const rollerHub2d = defineShape({
  name: 'ink-roller-hub',
  about: 'The round metal end plate of the ink roller with a ring and an axle bolt, seen from above.',
  params: { r: 0.42, seed: 1 },
  glsl: common + `
vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float sy = max(SIZE.y, 1e-4);
  float r = p_r * SIZE.x;
  float len = length(q);
  float d = len - r;
  float dn = d / sy;
  float ring = stroke((len - r * 0.70) / sy, 0.012);
  float bolt = (len - r * 0.24) / sy;
  float hi = stroke((length(q - vec2(-r * 0.34, r * 0.34)) - r * 0.74) / sy, 0.012);
  vec3 col = mix(c1, c0, clamp(0.35 + 0.55 * (-q.y / max(r, 1e-4) * 0.5 + 0.5), 0.0, 1.0));
  col = mix(col, c2, clamp(hi * 0.8 + ring * 0.5, 0.0, 1.0));
  col = mix(col, c1, clamp(fillw(bolt, 0.3) * 0.65, 0.0, 1.0));
  return vec4(inked(col, dn), fillw(dn, 0.5));
}
`,
});

export const rollerHandle2d = defineShape({
  name: 'ink-roller-handle',
  about: 'A wooden ink-roller handle seen from above: a slim arm from the roller axle widening into a ringed grip with a rounded end.',
  params: { span: 0.8, w: 0.3, seed: 1 },
  glsl: common + `
vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float sy = max(SIZE.y, 1e-4);
  float S = p_span * SIZE.x;
  vec2 a = vec2(S * 0.44, S * 0.20);
  vec2 b = vec2(-S * 0.44, -S * 0.20);
  vec2 pa = q - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
  vec2 nearest = a + ba * h;
  float dseg = length(q - nearest);
  float w = p_w * SIZE.y * mix(0.84, 1.32, smoothstep(0.34, 0.46, h));
  float d = dseg - w;
  float dn = d / sy;
  float side = clamp(0.45 + 0.5 * (q.y - nearest.y) / max(w, 1e-4), 0.0, 1.0);
  float rings = stroke(((h - 0.55) * S) / sy, 0.016)
              + stroke(((h - 0.68) * S) / sy, 0.016)
              + stroke(((h - 0.81) * S) / sy, 0.016);
  float collar = stroke(((h - 0.12) * S) / sy, 0.014);
  float he = (q.y - nearest.y + w * 0.3) / max(w * 0.6, 1e-4);
  float hl = exp(-he * he);
  vec3 col = mix(c1, c0, side);
  col = mix(col, c2, clamp(hl * 0.5 + rings * 0.65 + collar * 0.6, 0.0, 1.0));
  return vec4(inked(col, dn), fillw(dn, 0.55));
}
`,
});
