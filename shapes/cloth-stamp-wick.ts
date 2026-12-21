import { defineShape } from '../core/define.ts';

/**
 * Shared outline of the spreading stain in uv units (quad spans -1..1): a lumpy blot that grows from the centre,
 * biased along the cloth warp and weft, with up to eight capillary fingers reaching ahead of the rim.
 */
const WICK_OUTLINE = `
float wickRadius(vec2 uv, float grow, float ragged, float fingers, float weave, float seed) {
  float ang = atan(uv.y, uv.x + 1e-5);
  vec2 dir = vec2(cos(ang), sin(ang));
  float lump = vnoise(dir * 1.7 + seed) - 0.5;
  float mid = vnoise(dir * 4.3 + seed * 1.7 + 5.3) - 0.5;
  float fine = vnoise(dir * 9.7 + seed * 2.3 + 9.1) - 0.5;
  float rim = 0.72 + (0.18 * lump + 0.08 * mid) * (0.35 + 0.65 * ragged) + 0.025 * fine * ragged;
  float R = rim * grow;
  R += weave * 0.04 * grow * pow(abs(cos(2.0 * ang)), 6.0);
  for (int i = 0; i < 8; i++) {
    if (float(i) < fingers) {
      float h1 = hash21(vec2(float(i) + 1.3, seed));
      float h2 = hash21(vec2(float(i) + 6.1, seed + 2.7));
      float fa = h1 * 6.2831853;
      float da = abs(mod(ang - fa + 3.1415927, 6.2831853) - 3.1415927);
      float len = (0.05 + 0.085 * h2) * smoothstep(0.18 + 0.32 * h1, 0.92, grow) * grow;
      R += len * exp(-(da * da) / (0.012 + 0.012 * h2));
    }
  }
  return min(R, 0.985);
}
`;

/** Plain-weave pattern shared by the cloth, the stain showing through it and the printed seal. */
const WEAVE = `
float weaveThread(vec2 uv, float freq, float off) {
  vec2 c = uv * freq + vec2(off);
  vec2 f = fract(c);
  vec2 id = floor(c);
  float alt = mod(id.x + id.y, 2.0);
  float tx = sin(f.x * 3.1415927);
  float ty = sin(f.y * 3.1415927);
  return alt < 0.5 ? tx * (0.55 + 0.45 * ty) : ty * (0.55 + 0.45 * tx);
}
`;

export const wovenCloth = defineShape({
  name: 'cloth-stamp-wick-cloth',
  about: 'A woven cloth swatch with paler warp and weft threads, soft folds and a slightly frayed cut edge.',
  params: { weave: 0.7, weaveFreq: 7.5, weaveOff: 7.5, grain: 2 },
  glsl: `${WEAVE}
vec4 shape(vec2 uv) {
  vec2 dq = abs(uv) - vec2(0.67);
  float d = length(max(dq, 0.0)) + min(max(dq.x, dq.y), 0.0) - 0.13;
  float fray = vnoise(uv * 9.0 + vec2(p_grain)) - 0.5;
  d += 0.024 * fray;
  float thread = weaveThread(uv, p_weaveFreq, p_weaveOff);
  float fold = 0.5 + 0.5 * sin(uv.x * 2.3 + uv.y * 1.4 + p_grain * 1.7);
  float slub = vnoise(uv * 2.2 + p_grain * 3.0) - 0.5;
  vec3 col = mix(c0, c1, 0.12 + 0.14 * fold + 0.12 * slub);
  col = mix(col, c1, 0.40 * p_weave * thread);
  col = mix(col, c2, 0.34 * p_weave * (1.0 - thread));
  float hem = (1.0 - smoothstep(0.0, 0.065, -d)) * step(d, 0.0);
  col = mix(col, c2, 0.26 * hem);
  return vec4(inked(col, d), fill(d));
}`,
});

export const stampSeal = defineShape({
  name: 'cloth-stamp-wick-seal',
  about: 'A worn circular fabric stamp: a double ring, eight radial ticks and a four-petal seal at its centre.',
  params: { weight: 1, tooth: 0.028, grain: 3, weave: 0.6, weaveFreq: 7.5, weaveOff: 7.5 },
  glsl: `${WEAVE}
vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x + 1e-5);
  float rw = p_weight;
  float ring1 = abs(r - 0.72) - 0.066 * rw;
  float ring2 = abs(r - 0.575) - 0.036 * rw;
  float tl = abs(mod(a + 0.3926991, 0.7853982) - 0.3926991) * r;
  float tick = max(max(r - 0.70, 0.615 - r), (tl - 0.038 * rw) * 1.2);
  float petal = r - (0.125 + 0.145 * abs(cos(2.0 * a))) * rw;
  float dot0 = r - 0.058 * rw;
  float d = min(min(ring1, ring2), min(tick, min(petal, dot0)));
  float press = vnoise(uv * 5.5 + p_grain) - 0.5;
  float grit = vnoise(uv * 23.0 + p_grain * 2.1);
  float wear = vnoise(uv * 12.0 + p_grain * 1.4 + 3.3);
  d += p_tooth * (grit - 0.5) + 0.5 * p_tooth * (wear - 0.5) + 0.012 * press;
  d = max(d, (wear + 0.3 * grit - 0.97) * 0.4);
  float thread = weaveThread(uv, p_weaveFreq, p_weaveOff);
  vec3 ink = mix(c0, c1, clamp(0.20 + 0.30 * (1.0 - thread) * p_weave + 0.20 * (0.5 - wear), 0.0, 0.75));
  return vec4(inked(ink, d * 0.9), fillw(d, 0.18));
}`,
});

export const wetStain = defineShape({
  name: 'cloth-stamp-wick-stain',
  about: 'A spreading blot of ink with capillary fingers, a darker tide line at its rim and cloth weave showing through.',
  params: { grow: 0.5, ragged: 0.6, fingers: 6, weave: 0.7, tide: 0.75, seed: 2, weaveFreq: 7.5, weaveOff: 7.5, grain: 4 },
  glsl: `${WICK_OUTLINE}${WEAVE}
vec4 shape(vec2 uv) {
  float R = wickRadius(uv, p_grow, p_ragged, p_fingers, p_weave, p_seed);
  float r = length(uv);
  float edge = r - R;
  float depth = -edge;
  float band = 0.10 + 0.11 * p_tide;
  float rim = (1.0 - smoothstep(0.008, band, depth)) * p_tide;
  float line = 1.0 - smoothstep(0.0, 0.045, depth);
  float dark = clamp(0.82 * rim + 0.34 * line, 0.0, 1.0);
  float thread = weaveThread(uv, p_weaveFreq, p_weaveOff);
  float blot = vnoise(uv * 5.2 + p_seed * 1.3) - 0.5;
  float speck = vnoise(uv * 12.0 + p_seed * 2.7 + 4.1);
  float shade = 0.10 + 0.62 * dark + 0.34 * p_weave * (1.0 - thread) + 0.22 * (0.5 - blot);
  shade += 0.24 * smoothstep(0.68, 0.94, speck);
  vec3 body = mix(c0, c1, clamp(shade, 0.0, 0.94));
  float hard = step(EDGE, 0.24);
  float alpha = mix(0.88, 1.0, hard);
  return vec4(inked(body, edge), fill(edge) * alpha);
}`,
});

export const wickHalo = defineShape({
  name: 'cloth-stamp-wick-halo',
  about: 'A feathered capillary halo of wet fibres leading ahead of the stain along the cloth weave.',
  params: { grow: 0.5, ragged: 0.6, fingers: 6, weave: 0.7, seed: 2, feather: 0.055, scale: 1.12, weaveFreq: 6.5, weaveOff: 7.5, grain: 5 },
  glsl: `${WICK_OUTLINE}${WEAVE}
vec4 shape(vec2 uv) {
  float R = wickRadius(uv * p_scale, p_grow, p_ragged, p_fingers, p_weave, p_seed) / p_scale;
  float ang = atan(uv.y, uv.x + 1e-5);
  vec2 dir = vec2(cos(ang), sin(ang));
  float lead = p_feather * smoothstep(0.0, 0.18, p_grow);
  float spikes = vnoise(dir * 17.0 + p_seed * 2.1) - 0.5;
  float fibres = vnoise(dir * 31.0 + p_seed * 3.7 + 2.4) - 0.5;
  float Rf = R + lead * (0.70 + 0.55 * spikes) + 0.02 * fibres * p_weave;
  Rf += lead * 0.55 * p_weave * pow(abs(cos(2.0 * ang)), 6.0);
  float edge = length(uv) - Rf;
  float sp = max(lead, 1e-4);
  float outer = smoothstep(-sp * 0.9, 0.0, edge);
  float thread = weaveThread(uv, p_weaveFreq, p_weaveOff);
  vec3 col = mix(c1, c0, 0.72 + 0.28 * outer);
  col = mix(col, c2, 0.30 * p_weave * (1.0 - thread) * (1.0 - outer));
  float hard = step(EDGE, 0.24);
  float alpha = mix(0.58, 1.0, hard);
  return vec4(col, fill(edge) * alpha);
}`,
});

export const inkBead = defineShape({
  name: 'cloth-stamp-wick-drop',
  about: 'A glossy ink drop: a round bead with a soft highlight and a tapering tail while it falls.',
  params: { tail: 0, gloss: 0.65, grain: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float rr = 0.60;
  float dBulb = length(uv) - rr;
  float tailR = rr * (0.64 - 0.24 * p_tail);
  float dTail = length(uv - vec2(0.0, 0.52 * p_tail)) - tailR;
  float k = 0.14;
  float h = clamp(0.5 + 0.5 * (dTail - dBulb) / k, 0.0, 1.0);
  float d = mix(dTail, dBulb, h) - k * h * (1.0 - h);
  float body = 1.0 - smoothstep(-0.5, 0.0, d);
  vec3 col = mix(c1, c0, 0.20 + 0.55 * body);
  col = mix(col, c2, 0.55 * smoothstep(-0.34, -0.03, d));
  vec2 hq = uv - vec2(-0.22, 0.22);
  float dh = length(hq * vec2(1.15, 0.9)) - 0.17 * p_gloss;
  col = mix(col, c0, 0.85 * (1.0 - smoothstep(-0.02, 0.035, dh)));
  return vec4(inked(col, d * 0.4), fillw(d, 0.5));
}`,
});
