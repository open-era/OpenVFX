import { defineShape } from '../core/index.ts';

// A shallow glazed tub seen from above: a thick beveled rim around the water.
export const soapBasin = defineShape({
  name: 'soap-basin',
  about: 'A shallow glazed wash basin seen from above, with a thick beveled rim.',
  params: { phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float sr = pow(pow(abs(uv.x), 3.0) + pow(abs(uv.y), 3.0), 1.0 / 3.0) / 0.94;
  float edge = sr - 1.0;
  vec2 dir = normalize(vec2(uv.x, uv.y * 0.6) + vec2(0.00001, 0.00001));
  float lit = clamp(0.5 - 0.5 * dot(dir, vec2(-0.55, 0.84)), 0.0, 1.0);
  float ridge = smoothstep(0.922, 0.95, sr) * (1.0 - smoothstep(0.972, 0.996, sr));
  float inner = 1.0 - smoothstep(0.9, 0.918, sr);
  vec3 col = mix(c0, c1, clamp(0.22 + 0.58 * lit, 0.0, 1.0));
  col = mix(col, c0 * 0.6, inner * 0.72);
  col = mix(col, c2, ridge * (0.34 + 0.46 * lit));
  col = mix(col, c2 * 0.9, fillw((abs(sr - 0.975) - 0.008) * 4.0, 0.06) * 0.55);
  col = mix(col, c1, 0.22 * (1.0 - lit));
  return vec4(inked(col, edge * 2.6), fillw(edge * 2.6, 0.2));
}`,
});

// Soapy water surface: drifts of film, a broad sheen and deep shaded edges.
export const soapWater = defineShape({
  name: 'soap-water',
  about: 'Soapy water filling a basin, with drifting soap film swirls, a glossy sheen and shaded edges.',
  params: { phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float sr = pow(pow(abs(uv.x), 3.0) + pow(abs(uv.y), 3.0), 1.0 / 3.0) / 0.86;
  float edge = sr - 1.0;
  vec2 w = uv * SIZE;
  float ph = p_phase;
  float swirl = 0.5 + 0.5 * sin(w.x * 2.1 + 1.8 * sin(w.y * 2.4 + ph * 3.0) + 1.2 * sin(w.x * 1.3 - ph * 2.0) + ph * 4.0);
  float film = fbm(w * 1.5 + vec2(ph * 5.0, ph * 3.0));
  float bands = smoothstep(0.6, 0.92, swirl) * smoothstep(0.26, 0.62, film + 0.3 * swirl);
  float depth = smoothstep(0.3, 1.0, sr);
  vec3 col = mix(c0, c1, clamp(0.18 + 0.55 * depth + 0.16 * film, 0.0, 1.0));
  col = mix(col, c2, 0.42 * bands);
  float sheen = smoothstep(0.2, 0.75, 1.0 - abs(uv.x * 0.62 + uv.y * 0.58 - 0.1) * 1.7);
  col = mix(col, c2, 0.22 * sheen);
  col = mix(col, c1 * 0.55, smoothstep(0.84, 0.99, sr) * 0.5);
  col = mix(col, c2, fillw((abs(sr - 0.92) - 0.014) * 4.0, 0.06) * 0.45);
  return vec4(inked(col, edge * 2.4), fillw(edge * 2.4, 0.18));
}`,
});

// Wake ripples: circular crests and troughs peeling off the ends of both rollers, plus bow crests.
export const soapRipples = defineShape({
  name: 'soap-ripples',
  about: 'Ring crests and bow waves peeling off the ends of two moving rollers and trailing behind them.',
  params: { front: 0, gap: 0.95, drum: 0.3, len: 1.2, bands: 4, crest: 0.16, step: 0.47, ratio: 1.02, expand: 0, phase: 0 },
  glsl: `vec3 ringMarks(vec2 w, float cx, float endY, float rad, float w0, float sy) {
  float dr = length(vec2(w.x - cx, w.y - endY)) - rad;
  float band = fillw((abs(dr) - w0 * 0.46) / sy, 0.055);
  float lip = fillw((abs(dr + w0 * 0.1) - w0 * 0.16) / sy, 0.04);
  float shade = fillw((abs(dr + w0 * 1.28) - w0 * 0.5) / sy, 0.055);
  return vec3(band, lip, shade);
}
vec4 shape(vec2 uv) {
  float sr = pow(pow(abs(uv.x), 3.0) + pow(abs(uv.y), 3.0), 1.0 / 3.0);
  vec2 w = uv * SIZE;
  float sy = SIZE.y;
  float L = p_len;
  float xF = p_front;
  float xR = p_front - p_gap;
  float base = p_drum * 0.55;
  float cover = 0.0;
  float dark = 0.0;
  vec3 col = c0;
  for (int i = 0; i < 8; i++) {
    float k = float(i);
    float on = step(k, p_bands - 0.5);
    float fade = on * max(0.0, 1.0 - 0.12 * k);
    if (fade > 0.05) {
      float lag = k * p_step;
      float rad = base + lag * p_ratio + p_expand;
      float w0 = p_crest * (0.4 + 0.6 * fade);
      vec3 m1 = ringMarks(w, xF - lag, L, rad, w0, sy);
      vec3 m2 = ringMarks(w, xF - lag, -L, rad, w0, sy);
      vec3 m3 = ringMarks(w, xR - lag, L, rad * 0.9, w0 * 0.86, sy);
      vec3 m4 = ringMarks(w, xR - lag, -L, rad * 0.9, w0 * 0.86, sy);
      float band = max(max(m1.x, m2.x), max(m3.x, m4.x));
      float lip = max(max(m1.y, m2.y), max(m3.y, m4.y));
      float shade = max(max(m1.z, m2.z), max(m3.z, m4.z));
      if (band > 0.01 && band > cover) {
        cover = band;
        col = mix(mix(c0, c1, 0.5 + 0.25 * lip), c2, lip * 0.9);
      }
      if (shade > dark) dark = shade;
    }
  }
  // bow crests hugging the leading face of each roller
  float dBF = length(vec2(w.x - xF, max(abs(w.y) - L, 0.0)));
  float bowF = fillw((abs(dBF - (p_drum + 0.045 + p_crest * 0.35)) - p_crest * 0.5) / sy, 0.06);
  bowF = bowF * fillw((xF - p_drum * 0.15 - w.x) / sy, 0.12);
  float dBR = length(vec2(w.x - xR, max(abs(w.y) - L, 0.0)));
  float bowR = fillw((abs(dBR - (p_drum + 0.03 + p_crest * 0.28)) - p_crest * 0.42) / sy, 0.06);
  bowR = bowR * fillw((xR - p_drum * 0.15 - w.x) / sy, 0.12);
  if (bowF > cover) { cover = bowF; col = mix(c1, c2, 0.55); }
  if (bowR > cover) { cover = bowR; col = mix(c0, c1, 0.55); }
  float pool = fillw((sr - 0.855) * 3.0, 0.16);
  float alpha = max(cover, dark) * pool;
  vec3 rgb = mix(mix(c0, c1, 0.2) * 0.58, col, step(0.5, cover));
  return vec4(rgb, alpha);
}`,
});

// Froth: heaped suds ahead of the rollers, squeezed between them, left as rafts and trails.
export const soapFroth = defineShape({
  name: 'soap-froth',
  about: 'Packed suds heaped ahead of the rollers, squeezed between them and left as rafts and foam trails.',
  params: { front: 0, gap: 0.95, drum: 0.3, len: 1.2, froth: 0.8, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float sr = pow(pow(abs(uv.x), 3.0) + pow(abs(uv.y), 3.0), 1.0 / 3.0);
  vec2 w = uv * SIZE;
  float sy = SIZE.y;
  float ph = p_phase;
  float fr = p_froth;
  float dr = p_drum;
  float L = p_len;
  float xF = p_front;
  float xR = p_front - p_gap;

  float dF = length(vec2(w.x - xF, max(abs(w.y) - L, 0.0)));
  float dR = length(vec2(w.x - xR, max(abs(w.y) - L, 0.0)));
  float heapW = dr * 0.86 + (0.12 + 0.24 * fr) * sy * (0.55 + 0.45 * sin(w.y * 7.5 + ph * 8.0));
  float heapGate = (xF - dr * 0.45) - w.x;
  float heap = fillw(max(dF - heapW, heapGate) / sy, 0.13);

  float trailW = dr * 0.84 + (0.06 + 0.2 * fr) * sy * (0.45 + 0.55 * fbm(w * 1.9 + vec2(ph * 7.0, ph * 3.0)));
  float trailGate = w.x - (xR + dr * 0.42);
  float trail = fillw(max(dR - trailW, trailGate) / sy, 0.13);

  float innerF = xF - dr * 0.72;
  float innerR = xR + dr * 0.72;
  float sGap = max(max(innerR - w.x, w.x - innerF), abs(w.y) - L * 1.04) + 0.05 * sy * sin(w.y * 11.0 + ph * 9.0);
  float squeeze = fillw(sGap / sy, 0.11) * step(0.02, p_gap - dr * 1.44);

  float rn = fbm(w * 1.9 + vec2(ph * 9.0, ph * 4.0)) + 0.17 * smoothstep(0.45, 0.85, sr);
  float thr = 0.88 - 0.32 * fr;
  float raft = fillw((thr - rn) * 1.5, 0.25);
  float clearF = fillw((dF - dr * 1.12) / sy, 0.14);
  float clearR = fillw((dR - dr * 1.12) / sy, 0.14);
  raft = min(raft, min(clearF, clearR));

  float rimBand = fillw((abs(sr - (0.79 + 0.02 * fr)) - (0.02 + 0.02 * fr)) * 3.0, 0.16);
  float cov = max(max(heap, trail), max(max(squeeze, raft), rimBand));
  cov = min(cov, fillw((sr - 0.858) * 3.0, 0.16));

  // packed soap bubbles
  vec2 g = w * 3.0 + vec2(ph * 5.0, ph * 9.0);
  vec2 ci = floor(g);
  vec2 cf = fract(g);
  vec2 oo = step(vec2(0.5), cf);
  float F1 = 9.0;
  float F2 = 9.0;
  float hh = 0.5;
  vec2 nearP = vec2(0.0);
  for (int j = 0; j < 4; j++) {
    vec2 cell = ci + oo - vec2(float(j % 2), float(j / 2));
    float h = hash21(cell + vec2(3.1, 7.7));
    vec2 cc = cell + 0.5 + 0.25 * vec2(sin(37.0 * h + ph * 4.0), cos(53.0 * h - ph * 3.0));
    float dd = length(g - cc);
    if (dd < F1) { F2 = F1; F1 = dd; nearP = g - cc; hh = h; }
    else if (dd < F2) { F2 = dd; }
  }
  float border = F2 - F1;
  float rim = fillw((0.055 - border) * 2.2, 0.18);
  float glint = fillw((length(nearP + vec2(0.16, -0.17)) - 0.13) * 1.9, 0.12);
  float lit = clamp(0.5 + 0.42 * nearP.y - 0.22 * nearP.x + 0.25 * (hh - 0.5), 0.0, 1.0);
  vec3 body = mix(c0, c1, lit);
  body = mix(body, c2, glint * 0.9);
  body = mix(body, mix(c0, c2, 0.35) * 0.6, rim * 0.75);
  return vec4(body, cov);
}`,
});

// One ribbed cylinder roller seen from above, with hub caps and a sudsy leading lip.
export const soapRoller = defineShape({
  name: 'soap-roller',
  about: 'A ribbed cylinder roller seen from above, with twin hub caps, a rolling groove pattern and a sudsy lip.',
  params: { turn: 0, ribs: 6, wet: 0.6 },
  glsl: `vec4 shape(vec2 uv) {
  float inv = 1.0 / max(ASPECT, 0.0001);
  float qy = uv.y * inv;
  float r0 = 0.84;
  float straight = 0.88 * inv - r0;
  float d = length(vec2(uv.x, max(abs(qy) - straight, 0.0))) - r0;
  float hx = clamp(uv.x / r0, -1.0, 1.0);
  float nz = sqrt(max(1.0 - hx * hx, 0.0));
  float lit = clamp(0.36 + 0.5 * (-0.45 * hx) + 0.55 * nz, 0.0, 1.0);
  float spec = (1.0 - smoothstep(0.02, 0.62, abs(hx + 0.3))) * nz;
  float theta = asin(hx);
  float rib = 0.5 + 0.5 * cos(p_ribs * (theta + p_turn));
  vec3 col = mix(c0 * 0.3, c0, lit);
  col = mix(col, c1, 0.55 * rib);
  col = mix(col, c2, spec * 0.85);
  // sudsy lip along the leading edge
  float lipW = (0.14 + 0.22 * p_wet) * r0;
  float lip = fillw((uv.x - (r0 - lipW) - 0.05 * sin(qy * 7.5 + p_turn * 1.7)) * 2.6, 0.3);
  col = mix(col, mix(c1, c2, 0.6), lip * 0.78);
  // hub caps at both ends
  float endDir = qy >= 0.0 ? 1.0 : -1.0;
  float hy = qy - endDir * straight;
  float hubD = length(vec2(uv.x, hy)) - 0.42 * r0;
  float capZone = fillw((straight - 0.42 * r0 - abs(qy)) * 2.4, 0.3);
  float cap = fillw(hubD * 2.4, 0.3) * capZone;
  vec3 hubCol = mix(c0 * 0.52, c1, 0.35);
  hubCol = mix(hubCol, c2, fillw((hubD - 0.2 * r0) * 2.2, 0.2) * capZone * 0.8);
  col = mix(col, hubCol, cap);
  return vec4(inked(col, 2.2 * d / r0), fillw(d / r0, 0.18));
}`,
});
