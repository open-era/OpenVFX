import { defineShape } from '../core/define.ts';

// Rotate a colour around the grey axis so a cool palette spreads into a spectrum without writing any fixed hue.
const disperse = `vec3 dispersed(vec3 rgb, float angle) {
  vec3 mid = vec3(dot(rgb, vec3(1.0 / 3.0)));
  vec3 d = rgb - mid;
  return clamp(mid + d * cos(angle) + (d.zxy - d.yzx) * (sin(angle) / sqrt(3.0)), 0.0, 1.0);
}`;

// The shared snowdrift crest, in effect units: the snow bank and its rainbow must agree exactly.
const crest = `float snowCrest(float x, float W, float k, float H, float phase) {
  float hs = (H + 0.30 * k) * 0.5;
  float yc = -1.95 * k + hs;
  float yT = -1.95 * k + H;
  float drop = (yT - yc) + 0.84 * hs;
  float q = x / W;
  float e = clamp((abs(q) - 0.64) / 0.345, 0.0, 1.0);
  float edge = e * e * (3.0 - 2.0 * e);
  float wave = 0.55 * sin(2.1 * q + phase) + 0.32 * sin(3.7 * q - 1.3 * phase) + 0.20 * sin(5.3 * q + 0.7 * phase);
  return yT + 0.10 * k * wave * (1.0 - edge) - drop * edge;
}`;

// Seeded per-icicle layout, shared by the fringe and the light fans so each fan starts at its own tip.
const cellRng = `float cellRand(float i, float salt) {
  return hash21(vec2(i * 1.37 + 0.5, fract(p_phase) * 19.0 + salt));
}`;

/** A wide snowdrift mound with a wavy crest, shaded flanks and sparse frost sparkles. */
export const snowDrift = defineShape({
  name: 'snow-drift',
  about: 'A rounded snow bank with a rolling crest and frost sparkles.',
  params: { y0: 0, k: 1, H: 1, phase: 0 },
  glsl: `${crest}
vec4 shape(vec2 uv) {
  float x = uv.x * SIZE.x;
  float y = p_y0 + uv.y * SIZE.y;
  float W = SIZE.x / 1.02;
  float top = snowCrest(x, W, p_k, p_H, p_phase);
  float bottom = p_y0 - 0.84 * SIZE.y;
  float d = max(max(y - top, bottom - y), abs(x) - 0.995 * W);
  float depth = clamp((top - y) / max(0.08, top - bottom), 0.0, 1.0);
  float grain = vnoise(vec2(x * 7.0 / p_k, y * 4.5 / p_k) + vec2(p_phase)) - 0.5;
  float ridge = sin(x * 1.8 / p_k + p_phase * 0.7 + y * 0.9 / p_k);
  vec3 body = mix(c0, c1, clamp(0.10 + 0.58 * depth + 0.30 * grain + 0.10 * ridge * depth, 0.0, 1.0));
  float drift = smoothstep(0.55, 0.92, sin(x * 1.8 / p_k + p_phase * 0.7 + y * 1.4 / p_k));
  body = mix(body, c0, 0.20 * drift * (1.0 - 0.55 * depth));
  float crestBand = smoothstep(0.10 * p_k, 0.0, top - y);
  float shine = 0.55 + 0.45 * sin(x * 4.2 / p_k + p_phase);
  body = mix(body, c2, 0.58 * crestBand * shine);
  vec2 sp = vec2(x, y) / (0.11 * p_k);
  vec2 cell = floor(sp);
  float h = hash21(cell + vec2(p_phase));
  vec2 q = fract(sp) - 0.5;
  float speck = fillw(length(q) - 0.13, 0.16) * step(0.88, h);
  body = mix(body, c2, 0.7 * speck);
  return vec4(inked(body, d * 1.35), fillw(d, 0.35));
}`,
});

/** The rainbow the icicles throw across the snow: a draped ribbon of spectral bands. */
export const snowBow = defineShape({
  name: 'snow-bow',
  about: 'A rounded spectral ribbon draped across the crest of a snowdrift with shimmering bands.',
  params: { y0: 0, k: 1, H: 1, phase: 0, d0: 0.1, thick: 0.5, bands: 5, sway: 1, prism: 1, bright: 1 },
  glsl: `${disperse}
${crest}
vec4 shape(vec2 uv) {
  float x = uv.x * SIZE.x;
  float y = p_y0 + uv.y * SIZE.y;
  float W = SIZE.x / 1.02;
  float top = snowCrest(x, W, p_k, p_H, p_phase);
  float q = x / W;
  float e = clamp((abs(q) - 0.64) / 0.345, 0.0, 1.0);
  float edge = e * e * (3.0 - 2.0 * e);
  float ripple = sin(x * 2.15 / p_k + p_phase + 6.2831853 * U);
  float dy = (top - y) - p_sway * 0.05 * p_k * ripple * (1.0 - edge);
  float t = (dy - p_d0) / max(0.02, p_thick);
  float s = clamp(t, 0.0, 1.0);
  float bc = min(s * p_bands, p_bands - 0.001);
  float cellI = floor(bc);
  float f = fract(bc) - 0.5;
  float cs = (cellI + 0.5) / p_bands;
  float shim = 0.5 + 0.5 * sin(6.2831853 * U + x * 1.4 / p_k + cellI * 1.7 * p_sway);
  vec3 ramp = mix(mix(c1, c0, smoothstep(0.0, 0.5, cs)), c2, smoothstep(0.5, 1.0, cs));
  vec3 col = mix(ramp, dispersed(c0, 1.55 - cs * 5.35 + 0.95 * p_sway * ripple), p_prism * 0.9);
  col = clamp(col * (0.80 + 0.20 * shim + 0.10 * cos(3.141593 * f)), 0.0, 1.0);
  float cy = p_d0 + 0.5 * p_thick;
  float hh = 0.5 * p_thick;
  float r = min(min(0.10 * p_k, hh * 0.7), 0.30 * p_k);
  vec2 cq = abs(vec2(x, dy - cy)) - vec2(0.70 * W - r, hh - r);
  float d = length(max(cq, 0.0)) + min(max(cq.x, cq.y), 0.0) - r;
  float body = fillw(d, 0.12);
  float aura = EDGE * 0.55 * halo(max(d, 0.0), 0.09 * p_k);
  float cover = max(body, aura);
  if (EDGE > 0.2) cover *= (0.50 + 0.44 * p_bright) * (0.78 + 0.22 * shim);
  return vec4(col, cover);
}`,
});

/** The snow-capped eave and a whole row of hanging icicles in one quad. */
export const iceFringe = defineShape({
  name: 'ice-fringe',
  about: 'A snow-laden ledge with a seeded row of tapered, faceted icicles and sliding glints.',
  params: { y0: 0, k: 1, count: 6, len: 1, phase: 0 },
  glsl: `${cellRng}
vec4 shape(vec2 uv) {
  float x = uv.x * SIZE.x;
  float y = p_y0 + uv.y * SIZE.y;
  float W = SIZE.x / 1.02;
  float k = p_k;
  float E = 0.26 * k;
  float eaveY = 1.52 * k;
  float rootY = 1.43 * k;
  float spacing = p_count > 1.001 ? (1.68 * W) / (p_count - 1.0) : 1.68 * W;
  float ic = (x + 0.84 * W) / spacing;
  float near = floor(ic + 0.5);
  float bestD = 1e6;
  float bestT = 0.0;
  float bestF = 0.0;
  float bestI = 0.0;
  for (int j = -1; j <= 1; j++) {
    float idx = clamp(near, 0.0, p_count - 1.0) + float(j);
    if (idx >= 0.0 && idx <= p_count - 0.999) {
      float base = p_count > 1.001 ? -0.84 * W + spacing * idx : 0.0;
      float jit = (cellRand(idx, 0.0) - 0.5) * 0.20 * spacing;
      float xi = base + jit;
      float len = (0.50 + 0.52 * cellRand(idx, 3.0)) * p_len * k;
      float hw = min(0.28 * k, spacing * 0.24) * (0.86 + 0.32 * cellRand(idx, 7.0));
      float tilt = (cellRand(idx, 11.0) - 0.5) * 0.56;
      float tipShift = tilt * 1.4 * hw;
      float t = clamp((rootY - y) / max(len, 0.05), 0.0, 1.0);
      float cx = x - xi - tipShift * t;
      float prof = hw * (pow(1.0 - t, 0.62) + 0.03);
      float d = max(abs(cx) - prof, max(y - (rootY + 0.05 * k), (rootY - len) - y));
      if (d < bestD) {
        bestD = d;
        bestT = t;
        bestF = clamp(cx / max(prof, 0.004), -1.0, 1.0);
        bestI = idx;
      }
    }
  }
  // Snow-capped bar the icicles hang from.
  float u = x / SIZE.x;
  float barX = 0.86 * SIZE.x;
  float r = 0.14 * E;
  vec2 bq = abs(vec2(x, y - (eaveY - 0.09 * E))) - vec2(barX - r, 0.28 * E - r);
  float dBar = length(max(bq, 0.0)) + min(max(bq.x, bq.y), 0.0) - r;
  float top = eaveY + E * (0.30 + 0.18 * sin(2.3 * u + p_phase) + 0.10 * sin(5.1 * u - p_phase)
    + 0.22 * (vnoise(vec2(u * 3.2, p_phase)) - 0.5));
  float sedge = smoothstep(0.82, 0.94, abs(u));
  top = mix(top, eaveY - 0.12 * E, sedge);
  float dCap = max(max(y - top, abs(x) - 0.94 * SIZE.x), (eaveY - 0.42 * E) - y);
  float dEave = min(dBar, dCap);
  float d = min(dEave, bestD);
  // Eave colours: dark cold bar under a bright snow cap.
  vec3 barCol = mix(c1, c0, 0.10 + 0.12 * sin(u * 9.0 + p_phase * 1.7));
  barCol = mix(barCol, c2, 0.62 * fillw(abs(y - (eaveY - 0.11 * E)) - 0.035 * E, 0.06));
  vec3 capCol = mix(c1, c0, clamp(0.55 + 0.45 * ((y - eaveY) / E + 0.05), 0.0, 1.0));
  capCol = mix(capCol, c2, 0.46 * smoothstep(0.16 * E, 0.0, top - y) * (0.6 + 0.4 * sin(u * 7.0 + p_phase)));
  float capMask = smoothstep(eaveY - 0.10 * E, eaveY + 0.02 * E, y);
  vec3 eaveCol = mix(barCol, capCol, capMask);
  // Icicle colours: faceted translucent ice with bubbles and a travelling gleam.
  vec3 iceCol = mix(c1, c0, clamp(0.24 + 0.46 * bestT + 0.20 * bestF, 0.0, 1.0));
  iceCol = mix(iceCol, c1, 0.58 * smoothstep(0.10, 0.58, bestF));
  iceCol = mix(iceCol, c2, 0.62 * fillw(abs(bestF + 0.34) - 0.075, 0.12));
  vec2 bcell = floor(vec2(x * 11.0 / k + cellRand(bestI, 17.0) * 3.0, y * 5.5 / k));
  float bub = step(0.93, hash21(bcell + vec2(cellRand(bestI, 19.0))));
  iceCol = mix(iceCol, c0, 0.55 * bub * smoothstep(0.06, 0.2, bestT) * (1.0 - smoothstep(0.7, 0.95, bestT)));
  float gy = fract(U + cellRand(bestI, 23.0));
  float g = smoothstep(0.0, 0.10, gy) * (1.0 - smoothstep(0.86, 1.0, gy));
  float gl = halo(abs(bestT - gy) - 0.03, 0.10);
  iceCol = mix(iceCol, c2, 0.85 * gl * g);
  vec3 col = bestD < dEave ? iceCol : eaveCol;
  return vec4(inked(col, d * 1.4), fillw(d, 0.35));
}`,
});

/** All the prismatic light fans falling from the icicle tips to the snow, in one quad. */
export const prismCurtain = defineShape({
  name: 'prism-curtain',
  about: 'Widening beams of spectral light cast down from a row of icicle tips onto a snowdrift.',
  params: { y0: 0, k: 1, W: 1.9, count: 6, len: 1, H: 1, phase: 0, prism: 1, glow: 1, calm: 1, sway: 1 },
  glsl: `${disperse}
${crest}
${cellRng}
vec4 shape(vec2 uv) {
  float x = uv.x * SIZE.x;
  float y = p_y0 + uv.y * SIZE.y;
  float k = p_k;
  float W = p_W;
  float spacing = p_count > 1.001 ? (1.68 * W) / (p_count - 1.0) : 1.68 * W;
  float rootY = 1.43 * k;
  float near = floor((x + 0.84 * W) / spacing + 0.5);
  float bestD = 1e6;
  float bestT = 0.0;
  float bestS = 0.0;
  for (int j = -1; j <= 1; j++) {
    float idx = clamp(near, 0.0, p_count - 1.0) + float(j);
    if (idx >= 0.0 && idx <= p_count - 0.999) {
      float base = p_count > 1.001 ? -0.84 * W + spacing * idx : 0.0;
      float jit = (cellRand(idx, 0.0) - 0.5) * 0.20 * spacing;
      float xi = base + jit;
      float len = (0.50 + 0.52 * cellRand(idx, 3.0)) * p_len * k;
      float hw = min(0.28 * k, spacing * 0.24) * (0.86 + 0.32 * cellRand(idx, 7.0));
      float tilt = (cellRand(idx, 11.0) - 0.5) * 0.56;
      float tipX = xi + tilt * 1.4 * hw;
      float tipY = rootY - len;
      float lean = (0.16 * len + 0.05 * k) * p_calm;
      float landX = tipX + lean;
      float landY = snowCrest(landX, W, k, p_H, p_phase);
      float topY = tipY + 0.02 * k;
      float bottomY = landY - 0.28 * k;
      float spanY = max(0.05, topY - landY);
      float t = (topY - y) / spanY;
      float center = tipX + lean * t;
      float fanW = min(0.36 * k, spacing * 0.38) * sqrt(p_glow);
      float prof = fanW * (0.04 + 0.96 * pow(clamp(t, 0.0, 1.3), 1.16));
      float d = max(max(abs(x - center) - prof, y - topY), bottomY - y);
      if (d < bestD) {
        bestD = d;
        bestT = clamp(t, 0.0, 1.0);
        bestS = clamp(0.5 + 0.5 * (x - center) / max(prof, 0.01), 0.0, 1.0);
      }
    }
  }
  float flow = 0.78 + 0.22 * sin(bestS * 12.566371 + p_phase + 6.2831853 * U * p_sway);
  vec3 ramp = mix(mix(c1, c0, smoothstep(0.0, 0.5, bestS)), c2, smoothstep(0.5, 1.0, bestS));
  vec3 col = mix(ramp, dispersed(c0, 1.52 - bestS * 5.25 + 0.85 * p_sway * sin(bestS * 9.4 + p_phase + 6.2831853 * U)), p_prism * 0.86);
  col = clamp(col * (0.84 + 0.16 * flow), 0.0, 1.0);
  float body = fillw(bestD, 0.30);
  float aura = EDGE * 0.68 * halo(max(bestD, 0.0), 0.11 * k);
  float cover = max(body, aura);
  if (EDGE > 0.2) {
    cover *= (0.30 + 0.42 * clamp(p_glow, 0.45, 1.5)) * (1.0 - 0.36 * bestT)
      * (0.72 + 0.28 * (1.0 - smoothstep(0.0, 0.30, bestT))) * flow;
  }
  return vec4(col, cover);
}`,
});
