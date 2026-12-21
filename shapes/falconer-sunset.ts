import { defineShape } from '../core/define.ts';

/** A low setting sun with drifting horizontal cloud bars. */
export const settingSun = defineShape({
  name: 'setting-sun',
  about: 'A round setting sun with soft bands of cloud crossing its face.',
  params: { drift: 0, phase: 0, bands: 4 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = r - 0.88;
  vec3 col = mix(c0, c1, smoothstep(0.05, 0.62, r));
  col = mix(col, c2, smoothstep(0.42, 0.88, r));
  float cl = 0.0;
  float n = max(1.0, floor(p_bands + 0.5));
  for (int i = 0; i < 5; i++) {
    float fi = float(i) / max(1.0, n - 1.0);
    float y = -0.34 + fi * 0.62 + 0.04 * sin(p_phase + fi * 3.1);
    float x = uv.x - p_drift * (0.55 + 0.25 * fi) - 0.42 * sin(p_phase * 0.7 + fi * 2.3);
    float len = 0.70 - 0.11 * fi + 0.06 * sin(p_phase + fi * 4.0);
    float th = 0.045 + 0.018 * sin(fi * 5.0 + p_phase);
    float bar = length(vec2(x / len, (uv.y - y) / th)) - 1.0;
    cl = max(cl, (1.0 - smoothstep(-0.06, 0.12, bar)) * step(float(i), n - 0.5));
  }
  col = mix(col, c2, cl * 0.7);
  return vec4(inked(col, d * 2.0), fillw(d, 0.39));
}`,
});

/** A warm halo around the sun, fading to nothing at the quad's edge. */
export const sunHalo = defineShape({
  name: 'sun-halo',
  about: 'A soft warm glow around the setting sun.',
  params: { core: 0.3 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = max(r - p_core, 0.0);
  float a = halo(d, 0.68) * 0.85 + halo(d, 0.34) * 0.15;
  vec3 col = mix(c0, c1, smoothstep(p_core, 1.0, r));
  return vec4(col, a);
}`,
});

/** Rolling hill crest filling below the curve; `amp` and `base` shape it. */
export const sunsetRidge = defineShape({
  name: 'sunset-ridge',
  about: 'A rolling ridge silhouette with a warm rim along its crest.',
  params: { base: 0.5, amp: 1, seed: 0, freq: 1 },
  glsl: `float ridgeHill(float x) {
  float s = p_seed;
  return 0.12 * sin(x * 1.7 + s) + 0.07 * sin(x * 3.9 + 1.3 + 1.7 * s) + 0.04 * sin(x * 7.1 + 2.1 + s * 0.5);
}
vec4 shape(vec2 uv) {
  float x = uv.x * ASPECT * p_freq;
  float top = p_base + p_amp * ridgeHill(x);
  top = mix(top, -0.84, smoothstep(0.48, 0.84, abs(uv.x)));
  float d = max(max(uv.y - top, -0.84 - uv.y), abs(uv.x) - 0.84);
  float rim = smoothstep(top - 0.05, top, uv.y) * (1.0 - smoothstep(0.58, 0.84, abs(uv.x)));
  vec3 col = mix(c0, c1, rim * 0.75);
  return vec4(inked(col, d * 2.2), fillw(d, 0.42));
}`,
});

/** A mounted falconer in profile, facing +x in the quad: horse, rider, raised gauntlet and streaming cloak. */
export const mountedFalconer = defineShape({
  name: 'mounted-falconer',
  about: 'A silhouetted rider on horseback with a raised gauntlet and wind-blown cloak.',
  params: { phase: 0, breeze: 1, arm: 0.8, step: 0.5, face: 1 },
  glsl: `float seg(vec2 q, vec2 a, vec2 b, float ra, float rb) {
  vec2 v = b - a;
  float h = clamp(dot(q - a, v) / max(dot(v, v), 1e-5), 0., 1.);
  return length(q - a - h * v) - mix(ra, rb, h);
}
float ell(vec2 q, vec2 c, vec2 r) {
  vec2 p = (q - c) / r;
  return (length(p) - 1.0) * min(r.x, r.y);
}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * p_face, uv.y);
  float ph = p_phase;
  float br = p_breeze;
  float sw = sin(ph);
  float sw2 = sin(ph + 1.7);
  float gait = sin(ph * 2.0) * p_step;
  float d = ell(q, vec2(0.0, 0.05), vec2(0.43, 0.22));
  d = min(d, ell(q, vec2(-0.30, 0.09), vec2(0.25, 0.24)));
  d = min(d, ell(q, vec2(0.27, 0.06), vec2(0.22, 0.21)));
  d = min(d, seg(q, vec2(0.26, 0.17), vec2(0.46, 0.44), 0.13, 0.085));
  d = min(d, seg(q, vec2(0.45, 0.47), vec2(0.64, 0.33), 0.082, 0.052));
  d = min(d, ell(q, vec2(0.66, 0.31), vec2(0.055, 0.042)));
  d = min(d, seg(q, vec2(0.43, 0.53), vec2(0.455, 0.64), 0.026, 0.008));
  // mane strands streaming back
  d = min(d, seg(q, vec2(0.37, 0.45), vec2(0.22, 0.40 + 0.025 * sw * br), 0.050, 0.014));
  d = min(d, seg(q, vec2(0.30, 0.34), vec2(0.16, 0.27 + 0.03 * sw2 * br), 0.045, 0.012));
  // tail
  vec2 t0 = vec2(-0.52, 0.14);
  vec2 t1 = t0 + vec2(-0.11, -0.05 + 0.035 * sw * br);
  vec2 t2 = t1 + vec2(-0.12, -0.15 + 0.075 * sw2 * br);
  d = min(d, seg(q, t0, t1, 0.062, 0.048));
  d = min(d, seg(q, t1, t2, 0.048, 0.022));
  d = min(d, seg(q, t1 + vec2(-0.02, -0.01), t2 + vec2(-0.06, 0.05), 0.030, 0.012));
  // legs: near hind, far hind, near fore, far fore
  float liftH = max(0.0, gait) * 0.055;
  float liftH2 = max(0.0, -gait) * 0.055;
  d = min(d, seg(q, vec2(-0.34, -0.06), vec2(-0.36 - 0.04 * gait, -0.28), 0.062, 0.040));
  d = min(d, seg(q, vec2(-0.36 - 0.04 * gait, -0.28), vec2(-0.34 - 0.07 * gait, -0.475 + liftH2), 0.040, 0.030));
  d = min(d, seg(q, vec2(-0.27, -0.06), vec2(-0.24 + 0.04 * gait, -0.28), 0.055, 0.036));
  d = min(d, seg(q, vec2(-0.24 + 0.04 * gait, -0.28), vec2(-0.21 + 0.07 * gait, -0.475 + liftH), 0.036, 0.028));
  d = min(d, seg(q, vec2(0.29, -0.08), vec2(0.31 + 0.035 * gait, -0.29), 0.058, 0.038));
  d = min(d, seg(q, vec2(0.31 + 0.035 * gait, -0.29), vec2(0.33 + 0.065 * gait, -0.475 + liftH), 0.038, 0.028));
  d = min(d, seg(q, vec2(0.35, -0.08), vec2(0.39 - 0.035 * gait, -0.29), 0.050, 0.034));
  d = min(d, seg(q, vec2(0.39 - 0.035 * gait, -0.29), vec2(0.41 - 0.065 * gait, -0.475 + liftH2), 0.034, 0.026));
  // hooves
  d = min(d, ell(q, vec2(-0.34 - 0.07 * gait, -0.485 + liftH2), vec2(0.042, 0.022)));
  d = min(d, ell(q, vec2(0.33 + 0.065 * gait, -0.485 + liftH), vec2(0.042, 0.022)));
  // saddle and rider
  d = min(d, ell(q, vec2(0.0, 0.26), vec2(0.20, 0.06)));
  d = min(d, seg(q, vec2(-0.02, 0.29), vec2(0.02, 0.61), 0.105, 0.082));
  d = min(d, ell(q, vec2(0.065, 0.765), vec2(0.088, 0.098)));
  // hood at the back of the head
  d = min(d, ell(q, vec2(0.005, 0.775), vec2(0.078, 0.082)));
  d = min(d, seg(q, vec2(0.03, 0.56), vec2(0.20, 0.44), 0.048, 0.034));
  // raised arm with gauntlet: rotates about the shoulder by p_arm
  float ang = mix(-0.25, 0.85, clamp(p_arm, 0.0, 1.0));
  vec2 dir = vec2(cos(ang), sin(ang));
  vec2 sh = vec2(0.04, 0.58);
  vec2 el = sh + 0.16 * dir + vec2(0.0, -0.05);
  vec2 hd = el + 0.18 * vec2(cos(ang - 0.12), sin(ang - 0.12));
  d = min(d, seg(q, sh, el, 0.048, 0.040));
  d = min(d, seg(q, el, hd, 0.040, 0.032));
  d = min(d, seg(q, hd, hd + 0.075 * vec2(cos(ang - 0.2), sin(ang - 0.2)), 0.034, 0.024));
  // cloak streaming back in the wind
  vec2 cl0 = vec2(-0.06, 0.56);
  vec2 cl1 = cl0 + vec2(-0.15, -0.07 + 0.035 * sw * br);
  vec2 cl2 = cl1 + vec2(-0.17, -0.13 + 0.065 * sw2 * br);
  vec2 cl3 = cl2 + vec2(-0.14, -0.13 + 0.085 * sw * br);
  d = min(d, seg(q, cl0, cl1, 0.105, 0.090));
  d = min(d, seg(q, cl1, cl2, 0.090, 0.062));
  d = min(d, seg(q, cl2, cl3, 0.062, 0.024));
  // rider leg in the stirrup
  d = min(d, seg(q, vec2(-0.01, 0.28), vec2(0.09, 0.13), 0.060, 0.048));
  d = min(d, seg(q, vec2(0.09, 0.13), vec2(0.075, -0.05), 0.046, 0.036));
  // rein
  d = min(d, seg(q, vec2(0.21, 0.42), vec2(0.46, 0.40), 0.014, 0.012));
  float rim = smoothstep(-0.050, 0.0, d) * smoothstep(-0.42, 0.82, q.y);
  vec3 col = mix(c0, c1, rim * 0.85);
  return vec4(inked(col, d * 2.4), fillw(d, 0.12));
}`,
});

/** A falcon in flight, wings raised and lowered by `flap`, head leading unless `face` is -1. */
export const falconWings = defineShape({
  name: 'falcon-wings',
  about: 'A silhouetted falcon in flight with beating wings.',
  params: { flap: 0.6, face: 1, rake: 0 },
  glsl: `float seg(vec2 q, vec2 a, vec2 b, float ra, float rb) {
  vec2 v = b - a;
  float h = clamp(dot(q - a, v) / max(dot(v, v), 1e-5), 0., 1.);
  return length(q - a - h * v) - mix(ra, rb, h);
}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * p_face, uv.y);
  float f = clamp(p_flap, 0.0, 1.0);
  float d = seg(q, vec2(-0.24, 0.0), vec2(0.22, 0.03), 0.072, 0.102);
  d = min(d, seg(q, vec2(0.28, 0.05), vec2(0.37, 0.055), 0.070, 0.062));
  d = min(d, seg(q, vec2(0.38, 0.045), vec2(0.47, 0.015), 0.036, 0.008));
  // fanned tail
  d = min(d, seg(q, vec2(-0.24, 0.0), vec2(-0.52, 0.015), 0.060, 0.128));
  // far wing (below)
  vec2 w0 = vec2(0.06, -0.03);
  vec2 w1 = w0 + vec2(-0.11, -0.10 - 0.20 * f);
  vec2 w2 = w1 + vec2(-0.21, -0.07 - 0.24 * f);
  d = min(d, seg(q, w0, w1, 0.088, 0.076));
  d = min(d, seg(q, w1, w2, 0.076, 0.028));
  d = min(d, seg(q, w1 + vec2(-0.02, -0.02), w2 + vec2(-0.05, -0.08), 0.040, 0.012));
  // near wing (above)
  vec2 v0 = vec2(0.06, 0.05);
  vec2 v1 = v0 + vec2(-0.12, 0.16 + 0.28 * f);
  vec2 v2 = v1 + vec2(-0.23, 0.10 + 0.24 * f);
  d = min(d, seg(q, v0, v1, 0.094, 0.080));
  d = min(d, seg(q, v1, v2, 0.080, 0.028));
  d = min(d, seg(q, v1 + vec2(-0.03, 0.02), v2 + vec2(-0.06, 0.10), 0.042, 0.013));
  d = min(d, seg(q, v1 + vec2(-0.08, 0.0), v2 + vec2(-0.16, 0.04), 0.040, 0.012));
  float rim = smoothstep(-0.045, 0.0, d) * smoothstep(-0.4, 0.5, q.y);
  vec3 col = mix(c0, c1, rim * 0.8);
  return vec4(inked(col, d * 2.6), fillw(d, 0.12));
}`,
});

/** Ordinary fallback shape for the low haze volume: a soft wavy mist band. */
export const lowHaze = defineShape({
  name: 'low-haze',
  about: 'A few wavy ribbons of low mist lying in the valley.',
  params: { phase: 0 },
  glsl: `float mistBand(vec2 uv, float y0, float w, float amp, float ph) {
  float wav = amp * sin(uv.x * 2.2 + ph) + 0.5 * amp * sin(uv.x * 5.1 + ph * 1.7);
  float taper = 0.55 + 0.45 * cos(uv.x * 1.25 + ph * 0.7);
  float edge = 1.0 - smoothstep(0.7, 0.92, abs(uv.x));
  return abs(uv.y - y0 - wav) - w * taper * edge + (1.0 - edge) * 0.45;
}
vec4 shape(vec2 uv) {
  float d = mistBand(uv, -0.3, 0.17, 0.12, p_phase);
  d = min(d, mistBand(uv, 0.12, 0.13, 0.1, p_phase + 1.4));
  d = min(d, mistBand(uv, 0.44, 0.085, 0.075, p_phase + 2.8));
  vec3 col = mix(mix(c0, c1, smoothstep(-0.45, 0.2, uv.y)), c2, smoothstep(0.1, 0.5, uv.y) * 0.7);
  return vec4(col, fillw(d, 0.15));
}`,
});
