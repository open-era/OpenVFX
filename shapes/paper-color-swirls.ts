import { defineShape } from '../core/index.ts';

// A sheet of paper lying flat: a deckled rounded rectangle in uv, with fine fibres and laid lines.
const sheet = `float roundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;
}
float sheetEdge(vec2 uv, float grain) {
  float deckle = (vnoise(uv * 13.0 + vec2(PLAY * 23.0, 3.1)) - 0.5) * 0.030
               + (vnoise(uv * 43.0 + vec2(PLAY * 11.0, 7.7)) - 0.5) * 0.010;
  return roundBox(uv, vec2(0.87, 0.61), 0.035) + deckle * (0.45 + 0.55 * grain);
}`;

// Deterministic seed drop positions and size factors for up to five drops.
const seedSpots = `vec3 seedInfo(float i, float shift) {
  float id = i + shift;
  float h1 = hash21(vec2(id * 1.71 + 0.37, p_salt * 3.77 + 1.13));
  float h2 = hash21(vec2(id * 2.93 + 5.21, p_salt * 1.91 + 7.43));
  float h3 = hash21(vec2(id * 4.17 + 9.13, p_salt * 5.29 + 2.57));
  float near = (i < 0.5 && shift < 0.5) ? 0.42 : 1.0;
  return vec3((h1 - 0.5) * 1.06 * near, (h2 - 0.5) * 0.66 * near, 0.74 + 0.44 * h3);
}`;

// Shared ink-front geometry: warped drop radius, noisy front distance and spinner angle for one drop.
const front = `float dropFront(vec3 si, vec2 uv, float i, out vec2 qw, out float n1, out float n2) {
  vec2 q = uv - si.xy;
  float R = max(p_reach * 1.72 * si.z, 0.02);
  vec2 no = vec2(p_salt * 2.3 + i * 4.7 + p_seedShift * 2.1, p_salt * 1.7 - i * 6.1 + p_seedShift * 1.3);
  float grow = smoothstep(0.05, 0.5, R);
  float wa = (0.12 + 0.52 * p_wobble) * 1.1 * grow;
  vec2 warp = vec2(vnoise(q * 1.9 + no), vnoise(q * 1.9 + no + vec2(13.7, 5.1))) - 0.5;
  qw = q + warp * wa;
  n1 = vnoise(qw * 2.9 + no) - 0.5;
  n2 = vnoise(qw * 6.8 + no * 1.9) - 0.5;
  float lobe = vnoise(q * 1.7 + no) - 0.5;
  return length(q) - R + lobe * 0.24 * (0.2 + p_wobble) * grow;
}`;

export const paperSheet = defineShape({
  name: 'paper-color-sheet',
  about: 'A deckled sheet of laid paper lying flat, with fine fibres and a soft edge shade.',
  params: { grain: 1, salt: 0.4 },
  glsl: `${sheet}
vec4 shape(vec2 uv) {
  float d = sheetEdge(uv, p_grain);
  float fibre = vnoise(uv * vec2(108.0, 23.0) + vec2(p_salt * 5.3, 1.7)) * 0.56
              + vnoise(uv * vec2(29.0, 84.0) + vec2(4.1, p_salt * 3.1)) * 0.44;
  float laid = 0.5 + 0.5 * sin((uv.y + 0.016 * sin(uv.x * 7.0 + PLAY * 6.3)) * 74.0 + p_salt);
  float tooth = vnoise(uv * 10.0 + p_salt * 2.0);
  float tex = (0.14 * fibre + 0.05 * laid + 0.09 * (tooth - 0.5)) * p_grain;
  vec3 stock = mix(c0, c1, clamp(tex * 0.62, 0.0, 0.4));
  float rim = smoothstep(-0.10, 0.0, d);
  stock = mix(stock, c1, rim * 0.24);
  stock *= 1.0 + 0.035 * sin((uv.x - uv.y * 0.7) * 5.5 + 1.1 + p_salt);
  return vec4(inked(stock, d), fillw(d, 0.12));
}`,
});

export const colorSwirls = defineShape({
  name: 'paper-color-swirls',
  about: 'Marbled swirls of three inks curling outward from colour drops across a sheet.',
  params: { reach: 0.2, seeds: 3, bands: 5, twist: 1.1, wobble: 0.55, spin: 0, salt: 0.4, seedShift: 0 },
  glsl: `${sheet}
${seedSpots}
${front}
vec4 shape(vec2 uv) {
  float dS = sheetEdge(uv, 0.5);
  float sheetMask = fillw(dS, 0.12);
  vec3 acc = vec3(0.0);
  float wsum = 0.0;
  float cover = 0.0;
  for (int i = 0; i < 5; i++) {
    if (float(i) < p_seeds) {
      vec3 si = seedInfo(float(i), p_seedShift);
      vec2 qw;
      float n1;
      float n2;
      float dF = dropFront(si, uv, float(i), qw, n1, n2);
      float m = fillw(dF, 0.26);
      if (m > 0.0) {
        float R = max(p_reach * 1.72 * si.z, 0.02);
        float r = length(qw);
        float rn = clamp(r / R, 0.0, 1.4);
        float ang = atan(qw.y, qw.x + 1e-5);
        float a = ang + p_spin * (0.75 + 0.5 * si.z) + (n1 * 1.2 + n2 * 0.45) * p_wobble * 1.5;
        float band = r * p_bands * 3.4 + a * p_twist * 1.8;
        vec3 w = max(vec3(cos(band), cos(band - 2.0944), cos(band - 4.1888)), vec3(0.0));
        w = w * w * w;
        vec3 col = (c0 * w.x + c1 * w.y + c2 * w.z) / max(w.x + w.y + w.z, 1e-4);
        float pool = smoothstep(0.6, 1.0, rn);
        col = mix(col, col * 0.8, pool * 0.45);
        float tide = stroke(dF + 0.025, 0.032);
        col = mix(col, col * 0.78, tide * 0.32);
        float streak = 0.5 + 0.5 * sin(band * 3.0 + n2 * 5.0 + n1 * 3.0);
        col *= 0.92 + 0.15 * streak;
        float fibre = vnoise(qw * 34.0 + vec2(p_salt * 3.1, float(i) * 1.7)) - 0.5;
        col *= 1.0 + 0.12 * fibre * (0.4 + 0.6 * p_wobble);
        float wt = m * exp(-rn * 1.05) + 1e-5;
        acc += col * wt;
        wsum += wt;
        cover = max(cover, m);
      }
    }
  }
  vec3 rgb = acc / max(wsum, 1e-5);
  return vec4(rgb, cover * sheetMask);
}`,
});

export const swirlEdge = defineShape({
  name: 'paper-color-edge',
  about: 'The wet bright rim and a fine echo line where the ink front advances across the sheet.',
  params: { reach: 0.2, seeds: 3, wobble: 0.55, width: 0.03, salt: 0.4, seedShift: 0 },
  glsl: `${sheet}
${seedSpots}
${front}
vec4 shape(vec2 uv) {
  float dS = sheetEdge(uv, 0.5);
  if (p_width < 0.0015 || dS > 0.06) return vec4(c0, 0.0);
  float sheetMask = fillw(dS, 0.12);
  float line = 0.0;
  float hl = 0.0;
  float glow = 0.0;
  for (int i = 0; i < 5; i++) {
    if (float(i) < p_seeds) {
      vec3 si = seedInfo(float(i), p_seedShift);
      vec2 qw;
      float n1;
      float n2;
      float dF = dropFront(si, uv, float(i), qw, n1, n2);
      line = max(line, stroke(dF, p_width));
      hl = max(hl, stroke(dF + p_width * 1.5, p_width * 0.34));
      glow = max(glow, halo(max(dF, 0.0), 0.2) * smoothstep(-0.03, 0.02, dF));
    }
  }
  vec3 rgb = mix(c0, c1, clamp(hl * 0.9, 0.0, 1.0));
  float soft = max(EDGE - 0.12, 0.0) * 0.32 * glow;
  float a = max(max(line, hl * 0.9), soft);
  rgb = mix(rgb, mix(c0, c1, 0.3), soft);
  return vec4(rgb, clamp(a, 0.0, 1.0) * sheetMask);
}`,
});
