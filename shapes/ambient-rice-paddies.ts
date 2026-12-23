// Rice terraces: a hillside of stepped paddies. Four shapes share one row layout (the prelude below), so the banks,
// the water, the reflected clouds and the sheen line up exactly and each can be recoloured or switched off alone.
//
// Rows run from the top of the hill (row 0) to the bottom. Each lower row is a little wider and shifted along, so the
// whole thing reads as a staircase. Water fills from the bottom row up and drains from the top row down (`level`).
// Everything animated reads T plus a constant `phase` (the layer's own start in seconds) and repeats whole turns in
// the effect's 6 s period, so the settle layer hands over to the standing one without a jump and the loop closes.
import { defineShape } from '../core/define.ts';

const PRELUDE = `
float terrRows() { return clamp(floor(p_rows + 0.5), 2.0, 8.0); }
float terrSpan() { return 1.72 - 0.35 * p_bow; }
// x: row index (-1 outside the hill), y: how far down the row (0 top .. 1 bottom), z: row centre, w: row half-width.
vec4 terrRow(vec2 uv) {
  float N = terrRows();
  float span = terrSpan();
  float pitch = span / N;
  float curve = p_bow * (uv.x * uv.x - 0.35);
  float h = (0.5 * span - (uv.y - curve)) / pitch;
  float k = floor(h);
  float ok = step(0.0, k) * step(k, N - 1.0);
  float kf = clamp(k, 0.0, N - 1.0) / (N - 1.0);
  return vec4(mix(-1.0, k, ok), fract(h), p_stagger * 0.28 * (2.0 * kf - 1.0), 0.5 + 0.2 * kf);
}
float terrBox(vec2 q, float rad) {
  vec2 e = q + rad;
  return length(max(e, 0.0)) + min(max(e.x, e.y), 0.0) - rad;
}
// The whole earth step of one row, bank and all.
float terrBankD(vec2 uv, vec4 r) {
  float pitch = terrSpan() / terrRows();
  vec2 q = vec2(abs(uv.x - r.z) - r.w, max(0.03 - r.y, r.y - 0.97) * pitch);
  return r.x < 0.0 ? 1.0 : terrBox(q, 0.025);
}
// x: distance to the water's edge, y: how far across the water 0 far edge .. 1 near bank, z: how full the row is.
vec3 terrWater(vec2 uv, vec4 r) {
  float N = terrRows();
  float pitch = terrSpan() / N;
  float hf = clamp(p_level * N - (N - 1.0 - r.x), 0.0, 1.0);
  float tb = p_bank;
  float wt = mix(1.0 - tb - 0.04, 0.07, hf);
  float side = 0.025 + tb * 0.16;
  vec2 q = vec2(abs(uv.x - r.z) - (r.w - side), max(wt - r.y, r.y - (1.0 - tb)) * pitch);
  float d = r.x < 0.0 ? 1.0 : terrBox(q, 0.02);
  float tw = clamp((r.y - wt) / max(1.0 - tb - wt, 1e-3), 0.0, 1.0);
  return vec3(d, tw, hf);
}
float terrStripScale() { return min(0.32, 1.35 / terrRows()); }
`;

const GEO_PARAMS = { rows: 5, bow: 0.15, stagger: 0.6, bank: 0.14, level: 1 };

export const terraceBank = defineShape({
  name: 'terrace-bank',
  about:
    'The earth steps of a terraced hillside, rows stacked top to bottom and shifted along like stairs: c0 the earth ' +
    'riser wall, c1 the grassy bund lip along each water edge. rows, bow, stagger and bank shape the hill.',
  params: GEO_PARAMS,
  thin: '',
  glsl: `${PRELUDE}
vec4 shape(vec2 uv) {
  vec4 r = terrRow(uv);
  float d = terrBankD(uv, r);
  float side = 0.025 + p_bank * 0.16;
  float aa = 0.015 * EDGE + 0.002;
  float lipTop = 1.0 - p_bank - 0.02;
  float lipMid = 1.0 - p_bank * 0.42;
  float lipY = smoothstep(lipTop - aa, lipTop + aa, r.y) * (1.0 - smoothstep(lipMid - aa, lipMid + aa, r.y));
  float lipX = smoothstep(r.w - side - 0.008 - aa, r.w - side - 0.008 + aa, abs(uv.x - r.z)) * (1.0 - smoothstep(lipMid - aa, lipMid + aa, r.y));
  float lip = max(lipY, lipX);
  vec3 col = mix(c0, c1, lip);
  return vec4(inked(col, d), fillw(d, terrStripScale()));
}`,
});

export const terraceWater = defineShape({
  name: 'terrace-water',
  about:
    'Water standing in terraced paddies (same rows as terrace-bank): c0 the sky it holds, c1 the warm glow at the far ' +
    'horizon edge, c2 the deeper tone near each bank. depth darkens the near edge, warm brightens the far edge.',
  params: { ...GEO_PARAMS, depth: 0.5, warm: 0.5 },
  thin: '',
  glsl: `${PRELUDE}
vec4 shape(vec2 uv) {
  vec4 r = terrRow(uv);
  vec3 w = terrWater(uv, r);
  vec3 col = mix(c0, c2, p_depth * 0.85 * w.y * w.y);
  col = mix(col, c1, p_warm * 0.8 * pow(abs(1.0 - w.y), 2.0));
  return vec4(inked(col, w.x), fillw(w.x, terrStripScale() * 0.85) * step(0.04, w.z));
}`,
});

export const terraceClouds = defineShape({
  name: 'terrace-clouds',
  about:
    'Clouds reflected in each paddy of a terraced hillside (same rows as terrace-bank): c0 the cloud body, c1 its ' +
    'edge. Each row shows a different slice of sky, so the clouds step down the slope. wave ripples the reflection ' +
    'and blur softens it (both 0 is a clean mirror); cover is how much sky is cloud; drift is whole cloud widths per 6 s.',
  params: { ...GEO_PARAMS, cover: 0.5, wave: 0, blur: 0.03, drift: 1, phase: 0, depth: 0.5 },
  thin: '',
  glsl: `${PRELUDE}
// Value noise that repeats every P cells along x, so drifting clouds loop.
float terrNoise(vec2 p, float P) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash21(vec2(mod(i.x, P), i.y));
  float b = hash21(vec2(mod(i.x + 1.0, P), i.y));
  float c = hash21(vec2(mod(i.x, P), i.y + 1.0));
  float e = hash21(vec2(mod(i.x + 1.0, P), i.y + 1.0));
  return mix(mix(a, b, f.x), mix(c, e, f.x), f.y);
}
vec4 shape(vec2 uv) {
  vec4 r = terrRow(uv);
  vec3 w = terrWater(uv, r);
  float tw = w.y;
  float k = max(r.x, 0.0);
  float tt = T + p_phase;
  float s1 = sin(6.2831853 * (tw * 1.5 + tt));
  float s2 = sin(6.2831853 * (tw * 2.5 - 2.0 * tt));
  vec2 cp = vec2(0.9 * uv.x + 0.8 * k + 0.5 * floor(p_drift + 0.5) * tt, (0.37 * k + (1.0 - tw)) * 1.3);
  cp += p_wave * vec2(0.9 * s1, 0.35 * s2);
  float n = 0.55 * terrNoise(cp, 3.0) + 0.3 * terrNoise(cp * 2.0 + 7.3, 6.0) + 0.15 * terrNoise(cp * 4.0 + 3.1, 12.0);
  float th = mix(0.64, 0.36, p_cover);
  float soft = smoothstep(th - p_blur, th + p_blur, n);
  float hard = fillw((th - n) * 0.35, 0.25);
  float cl = mix(hard, soft, EDGE);
  vec3 col = mix(c1, c0, smoothstep(th, th + 0.12 + p_blur, n));
  float a = cl * fillw(w.x + 0.012, terrStripScale() * 0.7) * step(0.04, w.z) * (1.0 - 0.2 * p_depth * EDGE);
  return vec4(col, a);
}`,
});

export const terraceSheen = defineShape({
  name: 'terrace-sheen',
  about:
    'Light on the water of a terraced hillside (same rows as terrace-bank): c0 a bright mirror line along the far ' +
    'edge of every paddy and a band of light that runs down the stairs, c1 the band\'s softer side. calm grows the ' +
    'line and band in as the water settles; shine widens the band, 0 leaves only the line.',
  params: { ...GEO_PARAMS, shine: 1, calm: 1, phase: 0 },
  thin: '',
  glsl: `${PRELUDE}
vec4 shape(vec2 uv) {
  vec4 r = terrRow(uv);
  vec3 w = terrWater(uv, r);
  float tw = w.y;
  float k = max(r.x, 0.0);
  float tt = T + p_phase;
  float bx = -1.3 + 2.6 * fract(tt / 6.0 - 0.11 * k);
  float s = uv.x - bx + 0.35 * (tw - 0.5);
  float bw = 0.03 + 0.07 * p_shine;
  float band = fillw(abs(s) - bw, 0.15) * step(0.05, p_shine) * clamp(p_calm * 2.0 - 0.6, 0.0, 1.0);
  float lw = 0.1 * p_calm;
  float line = mix(step(tw, lw), 1.0 - smoothstep(0.6 * lw, lw + 0.02, tw), EDGE) * step(0.15, p_calm);
  float soft = band * 0.75;
  vec3 col = mix(c0, c1, soft * (1.0 - line) * 0.5);
  float a = max(line * 0.9, band * mix(1.0, 0.75, EDGE)) * fillw(w.x + 0.012, terrStripScale() * 0.7) * step(0.04, w.z);
  return vec4(col, a);
}`,
});
