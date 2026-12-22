import { defineShape } from '../core/index.ts';

/** Ink grain shared by the printed cancellation and its wet bleed: patchy absorption and fine edge tooth. */
const INK_NOISE = `
float inkPatch(vec2 q, float seed) {
  float a = vnoise(q * 4.6 + vec2(seed * 3.1, seed * 1.7));
  float b = vnoise(q * 11.5 + vec2(5.3, seed * 2.9));
  return a * 0.64 + b * 0.36;
}
float inkRag(vec2 q, float seed) {
  float a = vnoise(q * 7.5 + vec2(seed *2.3, seed * 1.1)) - 0.5;
  float b = vnoise(q * 17.0 + vec2(seed * 4.1, 3.7)) - 0.5;
  return a * 0.68 + b * 0.32;
}
`;

/** Wet fringe, mottled ink body and tide edge shared by the printed ring, the wavy bars and the specks. */
const INK_EDGE = `
float fringeKeep(vec2 q, float patchN) { return smoothstep(0.08, 0.40, patchN + 0.16); }
`;

/** The printed circular cancellation: outer and inner rings, a band of lettering ticks and two date bars. */
export const postmarkRing = defineShape({
  name: 'postmark-bleed-ring',
  about: 'A worn round postal cancellation ring with inner ring, ring of lettering ticks and date bars, its printed edges feathering as the ink bleeds.',
  params: { weight: 1, bleed: 0.85, wear: 0.26, text: 1, seed: 3, spin: 0 },
  glsl: `${INK_NOISE}${INK_EDGE}
vec4 shape(vec2 uv) {
  vec2 q = rot2(p_spin) * uv;
  float r = length(q);
  float a = atan(q.y, q.x + 1e-5);
  float w = clamp(p_weight, 0.3, 2.4);
  float b = clamp(p_bleed, 0.0, 2.0);
  float r0 = 0.69;
  float ringO = abs(r - r0) - 0.043 * w;
  float ringI = abs(r - r0 * 0.63) - 0.023 * w;
  float slots = 24.0;
  float sa = (a / 6.2831853 + 0.5) * slots;
  float id = floor(sa);
  float fa = fract(sa) - 0.5;
  float h1 = hash21(vec2(id + 0.5, p_seed * 7.1 + 1.7));
  float h2 = hash21(vec2(id + 3.1, p_seed * 3.3 + 5.9));
  float h3 = hash21(vec2(id + 9.7, p_seed + 11.3));
  float present = step(h1, 0.90) * step(h2, clamp(p_text, 0.0, 1.0));
  float arc = fa * (6.2831853 / slots) * r;
  float dh = 0.030 + 0.014 * h3;
  float dr = 0.034 + 0.014 * h2;
  float letter = max(abs(r - r0 * 0.83) - dr, abs(arc) - dh);
  letter = mix(4.0, letter, present);
  float bar1 = max(abs(q.y - 0.082) - 0.026 * w, abs(q.x) - 0.230);
  float bar2 = max(abs(q.y + 0.082) - 0.026 * w, abs(q.x) - 0.170);
  float d = min(min(ringO, ringI), min(letter, min(bar1, bar2)));
  float patchN = inkPatch(q, p_seed);
  float dInk = d + inkRag(q, p_seed) * (0.010 + 0.026 * b);
  float cut = 0.30 + p_wear * 0.45;
  float keep = smoothstep(cut - 0.055, cut + 0.055, patchN);
  float fringe = 0.009 + 0.022 * b;
  float dB = dInk - fringe + (vnoise(q * 13.0 + p_seed * 1.9) - 0.5) * 0.020 * b;
  float inkMask = fillw(dInk, 0.16) * keep;
  float fringeMask = fillw(dB, 0.16) * fringeKeep(q, patchN);
  float cover = max(inkMask, fringeMask);
  float mott = clamp(0.30 + 1.10 * (patchN - 0.42) + 0.35 * (vnoise(q * 22.0 + p_seed * 2.7) - 0.5), 0.0, 1.0);
  vec3 body = mix(c0, c1, mott * 0.70);
  float edgeLine = 1.0 - smoothstep(0.0, 0.020, -dInk);
  body = mix(body, c1, 0.45 * edgeLine);
  float fr = clamp((dInk + 0.004) / max(fringe, 1e-4), 0.0, 1.0);
  vec3 wet = mix(c2, c1, 0.25 + 0.35 * vnoise(q * 16.0 + p_seed));
  wet = mix(wet, c2, 0.35 * fr);
  float bodySel = clamp(inkMask / max(cover, 1e-4), 0.0, 1.0);
  vec3 col = mix(wet, body, bodySel);
  float soft = step(0.24, EDGE);
  float glow = soft * halo(max(dB, 0.0), 0.05 + 0.03 * b) * 0.28 * step(0.0, dB);
  float alpha = clamp(max(cover, glow), 0.0, 1.0);
  return vec4(col, alpha);
}`,
});

/** The wavy cancellation bars that run beside the ring, drawn in from the ring outward and bleeding at the edges. */
export const postmarkWaves = defineShape({
  name: 'postmark-bleed-waves',
  about: 'Wavy postal cancellation bars that streak out from beside the ring, each bar rippling with its own phase and feathering into the paper.',
  params: { grow: 1, bars: 4, wave: 0.9, weight: 1, bleed: 0.85, wear: 0.26, seed: 5 },
  glsl: `${INK_NOISE}${INK_EDGE}
vec4 shape(vec2 uv) {
  float n = clamp(p_bars, 1.0, 6.0);
  float spacing = 1.15 / n;
  float b = clamp(p_bleed, 0.0, 2.0);
  float w = clamp(p_weight, 0.3, 2.4);
  float g = clamp(p_grow, 0.0, 1.0);
  float reveal = -0.50 + 1.28 * g;
  float d = 4.0;
  for (int i = 0; i < 6; i++) {
    if (float(i) < n) {
      float fi = float(i);
      float h1 = hash21(vec2(fi + 1.7, p_seed * 3.1 + 2.2));
      float h2 = hash21(vec2(fi + 5.3, p_seed * 1.7 + 8.4));
      float yi = (fi - (n - 1.0) * 0.5) * spacing;
      float base = 6.2831853 * hash21(vec2(p_seed * 2.3 + 0.7, 4.1));
      float k = 9.5;
      float ph = base + fi * 0.95 + (h2 - 0.5) * 0.35;
      float amp = 0.072 * p_wave * (0.82 + 0.22 * h1);
      float wy = yi + amp * sin(uv.x * k + ph);
      float slope = amp * k * cos(uv.x * k + ph);
      float dy = (uv.y - wy) / sqrt(1.0 + slope * slope);
      float line = abs(dy) - (0.050 + 0.007 * h2) * w;
      float clipD = max(uv.x - reveal, -0.52 - uv.x);
      line = max(line, clipD);
      d = min(d, line);
    }
  }
  float patchN = inkPatch(uv, p_seed + 1.9);
  float dInk = d + inkRag(uv, p_seed + 1.9) * (0.010 + 0.026 * b);
  float cut = 0.30 + p_wear * 0.45;
  float keep = smoothstep(cut - 0.055, cut + 0.055, patchN);
  float fringe = 0.008 + 0.020 * b;
  float dB = dInk - fringe + (vnoise(uv * 13.0 + p_seed * 1.9) - 0.5) * 0.020 * b;
  float inkMask = fillw(dInk, 0.15) * keep;
  float fringeMask = fillw(dB, 0.15) * fringeKeep(uv, patchN);
  float cover = max(inkMask, fringeMask);
  float mott = clamp(0.30 + 1.10 * (patchN - 0.42) + 0.35 * (vnoise(uv * 22.0 + p_seed * 2.7) - 0.5), 0.0, 1.0);
  vec3 body = mix(c0, c1, mott * 0.70);
  float edgeLine = 1.0 - smoothstep(0.0, 0.020, -dInk);
  body = mix(body, c1, 0.45 * edgeLine);
  float fr = clamp((dInk + 0.004) / max(fringe, 1e-4), 0.0, 1.0);
  vec3 wet = mix(c2, c1, 0.25 + 0.35 * vnoise(uv * 16.0 + p_seed));
  wet = mix(wet, c2, 0.35 * fr);
  float bodySel = clamp(inkMask / max(cover, 1e-4), 0.0, 1.0);
  vec3 col = mix(wet, body, bodySel);
  float soft = step(0.24, EDGE);
  float glow = soft * halo(max(dB, 0.0), 0.05 + 0.03 * b) * 0.28 * step(0.0, dB);
  float alpha = clamp(max(cover, glow), 0.0, 1.0);
  return vec4(col, alpha);
}`,
});

/** The wicking wet stain that spreads out from the printed marks over the paper. */
export const postmarkBleed = defineShape({
  name: 'postmark-bleed-stain',
  about: 'A damp wicking halo of ink that creeps out around the printed postmark with lumpy capillary fingers and a darker tide line at its front.',
  params: { grow: 0.5, ragged: 0.55, tide: 0.8, seed: 4 },
  glsl: `${INK_NOISE}
vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x + 1e-5);
  vec2 dir = vec2(cos(ang), sin(ang));
  float rg = clamp(p_ragged, 0.0, 1.0);
  float g = clamp(p_grow, 0.0, 1.0);
  float tideK = clamp(p_tide, 0.0, 1.6);
  float lump = vnoise(dir * 1.8 + p_seed * 1.3) - 0.5;
  float mid = vnoise(dir * 4.6 + p_seed * 2.1 + 5.3) - 0.5;
  float fine = vnoise(dir * 10.5 + p_seed * 3.7 + 9.1) - 0.5;
  float baseR = 0.555 + 0.24 * g;
  float rim = baseR + (0.21 * lump + 0.09 * mid + 0.03 * fine) * rg;
  for (int i = 0; i < 7; i++) {
    float fi = float(i);
    float h1 = hash21(vec2(fi + 1.3, p_seed * 2.3 + 0.7));
    float h2 = hash21(vec2(fi + 6.1, p_seed * 1.1 + 4.9));
    float fa = h1 * 6.2831853;
    float da = abs(mod(ang - fa + 3.1415927, 6.2831853) - 3.1415927);
    float reach = (0.05 + 0.08 * h2) * smoothstep(0.25 + 0.30 * h1, 0.95, g) * g * rg;
    rim += reach * exp(-(da * da) / (0.010 + 0.016 * h2));
  }
  float fibre = vnoise(dir * 36.0 + vec2(p_seed * 5.3, g * 1.5)) - 0.5;
  float front = min(rim + fibre * 0.014 * rg, 0.90);
  float dOut = r - front;
  float dWet = max(dOut, 0.56 - r);
  float patchN = inkPatch(uv, p_seed + 4.2);
  float blot = vnoise(uv * 8.0 + p_seed * 2.1);
  float tide = 1.0 - smoothstep(0.0, 0.040 + 0.045 * tideK, -dWet);
  float inkR = r - 0.63;
  float nearInk = exp(-(inkR * inkR) / 0.0196);
  float mott = clamp(0.30 + 1.05 * (patchN - 0.42) + 0.45 * (blot - 0.5), 0.0, 1.0);
  vec3 wash = mix(c1, c0, clamp(0.18 + 0.55 * mott + 0.20 * nearInk, 0.0, 1.0));
  wash = mix(wash, c2, clamp(0.14 + 0.30 * tideK * tide + 0.22 * (fibre + 0.5), 0.0, 0.55));
  wash = mix(wash, c2, 0.32 * smoothstep(0.60, 0.92, patchN));
  wash = mix(wash, c1, 0.35 * tide * tideK);
  wash *= 0.85;
  float cover = fillw(dWet, 0.32);
  float soft = step(0.24, EDGE);
  float glow = soft * halo(max(dOut, 0.0), 0.07) * 0.22 * step(0.0, dOut);
  float alpha = clamp(max(cover, glow), 0.0, 1.0);
  return vec4(wash, alpha);
}`,
});

/** Small ink flecks flung out around the stamp and drying on the paper. */
export const postmarkSpecks = defineShape({
  name: 'postmark-bleed-specks',
  about: 'A scatter of small ink flecks around the postmark that pop onto the paper in turn, each with a ragged wet fringe.',
  params: { grow: 1, count: 6, size: 1, bleed: 0.85, seed: 8 },
  glsl: `${INK_NOISE}
vec4 shape(vec2 uv) {
  float n = clamp(p_count, 0.0, 8.0);
  float b = clamp(p_bleed, 0.0, 2.0);
  float sz = clamp(p_size, 0.3, 2.0);
  float g = clamp(p_grow, 0.0, 1.0);
  float d = 4.0;
  for (int i = 0; i < 8; i++) {
    if (float(i) < n) {
      float fi = float(i);
      float h1 = hash21(vec2(fi + 2.3, p_seed * 3.7 + 1.1));
      float h2 = hash21(vec2(fi + 7.1, p_seed * 1.9 + 4.3));
      float h3 = hash21(vec2(fi + 11.7, p_seed * 2.6 + 9.8));
      float h4 = hash21(vec2(fi + 15.3, p_seed + 6.2));
      float ang = h1 * 6.2831853;
      float dist = 0.60 + 0.20 * h2;
      vec2 c = vec2(cos(ang), sin(ang)) * dist;
      float rad = (0.016 + 0.030 * h3) * sz;
      float appear = smoothstep(0.0, 0.28, g * 1.55 - h4 * 0.62);
      float dd = length(uv - c) - rad * (0.25 + 0.75 * appear);
      dd = mix(4.0, dd, step(0.02, appear));
      d = min(d, dd);
    }
  }
  float patchN = inkPatch(uv, p_seed + 7.7);
  float dInk = d + inkRag(uv, p_seed + 2.3) * (0.006 + 0.010 * b);
  float fringe = 0.008 + 0.016 * b;
  float dB = dInk - fringe + (vnoise(uv * 21.0 + p_seed * 3.3) - 0.5) * 0.010 * b;
  float inkMask = fillw(dInk, 0.08);
  float fringeMask = fillw(dB, 0.08);
  float cover = max(inkMask, fringeMask);
  float mott = clamp(0.28 + 0.90 * (patchN - 0.42), 0.0, 1.0);
  vec3 body = mix(c0, c1, mott);
  float edgeLine = 1.0 - smoothstep(0.0, 0.012, -dInk);
  body = mix(body, c1, 0.40 * edgeLine);
  vec3 wet = mix(c2, c1, 0.30 + 0.30 * vnoise(uv * 17.0 + p_seed));
  float bodySel = clamp(inkMask / max(cover, 1e-4), 0.0, 1.0);
  vec3 col = mix(wet, body, bodySel);
  float soft = step(0.24, EDGE);
  float glow = soft * halo(max(dB, 0.0), 0.04) * 0.22 * step(0.0, dB);
  float alpha = clamp(max(cover, glow), 0.0, 1.0);
  return vec4(col, alpha);
}`,
});
