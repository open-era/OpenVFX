// Shapes for ambient.capsule-shimmer-echo: a row of glossy capsules, the rippling double image shimmering below them,
// and the travelling light bands that cross that image.
import { defineShape } from '../core/define.ts';

const COMMON = `float toneOf(float lo, float hi, float x) {
  return EDGE > 0.2 ? smoothstep(lo, hi, x) : step(0.5 * (lo + hi), x);
}
float sdPill(vec2 p, float r, float hh) {
  return length(vec2(p.x, max(abs(p.y) - (hh - r), 0.0))) - r;
}
`;

/** A row of glossy upright capsules, gently bobbing out of step. c0 the lit shell, c1 its deep shade, c2 the specular streak. */
export const capsuleRow = defineShape({
  name: 'capsule-row',
  about: 'A row of glossy upright capsules with a specular streak and a shaded lower side. Works in world units, drawn as one wide quad.',
  params: { count: 4, r: 0.24, hh: 0.58, pitch: 0.74, bob: 0.05, bobRate: 1.4, phase: 0, end: 1 },
  glsl: `${COMMON}
vec4 shape(vec2 uv) {
  float S = clamp(p_end, 0.0, 1.0);
  if (S < 0.002) return vec4(0.0);
  vec2 q = uv * SIZE;
  float ref = max(SIZE.y, 1e-4);
  float r = p_r * S;
  float hh = p_hh * S;
  float pitch = p_pitch * S;
  float d = 1e5;
  float id = 0.0;
  vec2 loc = vec2(0.0);
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    if (fi < p_count - 0.5) {
      float salt = hash21(vec2(fi + 2.0, PLAY * 23.0 + 1.0));
      float cx = (fi - 0.5 * (p_count - 1.0)) * pitch;
      float cy = p_bob * S * sin(T * p_bobRate + p_phase + fi * 1.9 + 0.9 * salt);
      float di = sdPill(vec2(q.x - cx, q.y - cy), r, hh);
      if (di < d) { d = di; id = fi; loc = vec2(q.x - cx, q.y - cy); }
    }
  }
  float dn = d / ref;
  float detail = clamp(p_r / ref, 0.02, 0.5);
  float rr = max(r, 1e-4);
  vec2 l = loc / rr;
  float v = loc.y / max(hh, 1e-4);
  float rad = length(vec2(loc.x, max(abs(loc.y) - (hh - r), 0.0))) / rr;
  float salt = hash21(vec2(id + 2.0, PLAY * 23.0 + 1.0));
  // The shell: lit from the upper left, deepening toward the lower right.
  float lit = 0.54 - 0.40 * v - 0.30 * l.x - 0.24 * rad + 0.12 * (salt - 0.5);
  vec3 col = mix(c1, c0, toneOf(0.16, 0.76, lit));
  // A slim specular streak down the upper left face.
  vec2 hp = vec2(loc.x + 0.40 * rr, max(abs(loc.y - 0.30 * hh) - 0.30 * hh, 0.0));
  float dil = length(hp) - 0.15 * rr;
  float hi = fillw(dil / ref, clamp(1.2 * p_r / ref, 0.02, 0.5));
  col = mix(col, c2, hi * (EDGE > 0.2 ? 0.9 : 1.0));
  // A pale bounce along the lower edge of the shell.
  float bounce = fillw((abs(rad - 0.80) - 0.07) * rr / ref, clamp(0.8 * p_r / ref, 0.02, 0.5));
  bounce *= toneOf(0.15, 0.65, -v - 0.35 * l.x);
  col = mix(col, c0, bounce * 0.5);
  vec3 rgb = inked(col, dn);
  float a = fillw(dn, detail);
  if (EDGE > 0.2) a = max(a, 0.24 * halo(max(dn, 0.0), 0.12) * (1.0 - a));
  return vec4(rgb, a);
}`,
});

/**
 * The shimmering double image: one or more vertically squashed ghost copies of the capsule row, each pulled sideways
 * by travelling mirage waves and cut into horizontal slices that thin away down its depth.
 * c0 the main ghost, c1 the deeper twin and depth shade, c2 its bright wave crests and rim.
 */
export const capsuleEcho = defineShape({
  name: 'capsule-echo',
  about: 'A wavy, horizontally sliced double image of a row of capsules below them, fading into stripes with depth.',
  params: {
    count: 4, r: 0.21, hh: 0.51, pitch: 0.74, ripple: 0.08, waveSpeed: 6.28, phase: 0, split: 0.18,
    copies: 2, bandFreq: 5.0, bandSpeed: -6.28, fade: 0.85, end: 1,
  },
  glsl: `${COMMON}
vec4 shape(vec2 uv) {
  float S = clamp(p_end, 0.0, 1.0);
  if (S < 0.002) return vec4(0.0);
  vec2 q = uv * SIZE;
  float ref = max(SIZE.y, 1e-4);
  float r = p_r * S;
  float hh = p_hh * S;
  float pitch = p_pitch * S;
  float detail = clamp(p_r / ref, 0.02, 0.5);
  float depth = clamp(0.5 - 0.5 * q.y / ref, 0.0, 1.0);
  float dd = clamp((depth - 0.35) / 0.65, 0.0, 1.0);
  float thr = mix(-1.02, 1.15, pow(dd, 1.5) * clamp(p_fade, 0.0, 1.0));
  float t = T * p_waveSpeed + p_phase;
  float rs = p_ripple * S;
  vec3 col = vec3(0.0);
  float acc = 0.0;
  for (int j = 0; j < 4; j++) {
    float fj = float(j);
    if (fj < p_copies - 0.5) {
      float cj = p_copies - 1.0 - fj;
      float frac = p_copies > 1.5 ? cj / (p_copies - 1.0) : 0.0;
      float sx = (cj - 0.5 * (p_copies - 1.0)) * p_split * S;
      float sy = sx * 0.55;
      float d = 1e5;
      float crest = 0.0;
      float id = 0.0;
      for (int i = 0; i < 8; i++) {
        float fi = float(i);
        if (fi < p_count - 0.5) {
          float cx = (fi - 0.5 * (p_count - 1.0)) * pitch + sx;
          float w1 = sin(q.y * 4.2 + t + cj * 1.9 + fi * 0.7);
          float w2 = sin(q.y * 9.1 - t * 2.0 + cj * 2.6 + fi * 1.3);
          float dx = rs * (0.88 * w1 + 0.12 * w2);
          float di = sdPill(vec2(q.x - cx - dx, q.y - sy), r, hh);
          if (di < d) { d = di; id = fi; crest = 0.5 + 0.5 * w1; }
        }
      }
      float dn = d / ref;
      float band = sin(q.y * p_bandFreq + T * p_bandSpeed + cj * 1.7 + id * 0.6 + p_phase * 0.7);
      float cov = fillw(dn, detail);
      float fadeK = clamp(p_fade, 0.0, 1.0);
      vec3 body = EDGE > 0.2 ? mix(c0, c1, 0.10 + 0.45 * frac) : mix(c0, c1, frac);
      body = mix(body, c1, depth * fadeK * 0.45);
      body = mix(body, c2, toneOf(0.62, 0.99, crest) * (EDGE > 0.2 ? 0.5 : 0.3));
      float rimW = EDGE > 0.2 ? smoothstep(-0.14, -0.04, dn) : step(-0.10, dn);
      body = mix(body, c2, rimW * (EDGE > 0.2 ? 0.40 : 0.35));
      if (EDGE > 0.2) {
        float m = smoothstep(thr - 0.45, thr + 0.45, band);
        float fade = 1.0 - fadeK * 0.35 * depth;
        float aj = clamp(cov * m * fade * (0.82 - 0.16 * cj), 0.0, 1.0);
        float glow = 0.28 * halo(max(dn, 0.0), 0.12) * m * fade * (1.0 - cov);
        aj = clamp(max(aj, glow), 0.0, 1.0);
        float outA = aj + acc * (1.0 - aj);
        if (outA > 1e-4) col = (body * aj + col * acc * (1.0 - aj)) / outA;
        acc = outA;
      } else {
        float m = step(thr, band);
        float aj = cov * m;
        col = mix(col, body, aj);
        acc = max(acc, aj);
      }
    }
  }
  return vec4(col, acc);
}`,
});

/**
 * Travelling light bands that ripple across the double image: wavy horizontal lines broken into dashes that slide
 * along their length. c0 the hot crest, c1 the line's body, c2 its dim ends.
 */
export const shimmerBands = defineShape({
  name: 'shimmer-bands',
  about: 'Wavy horizontal shimmer lines broken into sliding dashes across the echo zone, with a soft glow in soft themes.',
  params: { lines: 3, span: 1.4, top: 0.4, bottom: -0.6, amp: 0.1, thick: 0.025, phase: 0, speed: 6.28, end: 1 },
  glsl: `${COMMON}
vec4 shape(vec2 uv) {
  float S = clamp(p_end, 0.0, 1.0);
  if (S < 0.002) return vec4(0.0);
  vec2 q = uv * SIZE;
  float ref = max(SIZE.y, 1e-4);
  float dh = max(p_thick * S, 0.6 * PIXEL * ref);
  float detail = clamp(2.0 * p_thick / ref, 0.02, 0.3);
  float d = 1e5;
  float wv = 0.0;
  float bestK = 0.0;
  float bestLen = 0.0;
  for (int k = 0; k < 8; k++) {
    float fk = float(k);
    if (fk < p_lines - 0.5) {
      float u = (fk + 0.5) / p_lines;
      float y0 = mix(p_top, p_bottom, u) * S;
      float len = (0.56 + 0.40 * hash21(vec2(fk + 5.0, PLAY * 41.0 + 1.0))) * p_span * S;
      float pace = 1.0 + 2.0 * mod(fk, 2.0);
      float wave = sin(q.x * 3.4 + T * p_speed * pace + fk * 1.37 + p_phase);
      float y = y0 + p_amp * S * wave * (0.8 + 0.35 * u);
      float dl = abs(q.y - y) - dh;
      float outside = step(len, abs(q.x));
      float dd = dl + outside * 10.0;
      if (dd < d) { d = dd; wv = wave; bestK = fk; bestLen = len; }
    }
  }
  float dn = d / ref;
  float cov = fillw(dn, detail);
  float endF = EDGE > 0.2 ? smoothstep(bestLen, bestLen * 0.55, abs(q.x)) : step(abs(q.x), bestLen);
  float dash = sin(q.x * 4.6 - T * p_speed * 2.0 + bestK * 2.3 + p_phase) * 0.5 + 0.5;
  float pulse = EDGE > 0.2 ? (0.42 + 0.58 * dash) : 1.0;
  float crest = 0.5 + 0.5 * wv;
  vec3 body = mix(c1, c0, toneOf(0.30, 0.85, crest));
  float a = cov * endF * pulse;
  if (EDGE > 0.2) {
    float rad = max(3.0 * dh / ref, 1e-4);
    a = max(a, 0.55 * halo(max(dn, 0.0), rad) * endF * (0.35 + 0.65 * dash));
  }
  return vec4(body, a);
}`,
});
